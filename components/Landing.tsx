'use client';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Maximize2 } from 'lucide-react';
import { today } from '@/lib/dates';
import { parse } from '@/lib/parse';
import { App } from './App';
import { Logo } from './Logo';
import { Preview } from './Quick';
import { Taco } from './Today';

const EXAMPLES = ['café 2,50 ayer', 'dentista el viernes a las 17', '+60 euros por clases', 'regar las plantas cada semana', 'hábito caminar 4 veces por semana', 'añade leche y pan a la compra'];
const NOTICES = [['8:30', 'Tu día de hoy', '3 tareas: Llamar a la abuela, Comprar pan y Regar las plantas. Mañana se cobra Internet (34,90 €).'], ['16:00', 'Dentista', 'Hoy a las 17:00'], ['20:00', 'Te falta «Leer un rato»', 'Llevas 12 días seguidos.']];

function Talk({ t }: { t: string }) {
  const [text, setText] = useState(EXAMPLES[1]), p = parse(text, t);
  return (
    <div className="talk">
      <input value={text} onChange={e => setText(e.target.value)} maxLength={120} aria-label="Prueba a escribir una frase" />
      <p className="understood" aria-live="polite">{p ? <Preview p={p} t={t} /> : 'Escribe una frase y mira qué entiende.'}</p>
      <div className="chips">{EXAMPLES.map(e => <button key={e} className="chip" aria-pressed={e === text} onClick={() => setText(e)}>{e}</button>)}</div>
    </div>
  );
}

export function Landing({ signup = '/registro', login = '/entrar', demo = '/demo' }: { signup?: string; login?: string; demo?: string }) {
  const [t, setT] = useState<string | null>(null), [day, setDay] = useState('');
  useEffect(() => { const d = today(); setT(d); setDay(d); }, []);
  return (
    <div className="land" data-c="rojo">
      <div className="hero">
        <header className="lnav"><Logo /><span><a className="btn line" href={login}>Entrar</a><a className="btn ink" href={signup}>Crear cuenta</a></span></header>
        <div className="pitch"><h1>Tu día, tus hábitos y tus cuentas en la misma hoja</h1>
          <div><p>Esto de abajo es el panel de verdad, con datos de ejemplo. Tócalo todo: si te gusta, creas tu cuenta y te llevas lo que hayas apuntado.</p>
            <p className="ctas"><a className="btn ink" href={signup}>Crear cuenta gratis <ArrowRight size={18} /></a><a className="btn line" href={demo}><Maximize2 size={17} /> Verlo a pantalla completa</a></p></div></div>
        <div className="frame"><App embedded signup={signup} /><a className="cover" href={demo}><span className="btn ink">Abrir la vista previa <ArrowRight size={18} /></span></a></div>
      </div>

      <section className="band"><div className="split"><div><h2>Escribe como hablas</h2><p>Una sola caja para todo, y también puedes dictarle. Entiende días, horas, importes y repeticiones, y te enseña lo que va a guardar antes de guardarlo.</p></div>{t && <Talk t={t} />}</div></section>

      <section className="band sun"><div className="split rev"><ul className="bells">{NOTICES.map(([h, a, b]) => <li key={h}><Logo /><time>{h}</time><b>{a}</b><p>{b}</p></li>)}</ul><div><h2>Se acuerda por ti</h2><p>Te avisa en el móvil antes de una cita, de un cobro o de perder una racha. Tú eliges qué avisos quieres y a qué hora.</p></div></div></section>

      <section className="band tint"><div className="split rev"><div className="tacowrap">{t && <Taco day={day} onDay={setDay} today={t} />}</div>
        <div><h2>Cada día, una hoja</h2><p>Pasa la hoja y verás qué hiciste, cómo te encontrabas y en qué se fue el dinero.</p>
          <ul className="feats">
            <li><b>Rachas que perdonan</b>Tú decides cuántos días por semana. Un día malo no lo borra todo.</li>
            <li><b>Cuánto puedes gastar hoy</b>Pones un tope al mes y te dice cuánto queda por día.</li>
            <li><b>Mañana y noche</b>Un minuto para ver qué toca y otro para cerrar el día.</li>
            <li><b>Huchas</b>Ves cómo se llena lo que ahorras y cuánto falta al mes.</li>
            <li><b>Un reloj para concentrarte</b>Una tarea, un tiempo y nada más en la pantalla.</li>
            <li><b>Cómo acabarás el mes</b>Calcula lo que te quedará si sigues gastando como ahora.</li>
            <li><b>Suscripciones a la vista</b>Encuentra los cobros que se repiten y suma lo que cuestan al año.</li>
            <li><b>Listas que se reutilizan</b>La compra o la maleta: las usas, las desmarcas y vuelven a servir.</li>
            <li><b>En todos tus dispositivos</b>Se guarda solo. Si te quedas sin red, sigue y se guarda al volver.</li>
            <li><b>Lo que te sienta bien</b>Cruza tu ánimo con tus hábitos y te lo cuenta en una frase.</li>
          </ul></div></div></section>

      <section className="band"><div className="split"><h2>Tus datos son tuyos</h2><ul className="facts">{['Sin anuncios ni rastreadores.', 'No pide acceso a tu banco: apuntas tú.', 'Descargas una copia cuando quieras.', 'Borras la cuenta y se borra todo.'].map(x => <li key={x}><Check size={22} strokeWidth={3} /> {x}</li>)}</ul></div></section>

      <section className="last"><h2>Empieza por la hoja de hoy</h2><p>Un nombre, un correo y una contraseña. Nada más.</p><a className="btn ink" href={signup}>Crear cuenta gratis <ArrowRight size={18} /></a></section>
      <footer className="foot"><Logo /><a href="/privacidad">Privacidad</a></footer>
    </div>
  );
}
