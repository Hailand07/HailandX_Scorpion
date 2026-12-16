'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Screen';
import { aUnBatiment3d, Batiment3DVue } from '@hailandx/ui';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

/** Vue du ciel de l'adresse (image fixe Mapbox, satellite), avec un repère sur la porte. */
const vueDuCiel = (a: Pick<AdresseDetail, 'lat' | 'lng'>) =>
  TOKEN ? `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/pin-l+3346f0(${a.lng},${a.lat})/${a.lng},${a.lat},18.2,0/640x400@2x?access_token=${TOKEN}&attribution=false&logo=false` : null;

/**
 * Adresse vue en détail (§89, §120 ; §122 : la même pour la boutique dans HailandX Vendeur). `facade` : lien de la photo déjà prêt
 * (lien signé du stockage privé, ou adresse publique) ; `facade_photo` : son chemin dans le stockage.
 */
export interface AdresseDetail {
  id: string; quartier: string | null; commune: string | null; hailand_code: string | null; level: number | null;
  lat: number; lng: number; facade_photo: string | null; facade: string | null;
  /** Qui a pris la façade : le livreur, le client ou le vendeur (« vous »), ou la photo de l'entrée prise au repérage. */
  facade_source?: 'livreur' | 'client' | 'vendeur' | 'reperage' | null; facade_statut?: 'verification' | 'verifiee' | null; facade_date?: string | null;
  /** §107 : contour du bâtiment (avec son nombre d'étages), pour la vue « Bâtiment 3D » ; absent au niveau 1. */
  contour?: { type: string; coordinates?: unknown; niveaux?: number } | null;
}

/**
 * Carte principale d'une adresse (§89), la même dans « Livraison » et « Mes adresses » : en haut, la vue du ciel, la photo de la
 * façade et le bâtiment en 3D (§107, quand son contour est enregistré), que l'on fait défiler (points en dessous) ; puis le quartier en grand, la commune, le badge « Certifiée » et le Hailand Code.
 * Pas de nom (Domicile, Travail…) : décision du fondateur. `etiquette` dit ce qu'est cette adresse (adresse de livraison ou non).
 */
export function AdresseCarte({ a, etiquette, actuelle = true, children }: { a: AdresseDetail; etiquette?: ReactNode; actuelle?: boolean; children?: ReactNode }) {
  const n = Math.max(1, Math.round(Number(a.contour?.niveaux) || 1));
  // §120 : la façade d'abord quand elle existe, avec qui l'a prise et si elle est encore en vérification.
  const nomFacade = a.facade_source === 'client' || a.facade_source === 'vendeur' ? 'Façade · votre photo'
    : a.facade_source === 'reperage' ? 'Entrée · photo du repérage'
    : `Façade · prise par le livreur${a.facade_date ? ` le ${new Date(a.facade_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : ''}`;
  const images: { nom: string; src?: string; vue3d?: true; verif?: boolean }[] = [
    ...(a.facade ? [{ src: a.facade, nom: nomFacade, verif: a.facade_statut === 'verification' }] : []),
    ...(vueDuCiel(a) ? [{ src: vueDuCiel(a)!, nom: 'Vue du ciel' }] : []),
    ...(aUnBatiment3d(a.contour, TOKEN) ? [{ nom: `Bâtiment 3D · ${n} niveau${n > 1 ? 'x' : ''}`, vue3d: true as const }] : []),
  ];
  const [vue, setVue] = useState(0);
  // La façade arrive après le premier affichage (lien signé) : on revient sur elle, sinon le défilement reste sur la vue du ciel.
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => { if (a.facade && rail.current) { rail.current.scrollLeft = 0; setVue(0); } }, [a.facade]);
  return (
    <article className={`flex flex-col overflow-hidden rounded-[26px] bg-card ${actuelle ? 'outline outline-[3px] -outline-offset-[3px] outline-blue' : 'outline outline-1 -outline-offset-1 outline-line'}`}>
      {images.length > 0 && (
        <div className="relative">
          <div ref={rail} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={(e) => { const el = e.currentTarget; setVue(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}>
            {images.map((im) => (
              <figure key={im.nom} className="relative w-full shrink-0 snap-center">
                {im.vue3d && a.contour ? <Batiment3DVue contour={a.contour} jeton={TOKEN} className="aspect-[16/10] w-full" />
                  /* eslint-disable-next-line @next/next/no-img-element */
                  : <img src={im.src} alt={`${im.nom} de l’adresse`} className="aspect-[16/10] w-full bg-line-soft object-cover" />}
                <figcaption className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] font-extrabold text-white">{im.nom}</figcaption>
                {im.verif && <span className="absolute left-3 top-[42px] rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-extrabold text-[#6b5317]">En vérification</span>}
              </figure>
            ))}
          </div>
          {images.length > 1 && (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5">
              {images.map((im, i) => <span key={im.nom} className={`h-2 rounded-full transition-all ${i === vue ? 'w-5 bg-white' : 'w-2 bg-white/60'}`} />)}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-3 p-5">
        {etiquette}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-display text-[26px] font-semibold leading-tight [overflow-wrap:anywhere]">{a.quartier || 'Quartier en cours d’identification'}</h3>
            {a.commune && <span className="text-[16px] font-semibold text-muted">{a.commune}</span>}
          </div>
          {(a.level ?? 0) >= 3 && <span className="mt-1.5 flex shrink-0 items-center gap-1 rounded-full bg-ok-soft px-3 py-1.5 text-[13px] font-extrabold text-ok"><Icon name="check" size={14} stroke={3} />Certifiée</span>}
        </div>
        {a.hailand_code && (
          <div className="flex flex-col gap-0.5 rounded-[18px] bg-ink px-4 py-3 text-white">
            <span className="text-[13px] font-bold text-white/70">Hailand Code</span>
            <span className="font-display text-[19px] font-semibold tracking-[0.04em] text-lime">{a.hailand_code}</span>
          </div>
        )}
        {children}
      </div>
    </article>
  );
}

/** Une autre adresse, repliée (§89) : petite carte avec le quartier, la commune et le Hailand Code. */
export function AdresseLigne({ a, onClick, ouverte, droite }: { a: AdresseDetail; onClick: () => void; ouverte?: boolean; droite?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={ouverte} className="flex w-full items-center gap-3.5 rounded-[20px] bg-card px-4 py-3.5 text-left outline outline-1 -outline-offset-1 outline-line-soft">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-bg"><Icon name="pin" size={20} stroke={2.2} /></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[17px] font-extrabold leading-tight [overflow-wrap:anywhere]">{a.quartier || a.hailand_code || 'Adresse'}</span>
        {a.commune && <span className="text-[14px] font-semibold text-muted">{a.commune}</span>}
        {a.hailand_code && <span className="font-display text-[13px] font-semibold tracking-[0.03em] text-faint [overflow-wrap:anywhere]">{a.hailand_code}</span>}
      </span>
      {droite ?? <Icon name="chevron" size={18} stroke={2.2} className={`shrink-0 text-faint ${ouverte ? '-rotate-90' : 'rotate-90'}`} />}
    </button>
  );
}
