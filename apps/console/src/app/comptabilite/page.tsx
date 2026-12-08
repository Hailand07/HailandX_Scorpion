'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { btn, Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';
import { CATEGORIE_COURTE, CATEGORIES, montant, NATURE, NATURES_MANUELLES, PRESTATAIRES, STATUT_RAPPROCHEMENT, TYPES_COMPTE, usureMensuelle } from '@/lib/comptabilite';

interface Compte { id: string; nom: string; type: string; prestataire: string | null; actif: boolean; solde_gnf: number }
interface Tresorerie {
  comptes: Compte[]; tresorerie_gnf: number; autres_total_gnf: number; libre_gnf: number; a_recevoir_livreurs_gnf: number;
  autres: { vendeurs_gnf: number; livreurs_gnf: number; clients_gnf: number; sequestre_gnf: number; portefeuilles_gnf: number };
  charges_fixes_mois_gnf: number; reserve_cible_gnf: number; depenses_mois_gnf: number; finance: boolean;
}
interface Depense { id: string; date_dep: string; categorie: string; type_charge: string; nature: string; libelle: string; fournisseur: string | null; montant_gnf: number; amortissement_mois: number | null; compte_id: string | null; statut: string; motif_annulation: string | null }
interface Mouvement { id: number; compte_id: string; date_op: string; montant_gnf: number; nature: string; libelle: string; reference: string | null; depense_id: string | null; annule_id: number | null }
interface Rappro { id: string; compte_id: string; debut: string; fin: string; base_net_gnf: number; releve_net_gnf: number; ecart_gnf: number; statut: string; note: string | null; created_at: string }

const champ = 'h-11 w-full min-w-0 rounded-[12px] border border-line bg-card px-3 text-[14px] font-semibold outline-none focus:border-blue';
const today = () => new Date().toISOString().slice(0, 10);
const jour = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
type Onglet = 'tresorerie' | 'depenses' | 'rapprochements';

/**
 * Comptabilité (lot C3, `HAILANDX.md` §104.4) : la trésorerie réelle de Hailand, ce qui appartient aux autres, l'argent libre et la
 * réserve ; le registre des dépenses ; les rapprochements avec les prestataires de paiement. Écriture réservée au rôle finance
 * (fondateur et associé), lecture pour toute l'équipe. Rien ne s'efface : on annule avec un motif.
 */
