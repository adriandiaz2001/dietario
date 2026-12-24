import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayInMonth, monday, near } from '../lib/dates.ts';
import { money, nextDue, pendingFixed, streak, toCents } from '../lib/logic.ts';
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
