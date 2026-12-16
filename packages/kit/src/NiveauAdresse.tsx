'use client';
import { useEffect, useRef, useState } from 'react';
import { browserClient } from './supabase';
import { Icon } from './Screen';
import { shrinkImage } from './media';
import { useSession } from './useSession';
import type { AdresseDetail } from './AdresseCarte';

/**
 * Niveau de l'adresse et photo de la façade (§120, maquette validée par le fondateur) : jauge Point GPS → Bâtiment trouvé → Certifiée,
 * une phrase qui dit où en est l'adresse et ce qui la fait monter ; à partir du niveau 2, le client ajoute ou remplace lui-même
 * la photo de sa façade, ou signale une photo du livreur prise devant une autre maison.
 */
const ETAPES = ['Point GPS', 'Bâtiment trouvé', 'Certifiée'] as const;

export type PourAdresse = 'client' | 'boutique';

export function phraseNiveau(niveau: number, aFacade: boolean, pour: PourAdresse = 'client'): string {
  if (pour === 'boutique') {
    if (niveau >= 3) return aFacade ? 'Adresse certifiée : les livreurs trouvent votre boutique sans vous appeler.' : 'Adresse certifiée. Ajoutez la photo de votre façade : les livreurs reconnaîtront votre boutique du premier coup.';
    if (niveau === 2) return 'Votre bâtiment est identifié. Demandez la certification : la vente s’ouvre au niveau 3.';
    return 'Hailand connaît votre position, pas encore votre bâtiment. Demandez la certification : un agent passe le confirmer.';
  }
  if (niveau >= 3) return 'Votre adresse est complète : tout livreur Hailand trouve votre porte sans vous appeler.';
  if (niveau === 2) return aFacade
    ? 'Façade enregistrée : les prochains livreurs la verront. Hailand vérifie le tout pour certifier votre adresse.'
    : 'Votre bâtiment est identifié. Hailand le vérifie pour certifier votre adresse.';
  return 'Nous savons où vous êtes, pas encore quel bâtiment. À votre première livraison, le livreur l’identifiera : votre adresse passera au niveau 2.';
}

/**
 * `onChange` : relire l'adresse après une photo ou un signalement ; `pour` : textes du client ou de la boutique ;
 * `peutAjouter` : seul le titulaire de l'adresse ajoute une photo (pour une boutique : celui qui l'a repérée).
 */
export function NiveauAdresse({ a, onChange, pour = 'client', peutAjouter = true }: { a: AdresseDetail; onChange: () => void; pour?: PourAdresse; peutAjouter?: boolean }) {
  const niveau = Math.min(3, Math.max(1, a.level ?? 1));
  const certifiee = niveau >= 3;
  const [photo, setPhoto] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signaler() {
    const sb = browserClient();
    if (!sb || !a.facade_photo || busy) return;
    setBusy(true); setMsg(null);
    const { error } = await sb.rpc('fn_facade_client_signaler', { p_declaration: a.id, p_photo: a.facade_photo });
    setBusy(false);
    if (error) return setMsg('Le signalement n’a pas pu être envoyé. Réessayez.');
    setMsg('Merci : l’équipe Hailand est prévenue. Vous pouvez ajouter votre propre photo.');
    onChange();
  }

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Niveau de votre adresse" className="flex flex-col gap-2.5 rounded-[18px] bg-bg p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[14px] font-extrabold">Niveau de votre adresse</span>
          <span className={`text-[13px] font-extrabold ${certifiee ? 'text-ok' : 'text-blue-ink'}`}>{niveau} sur 3</span>
        </div>
        <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">
          {ETAPES.map((e, i) => <span key={e} className={`h-2 rounded-full ${i < niveau ? (certifiee ? 'bg-ok' : 'bg-blue') : 'bg-line'}`} />)}
        </div>
        <ol className="grid grid-cols-3 gap-1.5 text-[11.5px] font-extrabold">
          {ETAPES.map((e, i) => <li key={e} className={i < niveau ? (certifiee ? 'text-ok' : 'text-blue-ink') : 'text-muted'}>{e}</li>)}
        </ol>
        <p className="text-[13.5px] font-semibold leading-snug">{phraseNiveau(niveau, !!a.facade_photo, pour)}</p>
      </section>

      {!peutAjouter ? null : niveau < 2 ? (
        <p className="flex items-start gap-2.5 text-[13px] font-semibold leading-snug text-muted"><Icon name="camera" size={18} stroke={2} className="mt-px shrink-0" />La photo de votre façade se débloque au niveau 2.</p>
      ) : !a.facade_photo || a.facade_source === 'reperage' ? (
        <section className="flex flex-col gap-3 rounded-[22px] bg-ink p-[18px] text-white">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-lime text-ink"><Icon name="camera" size={22} stroke={2} /></span>
            <span className="flex flex-col gap-0.5"><span className="text-[16px] font-extrabold">Ajoutez la photo de votre façade</span><span className="text-[13px] font-semibold text-white/70">{pour === 'boutique' ? 'Le livreur reconnaît votre boutique sans vous appeler.' : 'Le livreur reconnaît votre maison sans vous appeler.'}</span></span>
          </div>
          <button type="button" onClick={() => setPhoto(true)} className="h-[50px] rounded-2xl bg-lime text-[15px] font-extrabold text-ink">Prendre la photo</button>
        </section>
      ) : (
        <div className="flex gap-2.5">
          <button type="button" onClick={() => setPhoto(true)} className="h-[46px] flex-1 rounded-[14px] border border-line bg-card text-[13.5px] font-extrabold">{certifiee ? 'Mettre à jour la photo' : 'Remplacer la photo'}</button>
          {a.facade_source === 'livreur' && (pour === 'boutique' || !certifiee) && (
            <button type="button" disabled={busy} onClick={() => void signaler()} className="h-[46px] flex-1 rounded-[14px] border border-line bg-card text-[13.5px] font-extrabold disabled:opacity-50">Ce n’est pas chez moi</button>
          )}
        </div>
      )}
      {msg && <p role="status" className="rounded-[14px] bg-blue-soft px-3.5 py-2.5 text-[13.5px] font-semibold text-blue-ink">{msg}</p>}
      {photo && <PhotoFacade adresse={a.id} onFini={(ok) => { setPhoto(false); if (ok) { setMsg('Photo envoyée : elle s’affiche sur votre adresse, Hailand la vérifie.'); onChange(); } }} />}
    </div>
  );
}

