import { addDays, addMonths, dayInMonth, daysIn, diff, monday, monthOf, toDate, weekday } from './dates.ts';
import type { Item, Kind } from './schema.ts';

export type State = { [K in Exclude<Kind, 'settings'>]: Item<K>[] };
export type Task = Item<'task'>; export type Habit = Item<'habit'>; export type Day = Item<'day'>;
export type Move = Item<'move'>; export type Fixed = Item<'fixed'>; export type Goal = Item<'goal'>; export type List = Item<'list'>;

export const CATEGORIES = ['Comida', 'Casa', 'Transporte', 'Ocio', 'Salud', 'Ropa', 'Suscripciones', 'Regalos', 'Viajes', 'Otros'];
export const INCOMES = ['Nómina', 'Ingresos extra', 'Regalos', 'Otros'];
export const MOODS = ['', 'Fatal', 'Regular', 'Normal', 'Bien', 'Genial'];

export const eur = (c: number, cents = true) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' as never, ...(!cents && { maximumFractionDigits: 0, minimumFractionDigits: 0 }) });
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Convierte "1.234,50", "12.5" o "12 €" en céntimos. Devuelve null si no es un importe. */
export function toCents(s: string): number | null {
  s = s.replace(/[€\s]/g, '');
  if (s.includes(',')) { if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(s)) return null; s = s.replace(/\./g, '').replace(',', '.'); }
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Math.round(+s * 100) : null;
}

export const doneOn = (days: Day[], habit: string) => new Set(days.filter(d => d.habits.includes(habit)).map(d => d.id));

/** Racha actual: en días si el hábito es diario, en semanas cumplidas si no lo es. Hoy (o esta semana) aún no la rompe. */
export function streak(set: Set<string>, goal: number, t: string) {
  let n = 0;
  if (goal === 7) {
    let d = set.has(t) ? t : addDays(t, -1);
    while (set.has(d)) { n++; d = addDays(d, -1); }
    return { n, unit: 'día' as const };
  }
  const ok = (m: string) => weekCount(set, m) >= goal;
  let m = monday(t);
  if (!ok(m)) m = addDays(m, -7);
  while (ok(m)) { n++; m = addDays(m, -7); }
  return { n, unit: 'semana' as const };
}
export const weekCount = (set: Set<string>, day: string) => { const m = monday(day); let n = 0; for (let i = 0; i < 7; i++) if (set.has(addDays(m, i))) n++; return n; };
export const streakText = (s: { n: number; unit: string }) => (s.n > 1 ? `${s.n} ${s.unit}s seguid${s.unit === 'día' ? 'o' : 'a'}s` : '');

/** Siguiente fecha de una tarea que se repite: nunca queda en el pasado. */
export function nextDue(task: Pick<Task, 'due' | 'repeat'>, t: string) {
  const from = task.due || t;
  let d = from;
  const n = toDate(from).getDate();
  for (let i = 1; d <= t || d === from; i++)
    d = task.repeat === 'month' ? dayInMonth(addMonths(monthOf(from), i), n) : addDays(from, i * (task.repeat === 'week' ? 7 : 1));
  return d;
}

export function money(moves: Move[], month: string) {
  const l = moves.filter(m => monthOf(m.date) === month), cats: Record<string, number> = {};
  let income = 0, spent = 0;
  for (const m of l) if (m.type === 'in') income += m.cents; else { spent += m.cents; cats[m.category] = (cats[m.category] || 0) + m.cents; }
  return { income, spent, net: income - spent, cats: Object.entries(cats).sort((a, b) => b[1] - a[1]), list: l.sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at) };
}

/** Lo que falta por apuntar de los gastos e ingresos fijos en un mes. */
export const pendingFixed = (fixed: Fixed[], moves: Move[], month: string) =>
  fixed.filter(f => !moves.some(m => m.fixed === f.id && monthOf(m.date) === month)).sort((a, b) => a.day - b.day);

/** Cómo acabará el mes: lo de ahora, más los fijos que faltan, menos el gasto diario habitual hasta fin de mes. */
export function forecast(moves: Move[], fixed: Fixed[], t: string) {
  const m = monthOf(t), left = daysIn(m) - +t.slice(8), loose = moves.filter(x => x.type === 'out' && !x.fixed && x.date <= t && !fixed.some(f => sameName(f.concept, x.concept)));
  const first = loose.reduce((a, x) => (x.date < a ? x.date : a), t), n = Math.min(60, diff(t, first) + 1);
  if (n < 7) return null;
  const per = Array.from({ length: n }, () => 0);
  for (const x of loose) { const i = diff(t, x.date); if (i < n) per[i] += x.cents; }
  // Una compra excepcional no debe repetirse todos los días en la previsión.
  const usual = per.sort((a, b) => a - b).slice(0, n >= 20 ? n - Math.ceil(n * 0.05) : n), daily = Math.round(mean(usual));
  const wait = pendingFixed(fixed, moves, m), sum = (k: 'in' | 'out') => wait.filter(f => f.type === k).reduce((a, f) => a + f.cents, 0);
  const out = sum('out'), income = sum('in'), { net, spent } = money(moves, m);
  return { end: net + income - out - daily * left, spent: spent + out + daily * left, daily, out, income, left };
}

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const sameName = (a: string, b: string) => plain(a) === plain(b);

