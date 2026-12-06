import { redirect } from 'next/navigation';

/**
 * Ancienne adresse de l'onglet Missions : depuis le lot L9 (`HAILANDX.md` §103.25), les missions sont l'accueil de Flotte.
 * Gardée parce que le SMS « Nouvelle mission » envoie vers `/missions`.
 */
export default function Missions() {
  redirect('/');
}
