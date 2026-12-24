'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { CalendarDays, ChartNoAxesColumn, Cloud, CloudOff, LoaderCircle, Settings2, SquareCheckBig, Sprout, WalletCards, type LucideIcon } from 'lucide-react';
import { today } from '@/lib/dates';
import { seed } from '@/lib/demo';
import { DemoStore, RemoteStore, type Store } from '@/lib/store';
import { Focus, loadClock, type Clock } from './Focus';
import { ItemForm } from './Forms';
import { Habits } from './Habits';
import { Logo } from './Logo';
import { Money } from './Money';
import { Quick } from './Quick';
import { Ritual, type When } from './Ritual';
import { Settings } from './Settings';
import { Summary } from './Summary';
import { Tasks } from './Tasks';
import { Today } from './Today';
import { COLORS, Context, type Ctx, type FormKind, type View } from './ui';

const NAV: [View, string, LucideIcon][] = [['hoy', 'Hoy', CalendarDays], ['tareas', 'Tareas', SquareCheckBig], ['habitos', 'Hábitos', Sprout], ['dinero', 'Dinero', WalletCards], ['resumen', 'Resumen', ChartNoAxesColumn]];
const VIEWS = { hoy: Today, tareas: Tasks, habitos: Habits, dinero: Money, resumen: Summary, ajustes: Settings };
const STATUS = { ok: ['Guardado', Cloud], saving: ['Guardando', LoaderCircle], offline: ['Sin conexión. Se guardará al volver.', CloudOff], full: ['No queda espacio en tu cuenta', CloudOff], error: ['Un cambio no se ha podido guardar', CloudOff] } as const;

type Props = { user?: Ctx['user']; embedded?: boolean; signup?: string };
/** El panel completo. Sin `user` funciona como vista previa, con datos de ejemplo y sin guardar nada fuera del navegador. */
export function App(p: Props) {
  // Depende de la fecha y del navegador: se pinta solo en el cliente.
  const [store, setStore] = useState<Store | null>(null), id = p.user?.id;
  useEffect(() => { const s: Store = id ? new RemoteStore(id) : new DemoStore(seed(today())); setStore(s); return s.start(); }, [id]);
  return store ? <Shell {...p} store={store} /> : <Loading />;
}
const Loading = () => <div className="app loading" aria-busy="true"><Logo /><p>Abriendo tu dietario…</p></div>;

