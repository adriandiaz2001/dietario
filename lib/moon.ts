import { toDate } from './dates.ts';

const NAMES = ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'];
/** Fase lunar aproximada a mediodía, contando ciclos desde una luna nueva conocida. */
export function moon(day: string) {
  const d = toDate(day), age = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12) - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853;
  const phase = age - Math.floor(age);
  return { phase, name: NAMES[Math.round(phase * 8) % 8] };
}
