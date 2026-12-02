import { redirect } from 'next/navigation';

/** Plus de mot de passe pour les clients (§94) : l'ancienne page « Mot de passe oublié » mène à la connexion par code SMS. */
export default async function MotDePassePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const n = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  redirect(`/connexion?next=${encodeURIComponent(n)}`);
}
