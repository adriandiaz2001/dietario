'use client';
import { useState } from 'react';
import { ListChecks, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import type { List } from '@/lib/logic';
import { newId } from '@/lib/store';
import { Empty, Icon, Tick, useApp } from './ui';

const TEMPLATES: [string, string, string, string[]][] = [
  ['Compra', 'carrito', 'verde', ['Leche', 'Pan', 'Huevos', 'Fruta', 'Verdura', 'Yogures']],
  ['Maleta', 'maleta', 'azul', ['DNI o pasaporte', 'Cargador', 'Cepillo de dientes', 'Ropa interior', 'Calcetines', 'Medicinas', 'Auriculares', 'Llaves']],
  ['Limpieza', 'casa', 'turquesa', ['Baño', 'Cocina', 'Aspirar', 'Fregar el suelo', 'Cambiar sábanas', 'Sacar el reciclaje']],
];
export const step = (text: string) => ({ id: newId(), text: text.trim().slice(0, 200), done: false });

export function Lists() {
  const { s: { data }, store, edit, toast } = useApp(), lists = [...data.list].sort((a, b) => a.at - b.at);
  const make = ([name, icon, color, items]: typeof TEMPLATES[0]) => { const id = newId(); store.put('list', { id, name, icon, color, items: items.map(step), at: Date.now() }); toast('Lista creada', () => store.del('list', id)); };
  return <>
    {lists.length > 0 && <div className="board">{lists.map(l => <Card key={l.id} l={l} />)}</div>}
    <Empty title={lists.length ? 'Empieza otra a partir de un modelo:' : 'Para la compra, la maleta o lo que repitas. Se usan, se desmarcan y vuelven a servir.'}>
      <div className="chips">{TEMPLATES.map(x => <button key={x[0]} className="chip" data-c={x[2]} onClick={() => make(x)}><Icon name={x[1]} size={18} /> {x[0]}</button>)}<button className="chip" onClick={() => edit('list')}><Plus size={18} /> En blanco</button></div>
    </Empty>
  </>;
}

function Card({ l }: { l: List }) {
  const { store, edit, toast } = useApp(), [text, setText] = useState(''), done = l.items.filter(i => i.done).length;
  const set = (items: List['items']) => store.put('list', { ...l, items });
  const back = () => store.put('list', l);
  function add() {
    // Pegar o escribir varias cosas separadas por comas las añade todas.
    const more = text.split(/[,\n]/).map(s => s.trim()).filter(Boolean).map(step);
    if (!more.length) return;
    if (l.items.length + more.length > 200) return toast('Una lista admite 200 cosas.');
    set([...l.items, ...more]); setText('');
  }
  return (
    <section className="card list" data-c={l.color}>
      <header><span className="badge"><Icon name={l.icon} size={22} /></span><h2>{l.name}</h2><span className="count">{done} de {l.items.length}</span><button className="ico" onClick={() => edit('list', l)} aria-label={`Editar ${l.name}`}><Pencil size={18} /></button></header>
      <ul className="steps">{[...l.items].sort((a, b) => +a.done - +b.done).map(i => <li key={i.id} className={i.done ? 'done' : ''}>
        <Tick on={i.done} label={i.text} onClick={() => set(l.items.map(x => (x.id === i.id ? { ...x, done: !x.done } : x)))} /><span>{i.text}</span>
        <button className="ico" aria-label={`Quitar ${i.text}`} onClick={() => { set(l.items.filter(x => x.id !== i.id)); toast('Quitado', back); }}><X size={16} /></button></li>)}</ul>
      <form className="addstep" onSubmit={e => { e.preventDefault(); add(); }}><Plus size={18} aria-hidden /><input value={text} onChange={e => setText(e.target.value)} maxLength={400} placeholder="Añadir" aria-label={`Añadir a ${l.name}`} enterKeyHint="done" /></form>
      {done > 0 && <footer><button className="link" onClick={() => { set(l.items.map(i => ({ ...i, done: false }))); toast('Lista a cero', back); }}><RotateCcw size={16} /> Volver a empezar</button><button className="link" onClick={() => { set(l.items.filter(i => !i.done)); toast('Quitadas las marcadas', back); }}>Quitar las marcadas</button></footer>}
    </section>
  );
}

type Step = List['items'][0];
/** Pasos de una tarea, dentro de su formulario. */
export function Steps({ value, onChange }: { value: Step[]; onChange: (s: Step[]) => void }) {
  const [text, setText] = useState('');
  const add = () => { if (text.trim() && value.length < 200) { onChange([...value, step(text)]); setText(''); } };
  return (
    <div className="field"><span><ListChecks size={17} /> Pasos</span>
      {value.length > 0 && <ul className="steps">{value.map(i => <li key={i.id} className={i.done ? 'done' : ''}><Tick on={i.done} label={i.text} onClick={() => onChange(value.map(x => (x.id === i.id ? { ...x, done: !x.done } : x)))} /><input value={i.text} maxLength={200} aria-label="Paso" onChange={e => onChange(value.map(x => (x.id === i.id ? { ...x, text: e.target.value } : x)))} /><button type="button" className="ico" aria-label={`Quitar ${i.text}`} onClick={() => onChange(value.filter(x => x.id !== i.id))}><X size={16} /></button></li>)}</ul>}
      <div className="addstep"><Plus size={18} aria-hidden /><input value={text} onChange={e => setText(e.target.value)} onBlur={add} maxLength={200} placeholder="Añadir un paso" aria-label="Añadir un paso" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></div>
    </div>
  );
}
