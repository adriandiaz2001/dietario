import 'server-only';
import { headers } from 'next/headers';
/** Dirección pública de la web, según la petición. */
export async function site() {
  const h = await headers();
  return 'https://' + (h.get('x-forwarded-host') || h.get('host') || 'localhost').split(':')[0];
}
