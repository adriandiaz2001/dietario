'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useApp } from './ui';

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognizer = { lang: string; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
const ERRORS: Record<string, string> = { 'not-allowed': 'El micrófono está bloqueado. Dale permiso en el navegador.', 'service-not-allowed': 'Este navegador no deja dictar aquí. Usa el micrófono del teclado.', 'no-speech': 'No te he oído. Prueba otra vez.', 'audio-capture': 'No encuentro ningún micrófono.', network: 'Para dictar hace falta conexión.' };

/** Dicta en la caja. No guarda nada por su cuenta: primero se ve lo entendido. */
export function Voice({ onText, onListen }: { onText: (s: string) => void; onListen: (on: boolean) => void }) {
  const { toast } = useApp(), [make, setMake] = useState<(new () => Recognizer) | null>(null), [on, setOn] = useState(false), rec = useRef<Recognizer | null>(null);
  useEffect(() => {
    const w = window as unknown as Record<string, new () => Recognizer>, R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (R) setMake(() => R);
    return () => { const r = rec.current; if (r) { r.onend = r.onresult = r.onerror = null; r.abort(); } };
  }, []);
  if (!make) return null;
  const set = (v: boolean) => { setOn(v); onListen(v); };
  function toggle() {
    if (on) return rec.current?.stop();
    const r = rec.current = new make!();
    r.lang = 'es-ES'; r.interimResults = true;
    r.onresult = e => onText(Array.from(e.results, x => x[0].transcript).join('').trim().replace(/[.。]$/, '').slice(0, 200));
    r.onerror = e => { if (e.error !== 'aborted') toast(ERRORS[e.error] ?? 'No se ha podido dictar. Usa el micrófono del teclado.'); };
    r.onend = () => set(false);
    try { r.start(); set(true); } catch { toast('No se ha podido abrir el micrófono.'); }
  }
  return <button type="button" className={'mic' + (on ? ' on' : '')} aria-label={on ? 'Dejar de dictar' : 'Dictar'} aria-pressed={on} title="Dictar" onClick={toggle}>{on ? <Square size={16} fill="currentColor" /> : <Mic size={20} />}</button>;
}
