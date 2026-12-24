'use client';
import { useState, type FormEvent } from 'react';
import { Copy, Download, KeyRound, LifeBuoy, LogOut, Trash2 } from 'lucide-react';
import { call } from '@/lib/call';
import { download } from '@/lib/download';
import { RemoteStore, type Settings as S } from '@/lib/store';
import { turnOff } from '@/lib/push-client';
import { Alerts } from './Alerts';
import { COLORS, Field, Modal, useApp } from './ui';

type Ask = 'password' | 'recovery' | 'delete' | null;
export function Settings() {
  const { s, store, user, t, toast } = useApp(), [ask, setAsk] = useState<Ask>(null);
  async function logout() {
    if (store instanceof RemoteStore) {
      await store.flush();
      if (store.pending && !confirm('Hay cambios que aún no se han guardado por falta de conexión. Si sales, se pierden. ¿Salir igualmente?')) return;
      await turnOff();
      const r = await call('/api/auth/logout', {});
      if (r.error) return toast(r.error);
      store.clear();
    }
    location.assign('/');
  }
  const themes: [S['theme'], string][] = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']];
  return (
    <div className="page narrow">
      <header className="top"><h1>Ajustes</h1></header>
      <section className="card"><header><h2>Aspecto</h2></header>
        <div className="seg" role="group" aria-label="Tema">{themes.map(([k, l]) => <button key={k} aria-pressed={s.settings.theme === k} onClick={() => store.settings({ theme: k })}>{l}</button>)}</div>
        <div className="swatches" role="radiogroup" aria-label="Color principal">{COLORS.filter(c => c !== 'amarillo').map(c => <button key={c} role="radio" aria-checked={s.settings.accent === c} aria-label={c} title={c} data-c={c} onClick={() => store.settings({ accent: c })} />)}</div>
        <label className="check"><input type="checkbox" checked={s.settings.sound} onChange={e => store.settings({ sound: e.target.checked })} /> Sonido al terminar la concentración</label></section>
      <Alerts />
      {user ? <>
        <section className="card"><header><h2>Tu cuenta</h2></header><p className="who"><b>{user.name}</b><br />{user.email}</p>
          <ul className="opts">
            <li><button onClick={() => setAsk('password')}><KeyRound size={20} /> Cambiar la contraseña</button></li>
            <li><button onClick={() => setAsk('recovery')}><LifeBuoy size={20} /> Crear un código de recuperación<small>Es la única forma de entrar si olvidas la contraseña.</small></button></li>
            <li><button onClick={logout}><LogOut size={20} /> Cerrar sesión</button></li>
          </ul></section>
        <section className="card"><header><h2>Tus datos</h2></header>
          <ul className="opts">
            <li><button onClick={() => download(`dietario-${t}.json`, JSON.stringify({ exportado: new Date().toISOString(), ajustes: s.settings, ...s.data }, null, 2), 'application/json')}><Download size={20} /> Descargar una copia</button></li>
            <li><button className="danger" onClick={() => setAsk('delete')}><Trash2 size={20} /> Eliminar la cuenta y todos los datos</button></li>
          </ul></section>
      </> : <section className="card cta"><h2>Esto es la vista previa</h2><p>Con una cuenta, tus datos se guardan y los tienes en el móvil y en el ordenador. Lo que hayas creado aquí se va contigo.</p><a className="btn" href="/registro">Crear cuenta</a></section>}
      {ask && <AskPassword kind={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}

function AskPassword({ kind, onClose }: { kind: Exclude<Ask, null>; onClose: () => void }) {
  const { toast, store } = useApp(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [code, setCode] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), password = String(f.get('current')), next = String(f.get('next') ?? '');
    setBusy(true); setErr('');
    const r = kind === 'password' ? await call('/api/account/password', { current: password, password: next }) : kind === 'recovery' ? await call('/api/account/recovery', { password }) : await call('/api/account', { password }, 'DELETE');
    setBusy(false);
    if (r.error) return setErr(r.error);
    if (kind === 'delete') { await turnOff(); if (store instanceof RemoteStore) store.clear(); return location.assign('/'); }
    if (kind === 'recovery') return setCode(String(r.code));
    toast('Contraseña cambiada. Se han cerrado las demás sesiones.'); onClose();
  }
  if (code) return <Modal title="Guarda este código" onClose={onClose}><p>Solo se muestra una vez. Guárdalo en tu gestor de contraseñas o en papel: con él y tu correo podrás poner una contraseña nueva.</p><p className="code">{code}</p><footer><button className="btn ghost" onClick={() => navigator.clipboard.writeText(code).then(() => toast('Copiado'), () => toast('No se ha podido copiar. Selecciónalo a mano.'))}><Copy size={18} /> Copiar</button><button className="btn" onClick={onClose}>Ya lo he guardado</button></footer></Modal>;
  return (
    <Modal title={{ password: 'Cambiar la contraseña', recovery: 'Código de recuperación', delete: 'Eliminar la cuenta' }[kind]} onClose={onClose}>
      <form onSubmit={submit}>
        {kind === 'delete' && <p>Se borran tus tareas, hábitos, cuentas y notas. No se puede deshacer. Si quieres conservarlos, descarga antes una copia.</p>}
        {kind === 'recovery' && <p>Si ya tenías un código, dejará de valer.</p>}
        <Field label="Tu contraseña"><input name="current" type="password" autoComplete="current-password" required autoFocus /></Field>
        {kind === 'password' && <Field label="Contraseña nueva" hint="Al menos 8 caracteres"><input name="next" type="password" autoComplete="new-password" minLength={8} required /></Field>}
        <p className="err" role="alert">{err}</p>
        <footer><button className={'btn' + (kind === 'delete' ? ' danger' : '')} disabled={busy}>{{ password: 'Cambiar', recovery: 'Crear código', delete: 'Eliminar para siempre' }[kind]}</button></footer>
      </form>
    </Modal>
  );
}
