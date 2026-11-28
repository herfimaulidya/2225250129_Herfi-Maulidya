import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircleHeart, RotateCcw, Send, Trash2, X } from 'lucide-react';
import Princess from '../art/Princess';
import { COMPANIONS, LESSON_COMPANION } from '../../content/companions';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

/**
 * Tutor AI kerajaan (OpenRouter gratis / DeepSeek, lewat backend). Memakai karakter putri yang sudah ada.
 * Riwayat percakapan disimpan di perangkat siswa (localStorage), terpisah per putri.
 */

const MAX_STORED = 40;
const QUICK = [
  'Apa itu bilangan persegi?',
  'Beri aku contoh soal, ya!',
  'Bagaimana cara menemukan rumus Uₙ = n²?',
  'Tolong periksa jawabanku',
];

// Putri & fokus materi mengikuti halaman yang sedang dibuka.
function contextFor(pathname) {
  const lesson = pathname.match(/^\/app\/lessons\/([\w-]+)/);
  if (lesson && LESSON_COMPANION[lesson[1]]) return { who: LESSON_COMPANION[lesson[1]], topic: lesson[1] };
  if (pathname.startsWith('/app/lab')) return { who: 'lumina', topic: 'math-lab' };
  if (pathname.startsWith('/app/training')) return { who: 'marina', topic: 'training' };
  if (pathname.startsWith('/app/games')) return { who: 'rosalind', topic: 'games' };
  return { who: 'seraphina', topic: null };
}

function greeting(who) {
  const c = COMPANIONS[who];
  return `Salam, Royal Adventurer! Aku **${c.name}**, ${c.role.toLowerCase()}. Tanyakan apa saja tentang **pola bilangan persegi** — aku akan membimbingmu langkah demi langkah. Mau mulai dari mana?`;
}

const storeKey = (uid, who) => `ra-tutor:${uid || 'tamu'}:${who}`;
function loadHistory(uid, who) {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(uid, who)) || '[]');
    return Array.isArray(raw) ? raw.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') : [];
  } catch {
    return [];
  }
}
function saveHistory(uid, who, msgs) {
  try {
    localStorage.setItem(storeKey(uid, who), JSON.stringify(msgs.slice(-MAX_STORED)));
  } catch {
    /* penyimpanan penuh/diblokir: riwayat tetap ada selama halaman terbuka */
  }
}

// Format ringan & aman (tanpa HTML mentah): paragraf, daftar, dan **tebal**.
function Inline({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-extrabold text-royal-deep">{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>);
}
function RichText({ text }) {
  const blocks = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^#+\s*/, '');
    if (!line) continue;
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const num = line.match(/^(\d+)[.)]\s+(.*)/);
    const kind = bullet ? 'ul' : num ? 'ol' : 'p';
    const content = bullet ? bullet[1] : num ? num[2] : line;
    const last = blocks[blocks.length - 1];
    if (kind !== 'p' && last?.kind === kind) last.items.push(content);
    else blocks.push({ kind, items: [content], start: num ? Number(num[1]) : 1 });
  }
  return (
    <div className="space-y-1.5">
      {blocks.map((b, i) => {
        if (b.kind === 'p') return <p key={i}><Inline text={b.items[0]} /></p>;
        const List = b.kind;
        return (
          <List key={i} start={b.kind === 'ol' ? b.start : undefined}
            className={`space-y-0.5 pl-5 ${b.kind === 'ol' ? 'list-decimal' : 'list-disc'}`}>
            {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
          </List>
        );
      })}
    </div>
  );
}

