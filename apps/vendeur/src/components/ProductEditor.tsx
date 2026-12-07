'use client';
import { ActionBar, Btn, ErreurLecture } from '@/components/ui';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cleanAttributes, FICHE_LIMITS, ficheCompleteness, ficheOf, missingRequired, readAttributes, slugify, type FicheField } from '@hailandx/commerce';
import { BackHeader, browserClient, CameraDirecte, errText, etatDe, Icon, mediaUrl, Notice, Screen, shrinkImage, Switch, uploadPhoto } from '@hailandx/kit';
import type { MyShop } from '@/lib/useMyShop';
import { ShareSheet } from './ShareSheet';
import { ProductPublished } from './ProductPublished';
import { brouillonUtile, cleBrouillon, ecrireBrouillon, effacerBrouillon, lireBrouillon, type BrouillonProduit } from '@/lib/brouillonProduit';
import { Chargement, FitImage, Lightbox } from '@hailandx/ui';

interface Variant { key: number; id: string; label: string; stock: number }
interface Section { id: string; name: string }
interface Cat { id: string; name: string }
interface Existing { id: string; price_gnf: number; compare_at_gnf: number | null; section_id: string | null; active: boolean; photo_paths: string[] | null; description: string | null; condition: 'neuf' | 'occasion'; offer_variants: { id: string; label: string; stock: number }[] | null; catalog_products: { id: string; name: string; slug: string; category_id: string | null; description: string | null; attributes: Record<string, unknown> | null; created_by: string | null } | null }
interface Linked { id: string; name: string; category_id: string | null; description: string | null; attributes: Record<string, unknown> | null }
/** Photo ajoutée pendant la saisie : envoyée tout de suite (§61), pour survivre à un rechargement de l'application. */
interface Pic { key: string; preview: string; file: File; path: string | null; status: 'envoi' | 'ok' | 'erreur' }

const MAX_PHOTOS = 5;
const rand = () => Math.random().toString(36).slice(2, 6);

/**
 * Ajouter ou modifier un produit (v2), en plein écran : photos, nom (fiche commune si le produit existe déjà), prix,
 * variantes et stock, rayon. Seulement boutique ouverte (la base l'impose aussi : déclencheur offers_require_open_shop).
 */
