'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppMark, Chargement } from '@hailandx/ui';
import { browserClient, useSession } from '@hailandx/kit';
import { ANNULATION_TEXTE, formatGnf, jourTexte, RETOUR_HEURES } from '@hailandx/commerce';
import { groupLines } from '@/lib/orderLines';

interface Order { id: string; total_gnf: number; subtotal_gnf: number; delivery_fee_gnf: number; payment_method: string; payment_status: string; created_at: string; delivery_declaration_id: string }
interface Parcel { id: string; status: string; subtotal_gnf: number; delivery_fee_gnf: number; discount_gnf: number; shops: { name: string } | null; order_items: { id: string; offer_id: string | null; name_snapshot: string; variant_label: string | null; quantity: number; price_gnf_snapshot: number }[] }
interface Addr { hailand_code: string | null; quartiers: { nom: string } | null; communes: { nom: string } | null }

const PAY: Record<string, string> = { bloque: 'payée en ligne · argent bloqué par Hailand jusqu’à la remise', libere: 'payée en ligne', rembourse: 'remboursée', en_attente: 'paiement en ligne en attente' };
const orderCode = (id: string) => `HX-${id.slice(0, 4).toUpperCase()}`;

/**
 * Reçu de commande (lot D, `HAILANDX.md` §71) : tout ce qui a été commandé et payé, sur une page claire, à imprimer ou à
 * enregistrer en PDF (« Imprimer » du téléphone). Le code de remise n'y figure jamais : il reste dans le suivi.
 */
