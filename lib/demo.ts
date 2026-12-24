import { addDays, addMonths, dayInMonth, monthOf, weekday } from './dates.ts';
import type { Item } from './schema.ts';
import type { State } from './logic.ts';
import { DEFAULTS, empty } from './store.ts';

const DONE = ['Poner la lavadora', 'Llevar el abrigo a la tintorería', 'Pagar la comunidad', 'Hacer la compra', 'Escribir a Marta', 'Cambiar la bombilla del pasillo', 'Recoger el paquete', 'Preparar la comida de mañana', 'Comprar billetes de tren', 'Limpiar el horno', 'Pedir hora en la peluquería'];

/** Datos inventados para la vista previa, siempre alrededor de la fecha de hoy. */
export function seed(t: string) {
  let x = 7;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const s: State = empty();
  s.habit = ([['h1', 'Leer un rato', 'libro', 'azul', 7], ['h2', 'Moverme', 'zapatilla', 'naranja', 4], ['h3', 'Beber agua', 'agua', 'turquesa', 7], ['h4', 'Cenar sin móvil', 'cubiertos', 'rosa', 5]] as const)
    .map(([id, name, icon, color, goal], at) => ({ id, name, icon, color, goal, archived: false, at }));
  const odds = [0.82, 0.55, 0.78, 0.66];
  for (let i = 200; i >= 0; i--) {
    const id = addDays(t, -i), wave = 0.12 * Math.sin(i / 11);
    const habits = i === 0 ? ['h3'] : s.habit.filter((h, k) => (h.id === 'h1' && i < 12) || rnd() < odds[k] + wave).map(h => h.id);
    const mood = i === 0 ? 0 : Math.max(1, Math.min(5, Math.round(2.3 + habits.length * 0.35 + (habits.includes('h2') ? 0.6 : 0) + (weekday(id) > 3 ? 0.4 : 0) + rnd() * 1.4 - 0.7)));
    const day: Item<'day'> = { id, habits, mood, note: '', focus: i && weekday(id) < 5 && rnd() < 0.6 ? pick([25, 50, 50, 75]) : 0, am: false, pm: false };
    s.day.push(day);
  }
  s.day.find(d => d.id === addDays(t, -1))!.note = 'Paseo largo al salir. He dormido mejor.';

  s.fixed = [
    { id: 'f1', type: 'out', cents: 64000, concept: 'Alquiler', category: 'Casa', day: 1, at: 1 },
    { id: 'f2', type: 'out', cents: 3490, concept: 'Internet y móvil', category: 'Casa', day: 12, at: 2 },
    { id: 'f3', type: 'out', cents: 1099, concept: 'Música', category: 'Suscripciones', day: 28, at: 3 },
    { id: 'f4', type: 'in', cents: 172000, concept: 'Nómina', category: 'Nómina', day: 1, at: 4 },
  ];
  const buys: [string, string, number, number][] = [
    ['Supermercado', 'Comida', 2200, 6200], ['Café y tostada', 'Comida', 280, 520], ['Cena fuera', 'Comida', 1600, 3400], ['Abono transporte', 'Transporte', 1000, 2200],
    ['Cine', 'Ocio', 750, 1100], ['Libro', 'Ocio', 1200, 2200], ['Farmacia', 'Salud', 500, 1800], ['Camiseta', 'Ropa', 1500, 3500], ['Cañas', 'Ocio', 700, 1600],
  ];
  let n = 0;
  const add = (date: string, type: 'in' | 'out', concept: string, category: string, cents: number, fixed = '') =>
    s.move.push({ id: 'm' + n++, type, cents, concept, category, date, fixed, at: n });
  for (let k = 5; k >= 0; k--) {
    const m = addMonths(monthOf(t), -k);
    // El día 28 siempre queda por apuntar este mes: así se ve cómo funcionan los fijos.
    for (const f of s.fixed) { const d = dayInMonth(m, f.day); if (d <= t && !(k === 0 && f.id === 'f3')) add(d, f.type, f.concept, f.category, f.cents, f.id); }
    for (let i = 1; i <= 31; i++) {
      const d = dayInMonth(m, i);
      if (+d.slice(8) !== i || d > t) break;
      if (rnd() < 0.62) { const b = pick(buys); add(d, 'out', b[0], b[1], Math.round((b[2] + rnd() * (b[3] - b[2])) / 5) * 5); }
    }
  }
  // Cobros que nadie ha marcado como fijos: los encuentra el detector.
  for (let k = 5; k >= 0; k--) for (const [name, d, cents, more] of [['Series y películas', 7, 1299, 1499], ['Fotos en la nube', 16, 299, 299], ['Gimnasio', 3, 2990, 2990]] as const) {
    const date = dayInMonth(addMonths(monthOf(t), -k), d), newest = k === 0 || (k === 1 && dayInMonth(monthOf(t), d) > t);
    if (date <= t) add(date, 'out', name, name === 'Gimnasio' ? 'Salud' : 'Suscripciones', newest ? more : cents);
  }
  const step = (id: string, text: string, done = false) => ({ id, text, done });
  const task = (id: string, title: string, due: string, o: Partial<Item<'task'>> = {}): Item<'task'> => ({ id, title, due, time: '', prio: false, repeat: '', notes: '', done: '', steps: [], at: n++, ...o });
  s.task = [
    task('t1', 'Pedir cita para la revisión', addDays(t, -1)),
    task('t2', 'Comprar fruta y pan', t),
    task('t3', 'Llamar a la abuela', t, { time: '19:30', prio: true }),
    task('t4', 'Regar las plantas', t, { repeat: 'week' }),
    task('t5', 'Clase de cerámica', addDays(t, 1), { time: '18:00', repeat: 'week' }),
    task('t6', 'Reservar mesa para el cumple de Leo', addDays(t, 3), { notes: 'Somos ocho. Mejor terraza.', steps: [step('p1', 'Preguntar quién viene', true), step('p2', 'Mirar tres sitios', true), step('p3', 'Llamar y reservar'), step('p4', 'Encargar la tarta')] }),
    task('t7', 'Pasar la ITV', addDays(t, 16)),
    task('t8', 'Ordenar las fotos del verano', ''),
    task('t9', 'Devolver el libro a la biblioteca', t, { done: t }),
    ...Array.from({ length: 24 }, (_, i) => task('d' + i, DONE[i % DONE.length], addDays(t, -1 - Math.floor(i * 0.7)), { done: addDays(t, -1 - Math.floor(i * 0.7)) })),
  ];
  s.list = [
    { id: 'l1', name: 'Compra', icon: 'carrito', color: 'verde', at: 1, items: [step('c1', 'Tomates'), step('c2', 'Yogures'), step('c3', 'Aceite'), step('c4', 'Café', true), step('c5', 'Papel de cocina'), step('c6', 'Huevos', true)] },
    { id: 'l2', name: 'Maleta para Lisboa', icon: 'maleta', color: 'azul', at: 2, items: [step('e1', 'DNI', true), step('e2', 'Cargador'), step('e3', 'Zapatillas cómodas'), step('e4', 'Paraguas'), step('e5', 'Auriculares', true)] },
  ];
  s.goal = [
    { id: 'g1', name: 'Viaje a Lisboa', target: 90000, saved: 58500, color: 'naranja', due: addDays(t, 95), at: 1 },
    { id: 'g2', name: 'Colchón de emergencia', target: 300000, saved: 124000, color: 'verde', due: '', at: 2 },
  ];
  return { data: s, settings: { ...DEFAULTS, budgets: { Comida: 32000, Ocio: 9000, Transporte: 6000, Ropa: 6000 } } };
}
