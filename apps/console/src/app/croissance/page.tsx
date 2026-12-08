'use client';
import { useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { Chiffre, Tableau, usePeriode } from '@/components/Periode';

interface Source { source: string; commandes: number; montant_gnf: number; clics_total: number; commandes_liens_total: number }
interface Croissance {
  nouveaux_clients: number; clients_actifs: number; clients_recurrents: number; commandes: number; marketing_gnf: number; cac_gnf: number | null;
  clients_total: number; commandes_par_client: number | null; ltv_gnf: number | null; campagnes: { date: string; libelle: string; fournisseur: string | null; montant_gnf: number }[]; sources: Source[];
}
const SOURCE: Record<string, string> = { application: 'Application HailandX', whatsapp: 'WhatsApp', tiktok: 'TikTok', facebook: 'Facebook', autre: 'Autre lien' };

/** Pôle Croissance et marketing (lot C7, `HAILANDX.md` §104.4) : clients, coût d'acquisition, valeur d'un client, campagnes, réseaux. */
export default function CroissancePage() {
  const { sb } = useConsole();
  const { p, selecteur } = usePeriode('mois');
  const [c, setC] = useState<Croissance | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => { void sb.rpc('fn_console_croissance', { p_debut: p.debut, p_fin: p.fin }).then(({ data, error }) => { setErreur(Boolean(error)); if (!error) setC(data as Croissance); }); }, [sb, p.debut, p.fin]);
  const ratio = c?.ltv_gnf && c?.cac_gnf ? Math.round((c.ltv_gnf / c.cac_gnf) * 10) / 10 : null;
  return (
    <>
      <PageHead title="Clients et marketing" sub={c ? `${p.libelle} : ${c.nouveaux_clients} nouveau${c.nouveaux_clients > 1 ? 'x' : ''} client${c.nouveaux_clients > 1 ? 's' : ''}, ${c.clients_actifs} actif${c.clients_actifs > 1 ? 's' : ''} dont ${c.clients_recurrents} fidèle${c.clients_recurrents > 1 ? 's' : ''}${c.cac_gnf != null ? ` · un nouveau client coûte ${formatGnf(c.cac_gnf)}` : ''}${c.ltv_gnf != null ? ` et rapporte ${formatGnf(c.ltv_gnf)} sur sa vie` : ''}.` : `${p.libelle} · lecture des clients…`} />
      {selecteur}
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les chiffres de la croissance n’ont pas pu être lus.</p>}
      <section aria-label="Chiffres" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre l="Nouveaux clients" v={c ? String(c.nouveaux_clients) : '…'} sub={c ? `${c.clients_actifs} actifs · ${c.clients_recurrents} récurrents` : ''} />
        <Chiffre l="Coût d’acquisition (CAC)" v={c?.cac_gnf != null ? formatGnf(c.cac_gnf) : '—'} sub={c ? `Marketing ${formatGnf(c.marketing_gnf, false)} ÷ nouveaux clients` : ''} />
        <Chiffre l="Valeur d’un client (LTV)" v={c?.ltv_gnf != null ? formatGnf(c.ltv_gnf) : '—'} sub={c ? `Depuis le début · ${c.commandes_par_client ?? '—'} commandes par client` : ''} />
        <Chiffre l="LTV ÷ CAC" v={ratio === null ? '—' : `${String(ratio).replace('.', ',')} ×`} sub={ratio === null ? 'Saisissez les dépenses marketing' : ratio >= 3 ? 'Le marketing est rentable' : 'Un client rapporte peu au regard de son coût'} rouge={ratio !== null && ratio < 1} />
      </section>
      <Panel title="D’où viennent les commandes" className="overflow-hidden">
        <Tableau entetes={['Source', 'Commandes (période)', 'Montant', 'Clics des liens (total)', 'Commandes des liens (total)']} vide="Aucune commande."
          lignes={(c?.sources ?? []).map((s) => [SOURCE[s.source] ?? s.source, s.commandes, formatGnf(s.montant_gnf, false), s.clics_total, s.commandes_liens_total])} />
      </Panel>
      <Panel title="Campagnes et dépenses marketing" className="overflow-hidden">
        <Tableau entetes={['Campagne', 'Date', 'Montant']} vide="Aucune dépense marketing sur la période (Comptabilité → Dépenses, catégorie Marketing)."
          lignes={(c?.campagnes ?? []).map((x) => [`${x.libelle}${x.fournisseur ? ` · ${x.fournisseur}` : ''}`, new Date(`${x.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), formatGnf(x.montant_gnf, false)])} />
      </Panel>
    </>
  );
}
