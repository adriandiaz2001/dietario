'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { call } from '@/lib/call';
import { today } from '@/lib/dates';
import { plural } from '@/lib/logic';
import type { Op } from '@/lib/schema';
import { clearDemo, demoOps } from '@/lib/store';
import { Logo } from './Logo';
import { Taco } from './Today';
import { Field } from './ui';

type Mode = 'login' | 'register' | 'recover';
const TEXT = {
  login: ['Hola otra vez', 'Entrar', '/api/auth/login'],
  register: ['Crea tu dietario', 'Crear cuenta', '/api/auth/register'],
  recover: ['Pon una contraseña nueva', 'Cambiar y entrar', '/api/auth/recover'],
} as const;
const NAMES: Partial<Record<Op['kind'], [string, string]>> = { task: ['tarea', 'tareas'], habit: ['hábito', 'hábitos'], move: ['movimiento', 'movimientos'], fixed: ['fijo', 'fijos'], goal: ['hucha', 'huchas'], list: ['lista', 'listas'] };

export function Auth({ mode }: { mode: Mode }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [see, setSee] = useState(false), [t, setT] = useState(''), [ops, setOps] = useState<Op[]>([]), [keep, setKeep] = useState(true);
  const [title, action, url] = TEXT[mode], fresh = mode !== 'login';
  useEffect(() => { setT(today()); if (mode === 'register') setOps(demoOps()); }, [mode]);
  const made = Object.entries(NAMES).map(([k, n]) => [ops.filter(o => o.kind === k).length, n] as const).filter(x => x[0]).map(([c, n]) => plural(c, n![0], n![1]));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setErr('');
    const r = await call(url, data);
    if (r.error) { setBusy(false); return setErr(r.error); }
    if (mode === 'register' && ops.length) {
      // Si falla, se dejan en la cola que el panel envía al abrirse.
      if (keep && (await call('/api/data', { ops })).error) try { localStorage.setItem('dietario-cola:' + r.id, JSON.stringify(ops.map(o => [o.kind + '/' + o.id, o]))); } catch { /* sin almacenamiento */ }
      clearDemo();
    }
    location.assign('/app');
  }
  return (
    <div className="auth" data-c="rojo">
      <aside><a href="/" aria-label="Volver a la portada"><Logo /></a>{t && <Taco day={t} today={t} />}</aside>
      <main><a className="mlogo" href="/" aria-label="Volver a la portada"><Logo /></a>
        <form onSubmit={submit}>
          <h1>{title}</h1>
          {mode === 'recover' && <p>Necesitas el código que creaste en Ajustes. Sirve una sola vez.</p>}
          {mode === 'register' && <Field label="¿Cómo te llamas?"><input name="name" autoComplete="given-name" maxLength={60} required autoFocus /></Field>}
          <Field label="Correo"><input name="email" type="email" autoComplete="email" maxLength={200} required autoFocus={mode !== 'register'} /></Field>
          {mode === 'recover' && <Field label="Código de recuperación"><input name="code" autoComplete="off" autoCapitalize="characters" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" required /></Field>}
          <Field label={mode === 'recover' ? 'Contraseña nueva' : 'Contraseña'} hint={fresh ? 'Al menos 8 caracteres' : undefined}>
            <span className="pw"><input name="password" type={see ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} minLength={fresh ? 8 : undefined} maxLength={200} required /><button type="button" className="ico" aria-pressed={see} onClick={() => setSee(!see)} aria-label="Ver la contraseña">{see ? <EyeOff size={20} /> : <Eye size={20} />}</button></span></Field>
          {made.length > 0 && <label className="check keep"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} /> Guardar lo que he creado en la vista previa: {made.join(', ')}</label>}
          <p className="err" role="alert">{err}</p>
          <button className="btn" disabled={busy}>{busy ? 'Un momento…' : action}</button>
          <p className="alt">{mode === 'login' ? <><a href="/registro">Crear una cuenta</a><a href="/recuperar">He olvidado la contraseña</a></> : <a href="/entrar">Ya tengo cuenta</a>}</p>
          {mode === 'register' && <p className="alt"><a href="/privacidad">Qué guardamos y qué no</a></p>}
        </form></main>
    </div>
  );
}