export default function ComptabilitePage() {
  const { sb } = useConsole();
  const { busy, msg, setMsg, run } = useAction();
  const [onglet, setOnglet] = useState<Onglet>('tresorerie');
  const [t, setT] = useState<Tresorerie | null>(null);
  const [mouvements, setMouvements] = useState<Mouvement[] | null>(null);
  const [depenses, setDepenses] = useState<Depense[] | null>(null);
  const [rappros, setRappros] = useState<Rappro[] | null>(null);
  const [mois, setMois] = useState(() => today().slice(0, 7));
  const [erreur, setErreur] = useState<string | null>(null);

  const load = useCallback(async () => {
    const debut = `${mois}-01`;
    const [y, m] = mois.split('-').map(Number) as [number, number];
    const fin = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const [a, b, c, d] = await Promise.all([
      sb.rpc('fn_console_tresorerie'),
      sb.from('mouvements_tresorerie').select('id,compte_id,date_op,montant_gnf,nature,libelle,reference,depense_id,annule_id').order('id', { ascending: false }).limit(100),
      sb.from('depenses').select('id,date_dep,categorie,type_charge,nature,libelle,fournisseur,montant_gnf,amortissement_mois,compte_id,statut,motif_annulation').gte('date_dep', debut).lt('date_dep', fin).order('date_dep', { ascending: false }),
      sb.from('rapprochements').select('id,compte_id,debut,fin,base_net_gnf,releve_net_gnf,ecart_gnf,statut,note,created_at').order('created_at', { ascending: false }).limit(50),
    ]);
    const ratees = [[a, 'trésorerie'], [b, 'mouvements'], [c, 'dépenses'], [d, 'rapprochements']].filter(([r]) => (r as { error: unknown }).error).map(([, n]) => n);
    setErreur(ratees.length ? `Lecture impossible : ${ratees.join(', ')}. Les montants concernés ne sont pas à jour.` : null);
    if (!a.error) setT(a.data as Tresorerie);
    if (!b.error) setMouvements((b.data as Mouvement[]) ?? []);
    if (!c.error) setDepenses((c.data as Depense[]) ?? []);
    if (!d.error) setRappros((d.data as Rappro[]) ?? []);
  }, [sb, mois]);
  useEffect(() => { void load(); }, [load]);

  const finance = Boolean(t?.finance);
  const comptes = t?.comptes ?? [];
  const actifs = comptes.filter((c) => c.actif);
  const nomCompte = (id: string | null) => comptes.find((c) => c.id === id)?.nom ?? '—';

  return (
    <>
      <PageHead title="Comptabilité" sub="Trésorerie, dépenses et rapprochements de Hailand" />
      {erreur && <p role="alert" className="rounded-2xl bg-[#fbeae5] px-4 py-3 text-[13.5px] font-bold text-[#a3321f]">{erreur} <button type="button" onClick={() => void load()} className="underline">Réessayer</button></p>}
      {t && !finance && <p className="rounded-2xl bg-sand px-4 py-3 text-[13px] font-bold text-muted">Lecture seule : la saisie est réservée au rôle finance (le fondateur et son associé).</p>}

      <section aria-label="Situation" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile label="Trésorerie réelle" value={t ? formatGnf(t.tresorerie_gnf) : '…'} sub="Somme des comptes de Hailand" />
        <Tile label="Argent des autres" value={t ? formatGnf(t.autres_total_gnf) : '…'} sub={t ? `Vendeurs ${formatGnf(t.autres.vendeurs_gnf, false)} · livreurs ${formatGnf(t.autres.livreurs_gnf, false)} · clients ${formatGnf(t.autres.clients_gnf, false)} · séquestre ${formatGnf(t.autres.sequestre_gnf, false)} · portefeuilles ${formatGnf(t.autres.portefeuilles_gnf, false)}` : ''} />
        <Tile label="Argent libre de Hailand" value={t ? formatGnf(t.libre_gnf) : '…'} alerte={Boolean(t && t.libre_gnf < 0)} sub={t && t.libre_gnf < 0 ? 'Négatif : la trésorerie ne couvre pas l’argent des autres' : 'Trésorerie − argent des autres'} />
        <Tile label="Réserve cible (3 mois)" value={t ? formatGnf(t.reserve_cible_gnf) : '…'} sub={t ? (t.reserve_cible_gnf === 0 ? 'Saisissez les charges fixes pour la calculer' : t.libre_gnf >= t.reserve_cible_gnf ? 'Atteinte' : `Il manque ${formatGnf(t.reserve_cible_gnf - Math.max(0, t.libre_gnf))}`) : ''} />
      </section>
      <p className="text-[12.5px] font-semibold leading-snug text-muted">À recevoir des livreurs (espèces encaissées) : {t ? formatGnf(t.a_recevoir_livreurs_gnf) : '…'} · Charges fixes par mois : {t ? formatGnf(t.charges_fixes_mois_gnf) : '…'} · Dépenses de ce mois : {t ? formatGnf(t.depenses_mois_gnf) : '…'}. L’argent des vendeurs, des livreurs et des clients n’est jamais de l’argent libre de Hailand.</p>

      <div role="tablist" aria-label="Rubriques" className="flex flex-wrap gap-2">
        {([['tresorerie', 'Trésorerie'], ['depenses', 'Dépenses'], ['rapprochements', 'Rapprochements']] as const).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={onglet === id} onClick={() => { setOnglet(id); setMsg(null); }} className={`h-10 rounded-full px-4 text-[13.5px] font-extrabold ${onglet === id ? 'bg-ink text-white' : 'border border-line bg-card'}`}>{l}</button>
        ))}
      </div>
      <Flash msg={msg} />

      {onglet === 'tresorerie' && (
        <>
          <Panel title="Comptes de Hailand" className="overflow-hidden">
            {t && comptes.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucun compte. Ajoutez la caisse, le compte Orange Money, la banque et le solde chez Chap Chap Pay.</p>}
            <ul>
              {comptes.map((c) => (
                <li key={c.id} className="flex items-center gap-3 border-t border-[#f0ede6] px-[18px] py-3">
                  <span className="flex min-w-0 flex-1 flex-col"><span className={`text-[14.5px] font-extrabold ${c.actif ? '' : 'text-muted line-through'}`}>{c.nom}</span><span className="text-[12.5px] font-semibold text-muted">{TYPES_COMPTE[c.type] ?? c.type}{c.prestataire ? ` · ${PRESTATAIRES[c.prestataire]}` : ''}</span></span>
                  <span className="font-display text-[16px] font-semibold">{formatGnf(c.solde_gnf)}</span>
                  {finance && <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_tresorerie_compte_actif', { p_compte: c.id, p_actif: !c.actif }), c.actif ? 'Compte fermé.' : 'Compte rouvert.', load)} className={btn.small}>{c.actif ? 'Fermer' : 'Rouvrir'}</button>}
                </li>
              ))}
            </ul>
            {finance && <NouveauCompte busy={busy} onAjout={(nom, type, prestataire, solde, date) => run(sb.rpc('fn_tresorerie_compte_ajouter', { p_nom: nom, p_type: type, p_prestataire: prestataire, p_solde_ouverture: solde, p_date: date }), 'Compte ajouté.', load)} />}
          </Panel>
          {finance && actifs.length > 0 && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Mouvement comptes={actifs} busy={busy} setMsg={setMsg} onSaisie={(a) => run(sb.rpc('fn_tresorerie_mouvement', a), 'Mouvement enregistré.', load)} />
              <Virement comptes={actifs} busy={busy} setMsg={setMsg} onSaisie={(a) => run(sb.rpc('fn_tresorerie_virement', a), 'Virement enregistré.', load)} />
            </div>
          )}
          <Panel title="Derniers mouvements" className="overflow-hidden">
            {mouvements?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucun mouvement.</p>}
            <ul>
              {mouvements?.map((m) => {
                const annule = mouvements.some((x) => x.annule_id === m.id);
                const annulable = finance && m.nature !== 'annulation' && !m.depense_id && !annule;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 border-t border-[#f0ede6] px-[18px] py-2.5">
                    <span className="flex min-w-0 flex-1 flex-col"><span className={`text-[14px] font-extrabold ${annule ? 'text-muted line-through' : ''}`}>{m.libelle}</span><span className="text-[12.5px] font-semibold text-muted">{jour(m.date_op)} · {nomCompte(m.compte_id)} · {NATURE[m.nature] ?? m.nature}{m.reference ? ` · réf. ${m.reference}` : ''}</span></span>
                    <span className={`font-display text-[15px] font-semibold ${m.montant_gnf > 0 ? 'text-ok' : ''}`}>{m.montant_gnf > 0 ? '+ ' : '− '}{formatGnf(Math.abs(m.montant_gnf), false)}</span>
                    {annulable && <Annuler busy={busy} onAnnuler={(motif) => run(sb.rpc('fn_tresorerie_annuler', { p_mouvement: m.id, p_motif: motif }), 'Mouvement annulé.', load)} />}
                  </li>
                );
              })}
            </ul>
          </Panel>
        </>
      )}

      {onglet === 'depenses' && (
        <Depenses depenses={depenses} comptes={actifs} finance={finance} busy={busy} mois={mois} setMois={setMois} setMsg={setMsg} nomCompte={nomCompte}
          onAjout={(a) => run(sb.rpc('fn_depense_ajouter', a), 'Dépense enregistrée.', load)}
          onAnnuler={(id, motif) => run(sb.rpc('fn_depense_annuler', { p_depense: id, p_motif: motif }), 'Dépense annulée.', load)} />
      )}

      {onglet === 'rapprochements' && (
        <Rapprochements comptes={comptes.filter((c) => c.prestataire)} rappros={rappros} finance={finance} busy={busy} setMsg={setMsg} nomCompte={nomCompte}
          calculer={async (compte, debut, fin) => { const r = await sb.rpc('fn_rapprochement_calcul', { p_compte: compte, p_debut: debut, p_fin: fin }); if (r.error) { setMsg({ tone: 'err', text: r.error.message.replace(/^[^:]{0,60}:\s*/, '') }); return null; } return r.data as { paiements: number; brut_gnf: number; frais_gnf: number; net_gnf: number }; }}
          onEnregistrer={(a) => run(sb.rpc('fn_rapprochement_enregistrer', a), 'Rapprochement enregistré.', load)} />
      )}
    </>
  );
}

