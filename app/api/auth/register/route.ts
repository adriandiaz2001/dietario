import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { allow, body, fail, guarded, ip, openSession, setCookie, SLOW } from '@/lib/auth';
import { tx } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { Email, Password } from '@/lib/schema';

const Input = z.object({ name: z.string().trim().min(1).max(60), email: Email, password: Password });

export const POST = guarded(async req => {
  const p = Input.safeParse(await body(req));
  if (!p.success) return fail('Revisa los datos: hace falta un nombre, un correo válido y una contraseña de al menos 8 caracteres.');
  if (!await allow('reg:' + await ip(), 10, 60)) return fail(SLOW, 429);
  const { name, email, password } = p.data, id = randomUUID(), hash = await hashPassword(password);
  const session = await tx(async run => {
    const made = await run('insert into users (id, email, name, password) values ($1, $2, $3, $4) on conflict (email) do nothing returning id', [id, email, name, hash]);
    return made.length ? openSession(id, run) : null;
  });
  if (!session) return fail('Ya hay una cuenta con ese correo. Prueba a iniciar sesión.', 409);
  await setCookie(session);
  return NextResponse.json({ ok: true, id });
});
