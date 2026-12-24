import { NextResponse } from 'next/server';
import { vapid } from '@/lib/push';

export const dynamic = 'force-dynamic';
export async function GET() {
  try { return NextResponse.json({ clave: (await vapid()).publicKey }); }
  catch (e) { console.error(e); return NextResponse.json({ error: 'Los avisos no están disponibles ahora.' }, { status: 503 }); }
}
