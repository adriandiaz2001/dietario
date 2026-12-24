import 'server-only';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { NoDatabase, run, type Run } from './db';
import { sha, token } from './password';

const COOKIE = 'dietario_sesion', DAYS = 30;
export type User = { id: string; email: string; name: string };

export async function openSession(userId: string, q: Run = run) {
  const t = token();
  await q('delete from sessions where expires_at < now()');
  await q(`insert into sessions (id, user_id, expires_at) values ($1, $2, now() + interval '${DAYS} days')`, [sha(t), userId]);
  return t;
}
export async function setCookie(t: string) {
  (await cookies()).set(COOKIE, t, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: DAYS * 86400,
    // En http://localhost el navegador rechazaría una cookie segura.
    secure: (await headers()).get('x-forwarded-proto') === 'https' || !!process.env.VERCEL,
  });
}
export async function closeSession() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  if (t) await run('delete from sessions where id = $1', [sha(t)]);
  jar.delete(COOKIE);
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [u] = await run<User>('select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.id = $1 and s.expires_at > now()', [sha(t)]);
  return u ?? null;
}

/** Cuenta intentos por clave. Devuelve false cuando se supera el máximo de la ventana. */
export async function allow(key: string, max: number, minutes: number) {
  const [r] = await run<{ count: number }>(`
    insert into attempts (key, count, resets_at) values ($1, 1, now() + make_interval(mins => $2))
    on conflict (key) do update set
      count = case when attempts.resets_at < now() then 1 else attempts.count + 1 end,
      resets_at = case when attempts.resets_at < now() then excluded.resets_at else attempts.resets_at end
    returning count`, [sha(key), minutes]);
  if (Math.random() < 0.02) await run('delete from attempts where resets_at < now()');
  return r.count <= max;
}
export const forget = (key: string) => run('delete from attempts where key = $1', [sha(key)]);
export async function ip() {
  const h = await headers();
  return h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
export const SLOW = 'Demasiados intentos. Espera unos minutos y vuelve a probar.';

type Handler = (req: Request) => Promise<Response>;
/** Envuelve una ruta que escribe: exige que la petición salga de la propia web y oculta los errores internos. */
export const guarded = (fn: Handler): Handler => async req => {
  try {
    const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (!origin || URL.parse(origin)?.host !== host) return fail('Petición no permitida.', 403);
    return await fn(req);
  } catch (e) {
    console.error(e);
    if (e instanceof NoDatabase) return fail('Esta web aún no tiene conectada su base de datos.', 503);
    return fail('Algo ha fallado en el servidor. Inténtalo otra vez.', 500);
  }
};
export const withUser = (fn: (req: Request, user: User) => Promise<Response>): Handler => guarded(async req => {
  const u = await currentUser();
  return u ? fn(req, u) : fail('Tu sesión ha caducado.', 401);
});
/** Lee JSON con un tope de tamaño. Devuelve null si no es válido. */
export async function body(req: Request, max = 20_000): Promise<unknown> {
  if (+(req.headers.get('content-length') || 0) > max) return null;
  const t = await req.text();
  if (t.length > max) return null;
  try { return JSON.parse(t); } catch { return null; }
}
