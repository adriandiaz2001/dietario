'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarOff, MoonStar, Sun, X } from 'lucide-react';
import { addDays, cap, dayInMonth, daysIn, fmt, monthOf, near } from '@/lib/dates';
import { eur, forecast, money, MOODS, pendingFixed, plural, type Task } from '@/lib/logic';
import { blankDay } from '@/lib/store';
import { complete, TaskRow } from './Tasks';
import { Note } from './Today';
import { Face, Icon, Tick, useApp } from './ui';

export type When = 'manana' | 'noche';
/** Repaso de un minuto: al empezar el día o al cerrarlo. */
export function Ritual({ when, onClose }: { when: When; onClose: () => void }) {
  const { store, s: { data, settings }, t, user, party } = useApp(), ref = useRef<HTMLDialogElement>(null), am = when === 'manana';
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const day = data.day.find(d => d.id === t) ?? blankDay(t), m = monthOf(t), tomorrow = addDays(t, 1);
  const order = (a: Task, b: Task) => a.due.localeCompare(b.due) || (a.time || '99').localeCompare(b.time || '99') || +b.prio - +a.prio;
  const due = data.task.filter(x => !x.done && x.due && x.due <= t).sort(order), late = due.filter(x => x.due < t), now = due.filter(x => x.due === t), done = data.task.filter(x => x.done === t);
  // Lo que había al abrir: si colocas una tarea, su fila se queda con el resultado en vez de saltar.
  const [open] = useState(() => due.map(x => x.id));
  const habits = data.habit.filter(h => !h.archived).sort((a, b) => a.at - b.at), left = habits.filter(h => !day.habits.includes(h.id));
  const budget = Object.values(settings.budgets).reduce((a, b) => a + b, 0), spent = money(data.move, m).cats.filter(([c]) => settings.budgets[c]).reduce((a, [, v]) => a + v, 0);
  const perDay = budget ? Math.max(0, Math.round((budget - spent) / (daysIn(m) - +t.slice(8) + 1))) : 0, f = forecast(data.move, data.fixed, t);
  const bills = [t, tomorrow].flatMap(d => pendingFixed(data.fixed, data.move, monthOf(d)).filter(x => x.type === 'out' && dayInMonth(monthOf(d), x.day) === d).map(x => ({ ...x, d })));
  const today = data.move.filter(x => x.date === t && x.type === 'out').reduce((a, x) => a + x.cents, 0);
  function finish() { store.day(t, am ? { am: true } : { pm: true }); if (!am && (done.length || day.habits.length)) party(); onClose(); }
  return (
    <dialog ref={ref} className={'ritual ' + when} aria-label={am ? 'Resumen de la mañana' : 'Cierre del día'} onCancel={e => { e.preventDefault(); onClose(); }}>
      <button className="ico close" onClick={onClose} aria-label="Cerrar"><X size={24} /></button>
      <div className="rit">
        <header>{am ? <Sun size={38} /> : <MoonStar size={38} />}<h2>{am ? `Buenos días${user ? ', ' + user.name.split(' ')[0] : ''}` : 'Cierra el día'}</h2><p>{cap(fmt(t, { weekday: 'long', day: 'numeric', month: 'long' }))}</p></header>
        {am ? <>
          <section><h3>{now.length ? `Hoy tienes ${plural(now.length, 'tarea', 'tareas')}` : 'Hoy no tienes tareas con fecha'}</h3>{now.length > 0 && <ul className="tasks">{now.map(x => <TaskRow key={x.id} task={x} compact />)}</ul>}</section>
          {open.some(id => data.task.find(x => x.id === id && (x.due < t || !now.includes(x)))) && <section><h3>{late.length ? 'Se quedó sin hacer' : 'Atrasadas, colocadas'}</h3><ul className="place">{open.map(id => data.task.find(x => x.id === id)).filter((x): x is Task => !!x && !now.includes(x)).map(x => <Place key={x.id} x={x} am />)}</ul></section>}
          <section className="facts2">
            {perDay > 0 && <p><b>{eur(perDay, false)}</b> puedes gastar hoy sin salirte del presupuesto</p>}
            {bills.map(b => <p key={b.id + b.d}><b>{eur(b.cents)}</b> se cobra {b.d === t ? 'hoy' : 'mañana'} {b.concept}</p>)}
            {left.length > 0 && <p><b>{plural(left.length, 'hábito', 'hábitos')}</b> por marcar: {left.map(h => h.name).join(', ')}</p>}
          </section>
        </> : <>
          <section><h3>{done.length ? `Has terminado ${plural(done.length, 'tarea', 'tareas')}` : 'Hoy no has marcado tareas'}</h3>{done.length > 0 && <p className="did">{done.map(x => x.title).join(' · ')}</p>}</section>
          {open.length > 0 && <section><h3>{due.length ? '¿Qué haces con lo que queda?' : 'Todo colocado'}</h3><ul className="place">{open.map(id => data.task.find(x => x.id === id)).filter((x): x is Task => !!x).map(x => <Place key={x.id} x={x} />)}</ul></section>}
          {habits.length > 0 && <section><h3>Tus hábitos de hoy</h3><div className="chips">{habits.map(h => { const on = day.habits.includes(h.id); return <button key={h.id} className="chip" role="checkbox" aria-checked={on} data-c={h.color} onClick={() => store.day(t, { habits: on ? day.habits.filter(x => x !== h.id) : [...day.habits, h.id] })}><Icon name={h.icon} size={18} /> {h.name}</button>; })}</div></section>}
          <section><h3>¿Cómo ha ido?</h3><div className="moods" role="radiogroup" aria-label="Ánimo">{[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={day.mood === n} aria-label={MOODS[n]} title={MOODS[n]} onClick={() => store.day(t, { mood: day.mood === n ? 0 : n })}><Face mood={n} size={48} /></button>)}</div><Note value={day.note} onSave={note => store.day(t, { note })} /></section>
          <section className="facts2"><p><b>{eur(today)}</b> gastados hoy</p>{f && <p><b>{eur(f.end, false)}</b> es lo que te quedará a fin de mes a este ritmo</p>}</section>
        </>}
        <footer><button className="btn" onClick={finish}>{am ? 'Empezar el día' : 'Hasta mañana'} <ArrowRight size={18} /></button></footer>
      </div>
    </dialog>
  );
}

/** Una tarea pendiente con las tres salidas posibles. */
function Place({ x, am }: { x: Task; am?: boolean }) {
  const { store, t, toast } = useApp(), waiting = !x.done && !!x.due && (am ? x.due < t : x.due <= t);
  const to = (due: string) => store.put('task', { ...x, due, ...(!due && { time: '' }) });
  return (
    <li><Tick on={!!x.done} label={`Completar: ${x.title}`} onClick={() => complete(store, x, t, toast)} /><span className={x.done ? 'gone' : ''}>{x.title}</span>
      {waiting ? <span className="outs">{am && <button className="chip" onClick={() => to(t)}>Hoy</button>}<button className="chip" onClick={() => to(addDays(t, 1))}>Mañana</button><button className="ico" title="Quitar la fecha" aria-label={`Quitar la fecha: ${x.title}`} disabled={!!x.repeat} onClick={() => to('')}><CalendarOff size={18} /></button></span>
        : <small>{x.done ? 'Hecha' : x.due ? near(x.due, t) : 'Sin fecha'}</small>}</li>
  );
}
