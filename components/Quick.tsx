'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, CircleCheck, Flag, Leaf, Repeat, Wallet } from 'lucide-react';
import { near } from '@/lib/dates';
import { eur } from '@/lib/logic';
import { parse, type Parsed } from '@/lib/parse';
import { newId } from '@/lib/store';
import { useApp } from './ui';

export function Preview({ p, t }: { p: Parsed; t: string }) {
  if (p.kind === 'move') return <><span className="tag"><Wallet size={15} /> {p.type === 'in' ? 'Ingreso' : 'Gasto'}</span><b>{p.concept}</b><span>{eur(p.cents)}</span><span>{p.category}</span><span>{near(p.date, t)}</span></>;
  if (p.kind === 'habit') return <><span className="tag"><Leaf size={15} /> Hábito</span><b>{p.name}</b><span>{p.goal === 7 ? 'Todos los días' : `${p.goal} días por semana`}</span></>;
  return <><span className="tag"><CircleCheck size={15} /> Tarea</span><b>{p.title}</b><span>{p.due ? near(p.due, t) : 'Sin fecha'}</span>{p.time && <span>{p.time}</span>}{p.repeat && <span><Repeat size={14} /> {{ day: 'Cada día', week: 'Cada semana', month: 'Cada mes' }[p.repeat]}</span>}{p.prio && <span><Flag size={14} /> Importante</span>}</>;
}

/** Una sola caja para apuntarlo todo. Enseña lo que ha entendido antes de guardarlo. */
export function Quick({ keys }: { keys: boolean }) {
  const { store, t, toast } = useApp(), [text, setText] = useState(''), ref = useRef<HTMLInputElement>(null), p = parse(text, t);
  useEffect(() => {
    if (!keys) return;
    const f = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.matches('input,textarea,select') || e.target.isContentEditable);
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { if (document.querySelector('dialog[open]')) return; e.preventDefault(); ref.current?.focus(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [keys]);
  function add() {
    if (!p) return;
    const id = newId(), at = Date.now();
    if (p.kind === 'task') { const { kind: _, ...x } = p; store.put('task', { ...x, id, at, notes: '', done: '' }); }
    else if (p.kind === 'move') { const { kind: _, ...x } = p; store.put('move', { ...x, id, at, fixed: '' }); }
    else store.put('habit', { id, at, name: p.name.slice(0, 80), goal: p.goal, icon: 'brillo', color: 'verde', archived: false });
    toast({ task: 'Tarea apuntada', move: 'Movimiento apuntado', habit: 'Hábito creado' }[p.kind], () => store.del(p.kind, id));
    setText('');
  }
  return (
    <form className="quick" onSubmit={e => { e.preventDefault(); add(); }}>
      <input ref={ref} value={text} onChange={e => setText(e.target.value)} maxLength={120} placeholder="Apunta algo: «café 2,50» o «dentista el viernes a las 17»" aria-label="Apuntar una tarea, un gasto o un hábito" autoComplete="off" onKeyDown={e => { if (e.key === 'Escape') { setText(''); e.currentTarget.blur(); } }} />
      <button className="send" disabled={!p} aria-label="Apuntar"><ArrowUp size={20} strokeWidth={2.6} /></button>
      {p && <p className="understood" aria-live="polite"><Preview p={p} t={t} /></p>}
    </form>
  );
}
