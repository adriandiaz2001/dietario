import type { Metadata } from 'next';
import { App } from '@/components/App';

export const metadata: Metadata = { title: 'Vista previa' };
export default function Page() { return <div className="full"><App /></div>; }
