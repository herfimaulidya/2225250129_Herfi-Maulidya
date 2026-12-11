// Uji asap APK di emulator: pasang, buka, lalu pastikan halaman login benar-benar terhubung ke server.
// Memakai kode siswa yang tidak terdaftar, jadi tidak mengubah data apa pun.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PKG = 'id.royaladventure.app';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => writeFileSync(name, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 2 ** 26 }));

async function until(label, fn, ms = 90_000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) { last = e; }
    await sleep(1000);
  }
  throw new Error(`Gagal menunggu: ${label}${last ? ` (${last.message})` : ''}`);
}

async function main() {
  adb('install', '-r', 'royal-adventure.apk');
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`);

  const pid = await until('proses aplikasi', () => adb('shell', 'pidof', PKG).trim());
  const page = await until('WebView', async () => {
    adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
    const list = await (await fetch('http://127.0.0.1:9222/json')).json();
    return list.find((p) => p.type === 'page' && p.url.startsWith('https://localhost'));
  });

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('WebSocket gagal')); });
  const waiting = new Map();
  let seq = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d);
    waiting.delete(d.id);
  };
  const evaluate = (expression) => new Promise((ok, no) => {
    const id = ++seq;
    waiting.set(id, (d) => (d.error || d.result.exceptionDetails ? no(new Error(JSON.stringify(d))) : ok(d.result.result.value)));
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  });

  await until('halaman beranda', () => evaluate('document.getElementById("root")?.innerText.length > 50'));
  await sleep(3000);
  shot('emulator-beranda.png');

  await evaluate('location.hash = "#/login"');
  await until('kolom kode siswa', () => evaluate('!!document.querySelector("input.field:not([disabled])")'));
  await evaluate(`(() => {
    const i = document.querySelector('input.field');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'UJI-APK-0000');
    i.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(500);
  await evaluate('document.querySelector("button[type=submit]").click()');
  const msg = await until('balasan server', () => evaluate('document.getElementById("login-error")?.innerText'));
  shot('emulator-login.png');
  console.log('Pesan login:', msg);
  // Server menjawab tetapi databasenya mati (mis. Supabase dijeda): bukan kesalahan APK, cukup diberi peringatan.
  if (/database sedang bermasalah/i.test(msg)) console.log('::warning::APK terhubung ke server, tetapi database sedang mati. Login belum teruji.');
  else if (!/tidak terdaftar/i.test(msg)) throw new Error(`Balasan server tidak sesuai: ${msg}`);
  console.log(`::notice::APK terbuka dan mendapat balasan server: ${msg}`);
}

main().then(() => process.exit(0), (e) => {
  console.error(e);
  console.log(`::error::${e.message}`);
  try { shot('emulator-gagal.png'); console.error(adb('logcat', '-d', '-t', '150', '*:E')); } catch { /* abaikan */ }
  process.exit(1);
});