/** Prise de la photo de la façade (§120) : conseils, appareil photo, aperçu, « Reprendre » ou « Utiliser cette photo ». */
function PhotoFacade({ adresse, onFini }: { adresse: string; onFini: (ok: boolean) => void }) {
  const session = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => () => { if (fichier) URL.revokeObjectURL(fichier.url); }, [fichier]);
  useEffect(() => { const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = old; }; }, []);

  async function envoyer() {
    const sb = browserClient();
    if (!sb || !session || !fichier) return;
    setBusy(true); setErr(null);
    try {
      const blob = await shrinkImage(fichier.file);
      const chemin = `${session.user.id}/facade/${adresse}/${Date.now()}.jpg`;
      const up = await sb.storage.from('hx-preuves').upload(chemin, blob, { contentType: 'image/jpeg', cacheControl: '3600' });
      if (up.error) throw new Error('La photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.');
      const { error } = await sb.rpc('fn_facade_client_ajouter', { p_declaration: adresse, p_photo: chemin });
      if (error) throw new Error(/niveau 2/.test(error.message) ? 'La photo de la façade se débloque quand votre bâtiment est identifié.' : 'La photo n’a pas pu être enregistrée. Réessayez.');
      onFini(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'La photo n’a pas pu être envoyée.');
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Photo de votre façade" className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col gap-3.5 overflow-y-auto bg-[#0d0f15] px-[18px] pb-[max(26px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] text-white">
      <div className="flex h-11 items-center justify-between">
        <button type="button" onClick={() => onFini(false)} aria-label="Fermer" className="-ml-2.5 flex h-11 w-11 items-center justify-center"><Icon name="close" size={22} stroke={2} /></button>
        <span className="text-[15px] font-extrabold">Photo de votre façade</span>
        <span className="w-9" />
      </div>
      <div className="relative min-h-[300px] flex-1 overflow-hidden rounded-[22px] bg-[#2a3150]">
        {fichier
          /* eslint-disable-next-line @next/next/no-img-element */
          ? <img src={fichier.url} alt="Aperçu de la photo de votre façade" className="absolute inset-0 h-full w-full object-cover" />
          : <button type="button" onClick={() => input.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[15px] font-extrabold text-white/80"><Icon name="camera" size={40} stroke={1.8} />Ouvrir l’appareil photo</button>}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-[22px] bottom-[60px] top-[44px] rounded-2xl border-2 border-dashed border-lime" />
        <span className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-xl bg-black/70 px-3 py-1.5 text-[12.5px] font-extrabold">Toute la façade et le portail dans le cadre</span>
      </div>
      <ul className="flex flex-col gap-2">
        {['Depuis la rue, comme le livreur arrive', 'De jour, avec le portail et sa couleur', 'Sans personne devant'].map((t) => (
          <li key={t} className="flex items-center gap-2.5 text-[14px] font-bold"><Icon name="check" size={18} stroke={2.6} className="shrink-0 text-lime" />{t}</li>
        ))}
      </ul>
      {err && <p role="alert" className="rounded-[14px] bg-[#fde8e4] px-3.5 py-2.5 text-[14px] font-semibold text-[#8a2a1c]">{err}</p>}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setErr(null); setFichier({ file: f, url: URL.createObjectURL(f) }); } }} />
      <div className="flex gap-2.5">
        {fichier ? (
          <>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="h-[54px] flex-1 rounded-2xl border border-[#2a3150] text-[15px] font-extrabold disabled:opacity-50">Reprendre</button>
            <button type="button" disabled={busy} onClick={() => void envoyer()} className="h-[54px] flex-[1.5] rounded-2xl bg-lime text-[15px] font-extrabold text-ink disabled:opacity-60">{busy ? 'Envoi…' : 'Utiliser cette photo'}</button>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="h-[54px] flex-1 rounded-2xl bg-lime text-[15px] font-extrabold text-ink">Prendre la photo</button>
        )}
      </div>
      <p className="text-center text-[12.5px] font-semibold leading-snug text-white/60">Vue seulement par vous, les livreurs de vos colis et l’équipe Hailand.</p>
    </div>
  );
}
