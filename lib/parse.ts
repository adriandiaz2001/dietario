import { addDays, addMonths, dayInMonth, iso, monthOf, toDate, weekday } from './dates.ts';
import { plain, toCents } from './logic.ts';
import { spoken } from './spoken.ts';

export type Parsed =
  | { kind: 'task'; title: string; due: string; time: string; prio: boolean; repeat: '' | 'day' | 'week' | 'month' }
  | { kind: 'move'; type: 'in' | 'out'; cents: number; concept: string; category: string; date: string }
  | { kind: 'habit'; name: string; goal: number }
  | { kind: 'list'; name: string; items: string[] };

const DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NUM: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7 };

const WORDS: [string, RegExp][] = [
  ['Comida', /\b(comida|cafe|super|supermercado|mercado|mercadona|lidl|carrefour|aldi|pan|panaderia|fruta|cena|almuerzo|desayuno|restaurante|menu|pizza|sushi|compra)\b/],
  ['Transporte', /\b(gasolina|diesel|metro|bus|autobus|taxi|uber|cabify|tren|renfe|parking|peaje|bici)\b/],
  ['Casa', /\b(alquiler|hipoteca|luz|agua|gas|internet|muebles?|ikea|comunidad|limpieza)\b/],
  ['Suscripciones', /\b(netflix|spotify|hbo|disney|prime|suscripcion|icloud|movil|gimnasio)\b/],
  ['Salud', /\b(farmacia|medico|dentista|fisio|gafas|optica|psicologo)\b/],
  ['Ocio', /\b(cine|concierto|teatro|bar|cana|canas|cerveza|cervezas|copas|libro|juego|museo|entradas?)\b/],
  ['Ropa', /\b(ropa|zapatos|zapatillas|camisa|camiseta|pantalon|abrigo|zara)\b/],
  ['Regalos', /\b(regalos?|flores|cumple)\b/],
  ['Viajes', /\b(viaje|vuelo|hotel|airbnb|avion|maleta)\b/],
];
export function guessCategory(text: string, type: 'in' | 'out') {
  const p = plain(text);
  if (type === 'in') return /\b(nomina|sueldo|salario)\b/.test(p) ? 'Nómina' : 'Ingresos extra';
  return WORDS.find(([, r]) => r.test(p))?.[0] ?? 'Otros';
}

