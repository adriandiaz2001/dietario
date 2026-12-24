'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, CircleCheck, Flag, Leaf, ListTodo, Repeat, Wallet } from 'lucide-react';
import { near } from '@/lib/dates';
import { eur, sameName } from '@/lib/logic';
import { parse, type Parsed } from '@/lib/parse';
import { newId } from '@/lib/store';
import { step } from './Lists';
import { useApp } from './ui';
import { Voice } from './Voice';

export function Preview({ p, t }: { p: Parsed; t: string }) {
  if (p.kind === 'move') return <><span className="tag"><Wallet size={15} /> {p.type === 'in' ? 'Ingreso' : 'Gasto'}</span><b>{p.concept}</b><span>{eur(p.cents)}</span><span>{p.category}</span><span>{near(p.date, t)}</span></>;
  if (p.kind === 'habit') return <><span className="tag"><Leaf size={15} /> Hábito</span><b>{p.name}</b><span>{p.goal === 7 ? 'Todos los días' : `${p.goal} días por semana`}</span></>;
  if (p.kind === 'list') return <><span className="tag"><ListTodo size={15} /> Lista</span><b>{p.name}</b><span>{p.items.join(', ')}</span></>;
  return <><span className="tag"><CircleCheck size={15} /> Tarea</span><b>{p.title}</b><span>{p.due ? near(p.due, t) : 'Sin fecha'}</span>{p.time && <span>{p.time}</span>}{p.repeat && <span><Repeat size={14} /> {{ day: 'Cada día', week: 'Cada semana', month: 'Cada mes' }[p.repeat]}</span>}{p.prio && <span><Flag size={14} /> Importante</span>}</>;
}

/** Una sola caja para apuntarlo todo. Enseña lo que ha entendido antes de guardarlo. */
export function Quick({ keys }: { keys: boolean }) {
  const { store, t, toast } = useApp(), [text, setText] = useState(''), ref = useRef<HTMLInputElement>(null), [ear, setEar] = useState(false), p = parse(text, t);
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
    if (p.kind === 'list') {
      const old = store.get().data.list.find(l => sameName(l.name, p.name)), base = old ?? { id, name: p.name.slice(0, 60), icon: 'lista', color: 'verde', items: [], at };
      // Lo que ya estaba se desmarca en vez de repetirse.
      const kept = base.items.map(i => (p.items.some(n => sameName(n, i.text)) ? { ...i, done: false } : i)), fresh = p.items.filter(n => !base.items.some(i => sameName(i.text, n))).map(step);
      store.put('list', { ...base, items: [...kept, ...fresh].slice(0, 200) });
      toast(`Añadido a «${base.name}»`, () => (old ? store.put('list', old) : store.del('list', id)));
      return setText('');
    }
    if (p.kind === 'task') { const { kind: _, ...x } = p; store.put('task', { ...x, id, at, notes: '', done: '', steps: [] }); }
    else if (p.kind === 'move') { const { kind: _, ...x } = p; store.put('move', { ...x, id, at, fixed: '' }); }
    else store.put('habit', { id, at, name: p.name.slice(0, 80), goal: p.goal, icon: 'brillo', color: 'verde', archived: false });
    toast({ task: 'Tarea apuntada', move: 'Movimiento apuntado', habit: 'Hábito creado' }[p.kind], () => store.del(p.kind, id));
    setText('');
  }
  return (
    <form className="quick" onSubmit={e => { e.preventDefault(); add(); }}>
      <input ref={ref} value={text} onChange={e => setText(e.target.value)} maxLength={200} placeholder="Apunta algo: «café 2,50» o «dentista el viernes a las 17»" aria-label="Apuntar una tarea, un gasto, un hábito o algo en una lista" autoComplete="off" onKeyDown={e => { if (e.key === 'Escape') { setText(''); e.currentTarget.blur(); } }} />
      <Voice onText={setText} onListen={v => { setEar(v); if (!v) ref.current?.focus(); }} />
      <button className="send" disabled={!p} aria-label="Apuntar"><ArrowUp size={20} strokeWidth={2.6} /></button>
      {(p || ear) && <p className="understood" aria-live="polite">{p ? <Preview p={p} t={t} /> : 'Te escucho. Di, por ejemplo, «café dos cincuenta».'}</p>}
    </form>
  );
}
