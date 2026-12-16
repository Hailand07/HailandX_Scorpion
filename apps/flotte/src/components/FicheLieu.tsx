'use client';
import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { lignesLieu, lireFiche, mediaUrl } from '@hailandx/kit';
import { aUnBatiment3d, Batiment3DVue, NUIT } from '@hailandx/ui';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

/** Emplacement vérifié d'une adresse (relevé approuvé par HailandMap), tel que renvoyé par `fn_mission_detail` (§108). */
export interface LieuVerifie { facade: string | null; verifie_le: string | null; repere: string | null; fiche: unknown }
export interface StopLieu {
  lat: number; lng: number; landmark: string | null; floor: string | null; door: string | null; photo?: string | null;
  outline: (GeoJSON.Geometry & { niveaux?: number }) | null; lieu?: LieuVerifie | null;
}

/** Une adresse a-t-elle de quoi remplir la fiche (vue du ciel toujours, façade, 3D, informations) ? */
export const aUneFiche = (s: StopLieu) => Boolean(s.lieu || s.outline || s.photo || s.landmark || s.floor || s.door);

/**
 * Fiche de l'emplacement (HAILANDX.md §108, demande du fondateur du 2026-12-09) : pour que n'importe quel livreur retrouve une adresse
 * déjà relevée et vérifiée, même s'il n'y est jamais allé. Trois vues à faire défiler — vue du ciel, photo de la façade (relevé
 * approuvé, ou photo de l'entrée donnée par le client), bâtiment 3D — puis le repère, la couleur du portail, le bâtiment et l'étage
 * et la porte du client.
 */