/** Entiende una frase corta en español y la convierte en tarea, movimiento o hábito. */
export function parse(input: string, t: string): Parsed | null {
  const list = asList(input.trim().replace(/\s+/g, ' '));
  if (list) return list;
  let text = ' ' + spoken(input) + ' ';
  if (!text.trim()) return null;
  // Busca sin acentos (misma longitud en NFC) y quita del texto original lo reconocido.
  text = text.normalize('NFC');
  const take = (r: RegExp) => {
    const flat = [...text].map(c => (c === ' ' ? c : plain(c) || c)).join('');
    const m = flat.match(r);
    if (m) text = text.slice(0, m.index!) + ' ' + text.slice(m.index! + m[0].length);
    return m;
  };

  if (take(/^ habito:? /)) {
    let goal = 7;
    const g = take(/ (\d|un|una|dos|tres|cuatro|cinco|seis|siete) (?:veces?|dias?) (?:a la|por) semana(?= )/);
    if (g) goal = Math.min(7, Math.max(1, NUM[g[1]] ?? +g[1])); else take(/ (?:cada dia|todos los dias)(?= )/);
    const name = tidy(text);
    return name ? { kind: 'habit', name, goal } : null;
  }

  const prio = !!take(/ ?!+(?= )/);
  let repeat: '' | 'day' | 'week' | 'month' = '', due = '';
  let m = take(/ (?:cada dia|todos los dias|cada (?:manana|noche)|cada semana|cada mes)(?= )/);
  if (m) repeat = m[0].includes('semana') ? 'week' : m[0].includes('mes') ? 'month' : 'day';
  const onDay = (name: string, later: boolean) => { const n = (DAYS.indexOf(name.replace(/s$/, name === 'sabados' || name === 'domingos' ? '' : 's')) - weekday(t) + 7) % 7; return addDays(t, n === 0 && later ? 7 : n); };
  if (!repeat && (m = take(/ (?:cada|todos los) (lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)(?= )/))) { repeat = 'week'; due = onDay(m[1], false); }

  if (!due) {
    // "por la mañana" es un momento del día, no el día siguiente.
    if (take(/ pasado manana(?= )/)) due = addDays(t, 2);
    else if (take(/ (?:anteayer|antes de ayer)(?= )/)) due = addDays(t, -2);
    else if (take(/(?<! (?:la|esta|una|media)) manana(?= )/)) due = addDays(t, 1);
    else if (take(/ ayer(?= )/)) due = addDays(t, -1);
    else if (take(/ (?:hoy|esta noche|esta tarde)(?= )/)) due = t;
    else if ((m = take(/ (?:dentro de|en) (\d{1,3}|una?|dos|tres|cuatro|cinco|seis|siete) (dias?|semanas?|mes(?:es)?)(?= )/))) {
      const n = NUM[m[1]] ?? +m[1];
      due = m[2].startsWith('mes') ? dayInMonth(addMonths(monthOf(t), n), toDate(t).getDate()) : addDays(t, n * (m[2].startsWith('sem') ? 7 : 1));
    } else if ((m = take(new RegExp(` (?:el )?(\\d{1,2}) de (${MONTHS.join('|')})(?: (?:de |del )?(\\d{4}))?(?= )`)))) due = future(+m[1], MONTHS.indexOf(m[2]) + 1, m[3] ? +m[3] : 0, t);
    else if ((m = take(/ (?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?= )/))) due = future(+m[1], +m[2], m[3] ? +m[3] : 0, t);
    else if ((m = take(/ (?:el |este )(?:proximo )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: que viene)?(?= )/))) due = onDay(m[1], true);
  }

  // Dinero: con símbolo, con signo o con un verbo claro. Un número suelto ("comprar 2 entradas") no basta.
  const verb = take(/^ (gaste|gastado|he gastado|pague|he pagado|cobre|he cobrado|ingreso|ingrese|gasto) /);
  const AM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
  const a = take(new RegExp(` ([+-])? ?${AM} ?(?:€|euros?|eur)(?= )`)) || take(new RegExp(` ([+-])${AM}(?= )`))
    || take(/ ()(\d+,\d{1,2})(?= )/) || (verb && take(new RegExp(` ()${AM}(?= )`)));
  if (a) {
    const cents = toCents(a[2]);
    if (cents) {
      const type = a[1] === '+' || (verb && /cobr|ingres/.test(verb[1])) || (a[1] !== '-' && !verb && /\b(nomina|sueldo|salario)\b/.test(plain(text))) ? 'in' : 'out';
      const concept = tidy(text.replace(/^\s*(?:en|de|por)\s+/i, ' ')), category = guessCategory(concept, type);
      return { kind: 'move', type, cents, concept: concept || category, category, date: due && due <= t ? due : t };
    }
  }

  let time = '';
  if ((m = take(/ (?:a las? |sobre las? )(\d{1,2})(?:[:.h](\d{2}))?(?: y (media|cuarto))? ?(?:h|horas)?(?: (?:de|por) la (manana|tarde|noche))?(?= )/) || take(/ (\d{1,2}):(\d{2})()()(?= )/))) {
    let h = +m[1]; const min = m[2] ? +m[2] : m[3] === 'media' ? 30 : m[3] ? 15 : 0;
    if ((m[4] === 'tarde' || m[4] === 'noche') && h < 12) h += 12;
    if (h < 24 && min < 60) { time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`; due ||= t; }
  }
  const title = tidy((verb ? verb[0] : '') + text);
  return title ? { kind: 'task', title, due: due || (repeat ? t : ''), time, prio, repeat } : null;
}

function future(d: number, m: number, y: number, t: string) {
  const make = (yy: number) => { const x = new Date(yy, m - 1, d); return x.getMonth() === m - 1 ? iso(x) : ''; };
  if (y) return make(y);
  const now = +t.slice(0, 4), s = make(now);
  // Una fecha de hace meses se refiere al año que viene; una de hace poco, a este.
  return s && s < addDays(t, -60) ? make(now + 1) : s;
}
const tidy = (s: string) => { const x = s.replace(/\s+/g, ' ').replace(/^[\s,.;:]+|[\s,;:]+$/g, ''); return x.charAt(0).toUpperCase() + x.slice(1); };

/** «lista maleta: cargador, bañador» o «añade leche y pan a la compra». */
function asList(s: string): Parsed | null {
  const of = '(?:del? (?:la |las |los |el )?)?', a = s.match(new RegExp(`^lista ${of}([^:]{1,60}): ?(.+)$`, 'i')), b = a ? null : s.match(new RegExp(`^(?:añade|añadir|pon|poner|apunta|mete) (.+) (?:a|en) la (?:lista ${of}(.{1,60})|(compra))$`, 'i'));
  const name = a?.[1] ?? b?.[2] ?? b?.[3], items = (a?.[2] ?? b?.[1])?.split(/,| y (?=\S)/).map(tidy).filter(Boolean).slice(0, 50);
  return name && items?.length ? { kind: 'list', name: tidy(name), items: items.map(x => x.slice(0, 200)) } : null;
}
