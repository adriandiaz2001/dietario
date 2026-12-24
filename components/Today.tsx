'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, MoonStar, Plus, Sun, Timer } from 'lucide-react';
import { addDays, cap, daysIn, diff, fmt, monthOf, weekday } from '@/lib/dates';
import { doneOn, eur, forecast, hours, money, MOODS, streak, weekCount } from '@/lib/logic';
import { moon } from '@/lib/moon';
import { blankDay, newId } from '@/lib/store';
import { TaskRow } from './Tasks';
import { Empty, Face, Icon, Ring, useApp } from './ui';

function Moon({ day }: { day: string }) {
  const { phase, name } = moon(day), r = 9, k = Math.cos(phase * 2 * Math.PI);
  // Media luna iluminada más (o menos) una elipse que marca el límite de la sombra.
  const right = phase < 0.5, d = `M10 ${10 - r}A${r} ${r} 0 0 ${right ? 1 : 0} 10 ${10 + r}A${Math.abs(k) * r} ${r} 0 0 ${(k > 0) === right ? 0 : 1} 10 ${10 - r}`;
  return <span className="moon"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden><circle cx="10" cy="10" r={r} /><path d={d} /></svg>{name}</span>;
}

function Leaf({ day }: { day: string }) {
  const y = day.slice(0, 4), n = diff(day, `${y}-01-01`) + 1, total = diff(`${+y + 1}-01-01`, `${y}-01-01`);
  return (
    <div className={'leaf' + (weekday(day) === 6 ? ' sunday' : '')}>
      <p className="wd">{cap(fmt(day, { weekday: 'long' }))}</p>
      <p className="num">{+day.slice(8)}</p>
      <p className="mo">{cap(fmt(day, { month: 'long' }))} de {y}</p>
      <p className="ft"><Moon day={day} /><span>Día {n} de {total}</span></p>
    </div>
  );
}

/** El taco de calendario: al pasar de día se arranca la hoja. */
export function Taco({ day, onDay, today }: { day: string; onDay?: (d: string) => void; today: string }) {
  const [gone, setGone] = useState<{ day: string; back: boolean } | null>(null), prev = useRef(day);
  useEffect(() => {
    if (prev.current === day) return;
    setGone({ day: prev.current, back: day < prev.current }); prev.current = day;
    const id = setTimeout(() => setGone(null), 650);
    return () => clearTimeout(id);
  }, [day]);
  return (
    <div className="taco">
      <div className="bind" aria-hidden><i /><i /></div>
      <div className="pile"><Leaf day={day} />{gone && <div key={gone.day} className={'torn' + (gone.back ? ' back' : '')} aria-hidden><Leaf day={gone.day} /></div>}</div>
      {onDay && <div className="taco-nav">
        <button className="ico" onClick={() => onDay(addDays(day, -1))} aria-label="Día anterior"><ChevronLeft size={20} /></button>
        <button className="link" disabled={day === today} onClick={() => onDay(today)}>{day === today ? 'Hoy' : 'Volver a hoy'}</button>
        <button className="ico" onClick={() => onDay(addDays(day, 1))} aria-label="Día siguiente"><ChevronRight size={20} /></button>
      </div>}
    </div>
  );
}

const STARTERS = [['Beber agua', 'agua', 'turquesa', 7], ['Leer un rato', 'libro', 'azul', 7], ['Moverme', 'zapatilla', 'naranja', 4], ['Dormir ocho horas', 'cama', 'violeta', 7], ['Comer fruta', 'manzana', 'rojo', 5], ['Cenar sin móvil', 'cubiertos', 'rosa', 5]] as const;
export function Starters() {
  const { store } = useApp();
  return <div className="chips">{STARTERS.map(([name, icon, color, goal]) => <button key={name} className="chip" data-c={color} onClick={() => store.put('habit', { id: newId(), name, icon, color, goal, archived: false, at: Date.now() })}><Icon name={icon} size={18} /> {name}</button>)}</div>;
}

