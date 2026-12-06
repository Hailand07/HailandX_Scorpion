'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatGnf } from '@hailandx/commerce';
import { Chargement } from '@hailandx/ui';
import { browserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { etatDe, messageErreur, TEXTES, type EtatChargement } from '@/lib/erreurs';
import { publierBadges } from '@/lib/badges';
import { EnTete } from '@/components/BarreBas';
import { BAS_BARRE } from '@/lib/barre';

interface ColisARapporter { parcel_id: string; shop_name: string; shop_lat: number | null; shop_lng: number | null; courier_gnf: number }
interface RetourProduit { id: string; statut: 'a_recuperer' | 'accepte' | 'en_route'; frais_gnf: number; produit: string | null; boutique: string; quartier_client: string | null; quartier_boutique: string | null }

/**
 * Onglet Retours (refonte, lot L2 — `FLOTTE_SPECIFICATIONS.md` §6) : deux listes séparées de l'accueil.
 * « Colis à rapporter » (colis retiré puis annulé, §45) et « Produits à récupérer » (retour après litige, §95).
 * La présentation détaillée (motif, trajet, guidage) viendra au lot L5 ; ici, mêmes actions qu'avant, rangées à part.
 */
export default function Retours() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const uid = session?.user.id;
  const [colis, setColis] = useState<ColisARapporter[] | null>(null);
  const [produits, setProduits] = useState<RetourProduit[] | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [prenom, setPrenom] = useState<string | null>(null);
  const [etat, setEtat] = useState<EtatChargement>('chargement');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!sb || !uid) return;
    const [c, p, m, me] = await Promise.all([
      sb.rpc('fn_my_returns'),
      sb.rpc('fn_retours_disponibles'),
      sb.from('parcels').select('id').eq('courier_id', uid).in('status', ['accepte', 'retire']),
      sb.from('couriers').select('full_name').eq('user_id', uid).maybeSingle(),
    ]);
    if (!c.error) setColis((c.data as ColisARapporter[] | null) ?? []);
    if (!p.error) setProduits((p.data as RetourProduit[] | null) ?? []);
    if (!m.error) setEnCours(((m.data as unknown[] | null) ?? []).length > 0);
    if (!me.error) setPrenom(((me.data as { full_name: string } | null)?.full_name ?? '').split(/\s+/)[0] ?? null);
    setEtat(etatDe(c.error ?? p.error));
  }, [sb, uid]);
  useEffect(() => { if (session === null) router.replace('/connexion'); else void load(); }, [session, load, router]);
  useEffect(() => { const t = setInterval(load, 20_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (colis && produits) publierBadges({ retours: colis.length + produits.length }); }, [colis, produits]);

  const occupe = enCours || (produits ?? []).some((x) => x.statut !== 'a_recuperer');
  const titre = 'text-[12.5px] font-extrabold tracking-[0.04em] text-night-muted';

  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[max(18px,env(safe-area-inset-top))] ${BAS_BARRE}`}>
      <EnTete titre="Retours" prenom={prenom} />
      {msg && <p role="status" className="rounded-2xl bg-night-card px-4 py-3 text-[13.5px] font-semibold">{msg}</p>}
      {etat !== 'ok' && etat !== 'chargement' && (
        <p role="alert" className="flex items-center gap-3 rounded-2xl bg-[#3a2f12] px-3.5 py-3 text-[13.5px] font-bold text-amber">
          <span className="flex-1">{etat === 'hors_ligne' ? TEXTES.hors_ligne : 'Impossible de récupérer les retours.'}</span>
          <button type="button" onClick={() => void load()} className="h-10 shrink-0 rounded-xl bg-amber px-3.5 text-[13px] font-extrabold text-ink">Réessayer</button>
        </p>
      )}
      {colis === null || produits === null ? <Chargement /> : (
        <>
          <section aria-label="Colis à rapporter" className="flex flex-col gap-2.5">
            <h2 className={titre}>COLIS À RAPPORTER · {colis.length}</h2>
            {colis.length === 0 && <p className="text-[13.5px] font-medium text-night-muted">Aucun colis à rapporter.</p>}
            {colis.map((r) => (
              <div key={r.parcel_id} className="flex flex-col gap-2.5 rounded-[20px] bg-[#3a1a1a] p-4 text-[#ffd9d2]">
                <span className="text-[12px] font-extrabold tracking-[0.04em]">LE CLIENT A ANNULÉ</span>
                <span className="text-[15px] font-extrabold">Rapportez le colis à {r.shop_name}{r.courier_gnf > 0 ? ` · ${formatGnf(r.courier_gnf)} vous sont dus` : ''}</span>
                <span className="flex gap-2">
                  {r.shop_lat !== null && r.shop_lng !== null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${r.shop_lat},${r.shop_lng}`} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#ffd9d2]/40 text-[13.5px] font-extrabold">Itinéraire</a>}
                  <button type="button" onClick={async () => { const { error } = await sb!.rpc('fn_parcel_returned', { p_parcel: r.parcel_id }); setMsg(error ? messageErreur(error) : 'Merci : la boutique est prévenue.'); await load(); }} className="h-11 flex-1 rounded-xl bg-[#ffd9d2] text-[13.5px] font-extrabold text-[#3a1a1a]">Rendu à la boutique</button>
                </span>
              </div>
            ))}
          </section>
          <section aria-label="Produits à récupérer" className="flex flex-col gap-2.5">
            <h2 className={titre}>PRODUITS À RÉCUPÉRER · {produits.length}</h2>
            {produits.length === 0 && <p className="text-[13.5px] font-medium text-night-muted">Aucun produit à récupérer. Quand un produit doit revenir à une boutique, il apparaît ici.</p>}
            {produits.map((r) => (
              <div key={r.id} className="flex flex-col gap-2.5 rounded-[20px] bg-[#3a2a12] p-4 text-[#ffe7b8]">
                <span className="text-[12px] font-extrabold tracking-[0.04em]">REMBOURSEMENT APRÈS RETOUR{r.statut === 'a_recuperer' ? '' : ' · EN COURS'}</span>
                <span className="text-[15px] font-extrabold">{r.produit ?? 'Produit'} · de {r.quartier_client ?? 'chez le client'} à {r.boutique}{r.quartier_boutique ? ` (${r.quartier_boutique})` : ''}</span>
                <span className="flex items-center gap-2">
                  <span className="flex-1 font-display text-[16px] font-semibold">{formatGnf(r.frais_gnf)}</span>
                  {r.statut === 'a_recuperer'
                    ? occupe ? <span className="text-[12.5px] font-bold">Après votre livraison en cours</span>
                      : <button type="button" onClick={async () => { const { error } = await sb!.rpc('fn_retour_accepter', { p_retour: r.id }); if (error) { setMsg(messageErreur(error)); await load(); } else window.location.assign(`/retour/${r.id}`); }} className="h-11 rounded-xl bg-[#ffe7b8] px-5 text-[13.5px] font-extrabold text-[#3a2a12]">Prendre ce retour</button>
                    : <a href={`/retour/${r.id}`} className="flex h-11 items-center rounded-xl bg-[#ffe7b8] px-5 text-[13.5px] font-extrabold text-[#3a2a12]">Continuer</a>}
                </span>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
