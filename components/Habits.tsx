'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Pencil, Plus } from 'lucide-react';
import { addDays, cap, fmt, monday, week } from '@/lib/dates';
import { doneOn, streak, streakText, weekCount, type Habit } from '@/lib/logic';
import { blankDay } from '@/lib/store';
import { Starters } from './Today';
import { Empty, Icon, useApp, useWidth, vars } from './ui';

/** Mapa de semanas: cada columna es una semana, de lunes a domingo. */
export function Heat({ level, title, t, max = 53, cell: least = 14 }: { level: (day: string) => number | string; title: (day: string) => string; t: string; max?: number; cell?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>(), gap = 3, n = Math.min(max, Math.max(4, Math.floor((w + gap) / (least + gap)))), cell = Math.min(22, Math.max(least, (w + gap) / n - gap)), first = addDays(monday(t), -7 * (n - 1));
  const cols = Array.from({ length: n }, (_, i) => addDays(first, i * 7));
  return (
    <div className="heat" ref={ref} style={vars({ '--cell': cell + 'px' })}>
      {w > 0 && <><div className="cols">{cols.map(c => <div key={c}>{week(c).map(d => d > t ? <i key={d} className="off" /> : <i key={d} data-l={level(d)} title={title(d)} />)}</div>)}</div>
        <div className="months" aria-hidden>{cols.map((c, i) => { const m = c.slice(5, 7), last = i > 0 && cols[i - 1].slice(5, 7); return m !== last && (i === 0 ? cols[2]?.slice(5, 7) === m : i < n - 1) ? <span key={c} style={{ left: i * (cell + gap) }}>{fmt(c, { month: 'short' })}</span> : null; })}</div></>}
    </div>
  );
}

export function Habits() {
  const { s: { data }, t, edit } = useApp(), [off, setOff] = useState(0);
  const days = week(addDays(t, off * 7)), live = data.habit.filter(h => !h.archived).sort((a, b) => a.at - b.at), old = data.habit.filter(h => h.archived);
  return (
    <div className="page">
      <header className="top"><h1>Hábitos</h1>
        <div className="pager"><button className="ico" onClick={() => setOff(off - 1)} aria-label="Semana anterior"><ChevronLeft size={20} /></button><span>{off === 0 ? 'Esta semana' : off === -1 ? 'Semana pasada' : `${fmt(days[0], { day: 'numeric', month: 'short' })} a ${fmt(days[6], { day: 'numeric', month: 'short' })}`}</span><button className="ico" disabled={off === 0} onClick={() => setOff(off + 1)} aria-label="Semana siguiente"><ChevronRight size={20} /></button></div>
        <button className="btn" onClick={() => edit('habit')}><Plus size={18} /> Hábito</button></header>
      {!live.length && <Empty title="Un hábito pequeño que cumplas vale más que cinco grandes que no. Elige uno."><Starters /></Empty>}
      <div className="hcards">{live.map(h => <Card key={h.id} h={h} days={days} />)}</div>
      {old.length > 0 && <section className="arch"><h2>Archivados</h2><div className="chips">{old.map(h => <button key={h.id} className="chip" data-c={h.color} onClick={() => edit('habit', h)}><Icon name={h.icon} size={18} /> {h.name}</button>)}</div></section>}
    </div>
  );
}

function Card({ h, days }: { h: Habit; days: string[] }) {
  const { s: { data }, store, t, edit, party } = useApp(), set = doneOn(data.day, h.id), k = streak(set, h.goal, t);
  const n = weekCount(set, days[0]);
  function flip(d: string) {
    const day = data.day.find(x => x.id === d) ?? blankDay(d), on = day.habits.includes(h.id);
    store.day(d, { habits: on ? day.habits.filter(x => x !== h.id) : [...day.habits, h.id] });
    if (!on && n + 1 === h.goal) party();
  }
  return (
    <article className="card hcard" data-c={h.color}>
      <header><span className="badge"><Icon name={h.icon} size={24} /></span><div><h2>{h.name}</h2><p>{n} de {h.goal} esta semana</p></div>
        {k.n > 1 && <em className="flame"><Flame size={17} /> {streakText(k)}</em>}
        <button className="ico" onClick={() => edit('habit', h)} aria-label={`Editar ${h.name}`}><Pencil size={18} /></button></header>
      <div className="wk">{days.map(d => <button key={d} role="checkbox" aria-checked={set.has(d)} disabled={d > t} className={d === t ? 'now' : ''} aria-label={`${h.name}, ${fmt(d, { weekday: 'long', day: 'numeric' })}`} onClick={() => flip(d)}><small>{fmt(d, { weekday: 'narrow' })}</small><b>{+d.slice(8)}</b></button>)}</div>
      <Heat t={t} level={d => (set.has(d) ? 4 : 0)} title={d => `${cap(fmt(d, { day: 'numeric', month: 'long' }))}: ${set.has(d) ? 'hecho' : 'no'}`} />
    </article>
  );
}
