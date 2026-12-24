import { NextResponse } from 'next/server';
import { z } from 'zod';
import { allow, body, fail, guarded, ip, openSession, setCookie, SLOW } from '@/lib/auth';
import { tx } from '@/lib/db';
import { cleanCode, hashPassword, sha } from '@/lib/password';
import { Email, Password } from '@/lib/schema';

const Input = z.object({ email: Email, code: z.string().max(60), password: Password });

export const POST = guarded(async req => {
  const p = Input.safeParse(await body(req));
  if (!p.success) return fail('Revisa los datos: la contraseña nueva necesita al menos 8 caracteres.');
  const { email, code, password } = p.data;
  if (!await allow('rec-ip:' + await ip(), 20, 60) || !await allow('rec:' + email, 10, 60)) return fail(SLOW, 429);
  const hash = await hashPassword(password);
  const session = await tx(async run => {
    // El código sirve una sola vez y cierra las demás sesiones.
    const [u] = await run<{ id: string }>('update users set password = $3, recovery = null where email = $1 and recovery = $2 returning id', [email, sha(cleanCode(code)), hash]);
    if (!u) return null;
    await run('delete from sessions where user_id = $1', [u.id]);
    return openSession(u.id, run);
  });
  if (!session) return fail('El correo o el código no son correctos.', 401);
  await setCookie(session);
  return NextResponse.json({ ok: true });
});
