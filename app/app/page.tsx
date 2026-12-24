import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { App } from '@/components/App';
import { currentUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Tu panel', robots: { index: false } };
export default async function Page() {
  const user = await currentUser();
  if (!user) redirect('/entrar');
  return <div className="full"><App user={{ id: user.id, name: user.name, email: user.email }} /></div>;
}
