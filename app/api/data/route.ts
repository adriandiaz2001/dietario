import { NextResponse } from 'next/server';
import { body, currentUser, fail, withUser } from '@/lib/auth';
import { run } from '@/lib/db';
import { saveOps } from '@/lib/items';
import { parseOps } from '@/lib/schema';

export async function GET() {
  try {
    const u = await currentUser();
    if (!u) return fail('Tu sesión ha caducado.', 401);
    const items = await run('select kind, id, data from items where user_id = $1', [u.id]);
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error(e);
    return fail('No se han podido cargar tus datos.', 500);
  }
}

export const POST = withUser(async (req, user) => {
  const ops = parseOps(await body(req, 2_000_000));
  if (!ops) return fail('Hay datos que no son válidos.');
  if (!await saveOps(user.id, ops)) return fail('Has llegado al límite de espacio de tu cuenta.', 413);
  return NextResponse.json({ ok: true });
});
