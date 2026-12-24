import 'server-only';
import webpush, { WebPushError, type PushSubscription } from 'web-push';
import { z } from 'zod';
import { addDays, monthOf } from './dates';
import { run } from './db';
import { localNow, notices, type Notice } from './notices';
import { DEFAULTS, empty, fill, type Settings } from './store';
import type { Kind } from './schema';
import { sha } from './password';

/** Solo se envía a los servicios de avisos de los navegadores: la dirección la manda el cliente. */
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)?push\.apple\.com|[\w-]+\.notify\.windows\.com)$/;
const key = z.string().regex(/^[\w-]+=*$/).max(200);
export const Sub = z.object({
  endpoint: z.string().max(1000).refine(s => { const u = URL.parse(s); return u?.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname); }),
  keys: z.object({ p256dh: key, auth: key }),
});
export const deviceId = (endpoint: string) => sha(endpoint);

type Keys = { publicKey: string; privateKey: string };
/** Las claves que firman los avisos se crean solas la primera vez y se quedan en la base de datos. */
export async function vapid(): Promise<Keys> {
  const get = () => run<{ value: Keys }>("select value from config where key = 'vapid'");
  const [k] = await get();
  if (k) return k.value;
  await run("insert into config (key, value) values ('vapid', $1::jsonb) on conflict (key) do nothing", [JSON.stringify(webpush.generateVAPIDKeys())]);
  return (await get())[0].value;
}

type Device = { id: string; sub: PushSubscription };
/** Envía a todos los dispositivos. Los que ya no existen se borran. Devuelve cuántos lo han aceptado. */
export async function send(devices: Device[], n: Notice, site: string) {
  const { publicKey, privateKey } = await vapid();
  const subject = process.env.CONTACT_EMAIL ? `mailto:${process.env.CONTACT_EMAIL}` : site;
  let ok = 0;
  await Promise.all(devices.map(async d => {
    try {
      await webpush.sendNotification(d.sub, JSON.stringify({ title: n.title, body: n.body, url: n.url, tag: n.key.slice(0, 200) }), { vapidDetails: { subject, publicKey, privateKey }, TTL: 3600, urgency: 'high', timeout: 8000 });
      ok++;
    } catch (e) {
      const code = e instanceof WebPushError ? e.statusCode : 0;
      if (code === 404 || code === 410) await run('delete from devices where id = $1', [d.id]);
      else console.error('Aviso no enviado:', code || (e as Error).message);
    }
  }));
  return ok;
}

async function one(user: string, site: string) {
  const [cfg] = await run<{ data: Settings }>("select data from items where user_id = $1 and kind = 'settings' and id = 'settings'", [user]);
  const set = { ...DEFAULTS, ...cfg?.data }, { day: t, min } = localNow(set.tz);
  const rows = await run<{ kind: Exclude<Kind, 'settings'>; id: string; data: object }>(`select kind, id, data from items where user_id = $1 and (
    (kind = 'task' and (data->>'done' = '' or data->>'done' = $2)) or kind in ('habit', 'fixed') or (kind = 'day' and id >= $3)
    or (kind = 'move' and data->>'fixed' <> '' and data->>'date' >= $4))`, [user, t, addDays(t, -400), monthOf(t) + '-01']);
  const s = empty();
  for (const r of rows) (s[r.kind] as unknown[]).push({ ...fill(r.kind, r.data), id: r.id });
  let sent = 0;
  for (const n of notices(s, set.alerts, t, min)) {
    // Primero se reserva: si dos avisadores coinciden, solo uno lo manda.
    if (!(await run('insert into sent (user_id, key) values ($1, $2) on conflict do nothing returning key', [user, sha(n.key)])).length) continue;
    const devices = await run<Device>('select id, sub from devices where user_id = $1', [user]);
    if (await send(devices, n, site)) sent++;
    else await run('delete from sent where user_id = $1 and key = $2', [user, sha(n.key)]);
  }
  return sent;
}

/** Revisa a todas las personas con avisos. Se puede llamar sin clave: no hace nada si ya pasó hace menos de 50 segundos. */
export async function sweep(site: string) {
  const turn = await run(`insert into config (key, value) values ('sweep', 'true') on conflict (key) do update set updated_at = now()
    where config.updated_at < now() - interval '50 seconds' returning key`);
  if (!turn.length) return { reciente: true };
  await run("delete from sent where at < now() - interval '3 days'");
  const users = (await run<{ user_id: string }>('select distinct user_id from devices')).map(u => u.user_id);
  let avisos = 0, fallos = 0;
  for (let i = 0; i < users.length; i += 8) {
    const r = await Promise.allSettled(users.slice(i, i + 8).map(u => one(u, site)));
    for (const x of r) if (x.status === 'fulfilled') avisos += x.value; else { fallos++; console.error(x.reason); }
  }
  return { avisos, fallos };
}
