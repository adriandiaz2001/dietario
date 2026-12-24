import { call } from './call';

export type PushState = 'unsupported' | 'install' | 'blocked' | 'off' | 'on';
const ready = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const current = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() ?? null;

export async function pushState(): Promise<PushState> {
  // En iPhone los avisos solo existen con la app en la pantalla de inicio.
  if (!ready()) return ios() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && await current() ? 'on' : 'off';
}
const bytes = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
/** Pide permiso y apunta este dispositivo. Devuelve un error listo para enseñar, o nada si ha ido bien. */
export async function turnOn(): Promise<string | undefined> {
  try {
    if (await Notification.requestPermission() !== 'granted') return 'No has dado permiso para los avisos.';
    const r = await fetch('/api/avisos/clave'), { clave, error } = await r.json();
    if (!clave) return error;
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready, key = bytes(clave);
    let sub = await reg.pushManager.getSubscription();
    if (sub) { const k = new Uint8Array(sub.options.applicationServerKey ?? new ArrayBuffer(0)); if (k.length !== key.length || k.some((b, i) => b !== key[i])) { await sub.unsubscribe(); sub = null; } }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { endpoint, keys } = sub.toJSON(), saved = await call('/api/avisos/dispositivo', { endpoint, keys });
    if (saved.error) { await sub.unsubscribe(); return saved.error; }
  } catch { return 'No se han podido activar los avisos en este navegador.'; }
}
/** Olvida este dispositivo. También se usa al cerrar sesión, para que nadie más reciba tus avisos. */
export async function turnOff() {
  try {
    if (!ready()) return;
    const sub = await current();
    if (!sub) return;
    await call('/api/avisos/dispositivo', { endpoint: sub.endpoint }, 'DELETE');
    await sub.unsubscribe();
  } catch { /* sin conexión: el servidor lo borra cuando el navegador rechace el aviso */ }
}
