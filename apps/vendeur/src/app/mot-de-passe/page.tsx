import { redirect } from 'next/navigation';

/** Plus de mot de passe (§94) : l'ancienne page « Mot de passe oublié » mène à la connexion par code SMS (code d'accès pour les fondateurs). */
export default async function MotDePassePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const n = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  redirect(`/connexion?next=${encodeURIComponent(n)}`);
}