/** `copyFrom` : dupliquer un produit existant (nouvelle fiche pré-remplie : nom « (copie) », photos, prix, caractéristiques, variantes). */
export function ProductEditor({ shop, uid, offerId, copyFrom }: { shop: MyShop; uid: string; offerId?: string; copyFrom?: string }) {
  const router = useRouter();
  const sb = browserClient();
  const editing = Boolean(offerId);
  const [existing, setExisting] = useState<Existing | null | undefined>(editing ? undefined : null);
  const [sections, setSections] = useState<Section[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [name, setName] = useState('');
  const [linked, setLinked] = useState<Linked | null>(null);
  // Fiche détaillée (HAILANDX.md §33) : description, points forts, caractéristiques de la catégorie ; état et mot du vendeur (offre).
  const [desc, setDesc] = useState('');
  const [points, setPoints] = useState<string[]>(['', '', '']);
  const [values, setValues] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState<'neuf' | 'occasion'>('neuf');
  const [note, setNote] = useState('');
  const [price, setPrice] = useState('');
  const [compareAt, setCompareAt] = useState('');
  const [variants, setVariants] = useState<Variant[]>([{ key: 0, id: '', label: '', stock: 1 }]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [section, setSection] = useState<string | null>(null);
  const [cat, setCat] = useState<string | null>(shop.category_id);
  const [active, setActive] = useState(true);
  const [kept, setKept] = useState<string[]>([]);
  const [pics, setPics] = useState<Pic[]>([]);
  // Appareil photo dans l'application (§61) ; `natif` : repli sur l'appareil photo du téléphone (caméra refusée ou absente).
  const [camera, setCamera] = useState(false);
  const [natif, setNatif] = useState(false);
  // Brouillon (§61) : la saisie est gardée sur le téléphone tant que le produit n'est pas publié.
  const cle = cleBrouillon(shop.id, offerId, copyFrom);
  const [pret, setPret] = useState(false);
  const base = useRef<string>('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [published, setPublished] = useState<{ slug: string; name: string; offerId?: string } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [nextKey, setNextKey] = useState(1);
  const [echecLecture, setEchecLecture] = useState<'hors_ligne' | 'erreur' | null>(null);

  function reprendre(d: BrouillonProduit) {
    setName(d.name); setLinked(d.linked); setDesc(d.desc); setPoints(d.points); setValues(d.values); setCondition(d.condition); setNote(d.note);
    setPrice(d.price); setCompareAt(d.compareAt); setVariants(d.variants); setNextKey(Math.max(0, ...d.variants.map((v) => v.key)) + 1); setRemoved(d.removed);
    setSection(d.section); setCat(d.cat); setActive(d.active); setKept(d.kept);
    setMsg({ tone: 'ok', text: 'Votre saisie a été reprise là où vous l’aviez laissée.' });
  }

  useEffect(() => {
    if (!sb) return;
    // Nouveau produit : on reprend le brouillon s'il y en a un (l'application a pu être rechargée pendant la photo).
    if (!offerId && !copyFrom) { const d = lireBrouillon(cle); if (d && brouillonUtile(d)) reprendre(d); setPret(true); }
    sb.from('shop_sections').select('id,name').eq('shop_id', shop.id).order('position').order('name').then(({ data }) => setSections((data as Section[]) ?? []));
    sb.from('categories').select('id,name').order('position').then(({ data }) => setCats((data as Cat[]) ?? []));
    const source = offerId ?? copyFrom;
    if (!source) return;
    sb.from('offers').select('id,price_gnf,compare_at_gnf,section_id,active,photo_paths,description,condition,offer_variants(id,label,stock),catalog_products(id,name,slug,category_id,description,attributes,created_by)').eq('id', source).eq('shop_id', shop.id).maybeSingle().then(({ data, error }) => {
      // Lot V1 : une lecture ratée n'est jamais présentée comme « produit introuvable ».
      if (error) { setEchecLecture(etatDe(error) === 'hors_ligne' ? 'hors_ligne' : 'erreur'); return; }
      const o = (data as unknown as Existing | null) ?? null;
      if (editing) setExisting(o);
      if (!o) return;
      setPrice(String(o.price_gnf)); setCompareAt(o.compare_at_gnf ? String(o.compare_at_gnf) : ''); setSection(o.section_id); setActive(o.active); setKept(o.photo_paths ?? []);
      setCondition(o.condition ?? 'neuf'); setNote(o.description ?? '');
      const cp = o.catalog_products;
      if (cp && !editing) setName(`${cp.name} (copie)`.slice(0, 120));
      if (cp) { setCat(cp.category_id); setDesc(cp.description ?? ''); const d = readAttributes(cp.attributes); setValues(d.values); setPoints([...d.points, '', '', ''].slice(0, Math.max(3, d.points.length))); }
      const vs = (o.offer_variants ?? []).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
      if (vs.length) { setVariants(vs.map((v, i) => ({ key: i, id: editing ? v.id : '', label: v.label === 'Standard' && vs.length === 1 ? '' : v.label, stock: v.stock }))); setNextKey(vs.length); }
      // Puis le brouillon, s'il y en a un pour ce produit : il passe avant ce qui est enregistré.
      const d = lireBrouillon(cle); if (d && brouillonUtile(d)) reprendre(d);
      setPret(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, shop.id, offerId, copyFrom, editing]);

  // Photos en cours : les aperçus locaux sont libérés en quittant l'écran.
  const picsRef = useRef<Pic[]>([]); picsRef.current = pics;
  useEffect(() => () => picsRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  // Écriture du brouillon à chaque changement, une fois l'écran prêt. Rien n'est écrit tant que rien n'a changé.
  const snapshot: BrouillonProduit = { name, linked, desc, points, values, condition, note, price, compareAt, variants, removed, section, cat, active, kept: [...kept, ...pics.filter((p) => p.path).map((p) => p.path!)] };
  const json = JSON.stringify(snapshot);
  useEffect(() => {
    if (!pret || published) return;
    if (!base.current) { base.current = json; return; }
    if (json !== base.current && brouillonUtile(snapshot)) ecrireBrouillon(cle, snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, published, json, cle]);

  async function envoyer(p: Pic) {
    setPics((ps) => ps.map((x) => (x.key === p.key ? { ...x, status: 'envoi' } : x)));
    try {
      // D'abord la réduction en JPEG (qui convertit aussi les photos HEIC de Samsung et de l'iPhone, illisibles pour Chrome) :
      // l'aperçu montre la photo convertie, et c'est elle qui est envoyée.
      const jpeg = p.path ? null : await shrinkImage(p.file);
      const fichier = jpeg ? new File([jpeg], 'photo.jpg', { type: jpeg.type || 'image/jpeg' }) : p.file;
      if (jpeg) {
        const apercu = URL.createObjectURL(jpeg);
        setPics((ps) => ps.map((x) => { if (x.key !== p.key) return x; if (x.preview) URL.revokeObjectURL(x.preview); return { ...x, preview: apercu, file: fichier }; }));
      }
      const path = await uploadPhoto(sb!, uid, fichier);
      setPics((ps) => ps.map((x) => (x.key === p.key ? { ...x, path, status: 'ok' } : x)));
    } catch (e) {
      const texte = e instanceof Error ? e.message : 'La photo n’a pas pu être envoyée. Réessayez.';
      // Photo illisible : la réessayer ne sert à rien, on la retire ; problème de réseau : on garde « Réessayer ».
      if (/ne peut pas être lue|Choisissez une image/.test(texte)) retirer(p.key);
      else setPics((ps) => ps.map((x) => (x.key === p.key ? { ...x, status: 'erreur' } : x)));
      setMsg({ tone: 'err', text: texte });
    }
  }
  function retirer(key: string) {
    setPics((ps) => { const p = ps.find((x) => x.key === key); if (p?.preview) URL.revokeObjectURL(p.preview); return ps.filter((x) => x.key !== key); });
  }

  const setVar = (key: number, patch: Partial<Variant>) => setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  const priceN = Number(price.replace(/\s/g, ''));
  const compareN = Number(compareAt.replace(/\s/g, '')) || null;

  // Fiche modifiable : nouvelle fiche, ou fiche que ce vendeur a créée ; sinon on n'ajoute que son offre (état, mot du vendeur).
  const ownFiche = editing ? existing?.catalog_products?.created_by === uid : !linked;
  const fiche = ficheOf(linked ? linked.category_id : cat);
  const attrs = cleanAttributes(linked ? linked.category_id : cat, { values, points });
  const shared = linked ?? (editing && !ownFiche ? existing?.catalog_products ?? null : null);
  // Lot G (§74) : champs obligatoires de la catégorie, sous le prix. Seulement sur une fiche que ce vendeur rédige.
  const manquants = shared ? [] : missingRequired(linked ? linked.category_id : cat, attrs);
  const essentiels = shared ? [] : fiche.fields.filter((f) => f.required);

  async function save() {
    setMsg(null);
    const rows = variants.map((v) => ({ ...v, label: v.label.trim() || (variants.length === 1 ? 'Standard' : '') }));
    try {
      if (!editing && name.trim().length < 2) throw new Error('Donnez un nom au produit.');
      // Sans photo, un lien partagé ne donne pas envie : on prévient, sans bloquer (appareil photo refusé, réseau faible).
      if (pics.some((p) => p.status === 'envoi')) throw new Error('Les photos s’envoient encore : patientez un instant, puis réessayez.');
      if (pics.some((p) => p.status === 'erreur')) throw new Error('Une photo n’a pas pu être envoyée : touchez « Réessayer » sur la photo, ou retirez-la.');
      if (!editing && kept.length + pics.length === 0 && typeof window !== 'undefined' && Number.isFinite(priceN) && priceN >= 500 && !window.confirm('Publier sans photo ? Un produit sans photo se vend très mal. Touchez « Annuler » pour en ajouter une.')) return;
      if (!Number.isFinite(priceN) || priceN < 500) throw new Error('Indiquez un prix en GNF (500 au minimum).');
      if (compareN && compareN <= priceN) throw new Error('Le prix barré doit être plus élevé que le prix de vente (ou laissez-le vide).');
      // Nouveau produit : les champs obligatoires de la catégorie d'abord. Modification : simple rappel (un prix doit toujours pouvoir changer).
      if (!editing && manquants.length) {
        document.getElementById('essentiels')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        throw new Error(`Complétez d’abord : ${manquants.map((f) => f.label.toLowerCase()).join(', ')}. Les acheteurs en ont besoin pour commander.`);
      }
      if (rows.some((r) => !r.label)) throw new Error('Donnez un nom à chaque variante (ex. M · Bleu).');
      if (new Set(rows.map((r) => r.label.toLowerCase())).size !== rows.length) throw new Error('Deux variantes portent le même nom.');
      if (desc.length > FICHE_LIMITS.description) throw new Error(`Description trop longue (${FICHE_LIMITS.description} caractères au plus).`);
      if (note.length > 1000) throw new Error('Le mot du vendeur dépasse 1 000 caractères.');
      setBusy(true);
      // Les photos sont déjà envoyées (dès leur ajout) : on ne garde que leurs chemins.
      const photos = [...kept, ...pics.map((p) => p.path!)].slice(0, MAX_PHOTOS);

      if (!editing) {
        let productId = linked?.id;
        let slug = '';
        if (!productId) {
          slug = `${slugify(name) || 'produit'}-${rand()}`;
          const { data, error } = await sb!.from('catalog_products').insert({ slug, name: name.trim(), category_id: cat, created_by: uid, description: desc.trim() || null, attributes: attrs }).select('id').single();
          if (error) throw new Error(errText(error));
          productId = (data as { id: string }).id;
        } else {
          const { data } = await sb!.from('catalog_products').select('slug').eq('id', productId).maybeSingle();
          slug = (data as { slug: string } | null)?.slug ?? '';
        }
        const { data: off, error: e2 } = await sb!.from('offers').insert({ shop_id: shop.id, product_id: productId, section_id: section, price_gnf: Math.round(priceN), compare_at_gnf: compareN ? Math.round(compareN) : null, photo_paths: photos, condition, description: note.trim() || null }).select('id').single();
        if (e2?.code === '23505') throw new Error('Vous proposez déjà ce produit : modifiez-le dans la liste.');
        if (e2) throw new Error(errText(e2));
        const { error: e3 } = await sb!.from('offer_variants').insert(rows.map((v) => ({ offer_id: (off as { id: string }).id, label: v.label, stock: v.stock })));
        if (e3) throw new Error(errText(e3));
        effacerBrouillon(cle);
        setPublished({ slug, name: linked?.name ?? name.trim(), offerId: (off as { id: string }).id });
      } else {
        const { error } = await sb!.from('offers').update({ price_gnf: Math.round(priceN), compare_at_gnf: compareN ? Math.round(compareN) : null, section_id: section, active, photo_paths: photos, condition, description: note.trim() || null }).eq('id', offerId!);
        if (error) throw new Error(errText(error));
        // Fiche commune : seul son créateur la complète (la base le vérifie aussi).
        if (ownFiche && existing?.catalog_products) {
          const r = await sb!.rpc('fn_product_update_details', { p_product: existing.catalog_products.id, p_description: desc.trim(), p_attributes: attrs });
          if (r.error) throw new Error(errText(r.error));
        }
        for (const id of removed) {
          const r = await sb!.from('offer_variants').delete().eq('id', id);
          if (r.error?.code === '23503') throw new Error('Une variante déjà commandée ne se supprime pas : mettez plutôt son stock à 0.');
          if (r.error) throw new Error(errText(r.error));
        }
        for (const v of rows.filter((x) => x.id)) { const r = await sb!.from('offer_variants').update({ label: v.label, stock: v.stock }).eq('id', v.id); if (r.error) throw new Error(r.error.code === '23505' ? 'Deux variantes portent le même nom.' : errText(r.error)); }
        const fresh = rows.filter((x) => !x.id);
        if (fresh.length) { const r = await sb!.from('offer_variants').insert(fresh.map((v) => ({ offer_id: offerId, label: v.label, stock: v.stock }))); if (r.error) throw new Error(r.error.code === '23505' ? 'Deux variantes portent le même nom.' : errText(r.error)); }
        effacerBrouillon(cle);
        router.push('/produits');
        return;
      }
    } catch (e) {
      setMsg({ tone: 'err', text: e instanceof Error ? e.message : 'Une erreur est survenue.' });
    }
    setBusy(false);
  }

  if (published) return <ProductPublished shop={shop} published={published} priceGnf={Math.round(priceN)} onAnother={() => { setPublished(null); setName(''); setLinked(null); setPrice(''); setVariants([{ key: nextKey, id: '', label: '', stock: 1 }]); setNextKey((k) => k + 1); setPics([]); setKept([]); setMsg(null); base.current = ''; setDesc(''); setPoints(['', '', '']); setValues({}); setNote(''); setCondition('neuf'); setBusy(false); }} />;
  if (echecLecture) return <Screen><BackHeader icon="close" href="/produits" title={editing ? 'Modifier le produit' : 'Nouveau produit'} label="Fermer" /><ErreurLecture etat={echecLecture} quoi="ce produit" onReessayer={() => window.location.reload()} /></Screen>;
  if (existing === undefined) return <Screen><BackHeader icon="close" href="/produits" title="Modifier le produit" label="Fermer" /><Chargement /></Screen>;
  if (editing && existing === null) return <Screen><BackHeader icon="close" href="/produits" title="Produit introuvable" label="Fermer" /><p className="text-[14px] font-semibold text-muted">Ce produit n’existe plus dans votre boutique.</p></Screen>;

  const nPhotos = kept.length + pics.length;
  const ajouter = (list: File[]) => {
    // Pas d'aperçu tant que la photo n'est pas convertie : une photo HEIC s'afficherait cassée.
    const nouvelles: Pic[] = list.slice(0, Math.max(0, MAX_PHOTOS - nPhotos)).map((file) => ({ key: `${Date.now()}-${rand()}`, preview: '', file, path: null, status: 'envoi' }));
    setPics((ps) => [...ps, ...nouvelles]);
    nouvelles.forEach((p) => void envoyer(p));
  };
  // Galerie (et appareil photo du téléphone en repli) : sur Android, vider le sélecteur retire l'accès à la photo choisie.
  // On copie donc chaque photo en mémoire AVANT de le vider (§61), sinon l'aperçu est cassé et l'envoi échoue.
  const addPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const list = Array.from(input.files ?? []).slice(0, Math.max(0, MAX_PHOTOS - nPhotos));
    const copies: File[] = [];
    for (const f of list) {
      try { copies.push(new File([await f.arrayBuffer()], f.name || `photo-${Date.now()}.jpg`, { type: f.type || 'image/jpeg' })); }
      catch { setMsg({ tone: 'err', text: 'Cette photo n’a pas pu être lue. Choisissez-la à nouveau, ou prenez-en une autre.' }); }
    }
    input.value = '';
    ajouter(copies);
  };
  const completeness = ficheCompleteness(cat, desc, attrs, nPhotos);
  const pill = (on: boolean) => `h-10 rounded-full px-3.5 text-[13px] font-bold ${on ? 'bg-ink text-white' : 'border border-line bg-card'}`;
  return (
    <Screen className="gap-3 pb-32">
      <BackHeader icon="close" href="/produits" label="Fermer sans enregistrer" title={editing ? 'Modifier le produit' : 'Nouveau produit'}
        onBack={(e) => { if (!editing && !busy && (name.trim() || price.trim() || pics.length > 0) && !window.confirm('Quitter sans publier ? Ce que vous avez saisi sera perdu.')) { e.preventDefault(); return; } effacerBrouillon(cle); }}
        right={editing && existing ? <span className="flex gap-1.5">
          <Link href={`/produits/nouveau?depuis=${existing.id}`} className="flex h-10 items-center rounded-full border border-line px-3 text-[13px] font-extrabold">Dupliquer</Link>
          {existing.active && existing.catalog_products && <button type="button" onClick={() => setSharing(true)} className="h-10 rounded-full border border-line px-3 text-[13px] font-extrabold">Partager</button>}
        </span> : copyFrom ? <span className="rounded-full bg-blue-soft px-3 py-1.5 text-[12px] font-extrabold text-blue-ink">Copie</span> : null} />
      {sharing && editing && existing?.catalog_products && <ShareSheet target={{ shopId: shop.id, shopSlug: shop.slug, shopName: shop.name, offerId: existing.id, productSlug: existing.catalog_products.slug, name: existing.catalog_products.name, priceGnf: existing.price_gnf }} onClose={() => setSharing(false)} />}
      <Notice msg={msg} />
      {camera && <CameraDirecte restantes={MAX_PHOTOS - nPhotos} onPhoto={(f) => ajouter([f])} onClose={() => setCamera(false)}
        onRepli={() => { setCamera(false); setNatif(true); setMsg({ tone: 'ok', text: 'Touchez de nouveau « Appareil photo » : l’appareil photo du téléphone va s’ouvrir.' }); }} />}

      {/* Photos (§61) : une grille de 3, la première est la photo principale ; les deux boutons d'ajout en dessous. */}
      <section aria-labelledby="photos-titre" className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-card p-3.5">
        <div className="flex items-baseline justify-between">
          <h2 id="photos-titre" className="text-[13px] font-extrabold">Photos</h2>
          <span className="text-[12px] font-bold text-muted">{nPhotos} / {MAX_PHOTOS}</span>
        </div>
        {nPhotos > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {kept.map((p, i) => <Thumb key={p} src={mediaUrl(p)} principale={i === 0} onOpen={() => setViewing(i)} onRemove={() => setKept((k) => k.filter((x) => x !== p))} />)}
            {pics.map((p, i) => <Thumb key={p.key} src={p.preview} principale={kept.length + i === 0} status={p.status} onRetry={() => void envoyer(p)} onOpen={() => setViewing(kept.length + i)} onRemove={() => retirer(p.key)} />)}
          </div>
        ) : (
          <p className="rounded-[14px] border border-dashed border-line px-3.5 py-4 text-center text-[12.5px] font-semibold leading-snug text-muted">Jusqu’à {MAX_PHOTOS} photos : elles font vendre.<br />La première est celle que les clients voient d’abord.</p>
        )}
        {viewing !== null && <Lightbox photos={[...kept.map((p) => mediaUrl(p) ?? ''), ...pics.map((p) => p.preview)].filter(Boolean)} start={viewing} label={name || 'Produit'} onClose={() => setViewing(null)} />}
        {nPhotos < MAX_PHOTOS && (
          <div className="grid grid-cols-2 gap-2">
            {/* Appareil photo dans l'application (§61) ; l'appareil photo du téléphone seulement en repli. */}
            {natif ? (
              <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-ink text-[13.5px] font-extrabold text-white">
                <Icon name="camera" size={19} stroke={1.9} />Prendre une photo
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={addPhotos} />
              </label>
            ) : (
              <button type="button" onClick={() => setCamera(true)} className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-ink text-[13.5px] font-extrabold text-white">
                <Icon name="camera" size={19} stroke={1.9} />Prendre une photo
              </button>
            )}
            <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-line text-[13.5px] font-extrabold">
              <Icon name="image" size={19} stroke={1.9} />Galerie
              <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
            </label>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-card p-3.5">
        {editing ? (
          <div className="flex flex-col gap-0.5"><span className="text-[13px] font-extrabold">Nom du produit</span><span className="text-[15px] font-bold">{existing?.catalog_products?.name}</span><span className="text-[12px] font-semibold text-muted">Le nom ne se change pas après la publication. Pour un autre nom, dupliquez le produit.</span></div>
        ) : (
          <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">Nom du produit
            <input value={name} onChange={(e) => { setName(e.target.value); setLinked(null); }} autoComplete="off" maxLength={120} placeholder="Ex. Pagne wax 6 yards" className="h-[54px] rounded-[14px] border border-line px-3.5 text-[16px] font-bold outline-none focus:border-blue" />
          </label>
        )}
        {linked && <p className="flex items-center justify-between gap-2 rounded-[14px] bg-ok-soft px-3 py-2.5 text-[13px] font-extrabold text-ok">Votre offre s’ajoute à la fiche existante.<button type="button" onClick={() => setLinked(null)} className="underline">Annuler</button></p>}
        <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">Prix
          <span className="flex h-[54px] items-center gap-2 rounded-[14px] border border-line px-3.5 focus-within:border-blue">
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" placeholder="185 000" className="min-w-0 flex-1 bg-transparent text-[16px] font-bold outline-none" />
            <span className="text-[13px] font-extrabold text-muted">GNF</span>
          </span>
        </label>
      </section>

      {/* Lot G (§74) : la catégorie choisit le formulaire ; ses champs obligatoires viennent juste après. */}
      {!editing && !linked && (
        <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
          <h2 className="text-[14px] font-extrabold">Catégorie</h2>
          {/* Les catégories de la boutique d'abord (§54), puis les autres. */}
          <div className="flex flex-wrap gap-2">{[...cats].sort((x, y) => Number(!(shop.category_ids ?? []).includes(x.id)) - Number(!(shop.category_ids ?? []).includes(y.id))).map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={pill(cat === c.id)}>{c.name}</button>)}</div>
        </section>
      )}
      {essentiels.length > 0 && (
        <section id="essentiels" aria-labelledby="essentiels-titre" className={`flex flex-col gap-3 rounded-[20px] border bg-card p-3.5 ${manquants.length ? 'border-[#e8c36a]' : 'border-line-soft'}`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="essentiels-titre" className="text-[14px] font-extrabold">L’essentiel pour l’acheteur</h2>
            <span className={`text-[12px] font-extrabold ${manquants.length ? 'text-[#7a5500]' : 'text-ok'}`}>{manquants.length ? `${essentiels.length - manquants.length} / ${essentiels.length}` : 'Complet'}</span>
          </div>
          <p className="-mt-1 text-[12px] font-semibold leading-relaxed text-muted">{fiche.hint}</p>
          {essentiels.map((f) => <FieldInput key={f.key} f={f} value={values[f.key] ?? ''} onChange={(v) => setValues((x) => ({ ...x, [f.key]: v }))} />)}
          {editing && manquants.length > 0 && <p className="rounded-[12px] bg-amber-soft px-3 py-2 text-[12.5px] font-bold text-[#6b5317]">À compléter : {manquants.map((f) => f.label.toLowerCase()).join(', ')}. Les acheteurs le demandent avant de commander.</p>}
        </section>
      )}

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
        <div className="flex items-baseline justify-between"><h2 className="text-[14px] font-extrabold">Variantes et stock</h2><span className="text-[12px] font-bold text-muted">Taille, couleur…</span></div>
        {variants.map((v, i) => (
          <div key={v.key} className="flex items-center gap-2">
            <input value={v.label} onChange={(e) => setVar(v.key, { label: e.target.value })} maxLength={40} placeholder={variants.length === 1 ? 'Standard (ou ex. Bleu)' : 'ex. L · Rouge'} aria-label={`Nom de la variante ${i + 1}`} className="h-11 min-w-0 flex-1 rounded-xl bg-bg px-3 text-[15px] font-bold outline-none focus:ring-2 focus:ring-blue" />
            <span className="flex h-11 items-center rounded-xl border border-line">
              <button type="button" aria-label={`Retirer une unité, variante ${i + 1}`} onClick={() => setVar(v.key, { stock: Math.max(0, v.stock - 1) })} className="h-[42px] w-9 text-[18px] font-extrabold">−</button>
              <input value={v.stock} onChange={(e) => setVar(v.key, { stock: Math.max(0, Math.min(9999, Math.floor(Number(e.target.value.replace(/\D/g, '')) || 0))) })} inputMode="numeric" aria-label={`Stock de la variante ${i + 1}`} className="w-9 bg-transparent text-center text-[15px] font-extrabold outline-none" />
              <button type="button" aria-label={`Ajouter une unité, variante ${i + 1}`} onClick={() => setVar(v.key, { stock: v.stock + 1 })} className="h-[42px] w-9 text-[18px] font-extrabold">+</button>
            </span>
            {variants.length > 1 && <button type="button" aria-label={`Supprimer la variante ${i + 1}`} onClick={() => { if (v.id) setRemoved((r) => [...r, v.id]); setVariants((vs) => vs.filter((x) => x.key !== v.key)); }} className="flex h-11 w-8 items-center justify-center text-muted"><Icon name="close" size={16} stroke={2.2} /></button>}
          </div>
        ))}
        <button type="button" onClick={() => { setVariants((vs) => [...vs, { key: nextKey, id: '', label: '', stock: 1 }]); setNextKey((k) => k + 1); }} className="h-11 rounded-xl border border-dashed border-line text-[13px] font-extrabold">+ Ajouter une variante</button>
      </section>

      {/* Tout le reste est facultatif : le produit se publie avec des photos, un nom, un prix, un stock et l'essentiel de sa catégorie (§51, §74). */}
      <details open={editing} className="group flex flex-col rounded-[20px] border border-line-soft bg-card">
        <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-3.5">
          <span className="flex flex-col"><span className="text-[15px] font-extrabold">Plus de détails</span><span className="text-[12px] font-semibold text-muted">Facultatif · fiche complète à {completeness} %</span></span>
          <span aria-hidden="true" className="text-[18px] font-extrabold text-muted transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-line-soft p-2.5">
      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
        <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">Prix avant promotion <span className="-mt-1 text-[12px] font-semibold text-muted">Facultatif : affiché barré, avec le pourcentage de baisse.</span>
          <span className="flex h-[54px] items-center gap-2 rounded-[14px] border border-line px-3.5 focus-within:border-blue">
            <input value={compareAt} onChange={(e) => setCompareAt(e.target.value)} inputMode="numeric" placeholder="210 000" className="min-w-0 flex-1 bg-transparent text-[16px] font-bold outline-none" />
            <span className="text-[13px] font-extrabold text-muted">GNF</span>
          </span>
        </label>
      </section>
      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
        <h2 className="text-[14px] font-extrabold">État</h2>
        <div className="flex gap-2">{(['neuf', 'occasion'] as const).map((c) => <button key={c} type="button" aria-pressed={condition === c} onClick={() => setCondition(c)} className={pill(condition === c)}>{c === 'neuf' ? 'Neuf' : 'Occasion'}</button>)}</div>
      </section>


      {shared ? (
        <section className="flex flex-col gap-1.5 rounded-[20px] border border-line-soft bg-card p-3.5">
          <h2 className="text-[14px] font-extrabold">Fiche du produit</h2>
          <p className="text-[13px] font-semibold leading-relaxed text-muted">Cette fiche est partagée avec un autre vendeur qui l’a créée : sa description et ses caractéristiques s’affichent pour tous. Ajoutez ce qui vous est propre dans « Le mot du vendeur ».</p>
          {shared.description && <p className="line-clamp-4 whitespace-pre-line text-[13px] font-medium">{shared.description}</p>}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
            <div className="flex items-baseline justify-between gap-2"><h2 className="text-[14px] font-extrabold">Fiche détaillée</h2><span className="text-[12px] font-extrabold text-ok">Complète à {completeness} %</span></div>
            <span className="h-1.5 overflow-hidden rounded-full bg-bg"><span className="block h-1.5 rounded-full bg-ok" style={{ width: `${completeness}%` }} /></span>
            <p className="text-[12px] font-semibold leading-relaxed text-muted">{fiche.hint} Une fiche complète inspire confiance et fait vendre.</p>
            <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">Description
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={FICHE_LIMITS.description} rows={5} placeholder="Décrivez le produit comme si le client l’avait en main : à quoi il sert, sa qualité, ses dimensions, ce qui le rend différent." className="rounded-[14px] border border-line px-3.5 py-3 text-[15px] font-medium leading-relaxed outline-none focus:border-blue" />
              <span className="self-end text-[11px] font-bold text-muted">{desc.length} / {FICHE_LIMITS.description}</span>
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-extrabold">Points forts <span className="font-semibold text-muted">· 3 à 5 phrases courtes</span></span>
              {points.map((pt, i) => (
                <input key={i} value={pt} onChange={(e) => setPoints((ps) => ps.map((x, j) => (j === i ? e.target.value : x)))} maxLength={FICHE_LIMITS.point} aria-label={`Point fort ${i + 1}`} placeholder={['Ex. Tissu épais qui ne déteint pas', 'Ex. Livré avec chargeur rapide', 'Ex. Fabriqué à Conakry'][i] ?? 'Autre point fort'} className="h-11 rounded-xl bg-bg px-3 text-[15px] font-semibold outline-none focus:ring-2 focus:ring-blue" />
              ))}
              {points.length < FICHE_LIMITS.points && <button type="button" onClick={() => setPoints((ps) => [...ps, ''])} className="h-10 self-start rounded-xl px-1 text-[13px] font-extrabold text-blue-ink">+ Ajouter un point fort</button>}
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-card p-3.5">
            <h2 className="text-[14px] font-extrabold">Caractéristiques</h2>
            {fiche.fields.filter((f) => !f.required).map((f) => <FieldInput key={f.key} f={f} value={values[f.key] ?? ''} onChange={(v) => setValues((x) => ({ ...x, [f.key]: v }))} />)}
            <p className="text-[12px] font-semibold text-muted">Laissez vide ce qui ne s’applique pas : seuls les champs remplis s’affichent.</p>
          </section>
        </>
      )}

      <section className="flex flex-col gap-2 rounded-[20px] border border-line-soft bg-card p-3.5">
        <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">Le mot du vendeur <span className="font-semibold text-muted">· facultatif, propre à votre boutique</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} placeholder="Ex. Garantie boutique 1 mois, échange possible si la taille ne va pas, retrait en boutique possible." className="rounded-[14px] border border-line px-3.5 py-3 text-[15px] font-medium leading-relaxed outline-none focus:border-blue" />
        </label>
      </section>

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-3.5">
        <h2 className="text-[14px] font-extrabold">Rayon</h2>
        <div className="flex flex-wrap gap-2">
          {sections.map((s) => <button key={s.id} type="button" aria-pressed={section === s.id} onClick={() => setSection(s.id)} className={pill(section === s.id)}>{s.name}</button>)}
          <button type="button" aria-pressed={section === null} onClick={() => setSection(null)} className={pill(section === null)}>Sans rayon</button>
        </div>
        {sections.length === 0 && <p className="text-[12px] font-semibold text-muted">Créez vos rayons depuis la liste des produits (« + Rayon »).</p>}
      </section>

        </div>
      </details>

      {editing && (
        <section className="flex items-center justify-between gap-3 rounded-[20px] border border-line-soft bg-card px-3.5 py-3">
          <span className="flex flex-col"><span className="text-[14px] font-extrabold">Visible dans la boutique</span><span className="text-[12px] font-semibold text-muted">Masqué, il reste dans votre liste.</span></span>
          <Switch on={active} onChange={setActive} label="Visible dans la boutique" />
        </section>
      )}

      <ActionBar><Btn disabled={busy} onClick={save}>{busy ? 'Enregistrement…' : editing ? 'Enregistrer' : manquants.length ? `Publier · ${manquants.length} champ${manquants.length > 1 ? 's' : ''} à remplir` : 'Publier le produit'}</Btn></ActionBar>
    </Screen>
  );
}

function Thumb({ src, onRemove, onOpen, status = 'ok', onRetry, principale = false }: { src: string | null; onRemove: () => void; onOpen: () => void; status?: Pic['status']; onRetry?: () => void; principale?: boolean }) {
  return (
    <span className={`relative aspect-square w-full overflow-hidden rounded-[14px] bg-sand ${status === 'erreur' ? 'ring-2 ring-[#c0392b]' : ''}`}>
      {src ? <FitImage src={src} alt="Photo du produit" onOpen={onOpen} className="h-full w-full" /> : <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-muted"><Icon name="image" size={24} stroke={1.6} /></span>}
      {principale && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10.5px] font-extrabold text-white">Principale</span>}
      {/* État de l'envoi (§61) : la photo part dès qu'elle est ajoutée. */}
      {status === 'envoi' && <span role="status" className="absolute inset-0 flex items-center justify-center bg-black/35 text-[12px] font-extrabold text-white">Envoi…</span>}
      {status === 'erreur' && <button type="button" onClick={onRetry} className="absolute inset-x-1.5 bottom-1.5 h-8 rounded-lg bg-[#c0392b] text-[12px] font-extrabold text-white">Réessayer</button>}
      <button type="button" aria-label="Retirer cette photo" onClick={onRemove} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm"><Icon name="close" size={14} stroke={2.4} /></button>
    </span>
  );
}

/** Un champ de la fiche type : texte, choix (liste proposée, saisie libre possible), nombre avec unité, oui / non, texte long. */
function FieldInput({ f, value, onChange }: { f: FicheField; value: string; onChange: (v: string) => void }) {
  const id = `fiche-${f.key}`;
  const box = 'h-11 min-w-0 flex-1 rounded-xl bg-bg px-3 text-[15px] font-semibold outline-none focus:ring-2 focus:ring-blue';
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5 text-[13px] font-extrabold"><span>{f.label}{f.required && <span className="font-semibold text-muted"> · obligatoire</span>}</span>
      {f.kind === 'long' ? (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={2} maxLength={FICHE_LIMITS.longValue} placeholder={f.placeholder} className="rounded-xl bg-bg px-3 py-2.5 text-[15px] font-medium leading-relaxed outline-none focus:ring-2 focus:ring-blue" />
      ) : f.kind === 'oui_non' ? (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={box}><option value="">Non précisé</option><option value="oui">Oui</option><option value="non">Non</option></select>
      ) : f.kind === 'nombre' ? (
        <span className="flex items-center gap-2"><input id={id} value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" placeholder={f.placeholder} className={box} />{f.unit && <span className="w-14 shrink-0 text-[13px] font-extrabold text-muted">{f.unit}</span>}</span>
      ) : (
        <>
          <input id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={FICHE_LIMITS.value} placeholder={f.placeholder ?? (f.options ? 'Choisir ou écrire' : '')} list={f.options ? `${id}-liste` : undefined} className={box} />
          {f.options && <datalist id={`${id}-liste`}>{f.options.map((o) => <option key={o} value={o} />)}</datalist>}
        </>
      )}
    </label>
  );
}
