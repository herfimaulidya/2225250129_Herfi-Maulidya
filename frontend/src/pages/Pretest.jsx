import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, ClipboardCheck, Flag, Loader2, Play, Sparkles, Timer } from 'lucide-react';
import useActivitySession from '../hooks/useActivitySession';
import useCountdown from '../hooks/useCountdown';
import QuestionInput from '../components/quiz/QuestionInput';
import CompanionBubble from '../components/companion/CompanionBubble';
import { SectionTitle } from '../components/ui/Bits';
import Spinner, { ErrorNote } from '../components/ui/Spinner';

const PETUNJUK = [
  'Pretest terdiri atas 10 soal pilihan ganda.',
  'Setiap soal memiliki empat pilihan jawaban (A, B, C, dan D).',
  'Pilih satu jawaban yang menurutmu paling tepat.',
  'Kerjakan secara mandiri tanpa membuka materi pembelajaran.',
  'Waktu pengerjaan: 15 menit.',
  'Periksa kembali jawaban sebelum menekan tombol Selesai.',
];

export default function Pretest() {
  const { pretest, refreshPretest } = useOutletContext();
  const navigate = useNavigate();
  const ctl = useActivitySession();
  const [values, setValues] = useState({});
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [deadline, setDeadline] = useState(null);
  const [resuming, setResuming] = useState(pretest.status === 'active');

  // Sesi yang belum selesai dilanjutkan server: jawaban tetap ada, waktu tidak diulang.
  const begin = async () => {
    const s = await ctl.start('pretest', 'pretest');
    setResuming(false);
    if (!s) return;
    setValues(Object.fromEntries(Object.entries(s.responses || {}).map(([k, r]) => [k, r.answer])));
    setDeadline(new Date(Date.now() + s.seconds_left * 1000).toISOString());
  };

  useEffect(() => {
    if (pretest.status === 'active') begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = useCountdown(ctl.result ? null : deadline, () => ctl.finish());

  // ---------- PENUTUP ----------
  if (ctl.result) {
    return (
      <div className="mx-auto max-w-2xl">
        <section className="panel space-y-4 text-center">
          <Sparkles className="mx-auto text-royal-gold" size={44} />
          <h1 className="text-2xl">Terima kasih telah menyelesaikan Pretest Royal Adventure!</h1>
          <p>Hasil pretest akan digunakan untuk mengetahui kemampuan awalmu sebelum memulai perjalanan belajar di Enchanted Kingdom.</p>
          <p className="font-display text-xl text-royal-purple">Good luck, Adventurer!</p>
          <button className="btn-primary w-full text-base" onClick={async () => { await refreshPretest(); navigate('/app', { replace: true }); }}>
            <Sparkles size={18} /> Mulai Petualangan
          </button>
        </section>
      </div>
    );
  }

  if (!pretest.required || pretest.status === 'done') return <Navigate to="/app" replace />;
  if (resuming) return <Spinner label="Melanjutkan pretest..." />;

  // ---------- PETUNJUK ----------
  if (!ctl.session) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <SectionTitle eyebrow="Pretest" title="Mengenal Pola Bilangan Persegi" icon={ClipboardCheck}>
          Pretest ini digunakan untuk mengetahui pemahaman awal siswa mengenai pola bilangan dan bilangan persegi.
        </SectionTitle>
        <section className="panel space-y-4">
          <CompanionBubble who="seraphina">Sebelum petualangan dimulai, yuk kerjakan pretest dulu!</CompanionBubble>
          <h2 className="text-lg">Petunjuk Pengerjaan</h2>
          <ol className="list-decimal space-y-2 pl-6">{PETUNJUK.map((p) => <li key={p}>{p}</li>)}</ol>
          <p className="rounded-2xl bg-royal-gold/25 p-3 text-sm font-bold">
            Pretest hanya bisa dikerjakan satu kali. Waktu tetap berjalan walaupun halaman ditutup, dan jawaban terkirim otomatis saat waktu habis.
          </p>
          <ErrorNote>{ctl.error}</ErrorNote>
          <button className="btn-primary w-full text-base" onClick={begin} disabled={ctl.busy}>
            {ctl.busy ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />} Mulai Pretest
          </button>
        </section>
      </div>
    );
  }

  // ---------- MENGERJAKAN ----------
  const { items } = ctl.session;
  const item = items[index];
  const answered = Object.keys(values).length;
  const expired = left === 0;
  const locked = ctl.busy || expired;

  // Setiap pilihan langsung disimpan, jadi tidak hilang saat waktu habis atau halaman dimuat ulang.
  const choose = async (v) => {
    if (v === values[index]) return;
    if (await ctl.answer(index, v)) setValues((s) => ({ ...s, [index]: v }));
  };
  const go = (i) => { ctl.setError(null); setReviewing(false); setIndex(i); };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="sticky top-[60px] z-20 flex items-center justify-between gap-2 rounded-2xl bg-white/95 px-4 py-2 shadow-soft">
        <span className="text-sm font-extrabold">Terjawab {answered}/{items.length}</span>
        {left !== null && (
          <span className={`math flex items-center gap-1 rounded-full px-3 py-1 ${left < 60 ? 'bg-royal-rose text-royal-coral' : 'bg-royal-lavender/60'}`}>
            <Timer size={16} /> {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
          </span>
        )}
      </div>

      <nav aria-label="Navigasi nomor soal" className="flex flex-wrap gap-2">
        {items.map((_, i) => (
          <button key={i} onClick={() => go(i)} disabled={locked} aria-current={i === index && !reviewing ? 'true' : undefined}
            className={`math h-10 w-10 rounded-xl text-sm transition ${i === index && !reviewing ? 'bg-royal-purple text-white' : values[i] ? 'bg-royal-gold/60' : 'bg-white ring-1 ring-royal-lavender'}`}>{i + 1}</button>
        ))}
      </nav>

      {expired || reviewing ? (
        <section className="panel space-y-4">
          <h2 className="text-lg">{expired ? 'Waktu habis' : 'Periksa kembali jawabanmu'}</h2>
          {expired ? <p>{ctl.busy ? 'Jawabanmu sedang dikirim...' : 'Tekan Selesai untuk mengirim jawabanmu.'}</p> : (
            <ol className="space-y-2">
              {items.map((it, i) => {
                const n = it.data.options.findIndex((o) => o.id === values[i]);
                return (
                  <li key={it.qid}>
                    <button onClick={() => go(i)} disabled={locked} className="flex w-full items-start gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-royal-lavender hover:ring-royal-purple">
                      <span className="math grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-royal-lavender">{i + 1}</span>
                      <span className="flex-1 text-sm"><span className="line-clamp-1 font-bold">{it.prompt}</span>
                        {n >= 0 ? <span className="text-royal-purple">Jawabanmu: {'ABCD'[n]}. {it.data.options[n].label}</span>
                          : <span className="flex items-center gap-1 font-bold text-royal-coral"><AlertTriangle size={14} /> Belum dijawab</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {!expired && answered < items.length && <p className="rounded-xl bg-royal-gold/25 p-3 text-sm font-bold">Masih ada {items.length - answered} soal yang belum dijawab.</p>}
          <ErrorNote>{ctl.error}</ErrorNote>
          <button className="btn-gold w-full text-base" disabled={ctl.busy}
            onClick={() => { if (expired || window.confirm('Selesaikan pretest sekarang? Setelah dikirim, jawaban tidak bisa diubah.')) ctl.finish(); }}>
            {ctl.busy ? <Loader2 className="animate-spin" size={18} /> : <Flag size={18} />} Selesai
          </button>
        </section>
      ) : (
        <section className="panel space-y-5">
          <p className="eyebrow">Soal {index + 1} dari {items.length}</p>
          <h2 className="whitespace-pre-line text-lg font-extrabold">{item.prompt}</h2>
          <QuestionInput item={item} value={values[index] ?? null} disabled={locked} onChange={choose} />
          <ErrorNote>{ctl.error}</ErrorNote>
          <div className="flex justify-between gap-2 border-t border-royal-lavender/60 pt-4">
            <button className="btn-soft" disabled={index === 0 || locked} onClick={() => go(index - 1)}><ArrowLeft size={16} /> Sebelumnya</button>
            {index < items.length - 1
              ? <button className="btn-primary" disabled={locked} onClick={() => go(index + 1)}>Berikutnya <ArrowRight size={16} /></button>
              : <button className="btn-gold" disabled={locked} onClick={() => { ctl.setError(null); setReviewing(true); }}>Periksa Jawaban <ClipboardCheck size={16} /></button>}
          </div>
        </section>
      )}
    </div>
  );
}
