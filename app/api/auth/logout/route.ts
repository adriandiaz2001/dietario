import { NextResponse } from 'next/server';
import { closeSession, guarded } from '@/lib/auth';

export const POST = guarded(async () => { await closeSession(); return NextResponse.json({ ok: true }); });
