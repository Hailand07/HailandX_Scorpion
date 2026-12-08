'use client';
import { useMyShop } from '@/lib/useMyShop';
import { Discovery } from '@/components/Discovery';
import { Onboarding } from '@/components/Onboarding';
import { Dashboard } from '@/components/Dashboard';
import { Screen } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';
import { ErreurLecture } from '@/components/ui';

/**
 * Accueil de HailandX Vendeur, deux temps qui ne se mélangent jamais :
 * avant l'ouverture, les trois étapes (adresse, boutique, certification) ; après, le tableau de bord.
 */
export default function SellerPage() {
  const { state, shop, decls, decl, cert, uid, reload } = useMyShop();
  if (state === 'chargement') return <Screen><Chargement /></Screen>;
  // Lot V1 : boutique illisible (réseau, serveur) → on le dit ; jamais la page « Ouvrir ma boutique » à un vendeur existant.
  if (state === 'hors_ligne' || state === 'erreur') return <Screen className="pt-6"><ErreurLecture etat={state} quoi="votre boutique" onReessayer={() => void reload()} /></Screen>;
  if (state === 'visiteur' || !uid) return <Discovery cta="/connexion?next=/ouvrir" logged={false} />;
  if (!shop) return <Discovery cta="/ouvrir" logged />;
  if (shop.status !== 'ouverte') return <Onboarding shop={shop} decls={decls} decl={decl} cert={cert} uid={uid} reload={reload} />;
  return <Dashboard shop={shop} />;
}
