import 'server-only';
import { tx } from './db';
import type { Op } from './schema';

export const MAX_ITEMS = 30_000;
/** Aplica los cambios de una persona, todos o ninguno. Devuelve false si no le queda espacio. */
export const saveOps = (user: string, ops: Op[]) => tx(async run => {
  // Un cambio posterior sobre lo mismo gana.
  const last = [...new Map(ops.map(o => [o.kind + '/' + o.id, o])).values()];
  const puts = last.filter(o => o.data != null), dels = last.filter(o => o.data == null);
  if (dels.length) await run(
    'delete from items i using unnest($2::text[], $3::text[]) d(kind, id) where i.user_id = $1 and i.kind = d.kind and i.id = d.id',
    [user, dels.map(o => o.kind), dels.map(o => o.id)]);
  if (puts.length) {
    const [{ n }] = await run<{ n: number }>('select count(*)::int n from items where user_id = $1', [user]);
    if (n + puts.length > MAX_ITEMS) return false;
    await run(`insert into items (user_id, kind, id, data)
      select $1, * from unnest($2::text[], $3::text[], $4::jsonb[])
      on conflict (user_id, kind, id) do update set data = excluded.data, updated_at = now()`,
      [user, puts.map(o => o.kind), puts.map(o => o.id), puts.map(o => JSON.stringify(o.data))]);
  }
  return true;
});
