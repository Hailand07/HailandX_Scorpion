'use client';
import Link from 'next/link';
import { useSession } from './useSession';

/**
 * Compte créé au premier achat avec le nom et le numéro seulement (§70) : rappel de choisir un mot de passe, pour retrouver le compte
 * sur un autre téléphone. Disparaît dès que le mot de passe est choisi (`mot_de_passe_a_choisir` remis à faux).
 */
export function RappelMotDePasse({ href = '/compte/securite' }: { href?: string }) {
  const session = useSession();
  const flag = (session?.user.user_metadata as { mot_de_passe_a_choisir?: boolean } | undefined)?.mot_de_passe_a_choisir;
  if (!flag) return null;
  return (
    <Link href={href} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
      <span className="flex flex-col gap-0.5"><span className="text-[14px] font-extrabold">Choisissez un mot de passe</span><span className="text-[12.5px] font-semibold leading-snug text-muted">Pour retrouver votre compte et vos commandes sur un autre téléphone.</span></span>
      <span className="shrink-0 text-[13px] font-extrabold text-blue-ink">Choisir</span>
    </Link>
  );
}
