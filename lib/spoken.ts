/** Pasa a cifras los números dichos con palabras, solo donde se sabe que son un importe, una hora o un plazo. */
const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LOW = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
const TENS = ['treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUND = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const low = (w?: string) => (w === 'un' || w === 'una' ? 1 : w === 'veintiun' ? 21 : w ? LOW.indexOf(w) : -1);

/** Lee un número desde la palabra i. Devuelve su valor y dónde termina. */
function read(w: string[], i: number): [number, number] | null {
  if (/^\d{1,5}$/.test(w[i] ?? '')) return [+w[i], i + 1];
  const start = i;
  const small = (): number => {
    let n = 0; const at = i;
    if (w[i] === 'cien') { i++; return 100; }
    const h = HUND.indexOf(w[i] || '-'); if (h > 0) { n = h * 100; i++; }
    const d = TENS.indexOf(w[i]);
    if (d >= 0) { n += 30 + d * 10; i++; const u = low(w[i + 1]); if (w[i] === 'y' && u > 0 && u < 10) { n += u; i += 2; } }
    else { const l = low(w[i]); if (l >= 0) { n += l; i++; } }
    return i > at ? n : -1;
  };
  let n = small();
  if (w[i] === 'mil') { i++; n = (n < 0 ? 1 : n) * 1000; const r = small(); if (r > 0) n += r; }
  return i > start ? [n, i] : null;
}

const two = (n: number) => String(n).padStart(2, '0');
export function spoken(text: string) {
  const raw = text.trim().split(/\s+/), w = raw.map(x => flat(x).replace(/[.,;:]+$/, '')), out: string[] = [];
  for (let i = 0; i < raw.length;) {
    const a = read(w, i), prev = w[i - 1] ?? '';
    if (!a) { out.push(raw[i++]); continue; }
    const [n, e] = a, b = read(w, e), ends = (k: number) => k >= w.length || ['de', 'en', 'del', 'por', 'ayer', 'hoy', 'anteayer', 'euros', 'euro'].includes(w[k]);
    if ((prev === 'las' || prev === 'la') && w[i - 2] === 'a') {
      if (b && b[0] >= 10 && b[0] < 60) { out.push(`${n}:${b[0]}`); i = b[1]; } else { out.push(String(n)); i = e; }
      continue;
    }
    if (/^euros?$/.test(w[e] ?? '')) {
      const c = ['con', 'y'].includes(w[e + 1]) ? read(w, e + 2) : null;
      if (['con', 'y'].includes(w[e + 1]) && w[e + 2] === 'medio') { out.push(`${n},50 €`); i = e + 3; }
      else if (c && c[0] < 100) { out.push(`${n},${two(c[0])} €`); i = c[1] + (/^(centimos?|euros?)$/.test(w[c[1]] ?? '') ? 1 : 0); }
      else { out.push(`${n} €`); i = e + 1; }
      continue;
    }
    const c = w[e] === 'con' ? read(w, e + 1) : null;
    if (c && c[0] < 100 && ends(c[1])) { out.push(`${n},${two(c[0])} €`); i = c[1] + (/^euros?$/.test(w[c[1]] ?? '') ? 1 : 0); continue; }
    if (b && n < 1000 && b[0] >= 10 && b[0] < 100 && ends(b[1]) && !read(w, i - 1) && i > 0 && !['al', 'numero', 'telefono', 'portal', 'planta', 'linea'].includes(prev)) { out.push(`${n},${b[0]} €`); i = b[1] + (/^euros?$/.test(w[b[1]] ?? '') ? 1 : 0); continue; }
    if (/^(gaste|pague|cobre|ingrese|gastado|pagado|cobrado)$/.test(prev) || /^(dias?|semanas?|mes|meses|veces|vez)$/.test(w[e] ?? '')) { out.push(String(n)); i = e; continue; }
    while (i < e) out.push(raw[i++]);
  }
  return out.join(' ');
}
