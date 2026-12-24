'use client';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Apple, House, ListTodo, Luggage, ShoppingCart, BedDouble, BookOpen, Brush, Check, Droplets, Dumbbell, Flower2, Footprints, Heart, Languages, Leaf, Moon, Music, PenLine, Sparkles, Sun, Utensils, X, type LucideIcon,
} from 'lucide-react';
import type { Snap, Store } from '@/lib/store';
import type { Kind } from '@/lib/schema';
import type { When } from './Ritual';

export const ICONS: Record<string, LucideIcon> = {
  libro: BookOpen, zapatilla: Footprints, pesa: Dumbbell, agua: Droplets, cama: BedDouble, luna: Moon, sol: Sun, cubiertos: Utensils,
  manzana: Apple, hoja: Leaf, flor: Flower2, corazon: Heart, lapiz: PenLine, musica: Music, pincel: Brush, idiomas: Languages, brillo: Sparkles, lista: ListTodo, carrito: ShoppingCart, maleta: Luggage, casa: House,
};
export const COLORS = ['rojo', 'naranja', 'amarillo', 'verde', 'turquesa', 'azul', 'violeta', 'rosa'];
export const Icon = ({ name, size = 20 }: { name: string; size?: number }) => { const I = ICONS[name] ?? Sparkles; return <I size={size} aria-hidden />; };

export type View = 'hoy' | 'tareas' | 'habitos' | 'dinero' | 'resumen' | 'ajustes';
export type FormKind = Exclude<Kind, 'day' | 'settings'>;
export type Ctx = {
  store: Store; s: Snap; t: string; user: { id: string; name: string; email: string } | null;
  toast: (text: string, undo?: () => void) => void;
  edit: (kind: FormKind, item?: { id: string } | null, defaults?: object) => void;
  embedded: boolean; ritual: (w: When) => void;
  go: (v: View) => void; focus: (task?: string) => void; party: () => void;
};
export const Context = createContext<Ctx>(null!);
export const useApp = () => useContext(Context);

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-in">
        <header><h2>{title}</h2><button type="button" className="ico" onClick={onClose} aria-label="Cerrar"><X size={20} /></button></header>
        {children}
      </div>
    </dialog>
  );
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

export function Choice({ name, label, value, options }: { name: string; label: string; value: string; options: [string, ReactNode, string?][] }) {
  return (
    <fieldset className="choice"><legend>{label}</legend><div>
      {options.map(([v, node, alt]) => <label key={v} title={alt}><input type="radio" name={name} value={v} defaultChecked={v === value} aria-label={alt} /><span>{node}</span></label>)}
    </div></fieldset>
  );
}
export const ColorChoice = ({ value, label = 'Color' }: { value: string; label?: string }) =>
  <Choice name="color" label={label} value={value} options={COLORS.map(c => [c, <i key={c} className="dot" data-c={c} />, c])} />;

export function Tick({ on, onClick, label, color }: { on: boolean; onClick: () => void; label: string; color?: string }) {
  return <button type="button" className="tick" role="checkbox" aria-checked={on} aria-label={label} data-c={color} onClick={onClick}><i><Check size={15} strokeWidth={3.5} /></i></button>;
}

export function Ring({ value, size = 56, width = 5, children }: { value: number; size?: number; width?: number; children?: ReactNode }) {
  const r = (size - width) / 2, c = 2 * Math.PI * r;
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden><circle cx={size / 2} cy={size / 2} r={r} strokeWidth={width} /><circle className="on" cx={size / 2} cy={size / 2} r={r} strokeWidth={width} strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))} strokeLinecap="round" /></svg>
      <span>{children}</span>
    </span>
  );
}

export const Bar = ({ value, color, over }: { value: number; color?: string; over?: boolean }) => (
  <span className={'bar' + (over ? ' over' : '')} data-c={color}><i style={{ width: `${Math.min(100, Math.max(value > 0 ? 2 : 0, value * 100))}%` }} /></span>
);

/** Carita dibujada: solo cambia la boca. */
export function Face({ mood, size = 34 }: { mood: number; size?: number }) {
  const mouth = ['', 'M11 24q6-7 12 0', 'M11 23q6-3.5 12 0', 'M11 22h12', 'M11 20.5q6 5 12 0', 'M10 19q7 10 14 0z'][mood];
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden className="face" data-m={mood}>
      <circle cx="17" cy="17" r="16" className="bg" /><circle cx="12" cy="13.5" r="1.9" /><circle cx="22" cy="13.5" r="1.9" />
      <path d={mouth} fill={mood === 5 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null), [w, set] = useState(0);
  useLayoutEffect(() => { const e = ref.current!; const ro = new ResizeObserver(() => set(e.clientWidth)); ro.observe(e); set(e.clientWidth); return () => ro.disconnect(); }, []);
  return [ref, w] as const;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p>{title}</p>{children}</div>;
}
export const vars = (v: Record<string, string | number>) => v as CSSProperties;