export function FicheLieu({ sb, stop, ouverte = true, colis, retrait = false, tour = 0 }: { sb: SupabaseClient | null; stop: StopLieu; ouverte?: boolean; colis?: string;
  /** §122 : fiche de la boutique au retrait (façade du vendeur ou d'un livreur, sinon la photo de l'entrée du repérage). */ retrait?: boolean;
  /** Change après une nouvelle photo : la fiche se relit. */ tour?: number }) {
  const [facade, setFacade] = useState<string | null>(null);
  const [duClient, setDuClient] = useState(false);
  const [vue, setVue] = useState(0);
  const chemin = stop.lieu?.facade ?? null;
  useEffect(() => {
    let annule = false;
    setDuClient(false);
    if (retrait && sb && colis) {
      void sb.rpc('fn_facade_boutique_mission', { p_parcel: colis }).then(async ({ data }) => {
        if (annule) return;
        if (typeof data !== 'string' || !data) return setFacade(mediaUrl(stop.photo ?? null));
        const r = await sb.storage.from('hx-preuves').createSignedUrl(data, 3600);
        if (!annule) { setFacade(r.data?.signedUrl ?? mediaUrl(stop.photo ?? null)); setDuClient(!!r.data?.signedUrl); }
      });
      return () => { annule = true; };
    }
    if (chemin && sb) void sb.storage.from('hx-preuves').createSignedUrl(chemin, 3600).then((r) => { if (!annule) setFacade(r.data?.signedUrl ?? null); });
    else if (stop.photo) setFacade(mediaUrl(stop.photo));
    // §120 : sans relevé approuvé, la photo de façade que le client a prise lui-même (lisible pendant la mission seulement).
    else if (sb && colis) void sb.rpc('fn_facade_client_mission', { p_parcel: colis }).then(async ({ data }) => {
      if (annule || typeof data !== 'string' || !data) return setFacade(null);
      const r = await sb.storage.from('hx-preuves').createSignedUrl(data, 3600);
      if (!annule) { setFacade(r.data?.signedUrl ?? null); setDuClient(true); }
    });
    else setFacade(null);
    return () => { annule = true; };
  }, [sb, chemin, stop.photo, colis, retrait, tour]);

  const ciel = TOKEN ? `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/pin-l+c8f25a(${stop.lng},${stop.lat})/${stop.lng},${stop.lat},18.3,0/640x400@2x?access_token=${TOKEN}&attribution=false&logo=false` : null;
  const niv = Math.max(1, Math.round(Number(stop.outline?.niveaux) || 1));
  const vues: { nom: string; court: string; src?: string | null; vue3d?: true }[] = [
    ...(ciel ? [{ nom: 'Vue du ciel', court: 'Ciel', src: ciel }] : []),
    ...(facade ? [{ nom: retrait ? (duClient ? 'Façade de la boutique' : 'Entrée · photo du repérage') : chemin ? 'Façade · photo du relevé' : duClient ? 'Façade · photo du client' : 'Entrée · photo du client', court: 'Façade', src: facade }] : []),
    ...(stop.outline && aUnBatiment3d(stop.outline, TOKEN) ? [{ nom: `Bâtiment 3D · ${niv} niveau${niv > 1 ? 'x' : ''}`, court: '3D', vue3d: true as const }] : []),
  ];
  const fiche = lireFiche(stop.lieu?.fiche);
  const lignes = [
    ...(stop.lieu?.repere ?? stop.landmark ? [{ libelle: 'Repère', valeur: (stop.lieu?.repere ?? stop.landmark)! }] : []),
    ...lignesLieu(fiche),
    ...(!fiche?.batiments.some((b) => b.client) && (stop.floor || stop.door) ? [{ libelle: 'Le client', valeur: [stop.floor && `étage ${stop.floor}`, stop.door && `porte ${stop.door}`].filter(Boolean).join(' · ') }] : []),
  ] as { libelle: string; valeur: string; couleur?: string }[];
  const verifie = stop.lieu?.verifie_le ? new Date(stop.lieu.verifie_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  if (!ouverte || (!vues.length && !lignes.length)) return null;

  const aller = (i: number) => { setVue(i); document.getElementById(`fiche-lieu-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' }); };
  return (
    <article aria-label="Fiche de l’emplacement" className="flex shrink-0 flex-col overflow-hidden rounded-[20px] border border-night-line bg-night">
      {vues.length > 0 && (
        <div className="relative">
          <div className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={(e) => { const el = e.currentTarget; setVue(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}>
            {vues.map((v, i) => (
              <figure key={v.court} id={`fiche-lieu-${i}`} className="relative m-0 w-full shrink-0 snap-center">
                {v.vue3d && stop.outline
                  ? <Batiment3DVue contour={stop.outline as { type: string; coordinates?: unknown; niveaux?: number }} jeton={TOKEN} couleur={NUIT.depot} className="aspect-[16/10] w-full" />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <a href={v.src!} target="_blank" rel="noopener noreferrer"><img src={v.src!} alt={v.nom} className="aspect-[16/10] w-full bg-night-card object-cover" /></a>}
                <figcaption className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-1 text-[12px] font-extrabold text-white">{v.nom}</figcaption>
              </figure>
            ))}
          </div>
          {vues.length > 1 && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">{vues.map((v, i) => <span key={v.court} className={`h-1.5 rounded-full transition-all ${i === vue ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`} />)}</div>}
        </div>
      )}
      {vues.length > 1 && (
        <div role="tablist" aria-label="Vues de l’emplacement" className="flex gap-2 p-2.5">
          {vues.map((v, i) => (
            <button key={v.court} type="button" role="tab" aria-selected={i === vue} onClick={() => aller(i)}
              className={`h-9 flex-1 rounded-xl border text-[12.5px] font-extrabold ${i === vue ? 'border-lime bg-lime/15 text-lime' : 'border-night-line text-night-muted'}`}>{v.court}</button>
          ))}
        </div>
      )}
      {verifie && <span className="flex items-center gap-1.5 border-t border-night-line px-3.5 py-2.5 text-[13px] font-extrabold text-lime">✓ Emplacement vérifié par Hailand · {verifie}</span>}
      {lignes.map((l) => (
        <span key={l.libelle} className="flex gap-3 border-t border-night-line px-3.5 py-2.5 text-[13.5px]">
          <span className="w-[86px] shrink-0 font-bold text-night-muted">{l.libelle}</span>
          <span className="min-w-0 font-bold">{l.couleur && <i aria-hidden="true" className="mr-1.5 inline-block h-3 w-3 rounded-[4px] border border-white/30 align-[-1px]" style={{ background: l.couleur }} />}{l.valeur}</span>
        </span>
      ))}
    </article>
  );
}