function Shell({ store, user = null, embedded, signup = '/registro' }: Props & { store: Store }) {
  const s = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [view, setView] = useState<View>('hoy'), [t, setT] = useState(today), [clock, setClock] = useState<Clock | null>(null);
  const [form, setForm] = useState<{ kind: FormKind; item: { id: string } | null; defaults?: object; n: number } | null>(null);
  const [msg, setMsg] = useState<{ text: string; undo?: () => void; n: number } | null>(null), [fun, setFun] = useState(0), [rit, setRit] = useState<When | null>(null), main = useRef<HTMLElement>(null), timer = useRef(0);

  useEffect(() => { const f = () => setT(today()); const id = setInterval(f, 30_000); document.addEventListener('visibilitychange', f); return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); }; }, []);
  useEffect(() => {
    if (embedded) return;
    setClock(loadClock());
    const f = () => {
      const h = location.hash.slice(1);
      // Los avisos abren directamente el repaso.
      if (h === 'manana' || h === 'noche') { setRit(h); setView('hoy'); return history.replaceState(null, '', location.pathname); }
      setView(h in VIEWS ? (h as View) : 'hoy'); };
    f(); addEventListener('hashchange', f);
    let sw: ServiceWorkerContainer | undefined; try { sw = navigator.serviceWorker; } catch { /* bloqueado en marcos aislados */ }
    const heard = (e: MessageEvent) => { const u = URL.parse(e.data?.url ?? ''); if (u?.origin === location.origin) location.hash = u.hash || 'hoy'; };
    sw?.addEventListener('message', heard);
    return () => { removeEventListener('hashchange', f); sw?.removeEventListener('message', heard); };
  }, [embedded]);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [view]);
  useEffect(() => {
    if (embedded) return;
    document.documentElement.style.colorScheme = s.settings.theme === 'auto' ? '' : s.settings.theme;
    return () => { document.documentElement.style.colorScheme = ''; };
  }, [s.settings.theme, embedded]);

  // Si viajas, los avisos siguen la hora de donde estás.
  useEffect(() => { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (user && s.ready && s.settings.tz && s.settings.tz !== tz) store.settings({ tz }); }, [user, s.ready, s.settings.tz, store]);

  const go = useCallback((v: View) => { if (!embedded) try { history.pushState(null, '', v === 'hoy' ? location.pathname : '#' + v); } catch { /* marco sin historial */ } setView(v); }, [embedded]);
  const toast = useCallback((text: string, undo?: () => void) => { clearTimeout(timer.current); setMsg({ text, undo, n: Date.now() }); timer.current = window.setTimeout(() => setMsg(null), undo ? 6000 : 3000); }, []);
  const ctx = useMemo<Ctx>(() => ({
    store, s, t, user, toast, go, embedded: !!embedded, ritual: setRit,
    edit: (kind, item = null, defaults) => setForm({ kind, item, defaults, n: Date.now() }),
    focus: (task = '') => setClock({ task, min: 25, left: 1500, end: null }),
    party: () => { setFun(Date.now()); setTimeout(() => setFun(0), 2200); },
  }), [store, s, t, user, toast, go, embedded]);

  if (!s.ready) return s.failed ? <div className="app loading"><Logo /><p>No se han podido cargar tus datos. Comprueba tu conexión.</p><button className="btn" onClick={() => void (store as RemoteStore).load()}>Reintentar</button></div> : <Loading />;
  const Page = VIEWS[view], [label, Ico] = STATUS[s.status];
  return (
    <Context value={ctx}>
      <div className={'app' + (embedded ? ' embedded' : '')} data-theme={s.settings.theme} data-c={s.settings.accent}>
        <div className="shell">
          <nav className="nav" aria-label="Secciones">
            <a className="brand" href={user ? '#hoy' : '/'} onClick={e => { if (user || embedded) { e.preventDefault(); go('hoy'); } }}><Logo /></a>
            <ul>{NAV.map(([v, l, I]) => <li key={v}><button aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}><I size={22} /><span>{l}</span></button></li>)}</ul>
            <button className="set" aria-current={view === 'ajustes' ? 'page' : undefined} onClick={() => go('ajustes')}><Settings2 size={22} /><span>{user ? user.name : 'Ajustes'}</span></button>
          </nav>
          <main ref={main}>
            <div className="bar-top"><Quick keys={!embedded} />
              {user ? <p className={'status ' + s.status} role="status" title={label}><Ico size={18} /><span>{s.status === 'ok' ? '' : label}</span></p> : !embedded && <a className="btn up" href={signup}>Crear cuenta</a>}
              <button className="ico set-m" onClick={() => go('ajustes')} aria-label="Ajustes"><Settings2 size={22} /></button></div>
            {!user && !embedded && <p className="strip"><span>Estás en la vista previa</span><a href={signup}>Crear cuenta</a></p>}
            <div className="view" key={view}><Page /></div>
          </main>
        </div>
        {msg && <div className="toast" role="status" key={msg.n}><span>{msg.text}</span>{msg.undo && <button onClick={() => { msg.undo!(); setMsg(null); }}>Deshacer</button>}</div>}
        {fun > 0 && <div className="party" key={fun} aria-hidden>{Array.from({ length: 46 }, (_, i) => <i key={i} data-c={COLORS[i % 8]} style={{ '--x': `${(Math.random() - 0.5) * 90}cqw`, '--y': `${-30 - Math.random() * 45}cqh`, '--r': `${Math.random() * 900 - 450}deg`, '--d': `${Math.random() * 0.15}s` } as CSSProperties} />)}</div>}
        {rit && <Ritual when={rit} onClose={() => setRit(null)} />}
        {form && <ItemForm key={form.n} {...form} onClose={() => setForm(null)} />}
        {clock && <Focus clock={clock} onChange={setClock} persist={!embedded} />}
      </div>
    </Context>
  );
}
