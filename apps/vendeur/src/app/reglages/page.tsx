'use client';
import { hasParcours } from '@hailandx/scorpion/brouillon';
import { CategoryPicker, catsSummary, type Cat } from '@/components/CategoryPicker';
import { useEffect, useState } from 'react';
import { formatGnPhone, normalizeGnPhone } from '@hailandx/commerce';
import { AdresseCarte, BackHeader, browserClient, errText, GroupTitle, HAILANDX_URL, Icon, LienHailand, mediaUrl, NiveauAdresse, Notice, Screen, uploadPhoto } from '@hailandx/kit';
import { useAdresseBoutique } from '@/lib/adresseBoutique';
import { AdresseBoutique } from '@/components/AdresseBoutique';
import { declLabel } from '@/lib/useMyShop';
import { SellerGate, type SellerCtx } from '@/components/SellerGate';

type Field = 'name' | 'tagline' | 'category' | 'whatsapp' | 'address' | null;

/** Réglages de la boutique (v2) : vitrine (bandeau, logo, nom, présentation, catégorie), contact WhatsApp, adresse (§122 : en détail, avec la façade). */
export default function SettingsPage() {
  return <SellerGate title="Réglages de la boutique" allowClosed ownerOnly>{(ctx) => <Settings {...ctx} />}</SellerGate>;
}

