'use client';
import { useEffect, useState } from 'react';
import { BellRing, MoonStar, Sun } from 'lucide-react';
import { pushState, turnOff, turnOn, type PushState } from '@/lib/push-client';
import { Field, useApp } from './ui';

const LEADS: [number, string][] = [[-1, 'No avisar'], [0, 'A su hora'], [10, '10 minutos antes'], [30, 'Media hora antes'], [60, 'Una hora antes'], [120, 'Dos horas antes'], [1440, 'Un día antes']];
const HELP: Partial<Record<PushState, string>> = {
  install: 'En iPhone, abre esta web en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Entra desde ese icono y actívalos aquí.',
  unsupported: 'Este navegador no admite avisos. Prueba con Chrome, Edge, Firefox o Safari.',
  blocked: 'Los avisos están bloqueados para esta web. Cámbialo en los permisos del navegador y vuelve a esta página.',
};
export function Alerts() {
  const { s: { settings }, store, user, ritual } = useApp(), a = settings.alerts, [state, setState] = useState<PushState | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { void pushState().then(setState, () => setState('unsupported')); }, []);
  const set = (p: Partial<typeof a>) => store.settings({ alerts: { ...a, ...p } });
  async function toggle() {
    setBusy(true); setErr('');
    if (state === 'on') await turnOff();
    else { const e = await turnOn(); if (e) setErr(e); else store.settings({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); }
    setState(await pushState()); setBusy(false);
  }
  const hour = (label: string, k: 'morning' | 'night', or: string) => <div className="hourly"><label className="check"><input type="checkbox" checked={!!a[k]} onChange={e => set({ [k]: e.target.checked ? or : '' })} /> {label}</label>{a[k] && <input type="time" aria-label={`Hora: ${label}`} value={a[k]} onChange={e => e.target.value && set({ [k]: e.target.value })} />}</div>;
  return (
    <section className="card" id="avisos"><header><h2>Avisos</h2></header>
      {!user ? <p className="hint">Con una cuenta, te llegan al móvil o al ordenador aunque no tengas la app abierta.</p>
        : state && HELP[state] ? <p className="hint">{HELP[state]}</p>
          : <><button className={'btn' + (state === 'on' ? ' ghost' : '')} disabled={busy || !state} onClick={toggle}><BellRing size={18} /> {busy ? 'Un momento…' : state === 'on' ? 'Desactivar en este dispositivo' : 'Activar en este dispositivo'}</button><p className="hint after">{state === 'on' ? 'Activados aquí. Pueden llegar con unos minutos de retraso.' : 'Se activan por separado en cada móvil u ordenador.'}</p></>}
      <p className="err" role="alert">{err}</p>
      <Field label="Tareas con hora"><select value={a.lead} onChange={e => set({ lead: +e.target.value })}>{LEADS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      {hour('Resumen de la mañana', 'morning', '08:30')}
      {hour('Cierre de la noche', 'night', '21:30')}
      <label className="check"><input type="checkbox" checked={a.streak} onChange={e => set({ streak: e.target.checked })} /> Racha en peligro, a las 20:00</label>
      <ul className="opts rits"><li><button onClick={() => ritual('manana')}><Sun size={20} /> Ver el resumen de la mañana</button></li><li><button onClick={() => ritual('noche')}><MoonStar size={20} /> Ver el cierre de la noche</button></li></ul>
    </section>
  );
}
