import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Auth } from '@/components/Auth';
import { currentUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Recuperar la cuenta' };
export default async function Page() {
  if (await currentUser()) redirect('/app');
  return <Auth mode="recover" />;
}
