import { redirect } from 'next/navigation';
import { Landing } from '@/components/Landing';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export default async function Page() {
  // La portada debe verse aunque la base de datos no responda.
  const user = await currentUser().catch(e => { console.error(e); return null; });
  if (user) redirect('/app');
  return <Landing />;
}