function Settings({ shop, decls, decl, uid, reload }: SellerCtx) {
  const sb = browserClient();
  const [cats, setCats] = useState<Cat[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const shopCats = shop.category_ids?.length ? shop.category_ids : shop.category_id ? [shop.category_id] : [];
  const [open, setOpen] = useState<Field>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const { adresse, relire } = useAdresseBoutique(shop.id, decl?.id ?? null);
  useEffect(() => { if (hasParcours('boutique-reglages')) setLocating(true); }, []);
  useEffect(() => { sb?.from('categories').select('id,name').order('position').then(({ data }) => setCats((data as Cat[]) ?? [])); }, [sb]);

  const edit = (f: Field, v: string) => { setOpen(open === f ? null : f); setValue(v); setMsg(null); };

  async function save(patch: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg(null);
    const { error } = await sb!.from('shops').update(patch).eq('id', shop.id);
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    setOpen(null); setMsg({ tone: 'ok', text: ok }); await reload();
  }
  async function image(kind: 'logo' | 'cover', file: File | undefined) {
    if (!file) return;
    setBusy(true); setMsg(null);
    try { const path = await uploadPhoto(sb!, uid, file); await save(kind === 'logo' ? { logo_path: path } : { cover_path: path }, kind === 'logo' ? 'Logo mis à jour.' : 'Bandeau mis à jour.'); }
    catch (e) { setBusy(false); setMsg({ tone: 'err', text: e instanceof Error ? e.message : 'Image refusée.' }); }
  }
  function saveWhatsapp() {
    const raw = value.trim(); const n = raw ? normalizeGnPhone(raw) : null;
    if (raw && !n) return setMsg({ tone: 'err', text: 'Entrez un numéro guinéen valide, par exemple 6xx xx xx xx.' });
    void save({ whatsapp: n }, n ? 'Numéro WhatsApp enregistré : vos clients peuvent vous écrire depuis la boutique.' : 'Numéro WhatsApp retiré.');
  }
  function changeAddress(id: string) {
    if (shop.status === 'ouverte' && !confirm('Changer d’adresse referme la vente jusqu’à la certification de la nouvelle adresse. Continuer ?')) return;
    void save({ declaration_id: id }, 'Adresse changée. Demandez sa certification depuis l’onglet Vendre.');
  }

  if (locating) return <AdresseBoutique draftKey="boutique-reglages" kicker="NOUVELLE ADRESSE DE LA BOUTIQUE" onDone={(id) => { setLocating(false); changeAddress(id); }} onClose={() => setLocating(false)} />;

  const logo = mediaUrl(shop.logo_path); const cover = mediaUrl(shop.cover_path);
  const initials = shop.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const input = 'h-12 w-full rounded-[14px] border border-line bg-card px-3.5 text-[16px] font-semibold outline-none focus:border-blue';
  const actions = (onSave: () => void) => (
    <div className="flex gap-2"><button type="button" disabled={busy} onClick={onSave} className="h-11 flex-1 rounded-xl bg-ink text-[14px] font-extrabold text-white disabled:opacity-50">Enregistrer</button><button type="button" onClick={() => setOpen(null)} className="h-11 rounded-xl border border-line px-4 text-[14px] font-bold">Annuler</button></div>
  );

  return (
    <Screen className="gap-4">
      <BackHeader href="/plus" title="Réglages de la boutique" label="Retour" />
      <Notice msg={msg} />

      <section aria-label="Vitrine" className="overflow-hidden rounded-[20px] border border-line-soft bg-card">
        <div className="relative h-[104px] bg-[#f1cfae]">
          {cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover} alt="" className="h-full w-full object-cover" />}
          <label className="absolute right-2.5 top-2.5 flex h-[34px] cursor-pointer items-center rounded-xl bg-white/[0.92] px-3 text-[12px] font-extrabold">Changer le bandeau<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => image('cover', e.target.files?.[0])} /></label>
          <span className="absolute -bottom-7 left-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[20px] border-4 border-card bg-[#f6d8bd] font-display text-[18px] font-bold">
            {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" className="h-full w-full object-cover" /> : initials}
          </span>
        </div>
        <div className="flex justify-end px-4 pb-1 pt-2.5">
          <label className="flex h-9 cursor-pointer items-center text-[13px] font-extrabold text-blue">Changer le logo<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => image('logo', e.target.files?.[0])} /></label>
        </div>
        <Row label="Nom" value={shop.name} onClick={() => edit('name', shop.name)} />
        {open === 'name' && <Panel><input value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} aria-label="Nom de la boutique" className={input} /><p className="text-[12px] font-semibold text-muted">L’adresse de votre boutique (/b/{shop.slug}) ne change pas.</p>{actions(() => value.trim().length >= 2 ? void save({ name: value.trim() }, 'Nom enregistré.') : setMsg({ tone: 'err', text: 'Au moins 2 lettres.' }))}</Panel>}
        <Row label="Présentation" value={shop.tagline || 'Ajouter une phrase'} muted={!shop.tagline} onClick={() => edit('tagline', shop.tagline ?? '')} />
        {open === 'tagline' && <Panel><input value={value} onChange={(e) => setValue(e.target.value)} maxLength={90} placeholder="Ex. Pagnes wax et bazin, choisis à Madina" aria-label="Présentation" className={input} />{actions(() => void save({ tagline: value.trim() || null }, 'Présentation enregistrée.'))}</Panel>}
        <Row label={(shop.category_ids?.length ?? 0) > 1 ? 'Catégories' : 'Catégorie'} value={catsSummary(cats, shopCats) || 'Choisir'} muted={!shopCats.length} onClick={() => { setPicked(shopCats); edit('category', ''); }} />
        {open === 'category' && <Panel><CategoryPicker cats={cats} value={picked} onChange={setPicked} disabled={busy} />{actions(() => picked.length ? void save({ category_id: picked[0], category_ids: picked }, picked.length > 1 ? 'Catégories enregistrées.' : 'Catégorie enregistrée.') : setMsg({ tone: 'err', text: 'Choisissez au moins une catégorie.' }))}</Panel>}
      </section>

      <section aria-label="Contact" className="flex flex-col gap-2">
        <GroupTitle>Contact</GroupTitle>
        <div className="overflow-hidden rounded-[20px] border border-line-soft bg-card">
          <Row label="WhatsApp de la boutique" value={shop.whatsapp ? formatGnPhone(shop.whatsapp) : 'Ajouter un numéro'} muted={!shop.whatsapp} onClick={() => edit('whatsapp', shop.whatsapp ? shop.whatsapp.replace(/^\+?224/, '') : '')} first />
          {open === 'whatsapp' && <Panel><input value={value} onChange={(e) => setValue(e.target.value)} inputMode="tel" placeholder="6xx xx xx xx" aria-label="Numéro WhatsApp" className={input} /><p className="text-[12px] font-semibold text-muted">Laissez vide pour retirer le bouton WhatsApp de la boutique.</p>{actions(saveWhatsapp)}</Panel>}
        </div>
      </section>

      <section aria-label="Adresse" className="flex flex-col gap-2">
        <GroupTitle>Adresse</GroupTitle>
        {/* §122 : l'adresse de la boutique en détail, comme pour les clients — façade, vue du ciel, bâtiment 3D, niveau. */}
        {decl && adresse ? (
          <AdresseCarte a={adresse} actuelle={false} etiquette={
            <div className="flex items-center justify-between gap-2">
              <span className="w-fit rounded-full bg-bg px-3 py-1 text-[13px] font-extrabold text-muted">Adresse de la boutique</span>
              {decls.length > 1 && <button type="button" onClick={() => edit('address', '')} className="h-9 shrink-0 px-1 text-[13px] font-extrabold text-blue">Changer</button>}
            </div>
          }>
            <NiveauAdresse a={adresse} onChange={relire} pour="boutique" peutAjouter={adresse.proprietaire} />
          </AdresseCarte>
        ) : (
          <div className="flex items-center gap-3 rounded-[20px] border border-line-soft bg-card px-4 py-3.5">
            <Icon name="pin" size={26} className="text-muted" />
            <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-extrabold">{decl ? 'Chargement de l’adresse…' : 'Aucune adresse'}</span><span className="truncate text-[12px] font-semibold text-muted">{decl ? `${declLabel(decl)} · niveau ${decl.level}` : 'Rattachez une adresse depuis l’onglet Vendre'}</span></span>
            {decls.length > 1 && <button type="button" onClick={() => edit('address', '')} className="h-10 shrink-0 px-1 text-[13px] font-extrabold text-blue">Changer</button>}
          </div>
        )}
        {open === 'address' && (
          <div className="flex flex-col gap-2">
            {decls.filter((x) => x.id !== decl?.id).map((x) => <button key={x.id} type="button" disabled={busy} onClick={() => changeAddress(x.id)} className="flex min-h-12 items-center justify-between rounded-[14px] border border-line bg-card px-3.5 text-[14px] font-bold"><span className="truncate">{declLabel(x)}</span><span className="text-[12px] text-muted">niveau {x.level}</span></button>)}
          </div>
        )}
        <button type="button" onClick={() => setLocating(true)} className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-line bg-card text-[14px] font-extrabold"><Icon name="pin" size={17} />Vous déménagez ? Repérer le nouveau bâtiment</button>
        <p className="mx-1 text-[12px] font-semibold leading-snug text-muted">Puis demandez sa certification. Changer d’adresse referme la vente jusqu’à la nouvelle certification.</p>
      </section>

      <LienHailand app="hailandx" href={`${HAILANDX_URL}/b/${shop.slug}`} target="_blank" className="flex h-[54px] items-center justify-center gap-2 rounded-2xl border border-line bg-card text-[15px] font-extrabold"><Icon name="eye" size={18} />Voir ma boutique sur HailandX</LienHailand>
    </Screen>
  );
}

function Row({ label, value, onClick, muted, first }: { label: string; value: string; onClick: () => void; muted?: boolean; first?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[58px] w-full items-center gap-3 px-4 py-2 text-left ${first ? '' : 'border-t border-line-soft'}`}>
      <span className="flex min-w-0 flex-1 flex-col"><span className="text-[12px] font-bold text-muted">{label}</span><span className={`truncate text-[15px] font-extrabold ${muted ? 'text-blue-ink' : ''}`}>{value}</span></span>
      <Icon name="chevron" size={16} stroke={2} className="text-faint" />
    </button>
  );
}

const Panel = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col gap-2.5 border-t border-line-soft bg-bg px-4 py-3">{children}</div>;
