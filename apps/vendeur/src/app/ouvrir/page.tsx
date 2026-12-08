'use client';
import { Suspense, useEffect } from 'react';
import { ErreurLecture } from '@/components/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMyShop } from '@/lib/useMyShop';
import { Onboarding } from '@/components/Onboarding';
import { Screen } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';

/**
 * Ouvrir ma boutique : les trois étapes. Une boutique déjà ouverte renvoie vers son tableau de bord.
 * `?adresse=<id>` : adresse choisie dans NavigationX (retour du parcours d'enregistrement, ou « Vendre depuis mon emplacement »
 * avec `&depuis=navigationx`). Rien n'est créé d'office : la personne choisit encore le nom de sa boutique.
 */
function Page() {
  const router = useRouter();
  const params = useSearchParams();
  const { state, shop, decls, decl, cert, uid, reload } = useMyShop();
  const recue = params.get('adresse');
  const depuis = params.get('depuis') === 'navigationx' ? 'vente' : recue ? 'retour' : null;
  useEffect(() => {
    if (state === 'visiteur') router.replace(`/connexion?next=${encodeURIComponent('/ouvrir' + (recue ? `?adresse=${recue}${depuis === 'vente' ? '&depuis=navigationx' : ''}` : ''))}`);
    if (shop?.status === 'ouverte') router.replace('/');
  }, [state, shop, router, recue, depuis]);
  if (state === 'hors_ligne' || state === 'erreur') return <Screen className="pt-6"><ErreurLecture etat={state} quoi="votre boutique" onReessayer={() => void reload()} /></Screen>;
  if (state !== 'pret' || !uid || shop?.status === 'ouverte') return <Screen><Chargement /></Screen>;
  return <Onboarding back="/" shop={shop} decls={decls} decl={decl} cert={cert} uid={uid} reload={reload} recue={recue} depuis={depuis} />;
}

export default function OpenShopPage() { return <Suspense><Page /></Suspense>; }