export function Today() {
  const { s: { data, settings }, store, t, edit, go, focus, party, user, embedded, ritual } = useApp();
  const [picked, setPicked] = useState<string | null>(null), day = picked ?? t;
  const setDay = (d: string) => setPicked(d === t ? null : d);
  const d = data.day.find(x => x.id === day) ?? blankDay(day), future = day > t;
  const habits = data.habit.filter(h => !h.archived).sort((a, b) => a.at - b.at), done = habits.filter(h => d.habits.includes(h.id)).length;
  const order = (a: typeof data.task[0], b: typeof a) => a.due.localeCompare(b.due) || +b.prio - +a.prio || (a.time || '99').localeCompare(b.time || '99') || a.at - b.at;
  const todo = data.task.filter(x => !x.done && x.due && (day === t ? x.due <= t : x.due === day)).sort(order), finished = data.task.filter(x => x.done === day);
  const m = money(data.move, monthOf(day)), dayOut = data.move.filter(x => x.date === day && x.type === 'out').reduce((a, x) => a + x.cents, 0);
  const budget = Object.values(settings.budgets).reduce((a, b) => a + b, 0);
  const spent = m.cats.filter(([c]) => settings.budgets[c]).reduce((a, [, v]) => a + v, 0), left = budget - spent, rest = daysIn(monthOf(day)) - +day.slice(8) + 1;

  function toggle(id: string) {
    const on = d.habits.includes(id), next = on ? d.habits.filter(x => x !== id) : [...d.habits, id];
    store.day(day, { habits: next });
    if (!on && habits.every(h => next.includes(h.id))) party();
  }
  const total = todo.length + finished.length;
  const hour = new Date().getHours(), call = embedded || day !== t ? null : hour >= 5 && hour < 13 && !d.am ? 'manana' : (hour >= 20 || hour < 2) && !d.pm ? 'noche' : null;
  const end = day === t ? forecast(data.move, data.fixed, t) : null;
  return (<>
    {call && <button className={'callup ' + call} onClick={() => ritual(call)}>{call === 'manana' ? <Sun size={24} /> : <MoonStar size={24} />}<span><b>{call === 'manana' ? 'Tu día en un minuto' : 'Cierra el día en un minuto'}</b>{call === 'manana' ? 'Lo de hoy, lo que se quedó atrás y lo que puedes gastar' : 'Coloca lo que queda y apunta cómo ha ido'}</span><ChevronRight size={20} /></button>}
    <div className="today">
      <section className="a-taco" aria-label="Día"><Taco day={day} onDay={setDay} today={t} /></section>

      <section className="card a-tasks">
        <header><h2>{day === t ? 'Para hoy' : 'Para ese día'}</h2>{total > 0 && <span className="count">{finished.length} de {total}</span>}<button className="ico" onClick={() => edit('task', null, { due: day })} aria-label="Añadir tarea"><Plus size={20} /></button></header>
        {total ? <ul className="tasks">{[...todo, ...finished].map(x => <TaskRow key={x.id} task={x} compact />)}</ul>
          : <Empty title={user && !data.task.length ? 'Escribe arriba tu primera tarea. Por ejemplo: «llamar a Ana mañana a las 18».' : 'Nada pendiente. El día es tuyo.'} />}
      </section>

      <section className="card a-habits">
        <header><h2>Hábitos</h2>{habits.length > 0 && <span className="count">{done} de {habits.length}</span>}<button className="ico" onClick={() => edit('habit')} aria-label="Añadir hábito"><Plus size={20} /></button></header>
        {habits.length ? <ul className="habits">{habits.map(h => {
          const set = doneOn(data.day, h.id), k = streak(set, h.goal, t), on = d.habits.includes(h.id);
          return <li key={h.id} data-c={h.color}><button role="checkbox" aria-checked={on} disabled={future} onClick={() => toggle(h.id)}>
            <Ring value={weekCount(set, day) / h.goal} size={52}><Icon name={h.icon} size={22} /></Ring>
            <span><b>{h.name}</b><small>{weekCount(set, day)} de {h.goal} esta semana</small></span>
            {k.n > 1 && <em title="Racha"><Flame size={15} />{k.n} {k.unit === 'día' ? 'd' : 'sem'}</em>}
          </button></li>;
        })}</ul> : <Empty title="Elige un par para empezar. Siempre puedes cambiarlos."><Starters /></Empty>}
      </section>

      <section className="card a-mood">
        <header><h2>{day === t ? '¿Cómo va el día?' : 'Cómo fue'}</h2></header>
        <div className="moods" role="radiogroup" aria-label="Ánimo">{[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={d.mood === n} aria-label={MOODS[n]} title={MOODS[n]} disabled={future} onClick={() => store.day(day, { mood: d.mood === n ? 0 : n })}><Face mood={n} size={42} /></button>)}</div>
        <Note key={day} value={d.note} disabled={future} onSave={note => store.day(day, { note })} />
      </section>

      <section className="card a-money">
        <header><h2>Dinero</h2><button className="link" onClick={() => go('dinero')}>Ver el mes</button></header>
        {budget > 0 ? <><p className="big">{eur(Math.max(0, Math.round(left / rest)), false)}</p><p className="sub">{left > 0 ? 'al día para llegar a fin de mes dentro de tu presupuesto' : `Te has pasado ${eur(-left, false)} del presupuesto del mes`}</p></>
          : <><p className="big">{eur(m.net, false)}</p><p className="sub">es tu saldo de {fmt(day, { month: 'long' })}</p></>}
        <p className="foot">{dayOut ? `${eur(dayOut)} gastados ${day === t ? 'hoy' : 'ese día'}` : `Sin gastos ${day === t ? 'hoy' : 'ese día'}`}{end && <span>A este ritmo acabas el mes con {eur(end.end, false)}</span>}</p>
      </section>

      <section className="card dark a-focus">
        <header><h2>Concentración</h2></header>
        <p className="big">{d.focus ? hours(d.focus) : '25 min'}</p>
        <p className="sub">{d.focus ? (day === t ? 'hoy, sin distraerte' : 'ese día') : 'sin distracciones. Pones el reloj y a lo tuyo.'}</p>
        <button className="btn light" onClick={() => focus()}><Timer size={18} /> Empezar</button>
      </section>
    </div>
  </>);
}

export function Note({ value, onSave, disabled }: { value: string; onSave: (s: string) => void; disabled?: boolean }) {
  const [v, set] = useState(value), timer = useRef(0), save = useRef(onSave), dirty = useRef<string | null>(null);
  save.current = onSave;
  const flush = () => { clearTimeout(timer.current); if (dirty.current != null) { save.current(dirty.current); dirty.current = null; } };
  // Al cambiar de día el componente se desmonta: guarda antes lo que falte.
  useEffect(() => flush, []);
  useEffect(() => { if (dirty.current == null) set(value); }, [value]);
  return <textarea className="note" rows={2} maxLength={4000} placeholder="Una línea sobre el día" aria-label="Nota del día" disabled={disabled} value={v} onBlur={flush}
    onChange={e => { set(e.target.value); dirty.current = e.target.value; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 700); }} />;
}
