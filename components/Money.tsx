'use client';
import { useState, type FormEvent } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, TrendingUp, X, Minus, PiggyBank, Plus, Search } from 'lucide-react';
import { addMonths, cap, dayInMonth, daysIn, diff, fmt, monthOf, near } from '@/lib/dates';
import { CATEGORIES, eur, forecast, money, pendingFixed, plain, subscriptions, toCents, yearly, type Fixed, type Goal, type Sub } from '@/lib/logic';
import { download } from '@/lib/download';
import { newId } from '@/lib/store';
import { Bar, Empty, Field, Modal, useApp, useWidth, vars } from './ui';

/** Gasto acumulado día a día, comparado con el mes anterior. */
function Pace({ month, aim }: { month: string; aim?: number }) {
  const { s: { data }, t } = useApp(), [ref, w] = useWidth<HTMLDivElement>(), [at, setAt] = useState<number | null>(null);
  const run = (m: string, upto: number) => { let a = 0; const by: Record<number, number> = {}; for (const x of data.move) if (x.type === 'out' && monthOf(x.date) === m) by[+x.date.slice(8)] = (by[+x.date.slice(8)] || 0) + x.cents; return Array.from({ length: upto }, (_, i) => (a += by[i + 1] || 0)); };
  const cur = monthOf(t), days = daysIn(month), prev = addMonths(month, -1);
  const now = run(month, month === cur ? +t.slice(8) : month < cur ? days : 0), old = run(prev, daysIn(prev)), H = 210, B = 26, T = 14;
  const max = Math.max(1, ...now, ...old, aim ?? 0) * 1.05, x = (i: number) => 2 + (i / Math.max(1, 30)) * (w - 4), y = (v: number) => H - B - (v / max) * (H - B - T);
  // Escalones: el gasto no crece entre un día y otro.
  const line = (l: number[]) => l.map((v, i) => (i ? `H${x(i)}V${y(v)}` : `M${x(0)} ${y(v)}`)).join('');
  const i = at ?? now.length - 1, end = now[i] ?? 0;
  return (
    <div className="pace" ref={ref} onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(now.length - 1, Math.round(((e.clientX - r.left) / r.width) * 30)))); }} onPointerLeave={() => setAt(null)}>
      <p>{now.length ? <><b>{eur(end)}</b> hasta el día {i + 1}. {old[i] != null && old.at(-1)! > 0 && <span>En {fmt(prev + '-01', { month: 'long' })} llevabas {eur(old[i])}.</span>}</> : 'Este mes aún no ha empezado.'}</p>
      {w > 0 && <svg width={w} height={H} role="img" aria-label="Gasto acumulado del mes comparado con el anterior">
        {old.at(-1)! > 0 && <path className="old" d={line(old)} />}
        {now.length > 0 && <><path className="area" d={`${line(now)}V${H - B}H${x(0)}Z`} /><path className="now" d={line(now)} /><line x1={x(i)} x2={x(i)} y1={y(end)} y2={H - B} /><circle cx={x(i)} cy={y(end)} r="5" />{aim != null && now.length < days && <><path className="aim" d={`M${x(now.length - 1)} ${y(now.at(-1)!)}L${x(days - 1)} ${y(aim)}`} /><circle className="aimed" cx={x(days - 1) - 4} cy={y(aim)} r="4" /></>}</>}
        {[1, 10, 20, 30].map(d => <text key={d} x={x(d - 1)} y={H - 6} textAnchor={d === 1 ? 'start' : d === 30 ? 'end' : 'middle'}>{d}</text>)}
        {old.at(-1)! > 0 && <text x={w - 2} y={aim != null ? y(Math.min(old.at(-1)!, aim)) + 24 : Math.max(12, y(old.at(-1)!) - 7)} textAnchor="end">{cap(fmt(prev + '-01', { month: 'long' }))}</text>}
      </svg>}
    </div>
  );
}

