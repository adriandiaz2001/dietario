'use client';
import { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, X } from 'lucide-react';
import { blankDay } from '@/lib/store';
import { useApp } from './ui';

export type Clock = { task: string; min: number; left: number; end: number | null };
const KEY = 'dietario-reloj';
export const loadClock = (): Clock | null => { try { const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Clock | null; return c && c.min > 0 ? c : null; } catch { return null; } };
export const saveClock = (c: Clock | null) => { try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } };
const show = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function chime() {
  try {
    const a = new AudioContext();
    [523.25, 659.25, 783.99].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.18, at + 0.02); g.gain.exponentialRampToValueAtTime(0.001, at + 1.1); o.connect(g).connect(a.destination); o.start(at); o.stop(at + 1.2); });
    setTimeout(() => void a.close(), 2500);
  } catch { /* sin audio */ }
}

export function Focus({ clock, onChange, persist }: { clock: Clock; onChange: (c: Clock | null) => void; persist: boolean }) {
  const { store, t, s, party, toast } = useApp(), ref = useRef<HTMLDialogElement>(null), ended = useRef(false);
  const [, tick] = useState(0), left = clock.end ? Math.max(0, Math.ceil((clock.end - Date.now()) / 1000)) : clock.left, total = clock.min * 60, fresh = !clock.end && clock.left === total;
  const set = (c: Clock | null) => { if (persist) saveClock(c); onChange(c); };
  const log = (sec: number) => { const m = Math.round(sec / 60); if (m > 0) store.day(t, { focus: Math.min(1440, (store.get().data.day.find(d => d.id === t) ?? blankDay(t)).focus + m) }); return m; };
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  useEffect(() => { if (!clock.end) return; const id = setInterval(() => tick(n => n + 1), 250); return () => clearInterval(id); }, [clock.end]);
  useEffect(() => {
    if (!clock.end || left > 0 || ended.current) return;
    ended.current = true; log(total); if (s.settings.sound) chime(); party(); toast(`Bien hecho: ${clock.min} minutos de concentración`); set(null);
  });
  useEffect(() => { if (!clock.end || !persist) return; const old = document.title; document.title = `${show(left)} · Dietario`; return () => { document.title = old; }; }, [left, clock.end, persist]);
  function close() { const m = fresh ? 0 : log(total - left); if (m) toast(`Apuntados ${m} min de concentración`); set(null); }
  const resize = (n: number) => { const min = Math.max(5, Math.min(120, clock.min + n)); set({ ...clock, min, left: min * 60 }); };
  const R = 140, C = 2 * Math.PI * R;
  return (
    <dialog ref={ref} className="focus" aria-label="Concentración" onCancel={e => { e.preventDefault(); close(); }}>
      <button className="ico" onClick={close} aria-label={fresh ? 'Cerrar' : 'Terminar'}><X size={24} /></button>
      <h2>{clock.task || 'Solo una cosa a la vez'}</h2>
      <div className="dial"><svg viewBox="0 0 300 300" aria-hidden><circle cx="150" cy="150" r={R} /><circle className="on" cx="150" cy="150" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - left / total)} /></svg><b role="timer">{show(left)}</b></div>
      {fresh && <div className="mins"><button className="ico" onClick={() => resize(-5)} aria-label="Cinco minutos menos"><Minus size={22} /></button><span>{clock.min} minutos</span><button className="ico" onClick={() => resize(5)} aria-label="Cinco minutos más"><Plus size={22} /></button></div>}
      <div className="fbtn"><button className="btn light" onClick={() => set(clock.end ? { ...clock, end: null, left } : { ...clock, end: Date.now() + left * 1000 })}>{clock.end ? <><Pause size={20} /> Pausar</> : <><Play size={20} /> {fresh ? 'Empezar' : 'Seguir'}</>}</button>{!fresh && <button className="btn line" onClick={close}>Terminar ya</button>}</div>
    </dialog>
  );
}
