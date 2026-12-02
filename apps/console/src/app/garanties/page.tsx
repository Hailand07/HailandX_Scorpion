'use client';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@hailandx/kit';
import { Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';

interface Categorie { id: string; name: string; garantie_heures: number | null; garantie_non_ouvert: boolean }
interface Produit { id: string; name: string; category_id: string | null; garantie_heures: number | null; garantie_non_ouvert: boolean | null }

/** Durées prévues (la base refuse les autres). */
const DUREES: [number, string][] = [[0, 'Aucune'], [1, '1 h'], [24, '24 h'], [48, '48 h'], [168, '7 jours']];
const label = (h: number) => DUREES.find(([v]) => v === h)?.[1] ?? `${h} h`;

/**
 * Garanties (HAILANDX.md §93, décision du fondateur) : durée pendant laquelle un client peut signaler un problème après la remise,
 * par catégorie, avec des exceptions par produit. « Aucune » : seule compte la vérification à la porte. Réglage réservé à
 * l'équipe Hailand, inscrit au journal ; la garantie est figée sur chaque article à la commande (les commandes passées ne changent pas).
 */
export default function GarantiesPage() {
  const { sb } = useConsole();
  const { busy, msg, run } = useAction();
  const [cats, setCats] = useState<Categorie[] | null>(null);
  const [defaut, setDefaut] = useState(48);
  const [texte, setTexte] = useState('');
  const [produits, setProduits] = useState<Produit[]>([]);
  const [exceptions, setExceptions] = useState<Produit[]>([]);
  const [tour, setTour] = useState(0);

  const load = useCallback(async () => {
    const [c, d, x] = await Promise.all([
      sb.from('categories').select('id,name,garantie_heures,garantie_non_ouvert').order('position'),
      sb.from('settings').select('value').eq('key', 'garantie_heures_defaut').maybeSingle(),
      sb.from('catalog_products').select('id,name,category_id,garantie_heures,garantie_non_ouvert').not('garantie_heures', 'is', null).order('name').limit(200),
    ]);
    setCats((c.data as Categorie[] | null) ?? []);
    setDefaut(Number((d.data as { value: string } | null)?.value ?? 48));
    setExceptions((x.data as Produit[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (texte.trim().length < 2) { setProduits([]); return; }
    const t = setTimeout(() => {
      void sb.from('catalog_products').select('id,name,category_id,garantie_heures,garantie_non_ouvert').ilike('name', `%${texte.trim().replace(/[%_]/g, '')}%`).order('name').limit(12)
        .then(({ data }) => setProduits((data as Produit[] | null) ?? []));
    }, 250);
    return () => clearTimeout(t);
  }, [sb, texte, tour]);

  const nomCat = (id: string | null) => cats?.find((c) => c.id === id)?.name ?? 'Sans catégorie';
  const heuresCat = (id: string | null) => cats?.find((c) => c.id === id)?.garantie_heures ?? defaut;
  const setCat = (c: Categorie, h: number, nonOuvert: boolean) => run(
    sb.rpc('fn_console_garantie_categorie', { p_categorie: c.id, p_heures: h, p_non_ouvert: h === 0 ? false : nonOuvert }),
    `${c.name} : ${h === 0 ? 'aucune garantie' : `garantie ${label(h)}${nonOuvert ? ', non ouvert' : ''}`}.`, load);
  const setProd = (p: Produit, h: number | null, nonOuvert: boolean) => run(
    sb.rpc('fn_console_garantie_produit', { p_produit: p.id, p_heures: h, p_non_ouvert: h === 0 ? false : nonOuvert }),
    h === null ? `${p.name} suit de nouveau sa catégorie.` : `${p.name} : ${h === 0 ? 'aucune garantie' : `garantie ${label(h)}${nonOuvert ? ', non ouvert' : ''}`}.`,
    async () => { await load(); setTour((n) => n + 1); });

  return (
    <>
      <PageHead title="Garanties" sub="Après la vérification à la porte" />
      <Flash msg={msg} />
      <p className="max-w-[760px] text-[14px] font-semibold leading-relaxed text-muted">
        Durée pendant laquelle le client peut signaler un problème après la remise (photos obligatoires). « Aucune » : seule compte la vérification à la porte.
        La garantie est figée à la commande : un changement ne touche que les nouvelles commandes. Sans réglage, une catégorie suit le défaut ({label(defaut)}).
      </p>

      <Panel title="Par catégorie" className="overflow-hidden">
        {cats === null ? <p className="px-[18px] pb-4 text-[14px] font-semibold text-muted">Chargement…</p> : (
          <ul>
            {cats.map((c, i) => {
              const h = c.garantie_heures ?? defaut;
              return (
                <li key={c.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-[18px] py-3 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
                  <span className="min-w-[170px] flex-1 text-[14.5px] font-extrabold">{c.name}{c.garantie_heures === null && <span className="ml-2 text-[12px] font-bold text-muted">défaut</span>}</span>
                  <Choix valeur={h} disabled={busy} onChoix={(v) => void setCat(c, v, c.garantie_non_ouvert)} />
                  <NonOuvert on={c.garantie_non_ouvert} disabled={busy || h === 0} onClick={() => void setCat(c, h, !c.garantie_non_ouvert)} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Exceptions par produit" className="flex flex-col gap-3 pb-4">
        <div className="px-[18px]">
          <label className="flex max-w-[460px] items-center gap-2 rounded-[14px] border border-line px-3">
            <Icon name="search" size={18} stroke={2.2} className="text-muted" />
            <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Chercher un produit (ex. coque, iPhone)" aria-label="Chercher un produit" className="h-11 flex-1 bg-transparent text-[14px] font-semibold outline-none" />
          </label>
        </div>
        {[...produits, ...exceptions.filter((x) => !produits.some((p) => p.id === x.id))].map((p, i) => (
          <div key={p.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-[18px] pt-3 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
            <span className="flex min-w-[200px] flex-1 flex-col">
              <span className="text-[14.5px] font-extrabold">{p.name}</span>
              <span className="text-[12.5px] font-bold text-muted">{nomCat(p.category_id)} · {p.garantie_heures === null ? `suit sa catégorie (${label(heuresCat(p.category_id))})` : 'réglage propre'}</span>
            </span>
            <Choix valeur={p.garantie_heures} disabled={busy} onChoix={(v) => void setProd(p, v, !!p.garantie_non_ouvert)} />
            {p.garantie_heures !== null && <NonOuvert on={!!p.garantie_non_ouvert} disabled={busy || p.garantie_heures === 0} onClick={() => void setProd(p, p.garantie_heures, !p.garantie_non_ouvert)} />}
            {p.garantie_heures !== null && <button type="button" disabled={busy} onClick={() => void setProd(p, null, false)} className="h-9 rounded-[11px] px-2 text-[13px] font-extrabold text-blue-ink disabled:opacity-50">Suivre la catégorie</button>}
          </div>
        ))}
        {texte.trim().length >= 2 && produits.length === 0 && <p className="px-[18px] text-[13.5px] font-semibold text-muted">Aucun produit trouvé.</p>}
        {texte.trim().length < 2 && exceptions.length === 0 && <p className="px-[18px] text-[13.5px] font-semibold text-muted">Aucune exception : chaque produit suit sa catégorie.</p>}
      </Panel>
    </>
  );
}

function Choix({ valeur, onChoix, disabled }: { valeur: number | null; onChoix: (h: number) => void; disabled: boolean }) {
  return (
    <span role="radiogroup" aria-label="Durée de garantie" className="flex flex-wrap gap-1.5">
      {DUREES.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={valeur === v} disabled={disabled} onClick={() => valeur !== v && onChoix(v)}
          className={`h-9 rounded-full px-3.5 text-[13px] font-extrabold disabled:opacity-60 ${valeur === v ? (v === 0 ? 'bg-[#a3321f] text-white' : 'bg-ink text-white') : 'border border-line bg-card'}`}>{l}</button>
      ))}
    </span>
  );
}

function NonOuvert({ on, onClick, disabled }: { on: boolean; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onClick}
      className={`flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-extrabold disabled:opacity-40 ${on ? 'bg-amber-soft text-[#7a5500]' : 'border border-line bg-card text-muted'}`}>
      <span aria-hidden="true" className={`h-3.5 w-3.5 rounded-[4px] border-2 ${on ? 'border-[#7a5500] bg-[#7a5500]' : 'border-line'}`} />Non ouvert seulement
    </button>
  );
}