export default function Recu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const session = useSession();
  const sb = browserClient();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [addr, setAddr] = useState<Addr | null>(null);
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => {
    if (!sb || !session) return;
    void (async () => {
      const o = await sb.from('orders').select('id,total_gnf,subtotal_gnf,delivery_fee_gnf,payment_method,payment_status,created_at,delivery_declaration_id').eq('id', id).maybeSingle();
      const ord = (o.data as Order | null) ?? null;
      setOrder(ord);
      if (!ord) return;
      const [p, a, d] = await Promise.all([
        sb.from('parcels').select('id,status,subtotal_gnf,delivery_fee_gnf,discount_gnf,shops(name),order_items(id,offer_id,name_snapshot,variant_label,quantity,price_gnf_snapshot)').eq('order_id', id).order('created_at'),
        sb.from('declarations').select('hailand_code,quartiers(nom),communes(nom)').eq('id', ord.delivery_declaration_id).maybeSingle(),
        sb.from('orders').select('delivery_date').eq('id', id).maybeSingle(),
      ]);
      setParcels((p.data as unknown as Parcel[]) ?? []);
      setAddr((a.data as unknown as Addr | null) ?? null);
      setDay((d.data as { delivery_date: string | null } | null)?.delivery_date ?? null);
    })();
  }, [sb, session, id]);

  if (session === null) return <main className="mx-auto max-w-md px-5 pt-6"><Link href={`/connexion?next=/commandes/${id}/recu`} className="font-bold text-blue-ink">Se connecter pour voir le reçu</Link></main>;
  if (order === undefined) return <main className="mx-auto max-w-md px-5 pt-6"><Chargement /></main>;
  if (order === null) return <main className="mx-auto max-w-md px-5 pt-6"><p className="text-[14px] font-medium text-muted">Reçu introuvable.</p></main>;

  const meta = session?.user.user_metadata as { full_name?: string } | undefined;
  // Le sous-total de la commande est déjà diminué des réductions (fn_place_order) : on les rajoute pour montrer le prix des articles.
  const discount = parcels.reduce((n, p) => n + (p.discount_gnf ?? 0), 0);
  const row = 'flex justify-between gap-3';
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-card px-5 pb-10 pt-5 print:max-w-none print:px-8">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/commandes/${id}`} className="text-[14px] font-bold text-blue-ink">← Suivre ma commande</Link>
        <button type="button" onClick={() => window.print()} className="h-11 rounded-2xl bg-ink px-4 text-[14px] font-extrabold text-white">Imprimer ou enregistrer en PDF</button>
      </div>

      <header className="flex items-center justify-between gap-3 border-b border-line-soft pb-4">
        <span className="flex items-center gap-2.5"><AppMark app="hailandx" size={36} /><span className="flex flex-col"><span className="font-display text-[18px] font-semibold">HailandX</span><span className="text-[12px] font-semibold text-muted">Reçu de commande</span></span></span>
        <span className="flex flex-col items-end"><span className="font-mono text-[15px] font-bold">{orderCode(order.id)}</span><span className="text-[12px] font-semibold text-muted">{new Date(order.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></span>
      </header>

      <section className="grid grid-cols-2 gap-3 text-[13px]">
        <div className="flex flex-col gap-0.5"><span className="text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted">Client</span><span className="font-bold">{meta?.full_name ?? '—'}</span></div>
        <div className="flex flex-col gap-0.5"><span className="text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-muted">Livraison</span><span className="font-bold">{[addr?.quartiers?.nom, addr?.communes?.nom].filter(Boolean).join(' · ') || '—'}</span>{addr?.hailand_code && <span className="font-mono text-[12px]">{addr.hailand_code}</span>}{day && <span className="font-semibold text-muted">prévue {jourTexte(day)}</span>}</div>
      </section>

      {parcels.map((p) => (
        <section key={p.id} className="flex flex-col gap-1.5">
          <h2 className="flex justify-between text-[13px] font-extrabold"><span>{p.shops?.name ?? 'Boutique'}</span>{p.status === 'annule' && <span className="text-[#a3321f]">annulé</span>}</h2>
          <ul className={`flex flex-col divide-y divide-line-soft rounded-2xl border border-line-soft ${p.status === 'annule' ? 'opacity-50' : ''}`}>
            {groupLines(p.order_items).map((l) => (
              <li key={l.key} className="flex justify-between gap-3 px-3.5 py-2.5 text-[13.5px]">
                <span className="min-w-0"><span className="block font-bold">{l.name}</span><span className="block text-[12.5px] text-muted">{l.variant ? `${l.variant} · ` : ''}{l.quantity} × {formatGnf(l.unitGnf)}</span></span>
                <span className="shrink-0 font-extrabold">{formatGnf(l.totalGnf)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="flex flex-col gap-1 border-t border-line-soft pt-3 text-[14px] font-semibold">
        <div className={row}><span className="text-muted">Articles</span><span>{formatGnf(order.subtotal_gnf + discount)}</span></div>
        {discount > 0 && <div className={`${row} text-ok`}><span>Réduction</span><span>− {formatGnf(discount)}</span></div>}
        <div className={row}><span className="text-muted">Livraison par la Flotte Hailand</span><span>{formatGnf(order.delivery_fee_gnf)}</span></div>
        <div className={`${row} mt-1 border-t border-line-soft pt-2 text-[17px] font-extrabold`}><span>Total</span><span>{formatGnf(order.total_gnf)}</span></div>
        <p className="text-[12.5px] font-bold text-muted">{order.payment_method === 'livraison' ? 'À payer en espèces au livreur, à la remise' : `Commande ${PAY[order.payment_status] ?? order.payment_status}`}</p>
      </section>

      <section className="flex flex-col gap-1.5 rounded-2xl bg-bg px-4 py-3 text-[12px] font-medium leading-snug text-muted">
        <p><b className="text-ink">Remise :</b> le colis n’est remis qu’à vous, contre votre code à 4 chiffres (dans le suivi de la commande), avec une photo de remise.</p>
        <p><b className="text-ink">Annulation :</b> {ANNULATION_TEXTE}</p>
        <p><b className="text-ink">Retour :</b> dans les {RETOUR_HEURES} h après la remise, avec une photo et le motif ; l’équipe Hailand tranche. Certains produits ne se retournent pas (alimentation, santé, sous-vêtements, cosmétique ouvert).</p>
      </section>
      <p className="text-center text-[11.5px] font-semibold text-muted">HailandX · Hailand, Conakry (Guinée)</p>
    </main>
  );
}
