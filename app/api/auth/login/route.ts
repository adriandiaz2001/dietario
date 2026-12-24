import { NextResponse } from 'next/server';
import { z } from 'zod';
import { allow, body, fail, forget, guarded, ip, openSession, setCookie, SLOW } from '@/lib/auth';
import { run } from '@/lib/db';
import { checkPassword, hashPassword } from '@/lib/password';
import { Email } from '@/lib/schema';

const Input = z.object({ email: Email, password: z.string().min(1).max(200) });
// Con un correo que no existe se calcula igualmente un hash, para no revelar por el tiempo de respuesta quién tiene cuenta.
let dummy: Promise<string> | undefined;

export const POST = guarded(async req => {
  const p = Input.safeParse(await body(req));
  if (!p.success) return fail('Escribe tu correo y tu contraseña.');
  const { email, password } = p.data, key = 'login:' + email;
  if (!await allow('login-ip:' + await ip(), 50, 15) || !await allow(key, 10, 15)) return fail(SLOW, 429);
  const [u] = await run<{ id: string; password: string }>('select id, password from users where email = $1', [email]);
  const ok = await checkPassword(password, u?.password ?? await (dummy ??= hashPassword('nadie')));
  if (!u || !ok) return fail('El correo o la contraseña no son correctos.', 401);
  await forget(key);
  await setCookie(await openSession(u.id));
  return NextResponse.json({ ok: true, id: u.id });
});
