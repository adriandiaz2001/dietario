import { NextResponse } from 'next/server';
import { z } from 'zod';
import { allow, body, fail, openSession, setCookie, SLOW, withUser } from '@/lib/auth';
import { run, tx } from '@/lib/db';
import { checkPassword, hashPassword } from '@/lib/password';
import { Password } from '@/lib/schema';

export const POST = withUser(async (req, user) => {
  const p = z.object({ current: z.string().min(1).max(200), password: Password }).safeParse(await body(req));
  if (!p.success) return fail('La contraseña nueva necesita al menos 8 caracteres.');
  if (!await allow('pw:' + user.id, 10, 15)) return fail(SLOW, 429);
  const [u] = await run<{ password: string }>('select password from users where id = $1', [user.id]);
  if (!u || !await checkPassword(p.data.current, u.password)) return fail('La contraseña actual no es correcta.', 403);
  const hash = await hashPassword(p.data.password);
  const session = await tx(async q => {
    await q('update users set password = $2 where id = $1', [user.id, hash]);
    await q('delete from sessions where user_id = $1', [user.id]);
    return openSession(user.id, q);
  });
  await setCookie(session);
  return NextResponse.json({ ok: true });
});