export type Sub = { name: string; category: string; cents: number; before: number; every: 'month' | 'year'; last: string; next: string; times: number; stale: boolean; fixed: boolean; ids: string[] };
export const yearly = (s: Pick<Sub, 'cents' | 'every'>) => (s.every === 'month' ? s.cents * 12 : s.cents);
/** Busca cobros que se repiten cada mes o cada año con un importe parecido. Las compras corrientes no cumplen el ritmo. */
export function subscriptions(moves: Move[], fixed: Fixed[], ignored: string[], t: string): Sub[] {
  const by = new Map<string, Move[]>(), out: Sub[] = [];
  for (const x of moves) if (x.type === 'out' && !x.fixed && x.date <= t) { const k = plain(x.concept); by.set(k, [...(by.get(k) ?? []), x]); }
  for (const [k, l] of by) {
    if (ignored.includes(k) || fixed.some(f => plain(f.concept) === k)) continue;
    l.sort((a, b) => a.date.localeCompare(b.date));
    const gaps = l.slice(1).map((x, i) => diff(x.date, l[i].date)), like = l.slice(1).every((x, i) => Math.abs(x.cents - l[i].cents) <= l[i].cents * 0.25);
    const monthly = gaps.length >= 2 && gaps.every(g => g >= 26 && g <= 35), annual = gaps.length >= 1 && gaps.every(g => g >= 350 && g <= 380);
    if (!like || !(monthly || annual)) continue;
    const last = l.at(-1)!, prev = l.at(-2)!, day = +last.date.slice(8), next = dayInMonth(addMonths(monthOf(last.date), monthly ? 1 : 12), day);
    out.push({ name: last.concept, category: last.category, cents: last.cents, before: prev.cents, every: monthly ? 'month' : 'year', last: last.date, next, times: l.length, stale: diff(t, next) > 10, fixed: false, ids: l.map(x => x.id) });
  }
  for (const f of fixed) if (f.type === 'out' && f.category === 'Suscripciones') out.push({ name: f.concept, category: f.category, cents: f.cents, before: f.cents, every: 'month', last: '', next: '', times: 0, stale: false, fixed: true, ids: [] });
  return out.sort((a, b) => yearly(b) - yearly(a));
}

export const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

export type Insight = { icon: 'mood' | 'habit' | 'money' | 'focus' | 'task'; text: string };
/** Frases sacadas de los datos. Cada una exige un mínimo de días para no sacar conclusiones de dos casos. */
export function insights(s: State, t: string): Insight[] {
  const out: Insight[] = [], rated = s.day.filter(d => d.mood > 0 && diff(t, d.id) < 90);
  let best = { gap: 0, name: '' };
  for (const h of s.habit) {
    const w = rated.filter(d => d.habits.includes(h.id)).map(d => d.mood), o = rated.filter(d => !d.habits.includes(h.id)).map(d => d.mood);
    if (w.length >= 7 && o.length >= 7 && mean(w) - mean(o) > best.gap) best = { gap: mean(w) - mean(o), name: h.name };
  }
  if (best.gap >= 0.3) out.push({ icon: 'mood', text: `Los días que cumples «${best.name}» puntúas tu ánimo ${best.gap.toLocaleString('es-ES', { maximumFractionDigits: 1 })} puntos más alto.` });
  if (rated.length >= 21) {
    const by = [0, 1, 2, 3, 4, 5, 6].map(i => mean(rated.filter(d => weekday(d.id) === i).map(d => d.mood))), top = Math.max(...by);
    out.push({ icon: 'mood', text: `Tu mejor día de la semana suele ser el ${['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][by.indexOf(top)]}.` });
  }
  const m = monthOf(t), prev = addMonths(m, -1), upTo = t.slice(8);
  const until = (k: string) => s.move.filter(x => x.type === 'out' && monthOf(x.date) === k && x.date.slice(8) <= upTo).reduce((a, x) => a + x.cents, 0);
  const now = until(m), before = until(prev);
  if (before > 0 && now > 0) {
    const p = Math.round((now / before - 1) * 100);
    out.push({ icon: 'money', text: Math.abs(p) < 3 ? 'Llevas gastado casi lo mismo que el mes pasado a estas alturas.' : `Llevas gastado un ${Math.abs(p)} % ${p > 0 ? 'más' : 'menos'} que el mes pasado a estas alturas.` });
  }
  const wk = monday(t), inWeek = (d: string, from: string) => d >= from && d < addDays(from, 7);
  const focus = s.day.filter(d => inWeek(d.id, wk)).reduce((a, d) => a + d.focus, 0);
  if (focus >= 25) out.push({ icon: 'focus', text: `Esta semana llevas ${hours(focus)} de concentración.` });
  const done = s.task.filter(x => x.done && inWeek(x.done, wk)).length, last = s.task.filter(x => x.done && inWeek(x.done, addDays(wk, -7))).length;
  if (done && last) out.push({ icon: 'task', text: `Has terminado ${plural(done, 'tarea', 'tareas')} esta semana; la pasada fueron ${last}.` });
  return out;
}
export const hours = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
