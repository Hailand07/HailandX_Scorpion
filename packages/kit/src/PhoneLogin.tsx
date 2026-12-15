'use client';
import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Wordmark } from '@hailandx/ui';
import { APP_COURANTE, browserClient } from './supabase';
import { ConnexionCode } from './ConnexionCode';
import type { Tone } from './tons';

/**
 * Connexion « Compte Hailand » de Vendeur, Flotte et Console (HAILANDX.md §94) : le même parcours que les clients de HailandX
 * (`ConnexionCode`) — numéro, code SMS, prénom et nom pour un nouveau compte —, sans mot de passe (décision du fondateur : supprimé
 * tout de suite pour les vendeurs et livreurs). Les fondateurs sont reconnus à leur numéro et entrent avec leur code d'accès.
 */
const PHRASES: Partial<Record<typeof APP_COURANTE, { sousTitre: string; nom: string }>> = {
  vendeur: { sousTitre: 'Un code par SMS, pas de mot de passe. Nouveau ? Le même numéro crée votre compte, puis votre boutique.', nom: 'Comment vous appelez-vous ? Vos clients et l’équipe Hailand sauront qui vous êtes. On ne vous le demandera plus.' },
  flotte: { sousTitre: 'Un code par SMS pour commencer vos livraisons. Pas de mot de passe.', nom: 'Comment vous appelez-vous ? Les clients sauront qui les livre. On ne vous le demandera plus.' },
  console: { sousTitre: 'Réservé à l’équipe Hailand.', nom: 'Comment vous appelez-vous ? On ne vous le demandera plus.' },
};

function Form({ defaultNext, brand, tone, homeHref, entete, pied }: { defaultNext: string; brand?: ReactNode; tone: Tone; homeHref: string | null; entete?: ReactNode; pied?: ReactNode }) {
  const router = useRouter();
  const p = useSearchParams().get('next');
  const next = p && p.startsWith('/') && !p.startsWith('//') ? p : defaultNext;
  // Déjà connecté et nommé (retour arrière, lien enregistré) : on va là où la personne voulait aller.
  useEffect(() => {
    void browserClient()?.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u && !u.is_anonymous && (u.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()) router.replace(next);
    });
  }, [router, next]);
  const phrases = PHRASES[APP_COURANTE];
  const marque = brand ?? <Wordmark />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-4">
      {!entete && <div className="flex h-11 items-center">{homeHref ? <Link href={homeHref} aria-label="Accueil">{marque}</Link> : marque}</div>}
      <ConnexionCode tone={tone} sousTitre={phrases?.sousTitre} texteNom={phrases?.nom} entete={entete} pied={pied} onConnecte={() => router.replace(next)} />
    </main>
  );
}

/**
 * Page de connexion prête à l'emploi : `defaultNext` = où aller après la connexion sans paramètre `next` ;
 * `homeHref` = lien du logo (`null` : aucun lien).
 */
export function PhoneLogin({ defaultNext = '/', brand, tone = 'clair', homeHref = '/', entete, pied }: { defaultNext?: string; brand?: ReactNode; tone?: Tone; homeHref?: string | null; entete?: ReactNode; pied?: ReactNode }) {
  return <Suspense><Form defaultNext={defaultNext} brand={brand} tone={tone} homeHref={homeHref} entete={entete} pied={pied} /></Suspense>;
}
