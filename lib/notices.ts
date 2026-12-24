import { addDays, dayInMonth, monthOf } from './dates.ts';
import { doneOn, eur, pendingFixed, plural, streak, type State } from './logic.ts';
import type { ALERTS } from './defaults.ts';

export type Notice = { key: string; title: string; body: string; url: string };
/** Fecha y minutos del día en una zona horaria. */
export function localNow(tz: string, now = new Date()) {
  let f: Intl.DateTimeFormat;
  const o = { hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' } as const;
  try { f = new Intl.DateTimeFormat('en-CA', { ...o, timeZone: tz || 'Europe/Madrid' }); } catch { f = new Intl.DateTimeFormat('en-CA', { ...o, timeZone: 'Europe/Madrid' }); }
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const mins = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3);
const names = (l: string[], max = 3) => l.slice(0, max).join(', ') + (l.length > max ? ` y ${l.length - max} más` : '');

/**
 * Los avisos que tocan ahora. Cada uno tiene un margen, porque quien llama puede llegar con retraso,
 * y una clave fija, para no mandarlo dos veces.
 */
export function notices(s: State, a: typeof ALERTS, t: string, min: number): Notice[] {
  const out: Notice[] = [], open = s.task.filter(x => !x.done), within = (from: number, long: number) => min >= from && min < from + long;
  if (a.lead >= 0) for (const x of open) {
    if (!x.due || !x.time || (x.due !== t && x.due !== addDays(t, 1))) continue;
    const at = mins(x.time) + (x.due === t ? 0 : 1440), left = at - min;
    if (left > a.lead || left < -15) continue;
    out.push({ key: `task:${x.id}:${x.due}:${x.time}:${a.lead}`, title: x.title, body: left <= 1 ? 'Es ahora' : `${x.due === t ? 'Hoy' : 'Mañana'} a las ${x.time}`, url: '/app' });
  }
  const today = open.filter(x => x.due && x.due <= t), live = s.habit.filter(h => !h.archived), d = s.day.find(x => x.id === t);
  if (a.morning && within(mins(a.morning), 180) && !d?.am) {
    const tomorrow = addDays(t, 1), bills = pendingFixed(s.fixed, s.move, monthOf(tomorrow)).filter(f => f.type === 'out' && dayInMonth(monthOf(tomorrow), f.day) === tomorrow);
    const lines = [today.length ? `${plural(today.length, 'tarea', 'tareas')}: ${names(today.map(x => x.title))}.` : 'Hoy no tienes tareas pendientes.', ...(bills.length ? [`Mañana se cobra ${names(bills.map(f => `${f.concept} (${eur(f.cents)})`))}.`] : [])];
    out.push({ key: 'am:' + t, title: 'Tu día de hoy', body: lines.join(' '), url: '/app#manana' });
  }
  if (a.streak && within(20 * 60, 120)) {
    const risk = live.filter(h => h.goal === 7 && !d?.habits.includes(h.id)).map(h => ({ h, k: streak(doneOn(s.day, h.id), 7, t).n })).filter(x => x.k >= 3).sort((x, y) => y.k - x.k);
    if (risk.length) out.push({ key: 'streak:' + t, title: risk.length === 1 ? `Te falta «${risk[0].h.name}»` : `Te faltan ${risk.length} hábitos`, body: risk.length === 1 ? `Llevas ${risk[0].k} días seguidos.` : `${names(risk.map(x => `${x.h.name} (${x.k} días)`))}.`, url: '/app' });
  }
  if (a.night && within(mins(a.night), 120) && !d?.pm) {
    const done = s.task.filter(x => x.done === t).length;
    out.push({ key: 'pm:' + t, title: 'Cierra el día en un minuto', body: `${done ? `Has terminado ${plural(done, 'tarea', 'tareas')}. ` : ''}${today.length ? `${today.length === 1 ? 'Queda 1' : `Quedan ${today.length}`} por colocar.` : 'No queda nada pendiente.'}`, url: '/app#noche' });
  }
  return out;
}
