import { useEffect, useRef, useState } from 'react';

/** Hitung mundur (detik) sampai expiresAt; onExpire dipanggil sekali saat habis. */
export default function useCountdown(expiresAt, onExpire) {
  const [left, setLeft] = useState(null);
  const fired = useRef(false);
  const cb = useRef(onExpire);
  cb.current = onExpire;
  useEffect(() => {
    fired.current = false;
    if (!expiresAt) { setLeft(null); return undefined; }
    const tick = () => {
      const s = Math.max(0, Math.round((new Date(expiresAt) - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) { fired.current = true; cb.current(); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return left;
}
