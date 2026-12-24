'use client';
import { useState } from 'react';
import { CheckCheck, CircleGauge, Flame, Smile, Timer, type LucideIcon } from 'lucide-react';
import { addMonths, cap, diff, fmt, monday, monthOf } from '@/lib/dates';
import { doneOn, eur, hours, insights, mean, money, MOODS, streak, type Insight } from '@/lib/logic';
import { Heat } from './Habits';
import { Empty, Face, useApp } from './ui';

const ICON: Record<Insight['icon'], LucideIcon> = { mood: Smile, habit: Flame, money: CircleGauge, focus: Timer, task: CheckCheck };

export function Summary() {
  const { s: { data }, t } = useApp(), [by, setBy] = useState<'habits' | 'mood'>('habits');
  const map = new Map(data.day.map(d => [d.id, d])), live = data.habit.filter(h => !h.archived), found = insights(data, t);
  const from = monday(t), wk = data.day.filter(d => d.id >= from && d.id <= t), rated = wk.filter(d => d.mood);
  const best = live.map(h => ({ h, k: streak(doneOn(data.day, h.id), h.goal, t) })).sort((a, b) => b.k.n * (b.k.unit === 'semana' ? 7 : 1) - a.k.n * (a.k.unit === 'semana' ? 7 : 1))[0];
  const months = Array.from({ length: 6 }, (_, i) => addMonths(monthOf(t), i - 5)).map(m => ({ m, ...money(data.move, m) })), top = Math.max(1, ...months.flatMap(m => [m.income, m.spent]));
  const level = (d: string) => { const x = map.get(d); if (!x) return 0; if (by === 'mood') return x.mood ? 'm' + x.mood : 0; const n = x.habits.filter(h => live.some(l => l.id === h)).length; return n && live.length ? Math.max(1, Math.ceil((n / live.length) * 4)) : 0; };
  const title = (d: string) => { const x = map.get(d), day = cap(fmt(d, { day: 'numeric', month: 'long' })); return by === 'mood' ? `${day}: ${x?.mood ? MOODS[x.mood] : 'sin anotar'}` : `${day}: ${x?.habits.length ?? 0} hábitos`; };
  const doneTasks = data.task.filter(x => x.done >= from && x.done <= t).length, focus = wk.reduce((a, d) => a + d.focus, 0);
  const notes = data.day.filter(d => d.note && diff(t, d.id) < 60).sort((a, b) => b.id.localeCompare(a.id)).slice(0, 4);
  return (
    <div className="page">
      <header className="top"><h1>Resumen</h1><p>Semana del {fmt(from, { day: 'numeric', month: 'long' })}</p></header>
      <div className="stats">
        <div><b>{doneTasks}</b><p>tareas terminadas</p></div>
        <div><b>{wk.reduce((a, d) => a + d.habits.length, 0)}</b><p>hábitos cumplidos</p></div>
        <div><b>{focus ? hours(focus) : '0 min'}</b><p>de concentración</p></div>
        <div>{rated.length ? <><Face mood={Math.round(mean(rated.map(d => d.mood)))} size={46} /><p>ánimo de la semana</p></> : <><b>–</b><p>sin ánimo anotado</p></>}</div>
      </div>
      <section className="card year"><header><h2>Tus días</h2><div className="seg small" role="group" aria-label="Qué mostrar"><button aria-pressed={by === 'habits'} onClick={() => setBy('habits')}>Hábitos</button><button aria-pressed={by === 'mood'} onClick={() => setBy('mood')}>Ánimo</button></div></header>
        <Heat level={level} title={title} t={t} cell={15} />
        <p className="key">{by === 'mood' ? <>{MOODS.slice(1).map((m, i) => <span key={m}><i data-l={'m' + (i + 1)} /> {m}</span>)}</> : <><span>Ninguno</span>{[0, 1, 2, 3, 4].map(i => <i key={i} data-l={i} />)}<span>Todos</span></>}</p></section>
      <div className="sgrid">
        <section className="card"><header><h2>Lo que dicen tus datos</h2></header>
          {found.length || (best && best.k.n > 1) ? <ul className="finds">{best && best.k.n > 1 && <li><Flame size={22} /> Tu mejor racha ahora mismo es «{best.h.name}»: {best.k.n} {best.k.unit}s.</li>}{found.map((f, i) => { const I = ICON[f.icon]; return <li key={i}><I size={22} /> {f.text}</li>; })}</ul>
            : <Empty title="Anota tu ánimo y tus hábitos un par de semanas y aquí verás qué te sienta bien." />}</section>
        <section className="card"><header><h2>Seis meses de dinero</h2></header>
          <div className="six">{months.map(m => <div key={m.m} title={`${cap(fmt(m.m + '-01', { month: 'long' }))}: entran ${eur(m.income, false)}, salen ${eur(m.spent, false)}`}><span><i className="in" style={{ height: `${(m.income / top) * 100}%` }} /><i className="out" style={{ height: `${(m.spent / top) * 100}%` }} /></span><small>{fmt(m.m + '-01', { month: 'short' })}</small></div>)}</div>
          <p className="key"><span><i className="in" /> Entra</span><span><i className="out" /> Sale</span></p></section>
      </div>
      {notes.length > 0 && <section className="card"><header><h2>Últimas notas</h2></header><ul className="notes">{notes.map(d => <li key={d.id}>{d.mood ? <Face mood={d.mood} size={30} /> : <span />}<p>{d.note}<small>{cap(fmt(d.id, { weekday: 'long', day: 'numeric', month: 'long' }))}</small></p></li>)}</ul></section>}
    </div>
  );
}
