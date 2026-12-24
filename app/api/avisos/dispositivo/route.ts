import { NextResponse } from 'next/server';
import { allow, body, fail, SLOW, withUser } from '@/lib/auth';
import { run } from '@/lib/db';
import { deviceId, send, Sub } from '@/lib/push';
import { site } from '@/lib/site';

const MAX = 10;
export const POST = withUser(async (req, user) => {
  const p = Sub.safeParse(await body(req));
  if (!p.success) return fail('Este navegador no permite recibir avisos.');
  if (!await allow('push:' + user.id, 20, 60)) return fail(SLOW, 429);
  const id = deviceId(p.data.endpoint);
  await run('insert into devices (id, user_id, sub) values ($1, $2, $3::jsonb) on conflict (id) do update set user_id = excluded.user_id, sub = excluded.sub, created_at = now()', [id, user.id, JSON.stringify(p.data)]);
  await run('delete from devices where user_id = $1 and id not in (select id from devices where user_id = $1 order by created_at desc limit ' + MAX + ')', [user.id]);
  const ok = await send([{ id, sub: p.data }], { key: 'hola', title: 'Avisos activados', body: 'Así te llegarán en este dispositivo.', url: '/app' }, await site());
  return ok ? NextResponse.json({ ok: true }) : fail('No se ha podido enviar el aviso de prueba. Inténtalo otra vez.', 502);
});
export const DELETE = withUser(async (req, user) => {
  const b = await body(req) as { endpoint?: unknown } | null;
  if (typeof b?.endpoint !== 'string') return fail('Falta el dispositivo.');
  await run('delete from devices where id = $1 and user_id = $2', [deviceId(b.endpoint), user.id]);
  return NextResponse.json({ ok: true });
});
