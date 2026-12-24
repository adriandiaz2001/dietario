/** Fechas locales como texto AAAA-MM-DD: se comparan y ordenan sin líos de zona horaria. */
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => iso(new Date());
export const addDays = (s: string, n: number) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const diff = (a: string, b: string) => Math.round((toDate(a).getTime() - toDate(b).getTime()) / 864e5);
/** 0 = lunes ... 6 = domingo */
export const weekday = (s: string) => (toDate(s).getDay() + 6) % 7;
export const monday = (s: string) => addDays(s, -weekday(s));
export const week = (s: string) => Array.from({ length: 7 }, (_, i) => addDays(monday(s), i));
export const monthOf = (s: string) => s.slice(0, 7);
export const daysIn = (m: string) => { const [y, k] = m.split('-').map(Number); return new Date(y, k, 0).getDate(); };
export const addMonths = (m: string, n: number) => { const [y, k] = m.split('-').map(Number); return iso(new Date(y, k - 1 + n, 1)).slice(0, 7); };
/** El mismo día del mes siguiente, o el último si no existe (31 de enero, 28 de febrero). */
export const dayInMonth = (m: string, d: number) => `${m}-${pad(Math.min(d, daysIn(m)))}`;

export const fmt = (s: string, o: Intl.DateTimeFormatOptions) => toDate(s).toLocaleDateString('es-ES', o);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function near(s: string, t = today()) {
  const n = diff(s, t);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n > 1 && n < 7) return cap(fmt(s, { weekday: 'long' }));
  return cap(fmt(s, { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) !== t.slice(0, 4) && { year: 'numeric' }) }));
}
