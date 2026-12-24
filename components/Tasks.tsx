'use client';
import { useState, type ReactNode } from 'react';
import { ArrowRight, ChevronDown, Flag, NotebookText, Plus, Repeat, Search, Timer } from 'lucide-react';
import { addDays, near } from '@/lib/dates';
import { nextDue, plural, type Task } from '@/lib/logic';
import { newId, type Store } from '@/lib/store';
import { Lists } from './Lists';
import { Empty, Tick, useApp, type Ctx } from './ui';

/** Completa o reabre una tarea. Si se repite, deja creada la siguiente. */
export function complete(store: Store, task: Task, t: string, toast: Ctx['toast']) {
  if (task.done) return store.put('task', { ...task, done: '' });
  store.put('task', { ...task, done: t });
  let next: Task | null = null;
  if (task.repeat) { next = { ...task, id: newId(), due: nextDue(task, t), done: '', at: Date.now(), steps: task.steps.map(s => ({ ...s, done: false })) }; store.put('task', next); }
  toast(next ? `Hecha. La siguiente, ${near(next.due, t).toLowerCase()}` : 'Hecha', () => { store.put('task', task); if (next) store.del('task', next.id); });
}

export function TaskRow({ task: x, compact }: { task: Task; compact?: boolean }) {
  const { store, t, edit, toast, focus } = useApp(), late = !x.done && !!x.due && x.due < t;
  const when = !x.due || (compact && !late) ? '' : near(x.due, t);
  const [open, setOpen] = useState(false), did = x.steps.filter(s => s.done).length;
  return (
    <li className={'task' + (x.done ? ' done' : '')}>
      <Tick on={!!x.done} onClick={() => complete(store, x, t, toast)} label={`Completar: ${x.title}`} />
      <button className="body" onClick={() => edit('task', x)}>
        <span>{x.title}</span>
        {(when || x.time || x.repeat || x.notes || x.prio || x.steps.length > 0) && !x.done && <small>
          {x.prio && <i className="prio"><Flag size={13} /> Importante</i>}{when && <i className={late ? 'late' : ''}>{when}</i>}{x.time && <i>{x.time}</i>}
          {x.repeat && <i><Repeat size={13} /> {{ day: 'Cada día', week: 'Cada semana', month: 'Cada mes' }[x.repeat]}</i>}{x.notes && <i><NotebookText size={13} /> Nota</i>}
        </small>}
      </button>
      {!x.done && x.steps.length > 0 && <button className="unfold" aria-expanded={open} aria-label={`Pasos de ${x.title}: ${did} de ${x.steps.length}`} onClick={() => setOpen(!open)}>{did}/{x.steps.length} <ChevronDown size={16} /></button>}
      {!x.done && <span className="acts">
        <button className="ico" title="Concentrarme en esto" aria-label={`Concentrarme en: ${x.title}`} onClick={() => focus(x.title)}><Timer size={18} /></button>
        <button className="ico" title={x.due > t ? 'Traer a hoy' : 'Dejar para mañana'} aria-label={`${x.due > t ? 'Traer a hoy' : 'Dejar para mañana'}: ${x.title}`} onClick={() => { store.put('task', { ...x, due: x.due > t ? t : addDays(t, 1) }); toast(x.due > t ? 'Pasada a hoy' : 'Pasada a mañana', () => store.put('task', x)); }}><ArrowRight size={18} style={x.due > t ? { rotate: '180deg' } : undefined} /></button>
      </span>}
      {open && !x.done && <ul className="steps">{x.steps.map(s => <li key={s.id} className={s.done ? 'done' : ''}><Tick on={s.done} label={s.text} onClick={() => store.put('task', { ...x, steps: x.steps.map(k => (k.id === s.id ? { ...k, done: !k.done } : k)) })} /><span>{s.text}</span></li>)}</ul>}
    </li>
  );
}

let last: 'tareas' | 'listas' = 'tareas';
/** Tareas y listas comparten sección: la pestaña elegida se recuerda mientras la app está abierta. */
export function Tasks() {
  const { s: { data }, edit } = useApp(), [tab, setTab] = useState(last), pick = (v: typeof last) => { last = v; setTab(v); };
  const tabs = <div className="seg small tabs" role="group" aria-label="Qué mostrar"><button aria-pressed={tab === 'tareas'} onClick={() => pick('tareas')}>Tareas</button><button aria-pressed={tab === 'listas'} onClick={() => pick('listas')}>Listas</button></div>;
  return tab === 'tareas' ? <Board tabs={tabs} /> : <div className="page"><header className="top"><h1>Listas</h1>{tabs}<p>{data.list.length ? plural(data.list.length, 'lista', 'listas') : ''}</p><button className="btn" onClick={() => edit('list')}><Plus size={18} /> Lista</button></header><Lists /></div>;
}

function Board({ tabs }: { tabs: ReactNode }) {
  const { s: { data }, store, t, edit, toast } = useApp();
  const [q, setQ] = useState(''), [all, setAll] = useState(false);
  const hit = (x: Task) => (x.title + ' ' + x.notes + ' ' + x.steps.map(s => s.text).join(' ')).toLowerCase().includes(q.trim().toLowerCase());
  const open = data.task.filter(x => !x.done && hit(x)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || +b.prio - +a.prio || (a.time || '99').localeCompare(b.time || '99') || a.at - b.at);
  const done = data.task.filter(x => x.done && hit(x)).sort((a, b) => b.done.localeCompare(a.done) || b.at - a.at);
  const soon = addDays(t, 7), late = open.filter(x => x.due && x.due < t);
  const groups: [string, Task[]][] = [
    ['Atrasadas', late], ['Hoy', open.filter(x => x.due === t)], ['Próximos días', open.filter(x => x.due > t && x.due <= soon)], ['Más adelante', open.filter(x => x.due > soon)], ['Sin fecha', open.filter(x => !x.due)],
  ];
  return (
    <div className="page">
      <header className="top"><h1>Tareas</h1>{tabs}<p>{open.length ? plural(open.length, 'pendiente', 'pendientes') : 'Todo hecho'}</p>
        <label className="search"><Search size={18} aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar tareas" /></label>
        <button className="btn" onClick={() => edit('task')}><Plus size={18} /> Tarea</button></header>
      <div className="board">
        {groups.filter(g => g[1].length).map(([name, l]) => (
          <section key={name} className="card"><header><h2 className={name === 'Atrasadas' ? 'late' : ''}>{name}</h2><span className="count">{l.length}</span>
            {name === 'Atrasadas' && <button className="link" onClick={() => { l.forEach(x => store.put('task', { ...x, due: t })); toast('Pasadas a hoy', () => l.forEach(x => store.put('task', x))); }}>Pasar a hoy</button>}</header>
            <ul className="tasks">{l.map(x => <TaskRow key={x.id} task={x} compact={name === 'Hoy'} />)}</ul></section>
        ))}
      </div>
      {!open.length && <Empty title={q ? 'Ninguna tarea pendiente coincide con la búsqueda.' : 'No tienes nada pendiente. Añade lo siguiente cuando te venga a la cabeza.'} />}
      {done.length > 0 && <section className="card past"><button className="fold" aria-expanded={all} onClick={() => setAll(!all)}><ChevronDown size={20} /> Hechas <span className="count">{done.length}</span></button>
        {all && <ul className="tasks">{done.slice(0, 100).map(x => <TaskRow key={x.id} task={x} />)}</ul>}</section>}
    </div>
  );
}