export function Money() {
  const { s: { data, settings }, store, t, edit, toast } = useApp();
  const cur = monthOf(t), [month, setMonth] = useState(cur), [q, setQ] = useState(''), [budget, setBudget] = useState(false), [all, setAll] = useState(false);
  const m = money(data.move, month), due = month > cur ? [] : pendingFixed(data.fixed, data.move, month), label = fmt(month + '-01', { month: 'long' });
  const list = m.list.filter(x => (x.concept + ' ' + x.category).toLowerCase().includes(q.trim().toLowerCase())), shown = all || q ? list : list.slice(0, 14);
  const cats = [...new Set([...m.cats.map(c => c[0]), ...Object.keys(settings.budgets)])].map(c => ({ c, v: m.cats.find(x => x[0] === c)?.[1] ?? 0, b: settings.budgets[c] ?? 0 })).sort((a, b) => b.v - a.v), top = Math.max(1, ...cats.map(c => c.v));
  const date = month === cur ? t : month + '-01', f = month === cur ? forecast(data.move, data.fixed, t) : null, subs = subscriptions(data.move, data.fixed, settings.ignored, t);

  function book(f: Fixed) {
    const id = newId();
    store.put('move', { id, type: f.type, cents: f.cents, concept: f.concept, category: f.category, date: dayInMonth(month, f.day), fixed: f.id, at: Date.now() });
    toast(`${f.concept} apuntado`, () => store.del('move', id));
  }
  function csv() {
    const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`;
    download(`dietario-${month}.csv`, '\ufeff' + ['Fecha;Tipo;Concepto;Categoría;Importe', ...m.list.map(x => [x.date, x.type === 'in' ? 'Ingreso' : 'Gasto', cell(x.concept), cell(x.category), ((x.type === 'in' ? x.cents : -x.cents) / 100).toFixed(2).replace('.', ',')].join(';'))].join('\r\n'), 'text/csv');
  }
  return (
    <div className="page">
      <header className="top"><h1>Dinero</h1>
        <div className="pager"><button className="ico" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior"><ChevronLeft size={20} /></button><span>{cap(fmt(month + '-01', { month: 'long', ...(month.slice(0, 4) !== t.slice(0, 4) && { year: 'numeric' }) }))}</span><button className="ico" disabled={month >= cur} onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente"><ChevronRight size={20} /></button></div>
        <button className="btn" onClick={() => edit('move', null, { date })}><Plus size={18} /> Movimiento</button></header>

      <div className="mgrid">
        <section className="card hero-money"><div className="figs"><div><p>Te queda</p><b className={m.net < 0 ? 'late' : ''}>{eur(m.net)}</b></div><div><p>Ha entrado</p><b>{eur(m.income)}</b></div><div><p>Ha salido</p><b>{eur(m.spent)}</b></div></div><Pace month={month} aim={f?.spent} /></section>

        {f && <Ahead f={f} net={m.net} name={label} />}

        <section className="card"><header><h2>En qué se va</h2><button className="link" onClick={() => setBudget(true)}>Presupuesto</button></header>
          {cats.length ? <ul className="cats">{cats.map(({ c, v, b }) => <li key={c}><p><b>{c}</b><span>{eur(v, false)}{b > 0 && ` de ${eur(b, false)}`}</span></p><Bar value={b ? v / b : v / top} over={b > 0 && v > b} /></li>)}</ul> : <Empty title={`Sin gastos en ${label}.`} />}</section>

        <section className="card"><header><h2>Fijos del mes</h2><button className="ico" onClick={() => edit('fixed')} aria-label="Añadir fijo"><Plus size={20} /></button></header>
          {data.fixed.length ? <ul className="rows">{[...data.fixed].sort((a, b) => a.day - b.day).map(f => { const wait = due.includes(f); return <li key={f.id} className={wait ? '' : 'ok'}><button className="body" onClick={() => edit('fixed', f)}><span>{f.concept}</span><small>Día {f.day}</small></button><b className={f.type}>{f.type === 'in' ? '+' : ''}{eur(f.cents)}</b>{wait ? <button className="chip" onClick={() => book(f)}>Apuntar</button> : month <= cur ? <span className="okd" title="Apuntado"><Check size={18} /></span> : null}</li>; })}</ul>
            : <Empty title="Alquiler, internet, la nómina… Guárdalos una vez y cada mes los apuntas con un toque." />}</section>

        {subs.length > 0 && <Subs list={subs} />}

        <section className="card wide"><header><h2>Huchas</h2><button className="ico" onClick={() => edit('goal')} aria-label="Añadir hucha"><Plus size={20} /></button></header>
          {data.goal.length ? <div className="jars">{[...data.goal].sort((a, b) => a.at - b.at).map(g => <Jar key={g.id} g={g} />)}</div> : <Empty title="Ponle nombre a lo que quieres ahorrar y ve llenándola."><button className="btn ghost" onClick={() => edit('goal')}><PiggyBank size={18} /> Crear una hucha</button></Empty>}</section>

        <section className="card wide"><header><h2>Movimientos</h2><label className="search"><Search size={18} aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar movimientos" /></label>{m.list.length > 0 && <button className="ico" onClick={csv} title="Descargar CSV" aria-label="Descargar CSV"><Download size={19} /></button>}</header>
          {list.length ? <ul className="rows moves">{shown.map((x, i) => <li key={x.id} className={shown[i - 1]?.date !== x.date ? 'first' : ''}><time>{shown[i - 1]?.date !== x.date ? near(x.date, t) : ''}</time><button className="body" onClick={() => edit('move', x)}><span>{x.concept}</span><small>{x.category}</small></button><b className={x.type}>{x.type === 'in' ? '+' : ''}{eur(x.cents)}</b></li>)}</ul>
            : <Empty title={q ? 'Ningún movimiento coincide con la búsqueda.' : `Nada apuntado en ${label}. Prueba a escribir arriba «café 2,50».`} />}
          {shown.length < list.length && <button className="link more" onClick={() => setAll(true)}>Ver los {list.length}</button>}</section>
      </div>
      {budget && <Budgets onClose={() => setBudget(false)} />}
    </div>
  );
}

/** De dónde sale la previsión: cuatro líneas que suman. */
function Ahead({ f, net, name }: { f: NonNullable<ReturnType<typeof forecast>>; net: number; name: string }) {
  const rows: [string, number][] = [['Te queda hoy', net], ...(f.income ? [['Ingresos fijos por llegar', f.income] as [string, number]] : []), ...(f.out ? [['Gastos fijos por llegar', -f.out] as [string, number]] : []), ...(f.left ? [[`${f.left === 1 ? '1 día' : f.left + ' días'} a ${eur(f.daily, false)}, tu gasto habitual`, -f.daily * f.left] as [string, number]] : [])];
  return (
    <section className="card wide ahead"><div><h2>A este ritmo</h2><p className={'big' + (f.end < 0 ? ' late' : '')}>{eur(f.end, false)}</p><p className="sub">{f.end < 0 ? `te faltarán al acabar ${name}` : `te quedarán al acabar ${name}`}</p></div>
      <ul className="rows">{rows.map(([k, v], i) => <li key={k}><span className="body">{k}</span><b className={i && v > 0 ? 'in' : ''}>{i && v > 0 ? '+' : ''}{eur(v)}</b></li>)}</ul></section>
  );
}

/** Cobros que se repiten, encontrados entre los movimientos. */
function Subs({ list }: { list: Sub[] }) {
  const { store, s: { data, settings }, t, toast, edit } = useApp(), total = list.filter(x => !x.stale).reduce((a, x) => a + yearly(x), 0);
  function pin(x: Sub) {
    const id = newId(), paid = data.move.find(m => m.id === x.ids.at(-1) && monthOf(m.date) === monthOf(t));
    store.put('fixed', { id, type: 'out', cents: x.cents, concept: x.name, category: 'Suscripciones', day: +x.last.slice(8), at: Date.now() });
    if (paid) store.put('move', { ...paid, fixed: id });
    toast('Pasada a fijos', () => { store.del('fixed', id); if (paid) store.put('move', paid); });
  }
  function hide(x: Sub) { store.settings({ ignored: [...settings.ignored, plain(x.name)].slice(-300) }); toast('No volverá a salir', () => store.settings({ ignored: settings.ignored })); }
  return (
    <section className="card wide subs"><div><h2>Suscripciones</h2><p className="big">{eur(total, false)}</p><p className="sub">al año, unos {eur(total / 12, false)} al mes</p></div>
      <ul className="rows">{list.map(x => <li key={x.name + x.fixed}>
        <button className="body" onClick={() => { const it = x.fixed ? data.fixed.find(f => f.concept === x.name && f.category === 'Suscripciones') : data.move.find(m => m.id === x.ids.at(-1)); if (it) edit(x.fixed ? 'fixed' : 'move', it); }}><span>{x.name}</span><small>{x.stale ? `Sin cobros desde el ${fmt(x.last, { day: 'numeric', month: 'long' })}. ¿La has cancelado?` : x.fixed ? 'En tus fijos' : `Próximo cobro, ${near(x.next, t).toLowerCase()}`}{!x.stale && x.cents > x.before && <i className="late"><TrendingUp size={14} /> Antes {eur(x.before)}</i>}</small></button>
        <b>{eur(x.cents)}<small> {x.every === 'month' ? 'al mes' : 'al año'}</small></b>
        {!x.fixed && <span className="two-acts">{x.every === 'month' && !x.stale && <button className="chip" aria-label={`Pasar ${x.name} a fijos`} onClick={() => pin(x)}>Pasar a fijos</button>}<button className="ico" title="No es una suscripción" aria-label={`${x.name} no es una suscripción`} onClick={() => hide(x)}><X size={18} /></button></span>}</li>)}</ul></section>
  );
}

function Jar({ g }: { g: Goal }) {
  const { edit, t } = useApp(), [move, setMove] = useState<1 | -1 | 0>(0), p = g.saved / g.target, left = g.target - g.saved, months = g.due ? Math.max(1, Math.ceil(diff(g.due, t) / 30.4)) : 0;
  return (
    <article className="jar" data-c={g.color} style={vars({ '--p': Math.min(1, p) })}>
      <button className="glass" onClick={() => edit('goal', g)} aria-label={`Editar ${g.name}`}><i /><b>{Math.floor(p * 100)} %</b></button>
      <div><h3>{g.name}</h3><p>{eur(g.saved, false)} de {eur(g.target, false)}</p><small>{left <= 0 ? '¡Conseguido!' : g.due && g.due > t ? `${eur(Math.ceil(left / months / 100) * 100, false)} al mes para llegar en ${fmt(g.due, { month: 'long' })}` : `Faltan ${eur(left, false)}`}</small>
        <p className="jbtn"><button className="ico" aria-label={`Meter en ${g.name}`} onClick={() => setMove(1)}><Plus size={18} /></button><button className="ico" aria-label={`Sacar de ${g.name}`} disabled={!g.saved} onClick={() => setMove(-1)}><Minus size={18} /></button></p></div>
      {move !== 0 && <JarMove g={g} dir={move} onClose={() => setMove(0)} />}
    </article>
  );
}
function JarMove({ g, dir, onClose }: { g: Goal; dir: 1 | -1; onClose: () => void }) {
  const { store, party, toast } = useApp(), [err, setErr] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const c = toCents(String(new FormData(e.currentTarget).get('c')));
    if (!c) return setErr('Revisa el importe, por ejemplo 20.');
    if (dir < 0 && c > g.saved) return setErr(`En la hucha hay ${eur(g.saved)}.`);
    const saved = g.saved + dir * c;
    store.put('goal', { ...g, saved });
    if (dir > 0 && saved >= g.target && g.saved < g.target) party();
    toast(dir > 0 ? `${eur(c)} a la hucha` : `${eur(c)} fuera de la hucha`, () => store.put('goal', g));
    onClose();
  }
  return <Modal title={dir > 0 ? `Meter en «${g.name}»` : `Sacar de «${g.name}»`} onClose={onClose}><form onSubmit={submit} noValidate><Field label="Importe"><span className="euro"><input name="c" inputMode="decimal" placeholder="20" autoFocus /><b>€</b></span></Field><p className="err" role="alert">{err}</p><footer><button className="btn">{dir > 0 ? 'Meter' : 'Sacar'}</button></footer></form></Modal>;
}

function Budgets({ onClose }: { onClose: () => void }) {
  const { store, s: { settings } } = useApp(), [err, setErr] = useState('');
  const names = [...new Set([...CATEGORIES, ...Object.keys(settings.budgets)])];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), budgets: Record<string, number> = {};
    for (const n of names) { const raw = String(f.get(n) ?? '').trim(); if (!raw) continue; const c = toCents(raw); if (c == null) return setErr(`Revisa el importe de ${n}.`); if (c) budgets[n] = c; }
    store.settings({ budgets }); onClose();
  }
  return <Modal title="Presupuesto del mes" onClose={onClose}><form onSubmit={submit} noValidate><p className="hint">Pon un tope solo a lo que quieras vigilar.</p><div className="two">{names.map(n => <Field key={n} label={n}><span className="euro"><input name={n} inputMode="decimal" placeholder="Sin tope" defaultValue={settings.budgets[n] ? String(settings.budgets[n] / 100).replace('.', ',') : ''} /><b>€</b></span></Field>)}</div><p className="err" role="alert">{err}</p><footer><button className="btn">Guardar</button></footer></form></Modal>;
}
