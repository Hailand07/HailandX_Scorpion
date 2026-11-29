'use client';
import dynamic from 'next/dynamic';
import { browserClient, mediaUrl, uploadPhoto } from '@hailandx/kit';

/** Parcours d'adresse sur place (§49 étape 3), chargé seulement dans le navigateur (carte Mapbox). */
const Parcours = dynamic(() => import('@hailandx/scorpion/parcours').then((m) => m.AdresseSurPlace), { ssr: false });
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

/**
 * Adresse du client (écrit `declarations`, comme NavigationX) : repérée sur place (domicile, ou adresse temporaire là où il est),
 * ou, s'il n'y est pas, placée par lui sur la carte avec le numéro d'une personne sur place (`remote`, §69).
 */
export function AdresseClient({ cta, onDone, onClose, temporary = false, remote = false, draftKey = 'client' }: { cta: string; onDone: (declarationId: string) => void; onClose: () => void; /** Client hors de chez lui (§53) : adresse temporaire, pas son domicile. */ temporary?: boolean; /** Client absent de l'adresse : il place le point sur la carte (§69). */ remote?: boolean; /** Brouillon repris après un rechargement (§55). */ draftKey?: string }) {
  const sb = browserClient();
  if (!sb) return null;
  return (
    <Parcours
      sb={sb}
      token={TOKEN}
      uploadPhoto={async (file) => { const uid = (await sb.auth.getSession()).data.session?.user.id; if (!uid) throw new Error('connexion requise'); return uploadPhoto(sb, uid, file); }}
      usage="client"
      // Sur place par défaut (§53) ; « je n'y suis pas » est choisi AVANT d'ouvrir le parcours (question unique, §69).
      allowRemote={false}
      startRemote={remote}
      temporary={temporary}
      draftKey={draftKey}
      photoUrl={mediaUrl}
      guide={temporary
        ? { kicker: 'COMMANDE · LIVRAISON ICI', title: 'Repérons le bâtiment où vous êtes', intro: 'Le livreur viendra ici, là où vous êtes maintenant. Cette adresse est temporaire : elle ne remplace pas votre domicile.' }
        : { kicker: 'COMMANDE · ADRESSE', title: 'Enregistrons votre domicile', intro: 'Nous retrouvons votre bâtiment à partir de votre position, une seule fois pour toutes vos commandes.' }}
      done={{ cta }}
      onDone={(d) => onDone(d.id)}
      onClose={onClose}
    />
  );
}