export default function TutorChat() {
  const { pathname } = useLocation();
  const { profile } = useAuth();
  const uid = profile?.id;
  const ctx = useMemo(() => contextFor(pathname), [pathname]);
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(ctx.who);
  const [messages, setMessages] = useState(() => loadHistory(uid, ctx.who));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState(null);
  const [keyVar, setKeyVar] = useState('API Key AI');
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // Saat panel tertutup, putri mengikuti halaman yang sedang dibuka.
  useEffect(() => { if (!open) setWho(ctx.who); }, [ctx.who, open]);
  useEffect(() => { setMessages(loadHistory(uid, who)); setError(''); }, [uid, who]);
  useEffect(() => {
    if (!open || configured !== null) return;
    api.tutor.status().then((s) => { setConfigured(!!s?.configured); if (s?.key_var) setKeyVar(s.key_var); }).catch(() => {});
  }, [open, configured]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, error, open]);
  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Final Quest adalah evaluasi mandiri: tutor disembunyikan di sana.
  if (pathname.startsWith('/app/final')) return null;

  const c = COMPANIONS[who];

  const ask = async (history) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.tutor.chat(history.map(({ role, content }) => ({ role, content })), who,
        who === ctx.who ? ctx.topic : null);
      const next = [...history, { role: 'assistant', content: res.reply }];
      setMessages(next);
      saveHistory(uid, who, next);
      setConfigured(true);
    } catch (e) {
      setError(e.message || 'Terjadi kesalahan. Coba lagi, ya.');
      if (e.status === 503) setConfigured(false);
    } finally {
      setLoading(false);
    }
  };

  const send = (text) => {
    const content = (text ?? input).trim().slice(0, 2000);
    if (!content || loading) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    saveHistory(uid, who, next);
    setInput('');
    ask(next);
  };

  const retry = () => {
    if (!loading && messages.at(-1)?.role === 'user') ask(messages);
  };

  const clear = () => {
    if (!window.confirm(`Hapus riwayat obrolan dengan ${c.name}?`)) return;
    setMessages([]);
    setError('');
    saveHistory(uid, who, []);
  };

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label={`Tanya ${c.name} (tutor AI)`}
          className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-royal-purple py-1.5 pl-1.5 pr-4 text-sm font-extrabold text-white shadow-soft ring-4 ring-royal-gold/50 transition hover:bg-royal-deep lg:bottom-6">
          <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-royal-cream">
            <Princess who={who} size={40} className="translate-y-1" />
          </span>
          <MessageCircleHeart size={18} className="animate-twinkle" />
          <span className="hidden sm:inline">Tanya Putri</span>
        </button>
      )}

      {open && (
        <section role="dialog" aria-label={`Obrolan dengan ${c.name}`}
          className="fixed inset-x-3 bottom-24 top-20 z-40 flex flex-col overflow-hidden rounded-3xl bg-royal-cream shadow-soft ring-2 ring-royal-lavender animate-pop sm:left-auto sm:w-[400px] lg:bottom-6 lg:top-auto lg:h-[600px] lg:max-h-[calc(100dvh-7rem)]">
          <header className="flex items-center gap-3 bg-gradient-to-r from-royal-purple to-royal-deep px-4 py-3 text-white">
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-royal-cream ring-2 ring-royal-gold">
              <Princess who={who} size={44} mood={loading ? 'think' : 'happy'} className="translate-y-1.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold">{c.name}</p>
              <p className="truncate text-xs text-white/80">{loading ? 'sedang berpikir...' : 'Tutor Pola Bilangan Persegi'}</p>
            </div>
            <button onClick={clear} disabled={!messages.length || loading} className="rounded-full p-2 hover:bg-white/15 disabled:opacity-40" aria-label="Hapus riwayat obrolan" title="Hapus riwayat">
              <Trash2 size={17} />
            </button>
            <button onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-white/15" aria-label="Tutup obrolan">
              <X size={19} />
            </button>
          </header>

          <div className="flex gap-1.5 border-b border-royal-lavender/70 bg-white/70 px-3 py-2" role="tablist" aria-label="Pilih putri pendamping">
            {Object.entries(COMPANIONS).map(([id, comp]) => (
              <button key={id} role="tab" aria-selected={id === who} disabled={loading} onClick={() => setWho(id)} title={comp.name}
                className={`grid h-9 w-9 place-items-center overflow-hidden rounded-full transition ${id === who ? 'bg-royal-lavender ring-2 ring-royal-purple' : 'bg-royal-cream hover:bg-royal-lavender/50'}`}>
                <Princess who={id} size={32} className="translate-y-1" />
              </button>
            ))}
            <span className="ml-auto self-center text-[11px] font-bold text-royal-plum/55">Pilih putri</span>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
            {configured === false && (
              <div className="rounded-2xl bg-royal-gold/30 p-3 text-xs font-semibold leading-relaxed">
                ⚙️ Tutor AI belum dikonfigurasi di server. Guru/admin perlu mengisi <b>{keyVar}</b> di environment backend.
              </div>
            )}
            <Bubble who={who}><RichText text={greeting(who)} /></Bubble>
            {messages.map((m, i) => m.role === 'user'
              ? <div key={i} className="ml-10 animate-fadeup rounded-3xl rounded-br-md bg-royal-purple px-4 py-2.5 text-[15px] text-white whitespace-pre-wrap break-words">{m.content}</div>
              : <Bubble key={i} who={who}><RichText text={m.content} /></Bubble>)}
            {loading && (
              <Bubble who={who} mood="think">
                <span className="inline-flex items-center gap-1.5" aria-label="Sang putri sedang berpikir">
                  {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-twinkle rounded-full bg-royal-purple" style={{ animationDelay: `${d * 0.3}s`, animationDuration: '1s' }} />)}
                  <span className="ml-1 text-xs text-royal-plum/60">membuka buku sihir...</span>
                </span>
              </Bubble>
            )}
            {error && !loading && (
              <div className="animate-fadeup rounded-2xl bg-royal-rose p-3 text-sm ring-1 ring-royal-pink" role="alert">
                <p>{error}</p>
                {messages.at(-1)?.role === 'user' && (
                  <button onClick={retry} className="btn-soft mt-2 !min-h-[36px] !py-1.5 text-xs"><RotateCcw size={14} />Coba kirim lagi</button>
                )}
              </div>
            )}
            {!messages.length && !loading && (
              <div className="flex flex-wrap gap-2 pl-1">
                {QUICK.map((q) => <button key={q} onClick={() => send(q)} className="chip hover:bg-royal-lavender">{q}</button>)}
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-royal-lavender/70 bg-white px-3 py-3">
            <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Tulis pertanyaan atau jawabanmu..." aria-label="Pesan untuk putri"
              className="field max-h-28 min-h-[44px] flex-1 resize-none !rounded-2xl !py-2.5 !text-[15px]" />
            <button type="submit" disabled={!input.trim() || loading} className="btn-primary !min-h-[44px] !px-3.5" aria-label="Kirim">
              <Send size={18} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function Bubble({ who, mood = 'happy', children }) {
  return (
    <div className="flex items-end gap-2 animate-fadeup">
      <Princess who={who} size={30} mood={mood} className="shrink-0" />
      <div className="mr-6 rounded-3xl rounded-bl-md bg-white px-4 py-2.5 text-[15px] leading-relaxed ring-1 ring-royal-lavender">{children}</div>
    </div>
  );
}
