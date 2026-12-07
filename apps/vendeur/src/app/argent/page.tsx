'use client';
import { EmptyState, EtatLecture } from '@/components/ui';
import { useSuiviLecture } from '@/lib/lecture';
import { Chargement } from '@hailandx/ui';
import { useCallback, useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { BackHeader, browserClient, Icon, Screen } from '@hailandx/kit';
import { SellerGate } from '@/components/SellerGate';
import { PayoutCard } from '@/components/PayoutCard';
import { SoldeArgent } from '@/components/SoldeCard';

interface Entry { id: number; kind: string; amount_gnf: number; created_at: string; parcel_id: string | null }
const LABEL: Record<string, string> = { reglement_vendeur: 'Vente remise', annulation_vendeur: 'Vente reprise (litige)', reversement_vendeur: 'Retrait envoyé sur votre compte' };

/** Argent (§62) : le solde (disponible, en attente) et le bouton « Retirer », où recevoir l'argent, les colis payés pas encore remis, les mouvements. */
export default function MoneyPage() {
  return <SellerGate title="Argent" ownerOnly>{({ shop }) => <Money shopId={shop.id} />}</SellerGate>;
}

function Money({ shopId }: { shopId: string }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [pending, setPending] = useState<{ n: number; sum: number } | null>(null);
  const [commission, setCommission] = useState<number | null>(null);
  // Le solde se recharge quand le moyen de versement change (retrait possible ou non).
  const [version, setVersion] = useState(0);
  const { etat, noter, majLe } = useSuiviLecture();
  // Lot V1 : les mouvements qui n'ont pas pu être lus ne sont jamais affichés comme « aucun mouvement ».
  const lireMouvements = useCallback(async () => {
    const sb = browserClient(); if (!sb) return;
    const { data, error } = await sb.from('ledger_entries').select('id,kind,amount_gnf,created_at,parcel_id').eq('account', 'shop').eq('account_id', shopId).order('id', { ascending: false }).limit(200);
    if (noter(error)) setEntries((data as Entry[]) ?? []);
  }, [shopId, noter]);
  useEffect(() => {
    const sb = browserClient(); if (!sb) return;
    void lireMouvements();
    sb.from('parcels').select('subtotal_gnf, orders!inner(payment_status)').eq('shop_id', shopId).not('status', 'in', '(remis,annule)').eq('orders.payment_status', 'bloque')
      .then(({ data }) => { const xs = (data as { subtotal_gnf: number }[]) ?? []; setPending({ n: xs.length, sum: xs.reduce((k, x) => k + x.subtotal_gnf, 0) }); });
    sb.from('settings').select('value').eq('key', 'commission_bps').maybeSingle().then(({ data }) => { const n = data ? Number((data as { value: string }).value) / 100 : NaN; setCommission(Number.isFinite(n) ? n : null); });
  }, [shopId, lireMouvements]);
  const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <Screen>
      <BackHeader href="/plus" title="Argent" label="Retour" />
      <SoldeArgent key={version} shopId={shopId} />
      <PayoutCard shopId={shopId} onSaved={() => setVersion((v) => v + 1)} />

      {pending && pending.n > 0 && (
        <section className="flex items-center gap-3 rounded-[20px] border border-line-soft bg-card px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-amber-soft text-[#9a6b00]"><Icon name="clock" size={18} stroke={2} /></span>
          <span className="flex flex-col gap-px"><span className="text-[14px] font-extrabold">{formatGnf(pending.sum)} en attente</span><span className="text-[12px] font-semibold leading-snug text-muted">{pending.n} colis payé{pending.n > 1 ? 's' : ''}, pas encore remis. L’argent vous revient à la remise.</span></span>
        </section>
      )}

      <section aria-label="Mouvements" className="flex flex-col gap-2">
        <h2 className="mx-1 mt-1.5 font-display text-[16px] font-semibold">Mouvements</h2>
        <EtatLecture etat={etat} aDesDonnees={entries !== null} majLe={majLe} quoi="vos mouvements" onReessayer={() => void lireMouvements()} />
        {entries === null && etat === 'chargement' && <Chargement enLigne />}
        {entries?.length === 0 && <EmptyState icon="wallet" title="Aucun mouvement pour l’instant" text="Votre solde se remplit à chaque colis remis." />}
        {entries && entries.length > 0 && (
          <div className="overflow-hidden rounded-[20px] border border-line-soft bg-card">
            {entries.map((e, i) => (
              <div key={e.id} className={`flex items-center gap-3 px-4 py-3 ${i < entries.length - 1 ? 'border-b border-line-soft' : ''}`}>
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[14px] font-extrabold">{LABEL[e.kind] ?? e.kind}{e.parcel_id && e.kind !== 'reversement_vendeur' ? ` · HX-${e.parcel_id.slice(0, 4).toUpperCase()}` : ''}</span><span className="text-[12px] font-semibold text-muted">{when(e.created_at)}</span></span>
                <span className={`shrink-0 whitespace-nowrap font-display text-[14px] font-semibold ${e.amount_gnf > 0 ? 'text-ok' : ''}`}>{e.amount_gnf > 0 ? '+ ' : '− '}{formatGnf(Math.abs(e.amount_gnf), false)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="mx-1 text-[12px] font-semibold leading-snug text-muted">La commission Hailand{commission !== null ? ` (${String(commission).replace('.', ',')} %)` : ''} est déduite du prix des articles. Les frais de livraison sont payés par l’acheteur et ne vous concernent pas.</p>
    </Screen>
  );
}
