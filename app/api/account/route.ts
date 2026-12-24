import { NextResponse } from 'next/server';
import { z } from 'zod';
import { allow, body, closeSession, fail, SLOW, withUser } from '@/lib/auth';
import { run } from '@/lib/db';
import { checkPassword } from '@/lib/password';

/** Borra la cuenta y, en cascada, todos sus datos y sesiones. */
export const DELETE = withUser(async (req, user) => {
  const p = z.object({ password: z.string().min(1).max(200) }).safeParse(await body(req));
  if (!p.success) return fail('Escribe tu contraseña para confirmar.');
  if (!await allow('pw:' + user.id, 10, 15)) return fail(SLOW, 429);
  const [u] = await run<{ password: string }>('select password from users where id = $1', [user.id]);
  if (!u || !await checkPassword(p.data.password, u.password)) return fail('La contraseña no es correcta.', 403);
  await closeSession();
  await run('delete from users where id = $1', [user.id]);
  return NextResponse.json({ ok: true });
});
