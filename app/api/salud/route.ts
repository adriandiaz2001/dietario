import { NextResponse } from 'next/server';
import { NoDatabase, run } from '@/lib/db';

export const dynamic = 'force-dynamic';
/** Dice si la base de datos funciona, sin dar detalles de la conexión. */
export async function GET() {
  try {
    await run('select 1');
    return NextResponse.json({ base_de_datos: 'funciona' });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ base_de_datos: e instanceof NoDatabase ? 'sin conectar' : 'no responde' }, { status: 503 });
  }
}