type SetMsg = (m: { tone: 'ok' | 'err'; text: string } | null) => void;

function Tile({ label, value, sub, alerte }: { label: string; value: string; sub?: string; alerte?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] border border-line-soft bg-card px-[18px] py-4">
      <span className="text-[12.5px] font-bold text-muted">{label}</span>
      <span className={`font-display text-[20px] font-semibold lg:text-[22px] ${alerte ? 'text-[#a3321f]' : ''}`}>{value}</span>
      {sub && <span className="text-[12px] font-bold leading-snug text-muted">{sub}</span>}
    </div>
  );
}

function NouveauCompte({ busy, onAjout }: { busy: boolean; onAjout: (nom: string, type: string, prestataire: string | null, solde: number, date: string) => Promise<boolean> }) {
  const [nom, setNom] = useState(''); const [type, setType] = useState('caisse'); const [prest, setPrest] = useState('chapchappay');
  const [solde, setSolde] = useState(''); const [date, setDate] = useState(today());
  const s = solde.trim() ? montant(solde) : 0;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (s === null || nom.trim().length < 2) return; if (await onAjout(nom.trim(), type, type === 'prestataire' ? prest : null, s, date)) { setNom(''); setSolde(''); } }}
      className="flex flex-wrap items-end gap-2 border-t border-[#f0ede6] bg-[#faf9f5] px-[18px] py-3">
      <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Nom du compte<input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={60} placeholder="Ex. : Caisse du bureau" className={`${champ} w-52`} /></label>
      <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Type<select value={type} onChange={(e) => setType(e.target.value)} className={champ}>{Object.entries(TYPES_COMPTE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {type === 'prestataire' && <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Prestataire<select value={prest} onChange={(e) => setPrest(e.target.value)} className={champ}>{Object.entries(PRESTATAIRES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Solde aujourd’hui (GNF)<input value={solde} onChange={(e) => setSolde(e.target.value)} inputMode="numeric" placeholder="0" className={`${champ} w-36`} /></label>
      <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={champ} /></label>
      <button type="submit" disabled={busy || s === null || nom.trim().length < 2} className={btn.dark}>Ajouter le compte</button>
    </form>
  );
}

function Mouvement({ comptes, busy, setMsg, onSaisie }: { comptes: Compte[]; busy: boolean; setMsg: SetMsg; onSaisie: (a: Record<string, unknown>) => Promise<boolean> }) {
  const [compte, setCompte] = useState(comptes[0]!.id); const [nature, setNature] = useState('apport'); const [sens, setSens] = useState<1 | -1>(1);
  const [m, setM] = useState(''); const [date, setDate] = useState(today()); const [libelle, setLibelle] = useState(''); const [ref, setRef] = useState('');
  const n = montant(m);
  const signe = nature === 'ajustement' ? sens : NATURES_MANUELLES[nature]!.sens;
  return (
    <Panel title="Saisir un mouvement">
      <form onSubmit={async (e) => { e.preventDefault(); if (!n || !libelle.trim()) return setMsg({ tone: 'err', text: 'Montant et libellé obligatoires.' }); if (await onSaisie({ p_compte: compte, p_date: date, p_montant: signe * n, p_nature: nature, p_libelle: libelle, p_reference: ref })) { setM(''); setLibelle(''); setRef(''); } }}
        className="flex flex-col gap-2.5 border-t border-[#f0ede6] px-[18px] py-3">
        <select value={nature} onChange={(e) => setNature(e.target.value)} aria-label="Nature" className={champ}>{Object.entries(NATURES_MANUELLES).map(([k, v]) => <option key={k} value={k}>{v.sens > 0 ? '＋ ' : '− '}{v.label}</option>)}</select>
        {nature === 'ajustement' && <span className="flex gap-2">{([1, -1] as const).map((x) => <button key={x} type="button" onClick={() => setSens(x)} className={`h-9 rounded-full px-3 text-[13px] font-extrabold ${sens === x ? 'bg-ink text-white' : 'border border-line'}`}>{x > 0 ? 'Entrée' : 'Sortie'}</button>)}</span>}
        <div className="grid grid-cols-2 gap-2">
          <select value={compte} onChange={(e) => setCompte(e.target.value)} aria-label="Compte" className={champ}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" className={champ} />
          <input value={m} onChange={(e) => setM(e.target.value)} inputMode="numeric" placeholder="Montant (GNF)" aria-label="Montant" className={champ} />
          <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence (facultatif)" aria-label="Référence" className={champ} />
        </div>
        <input value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={160} placeholder="Libellé : ex. Apport de Mamadou, versement de la semaine…" aria-label="Libellé" className={champ} />
        <button type="submit" disabled={busy || !n || !libelle.trim()} className={btn.dark}>{signe > 0 ? 'Enregistrer l’entrée' : 'Enregistrer la sortie'}{n ? ` de ${formatGnf(n)}` : ''}</button>
      </form>
    </Panel>
  );
}

function Virement({ comptes, busy, setMsg, onSaisie }: { comptes: Compte[]; busy: boolean; setMsg: SetMsg; onSaisie: (a: Record<string, unknown>) => Promise<boolean> }) {
  const [de, setDe] = useState(comptes[0]!.id); const [vers, setVers] = useState(comptes[1]?.id ?? comptes[0]!.id);
  const [m, setM] = useState(''); const [date, setDate] = useState(today()); const [libelle, setLibelle] = useState('');
  const n = montant(m);
  return (
    <Panel title="Virement entre comptes">
      <form onSubmit={async (e) => { e.preventDefault(); if (!n || de === vers) return setMsg({ tone: 'err', text: 'Choisissez deux comptes différents et un montant.' }); if (await onSaisie({ p_de: de, p_vers: vers, p_date: date, p_montant: n, p_libelle: libelle })) { setM(''); setLibelle(''); } }}
        className="flex flex-col gap-2.5 border-t border-[#f0ede6] px-[18px] py-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">De<select value={de} onChange={(e) => setDe(e.target.value)} className={champ}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Vers<select value={vers} onChange={(e) => setVers(e.target.value)} className={champ}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
          <input value={m} onChange={(e) => setM(e.target.value)} inputMode="numeric" placeholder="Montant (GNF)" aria-label="Montant" className={champ} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" className={champ} />
        </div>
        <input value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={160} placeholder="Libellé (facultatif)" aria-label="Libellé" className={champ} />
        <p className="text-[12px] font-semibold text-muted">Un virement ne change pas la trésorerie totale : il déplace l’argent d’un compte à l’autre.</p>
        <button type="submit" disabled={busy || !n || de === vers} className={btn.dark}>Enregistrer le virement</button>
      </form>
    </Panel>
  );
}

function Annuler({ busy, onAnnuler }: { busy: boolean; onAnnuler: (motif: string) => Promise<boolean> }) {
  const [ouvert, setOuvert] = useState(false); const [motif, setMotif] = useState('');
  if (!ouvert) return <button type="button" onClick={() => setOuvert(true)} className={btn.small}>Annuler</button>;
  return (
    <span className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <input value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={200} placeholder="Motif obligatoire" aria-label="Motif de l’annulation" className={`${champ} h-9 min-w-0 flex-1`} />
      <button type="button" disabled={busy || !motif.trim()} onClick={async () => { if (await onAnnuler(motif.trim())) setOuvert(false); }} className={btn.danger.replace('h-11', 'h-9')}>Confirmer</button>
      <button type="button" onClick={() => setOuvert(false)} className="text-[12.5px] font-bold text-muted">Garder</button>
    </span>
  );
}

function Depenses({ depenses, comptes, finance, busy, mois, setMois, setMsg, nomCompte, onAjout, onAnnuler }: {
  depenses: Depense[] | null; comptes: Compte[]; finance: boolean; busy: boolean; mois: string; setMois: (m: string) => void; setMsg: SetMsg; nomCompte: (id: string | null) => string;
  onAjout: (a: Record<string, unknown>) => Promise<boolean>; onAnnuler: (id: string, motif: string) => Promise<boolean>;
}) {
  const [date, setDate] = useState(today()); const [cat, setCat] = useState('transport'); const [type, setType] = useState<'fixe' | 'variable'>('variable');
  const [nature, setNature] = useState<'charge' | 'investissement'>('charge'); const [duree, setDuree] = useState('36');
  const [libelle, setLibelle] = useState(''); const [fournisseur, setFournisseur] = useState(''); const [m, setM] = useState(''); const [compte, setCompte] = useState('');
  const n = montant(m);
  const valides = (depenses ?? []).filter((d) => d.statut === 'valide');
  const parCat = useMemo(() => Object.entries(valides.filter((d) => d.nature === 'charge').reduce<Record<string, number>>((acc, d) => ({ ...acc, [d.categorie]: (acc[d.categorie] ?? 0) + d.montant_gnf }), {})).sort((a, b) => b[1] - a[1]), [valides]);
  const charges = valides.filter((d) => d.nature === 'charge').reduce((s, d) => s + d.montant_gnf, 0);
  const invest = valides.filter((d) => d.nature === 'investissement').reduce((s, d) => s + d.montant_gnf, 0);
  return (
    <>
      <Panel title="Dépenses du mois" right={<input type="month" value={mois} onChange={(e) => e.target.value && setMois(e.target.value)} aria-label="Mois" className={`${champ} h-9`} />} className="overflow-hidden">
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[#f0ede6] px-[18px] py-3 text-[13px] font-bold">
          <span>Charges : {formatGnf(charges)}</span><span>Investissements : {formatGnf(invest)}</span>
          {parCat.map(([k, v]) => <span key={k} className="text-muted">{CATEGORIE_COURTE[k]} {formatGnf(v, false)}</span>)}
        </div>
        {depenses?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucune dépense ce mois-ci.</p>}
        <ul>
          {depenses?.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 border-t border-[#f0ede6] px-[18px] py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`text-[14px] font-extrabold ${d.statut === 'annulee' ? 'text-muted line-through' : ''}`}>{d.libelle}{d.fournisseur ? ` · ${d.fournisseur}` : ''}</span>
                <span className="text-[12.5px] font-semibold text-muted">{jour(d.date_dep)} · {CATEGORIE_COURTE[d.categorie]} · {d.nature === 'investissement' ? `investissement, usé en ${d.amortissement_mois} mois (${formatGnf(usureMensuelle(d.montant_gnf, d.amortissement_mois))}/mois)` : d.type_charge === 'fixe' ? 'charge fixe' : 'charge variable'} · {d.compte_id ? `payé depuis ${nomCompte(d.compte_id)}` : 'sans compte'}{d.statut === 'annulee' ? ` · annulée : ${d.motif_annulation}` : ''}</span>
              </span>
              <span className="font-display text-[15px] font-semibold">{formatGnf(d.montant_gnf)}</span>
              {finance && d.statut === 'valide' && <Annuler busy={busy} onAnnuler={(motif) => onAnnuler(d.id, motif)} />}
            </li>
          ))}
        </ul>
      </Panel>
      {finance && (
        <Panel title="Enregistrer une dépense">
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (!n || libelle.trim().length < 2) return setMsg({ tone: 'err', text: 'Libellé et montant obligatoires.' });
            const ok = await onAjout({ p_date: date, p_categorie: cat, p_type_charge: type, p_nature: nature, p_libelle: libelle, p_fournisseur: fournisseur, p_montant: n, p_amortissement_mois: nature === 'investissement' ? Number(duree) || null : null, p_compte: compte || null, p_justificatif: null });
            if (ok) { setLibelle(''); setFournisseur(''); setM(''); }
          }} className="flex flex-col gap-2.5 border-t border-[#f0ede6] px-[18px] py-3">
            <div className="flex flex-wrap gap-2">
              {(['charge', 'investissement'] as const).map((x) => <button key={x} type="button" onClick={() => setNature(x)} className={`h-9 rounded-full px-3 text-[13px] font-extrabold ${nature === x ? 'bg-ink text-white' : 'border border-line'}`}>{x === 'charge' ? 'Charge' : 'Investissement (véhicule, matériel…)'}</button>)}
              {nature === 'charge' && (['variable', 'fixe'] as const).map((x) => <button key={x} type="button" onClick={() => setType(x)} className={`h-9 rounded-full px-3 text-[13px] font-extrabold ${type === x ? 'bg-blue text-white' : 'border border-line'}`}>{x === 'fixe' ? 'Fixe (chaque mois, même sans commande)' : 'Variable (selon l’activité)'}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
              <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie" className={`${champ} col-span-2`}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" className={champ} />
              <input value={m} onChange={(e) => setM(e.target.value)} inputMode="numeric" placeholder="Montant (GNF)" aria-label="Montant" className={champ} />
              <input value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={160} placeholder="Libellé : ex. Carburant du scooter" aria-label="Libellé" className={`${champ} col-span-2`} />
              <input value={fournisseur} onChange={(e) => setFournisseur(e.target.value)} maxLength={80} placeholder="Fournisseur (facultatif)" aria-label="Fournisseur" className={champ} />
              <select value={compte} onChange={(e) => setCompte(e.target.value)} aria-label="Payé depuis" className={champ}><option value="">Payé hors des comptes</option>{comptes.map((c) => <option key={c.id} value={c.id}>Payé depuis {c.nom}</option>)}</select>
              {nature === 'investissement' && <label className="col-span-2 flex items-center gap-2 text-[13px] font-bold">Durée d’usure<input value={duree} onChange={(e) => setDuree(e.target.value)} inputMode="numeric" className={`${champ} w-20`} />mois{n && Number(duree) > 0 ? <span className="text-muted">· {formatGnf(usureMensuelle(n, Number(duree)))} par mois</span> : null}</label>}
            </div>
            <button type="submit" disabled={busy || !n || libelle.trim().length < 2} className={btn.dark}>Enregistrer{n ? ` ${formatGnf(n)}` : ''}</button>
          </form>
        </Panel>
      )}
    </>
  );
}

function Rapprochements({ comptes, rappros, finance, busy, setMsg, nomCompte, calculer, onEnregistrer }: {
  comptes: Compte[]; rappros: Rappro[] | null; finance: boolean; busy: boolean; setMsg: SetMsg; nomCompte: (id: string | null) => string;
  calculer: (compte: string, debut: string, fin: string) => Promise<{ paiements: number; brut_gnf: number; frais_gnf: number; net_gnf: number } | null>;
  onEnregistrer: (a: Record<string, unknown>) => Promise<boolean>;
}) {
  const [compte, setCompte] = useState(comptes[0]?.id ?? '');
  const [debut, setDebut] = useState(() => new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10)); const [fin, setFin] = useState(today());
  const [base, setBase] = useState<{ paiements: number; brut_gnf: number; frais_gnf: number; net_gnf: number } | null>(null);
  const [releve, setReleve] = useState(''); const [note, setNote] = useState('');
  const r = montant(releve);
  const ecart = base && r !== null ? r - base.net_gnf : null;
  return (
    <>
      {comptes.length === 0 ? (
        <Panel title="Rapprocher avec un prestataire"><p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Ajoutez d’abord un compte de type « Prestataire de paiement » (Chap Chap Pay, Djomy) dans l’onglet Trésorerie.</p></Panel>
      ) : (
        <Panel title="Rapprocher avec un prestataire">
          <div className="flex flex-col gap-2.5 border-t border-[#f0ede6] px-[18px] py-3">
            <p className="text-[12.5px] font-semibold leading-snug text-muted">Comparez ce que la base attend (paiements reçus moins les frais du prestataire) avec le relevé du prestataire pour la même période. Tout écart doit être expliqué.</p>
            <div className="flex flex-wrap items-end gap-2">
              <select value={compte} onChange={(e) => { setCompte(e.target.value); setBase(null); }} aria-label="Prestataire" className={champ}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
              <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Du<input type="date" value={debut} onChange={(e) => { setDebut(e.target.value); setBase(null); }} className={champ} /></label>
              <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">Au<input type="date" value={fin} onChange={(e) => { setFin(e.target.value); setBase(null); }} className={champ} /></label>
              <button type="button" disabled={busy} onClick={async () => { setMsg(null); setBase(await calculer(compte, debut, fin)); }} className={btn.line}>Calculer</button>
            </div>
            {base && (
              <>
                <p className="text-[14px] font-bold">{base.paiements} paiement{base.paiements > 1 ? 's' : ''} : reçu {formatGnf(base.brut_gnf)} − frais {formatGnf(base.frais_gnf)} = <span className="font-extrabold">attendu {formatGnf(base.net_gnf)}</span></p>
                {finance && (
                  <form onSubmit={async (e) => { e.preventDefault(); if (r === null) return; if (await onEnregistrer({ p_compte: compte, p_debut: debut, p_fin: fin, p_releve_net: r, p_note: note })) { setReleve(''); setNote(''); setBase(null); } }} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input value={releve} onChange={(e) => setReleve(e.target.value)} inputMode="numeric" placeholder="Net sur le relevé (GNF)" aria-label="Net sur le relevé" className={`${champ} w-56`} />
                      {ecart !== null && <span className={`text-[13.5px] font-extrabold ${ecart === 0 ? 'text-ok' : 'text-[#a3321f]'}`}>{ecart === 0 ? 'Concorde' : `Écart : ${formatGnf(ecart)}`}</span>}
                    </div>
                    {ecart !== null && ecart !== 0 && <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Explication de l’écart (sinon, il reste « à traiter »)" aria-label="Explication" className={champ} />}
                    <button type="submit" disabled={busy || r === null} className={btn.dark}>Enregistrer le rapprochement</button>
                  </form>
                )}
              </>
            )}
          </div>
        </Panel>
      )}
      <Panel title="Rapprochements enregistrés" className="overflow-hidden">
        {rappros?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucun rapprochement pour l’instant.</p>}
        <ul>
          {rappros?.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 border-t border-[#f0ede6] px-[18px] py-2.5">
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14px] font-extrabold">{nomCompte(x.compte_id)} · du {jour(x.debut)} au {jour(x.fin)}</span><span className="text-[12.5px] font-semibold text-muted">Attendu {formatGnf(x.base_net_gnf)} · relevé {formatGnf(x.releve_net_gnf)}{x.note ? ` · ${x.note}` : ''}</span></span>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${x.statut === 'ok' ? 'bg-ok-soft text-ok' : x.statut === 'ecart_explique' ? 'bg-amber-soft text-[#9a6b00]' : 'bg-[#fbeae5] text-[#a3321f]'}`}>{STATUT_RAPPROCHEMENT[x.statut]}{x.ecart_gnf ? ` · ${formatGnf(x.ecart_gnf)}` : ''}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
