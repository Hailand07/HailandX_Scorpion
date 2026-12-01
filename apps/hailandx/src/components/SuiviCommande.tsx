'use client';
import Link from 'next/link';
import { Icon, useSession } from '@hailandx/kit';

/**
 * « Mon espace » pour le client venu par un lien (§86, remplace « Mes commandes » de §49/§53/§56) : pas de menu, mais dès qu'il est
 * connecté, un bouton sur chaque fiche et chaque boutique mène à son espace (commandes, adresses, informations). Aucun lien vers l'accueil.
 */
export function SuiviCommande({ className = '' }: { className?: string }) {
  const session = useSession();
  if (!session) return null;
  return (
    <Link href="/compte" className={`flex h-11 items-center gap-1.5 rounded-2xl border border-line bg-card pl-2.5 pr-3.5 text-[13px] font-extrabold ${className}`}>
      <Icon name="user" size={18} stroke={2.2} />Mon espace
    </Link>
  );
}
