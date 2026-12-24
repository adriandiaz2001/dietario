import { NextResponse } from 'next/server';
import { sweep } from '@/lib/push';
import { site } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
/** La llama un programador cada pocos minutos (ver .github/workflows/avisos.yml). */
export async function GET() {
  try { return NextResponse.json(await sweep(await site())); }
  catch (e) { console.error(e); return NextResponse.json({ error: 'No se han podido enviar los avisos.' }, { status: 500 }); }
}
