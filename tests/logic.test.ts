import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayInMonth, monday, near } from '../lib/dates.ts';
import { forecast, money, nextDue, pendingFixed, streak, subscriptions, toCents, yearly, type State } from '../lib/logic.ts';
import { ALERTS } from '../lib/defaults.ts';
import { localNow, notices } from '../lib/notices.ts';
import { parseOps } from '../lib/schema.ts';
import { checkPassword, cleanCode, hashPassword, recoveryCode } from '../lib/password.ts';

const T = '2026-12-24';
test('importes', () => {
  const c: [string, number | null][] = [['12,5', 1250], ['12.50', 1250], ['1.234,56', 123456], ['1.234', 123400], ['3 €', 300], ['abc', null], ['1,234', null], ['', null], ['-5', null]];
  for (const [s, w] of c) assert.equal(toCents(s), w, s);
});
test('fechas', () => {
  assert.equal(monday(T), '2026-12-21');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30'); // cambio de hora
  assert.equal(dayInMonth('2027-02', 31), '2027-02-28');
  assert.equal(near('2026-12-25', T), 'Mañana');
});
test('racha diaria: hoy sin marcar no la rompe', () => {
  assert.equal(streak(new Set(['2026-12-23', '2026-12-22']), 7, T).n, 2);
  assert.equal(streak(new Set([T, '2026-12-23', '2026-12-21']), 7, T).n, 2);
  assert.equal(streak(new Set(['2026-12-22']), 7, T).n, 0);
});
test('racha semanal: cuenta semanas cumplidas', () => {
  const s = new Set(['2026-12-14', '2026-12-16', '2026-12-08', '2026-12-10']);
  assert.deepEqual(streak(s, 2, T), { n: 2, unit: 'semana' });
});
test('tareas que se repiten nunca quedan en el pasado', () => {
  assert.equal(nextDue({ due: '2026-12-01', repeat: 'day' }, T), '2026-12-25');
  assert.equal(nextDue({ due: '2026-12-10', repeat: 'week' }, T), '2026-12-31');
  assert.equal(nextDue({ due: '2027-01-31', repeat: 'month' }, T), '2027-02-28');
});
test('dinero del mes y fijos pendientes', () => {
  const m = (id: string, type: 'in' | 'out', cents: number, date: string, fixed = '') => ({ id, type, cents, date, fixed, concept: id, category: 'Casa', at: 0 });
  const moves = [m('a', 'in', 1000, '2026-12-01'), m('b', 'out', 300, '2026-12-02', 'f1'), m('c', 'out', 999, '2026-11-30')];
  const r = money(moves, '2026-12');
  assert.deepEqual([r.income, r.spent, r.net, r.cats], [1000, 300, 700, [['Casa', 300]]]);
  const f = (id: string, day: number) => ({ id, day, type: 'out' as const, cents: 1, concept: id, category: 'Casa', at: 0 });
  assert.deepEqual(pendingFixed([f('f2', 5), f('f1', 1)], moves, '2026-12').map(x => x.id), ['f2']);
});
test('la API rechaza datos que no cuadran', () => {
  const t = { title: 'x', due: '', time: '', prio: false, repeat: '', notes: '', done: '', at: 1 };
  assert.ok(parseOps({ ops: [{ kind: 'task', id: 'a', data: t }] }));
  assert.ok(parseOps({ ops: [{ kind: 'task', id: 'a', data: null }] }));
  for (const bad of [{ kind: 'nope', id: 'a', data: t }, { kind: 'task', id: '../a', data: t }, { kind: 'task', id: 'a', data: { ...t, due: 'ayer' } }, { kind: 'day', id: 'a', data: null }])
    assert.equal(parseOps({ ops: [bad] }), null);
});
test('contraseñas y códigos', async () => {
  const h = await hashPassword('caballo batería');
  assert.ok(!h.includes('caballo'));
  assert.equal(await checkPassword('caballo batería', h), true);
  assert.equal(await checkPassword('otra', h), false);
  const c = recoveryCode();
  assert.match(c, /^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
  assert.equal(cleanCode(c.toLowerCase().replaceAll('-', ' ')).length, 20);
});

const out = (id: string, concept: string, cents: number, date: string, fixed = '') => ({ id, type: 'out' as const, cents, date, fixed, concept, category: 'Otros', at: 0 });
const bill = (id: string, concept: string, cents: number, day: number) => ({ id, type: 'out' as const, cents, concept, category: 'Casa', day, at: 0 });
test('previsión: ritmo diario más fijos que faltan', () => {
  const moves = Array.from({ length: 24 }, (_, i) => out('m' + i, 'Compra ' + i, 1000, addDays(T, -i)));
  const f = forecast(moves, [bill('f', 'Luz', 5000, 28)], T)!;
  assert.deepEqual([f.daily, f.out, f.left, f.end], [1000, 5000, 7, -24000 - 5000 - 7000]);
  assert.equal(forecast(moves.slice(0, 3), [], T), null);
});
test('previsión: una compra enorme no se repite cada día', () => {
  const moves = [...Array.from({ length: 24 }, (_, i) => out('m' + i, 'Compra ' + i, 1000, addDays(T, -i))), out('x', 'Sofá', 90000, addDays(T, -3))];
  assert.equal(forecast(moves, [], T)!.daily, Math.round(22000 / 22));
});
test('suscripciones: detecta el ritmo, no la compra habitual', () => {
  const moves = [out('a', 'Vídeo', 999, '2026-10-05'), out('b', 'vídeo', 999, '2026-11-05'), out('c', 'Vídeo', 1199, '2026-12-05'),
    out('d', 'Súper', 4000, '2026-12-01'), out('e', 'Súper', 4100, '2026-12-08'), out('f', 'Súper', 3900, '2026-12-15'),
    out('g', 'Dominio', 1200, '2025-12-10'), out('h', 'Dominio', 1200, '2026-12-10'), out('i', 'Gas', 100, '2026-10-01'), out('j', 'Gas', 900, '2026-11-01'), out('k', 'Gas', 200, '2026-12-01')];
  const s = subscriptions(moves, [], [], T);
  assert.deepEqual(s.map(x => [x.name, x.every, yearly(x), x.before, x.next]), [['Vídeo', 'month', 14388, 999, '2027-01-05'], ['Dominio', 'year', 1200, 1200, '2027-12-10']]);
  assert.deepEqual(subscriptions(moves, [bill('z', 'Video', 1, 5)], ['dominio'], T), []);
});
const base = (): State => ({ task: [], habit: [], day: [], move: [], fixed: [], goal: [], list: [] });
const todo = (id: string, due: string, time = '') => ({ id, title: id, due, time, prio: false, repeat: '' as const, notes: '', done: '', at: 0, steps: [] });
test('avisos: tarea con hora, una hora antes y también con retraso', () => {
  const s = { ...base(), task: [todo('Dentista', T, '17:00'), todo('Vuelo', '2026-12-25', '00:30')] }, at = (h: number, m = 0) => notices(s, ALERTS, T, h * 60 + m).filter(x => x.key.startsWith('task')).map(x => x.title);
  assert.deepEqual([at(15, 59), at(16), at(16, 40), at(17, 20), at(23, 30)], [[], ['Dentista'], ['Dentista'], [], ['Vuelo']]);
  assert.deepEqual(notices(s, { ...ALERTS, lead: -1 }, T, 16 * 60), []);
});
test('avisos: mañana, racha y noche', () => {
  const day = (id: string, habits: string[]) => ({ id, habits, mood: 0, note: '', focus: 0, am: false, pm: false });
  const s: State = { ...base(), task: [todo('Pan', T)], fixed: [bill('f', 'Alquiler', 60000, 25)], habit: [{ id: 'h', name: 'Leer', icon: '', color: '', goal: 7, archived: false, at: 0 }], day: [1, 2, 3].map(i => day(addDays(T, -i), ['h'])) };
  assert.match(notices(s, ALERTS, T, 520)[0].body, /1 tarea: Pan\. Mañana se cobra Alquiler \(600,00/);
  assert.match(notices(s, ALERTS, T, 1205)[0].title, /Leer/);
  assert.equal(notices(s, ALERTS, T, 1295).map(x => x.key).includes('pm:' + T), true);
  s.day.push({ ...day(T, ['h']), am: true, pm: true });
  for (const m of [520, 1205, 1295]) assert.deepEqual(notices(s, ALERTS, T, m), []);
});
test('hora local de cada persona', () => {
  const n = new Date('2026-12-24T23:30:00Z');
  assert.deepEqual([localNow('Europe/Madrid', n), localNow('America/Bogota', n), localNow('Inventada/Zona', n)], [{ day: '2026-12-25', min: 30 }, { day: T, min: 1110 }, { day: '2026-12-25', min: 30 }]);
});
test('los datos de versiones anteriores siguen valiendo', () => {
  const r = parseOps({ ops: [{ kind: 'settings', id: 'settings', data: { theme: 'auto', accent: 'rojo', budgets: {}, sound: true } }, { kind: 'day', id: T, data: { habits: [], mood: 0, note: '', focus: 0 } }] })!;
  assert.deepEqual((r[0].data as { alerts: object }).alerts, ALERTS); assert.equal((r[1].data as { am: boolean }).am, false);
});
