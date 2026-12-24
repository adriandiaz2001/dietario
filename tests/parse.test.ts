import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../lib/parse.ts';

const T = '2026-12-24'; // jueves
const task = (x: object) => ({ kind: 'task', due: '', time: '', prio: false, repeat: '', ...x });
const move = (x: object) => ({ kind: 'move', type: 'out', date: T, ...x });
const cases: [string, object | null][] = [
  ['', null],
  ['Comprar pan', task({ title: 'Comprar pan' })],
  ['Comprar 2 entradas mañana', task({ title: 'Comprar 2 entradas', due: '2026-12-25' })],
  ['Dentista el viernes a las 17', task({ title: 'Dentista', due: '2026-12-25', time: '17:00' })],
  ['Llamar a mamá el jueves', task({ title: 'Llamar a mamá', due: '2026-12-31' })],
  ['cena con Ana pasado mañana a las 9 y media de la noche', task({ title: 'Cena con Ana', due: '2026-12-26', time: '21:30' })],
  ['Correr por la mañana', task({ title: 'Correr por la mañana' })],
  ['Regar las plantas cada semana', task({ title: 'Regar las plantas', due: T, repeat: 'week' })],
  ['Yoga cada lunes', task({ title: 'Yoga', due: '2026-12-28', repeat: 'week' })],
  ['Fútbol todos los domingos', task({ title: 'Fútbol', due: '2026-12-27', repeat: 'week' })],
  ['Renovar el DNI 15 de enero !', task({ title: 'Renovar el DNI', due: '2027-01-15', prio: true })],
  ['Cumple de Leo 3/2', task({ title: 'Cumple de Leo', due: '2027-02-03' })],
  ['ITV en 2 semanas', task({ title: 'ITV', due: '2027-01-07' })],
  ['Reunión 10:30', task({ title: 'Reunión', due: T, time: '10:30' })],
  ['café 2,50 ayer', move({ cents: 250, concept: 'Café', category: 'Comida', date: '2026-12-23' })],
  ['gasté 1.250,40 € en el vuelo', move({ cents: 125040, concept: 'El vuelo', category: 'Viajes' })],
  ['Cine 9€', move({ cents: 900, concept: 'Cine', category: 'Ocio' })],
  ['pagué 40 de gasolina', move({ cents: 4000, concept: 'Gasolina', category: 'Transporte' })],
  ['+1850 nómina', move({ type: 'in', cents: 185000, concept: 'Nómina', category: 'Nómina' })],
  ['cobré 60 euros por clases', move({ type: 'in', cents: 6000, concept: 'Clases', category: 'Ingresos extra' })],
  ['hábito meditar 3 veces por semana', { kind: 'habit', name: 'Meditar', goal: 3 }],
  ['café dos cincuenta', move({ cents: 250, concept: 'Café', category: 'Comida' })],
  ['café 2 50', move({ cents: 250, concept: 'Café', category: 'Comida' })],
  ['gasté veintitrés euros con cuarenta en gasolina', move({ cents: 2340, concept: 'Gasolina', category: 'Transporte' })],
  ['cobré mil doscientos euros de nómina', move({ type: 'in', cents: 120000, concept: 'Nómina', category: 'Nómina' })],
  ['cine nueve con treinta ayer', move({ cents: 930, concept: 'Cine', category: 'Ocio', date: '2026-12-23' })],
  ['cena treinta y cinco euros', move({ cents: 3500, concept: 'Cena', category: 'Comida' })],
  ['Médico mañana a las nueve y media', task({ title: 'Médico', due: '2026-12-25', time: '09:30' })],
  ['Fisio a las cinco de la tarde', task({ title: 'Fisio', due: T, time: '17:00' })],
  ['Tren a las ocho cuarenta', task({ title: 'Tren', due: T, time: '08:40' })],
  ['Comprar dos entradas', task({ title: 'Comprar dos entradas' })],
  ['Llamar al 91 234 56 78', task({ title: 'Llamar al 91 234 56 78' })],
  ['ITV en veinte días', task({ title: 'ITV', due: '2027-01-13' })],
  ['lista maleta: cargador, bañador y toalla', { kind: 'list', name: 'Maleta', items: ['Cargador', 'Bañador', 'Toalla'] }],
  ['añade leche y pan a la compra', { kind: 'list', name: 'Compra', items: ['Leche', 'Pan'] }],
  ['añade tornillos a la lista del trastero', { kind: 'list', name: 'Trastero', items: ['Tornillos'] }],
  ['hábito: leer cada día', { kind: 'habit', name: 'Leer', goal: 7 }],
];
for (const [s, want] of cases) test(s || '(vacío)', () => assert.deepEqual(parse(s, T), want));
