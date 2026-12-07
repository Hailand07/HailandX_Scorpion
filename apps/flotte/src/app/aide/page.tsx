import Link from 'next/link';
import { MAX_HANDOVER_ATTEMPTS } from '@hailandx/commerce';
import { SUPPORT_WHATSAPP } from '@hailandx/kit';
import { Ico } from '@/components/Icons';
import { BAS_BARRE } from '@/lib/barre';

export const metadata = { title: 'Aide' };

/** Questions regroupées par moment de la journée du livreur (lot L8 — `FLOTTE_SPECIFICATIONS.md` §0.3). */
const SECTIONS: { titre: string; questions: [string, string][] }[] = [
  {
    titre: 'TROUVER UNE MISSION',
    questions: [
      ['Je ne reçois pas de mission', 'Dans l’onglet Missions, touchez « Passer en service » et gardez la localisation autorisée. Les missions apparaissent sur la carte, jusqu’à 20 km autour de vous. Hailand vous envoie aussi un SMS « nouvelle mission » quand un colis est prêt près de vous (au plus un SMS toutes les 10 minutes).'],
      ['Pourquoi je ne peux pas prendre une deuxième mission ?', 'Une seule mission à la fois : terminez la livraison ou le retour en cours, puis les autres missions réapparaissent.'],
      ['Une mission payable à la livraison est refusée', 'Vous avez atteint votre plafond d’espèces. Reversez vos espèces à l’équipe Hailand (onglet Gains, « Argent de Hailand »), puis reprenez des missions.'],
    ],
  },
  {
    titre: 'PENDANT LA LIVRAISON',
    questions: [
      ['Le vendeur n’a pas le colis prêt ou pas de QR', 'Ne partez pas sans scanner : le scan prouve le retrait. Appelez la boutique ; si le colis n’est pas prêt, rendez la mission (« Je ne peux plus faire cette mission ») avant le retrait.'],
      ['L’adresse est imprécise', 'La carte vous amène dans la zone : appelez le client pour le dernier mètre. Les adresses certifiées ont le bâtiment surligné.'],
      ['Le client ne répond pas ou n’est pas là', 'Appelez-le depuis la mission. Sans réponse, attendez sur place puis touchez « Un problème ? » : ne laissez jamais le colis sans le code ou le scan du client.'],
      ['Le client n’a pas le code', `Le code à 4 chiffres est dans son suivi de commande HailandX et dans le SMS reçu au départ du colis. Après ${MAX_HANDOVER_ATTEMPTS} codes faux, le colis est verrouillé : contactez Hailand.`],
      ['Le client a annulé après le retrait', 'Le colis apparaît dans l’onglet Retours, « Colis à rapporter ». Rapportez-le tel quel à la boutique et touchez « Rendu à la boutique » : votre déplacement vous est payé.'],
    ],
  },
  {
    titre: 'ARGENT',
    questions: [
      ['Combien je gagne par livraison ?', 'Votre part des frais de livraison, affichée sur chaque mission avant de l’accepter. Tous vos gains, jour par jour, sont dans l’onglet Gains.'],
      ['Les espèces encaissées', 'Votre part est déjà déduite : vous la gardez. Le reste appartient à Hailand et s’ajoute à « Espèces à reverser ». Chaque reversement enregistré par l’équipe apparaît dans Gains.'],
      ['Quand puis-je retirer mes gains ?', 'Chaque gain d’une livraison payée en ligne devient disponible 48 h après la remise. Onglet Gains, « Retirer », confirmé par votre code secret.'],
    ],
  },
  {
    titre: 'TÉLÉPHONE',
    questions: [
      ['La carte ou le GPS ne marche pas', 'Autorisez la localisation pour Flotte dans les réglages du téléphone et gardez l’application ouverte pendant la course. Sans carte, les adresses, les boutons d’appel et Google Maps restent disponibles.'],
      ['Pas de connexion', 'Flotte garde les dernières informations affichées et réessaie toute seule. Une action (retrait, remise) n’est enregistrée qu’avec le réseau : attendez le message de confirmation.'],
      // Lot T1 (§104.6) : le livreur est informé de l'enregistrement de son trajet.
      ['Mon trajet est-il enregistré ?', 'Oui, seulement pendant votre service : Flotte garde votre trajet (quelques points par minute, envoyés par petits paquets pour économiser vos données). Il sert à l’équipe Hailand pour suivre les livraisons, et le chemin entre la route et la porte du client aide le livreur suivant à trouver la maison. Hors service, rien n’est enregistré.'],
    ],
  },
];

/** Onglet « Aide » (lot L8) : contacter Hailand en un geste, puis réponses courtes par moment de la journée. */
export default function Aide() {
  const wa = SUPPORT_WHATSAPP.replace(/\D/g, '');
  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[max(18px,env(safe-area-inset-top))] ${BAS_BARRE}`}>
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em]">Aide</h1>
        <Link href="/compte" className="flex h-11 items-center rounded-2xl border border-night-line bg-night-card px-3.5 text-[13.5px] font-extrabold">Mon compte</Link>
      </header>

      <section aria-label="Contacter Hailand" className="flex flex-col gap-2.5 rounded-[20px] border border-night-line bg-night-card p-4">
        <span className="font-display text-[17px] font-semibold">Un problème pendant une course ?</span>
        <span className="text-[13px] font-semibold text-night-muted">L’équipe Hailand vous répond. Gardez le colis avec vous en attendant.</span>
        {wa ? (
          <div className="grid grid-cols-2 gap-2">
            <a href={`tel:+${wa}`} className="flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-lime text-[15px] font-extrabold text-ink">{Ico.phone(18)}Appeler</a>
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent('Bonjour Hailand, je suis livreur Flotte et j’ai besoin d’aide.')}`} target="_blank" rel="noreferrer"
              className="flex h-[52px] items-center justify-center rounded-2xl border border-night-line bg-night text-[15px] font-extrabold">WhatsApp</a>
          </div>
        ) : <span className="text-[13px] font-bold">Contactez votre responsable de l’équipe Hailand.</span>}
      </section>

      {SECTIONS.map((s) => (
        <section key={s.titre} aria-label={s.titre} className="flex flex-col gap-2">
          <h2 className="mt-1 text-[12.5px] font-extrabold tracking-[0.06em] text-night-muted">{s.titre}</h2>
          {s.questions.map(([q, r]) => (
            <details key={q} className="group rounded-[18px] border border-night-line bg-night-card px-4 py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-extrabold">{q}<span className="shrink-0 text-night-muted transition-transform group-open:rotate-90">{Ico.chevron(18)}</span></summary>
              <p className="pt-2.5 text-[13.5px] font-medium leading-relaxed text-night-muted">{r}</p>
            </details>
          ))}
        </section>
      ))}
    </main>
  );
}
