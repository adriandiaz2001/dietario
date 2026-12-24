import { NextResponse } from 'next/server';
import { z } from 'zod';
import { allow, body, fail, SLOW, withUser } from '@/lib/auth';
import { run } from '@/lib/db';
import { checkPassword, cleanCode, recoveryCode, sha } from '@/lib/password';

/** Crea un código nuevo (el anterior deja de valer). Solo se guarda su huella. */
export const POST = withUser(async (req, user) => {
  const p = z.object({ password: z.string().min(1).max(200) }).safeParse(await body(req));
  if (!p.success) return fail('Escribe tu contraseña.');
  if (!await allow('pw:' + user.id, 10, 15)) return fail(SLOW, 429);
  const [u] = await run<{ password: string }>('select password from users where id = $1', [user.id]);
  if (!u || !await checkPassword(p.data.password, u.password)) return fail('La contraseña no es correcta.', 403);
  const code = recoveryCode();
  await run('update users set recovery = $2 where id = $1', [user.id, sha(cleanCode(code))]);
  return NextResponse.json({ code });
});
