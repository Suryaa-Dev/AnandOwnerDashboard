import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';

const KEY = 'owner_unlocked_until';
const DAYS = 30;

export const OWNER_PIN = (import.meta.env.VITE_OWNER_PIN || '').trim();
export const isUnlocked = () => {
  if (!OWNER_PIN) return true;
  try { return Number(localStorage.getItem(KEY) || 0) > Date.now(); } catch { return false; }
};
export const lockNow = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

// A simple "keep casual eyes out" PIN. It is NOT strong security (see README): the PIN ships inside the app.
export default function PinGate({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [fails, setFails] = useState(0);
  const [until, setUntil] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!until) return undefined;
    const id = setInterval(() => { tick(n => n + 1); if (Date.now() >= until) setUntil(0); }, 500);
    return () => clearInterval(id);
  }, [until]);

  const waiting = until > Date.now();

  const submit = (value) => {
    if (waiting) return;
    if (value === OWNER_PIN) {
      try { localStorage.setItem(KEY, String(Date.now() + DAYS * 86400000)); } catch { /* ignore */ }
      onUnlock();
      return;
    }
    const n = fails + 1;
    setFails(n);
    setPin('');
    if (n % 5 === 0) setUntil(Date.now() + 30000); // 5 wrong tries -> 30 s pause
  };

  const press = (d) => {
    if (waiting) return;
    const next = (pin + d).slice(0, 8);
    setPin(next);
    if (next.length === OWNER_PIN.length) submit(next);
  };

  return (
    <div className="min-h-screen bg-orange-500 flex flex-col items-center justify-center px-6 text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mb-4"><Lock size={30} /></div>
      <h1 className="text-xl font-bold">Owner Dashboard</h1>
      <p className="text-sm text-white/80 mt-1 mb-6">Enter your PIN</p>

      <div className="flex gap-3 mb-2 h-4">
        {Array.from({ length: OWNER_PIN.length }).map((_, i) => (
          <span key={i} className={`w-3.5 h-3.5 rounded-full border-2 border-white ${i < pin.length ? 'bg-white' : ''}`} />
        ))}
      </div>
      <p className="h-5 text-xs text-white/90 mb-4">
        {waiting ? `Too many tries. Wait ${Math.ceil((until - Date.now()) / 1000)}s` : fails > 0 ? 'Wrong PIN' : ''}
      </p>

      <div className="grid grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) => (
          k === '' ? <span key={i} /> : (
            <button
              key={i}
              onClick={() => (k === '⌫' ? setPin(p => p.slice(0, -1)) : press(k))}
              className="w-20 h-20 rounded-full bg-white/20 text-2xl font-semibold active:bg-white/40"
            >
              {k}
            </button>
          )
        ))}
      </div>
    </div>
  );
}
