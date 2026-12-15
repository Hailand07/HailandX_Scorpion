'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { formatGnPhone, normalizeGnPhone } from '@hailandx/commerce';
import { APP_COURANTE, browserClient } from './supabase';
import { Icon } from './Screen';
import { groupPhone } from './phone';
import { passageEchoue } from './passage';

/**
 * Connexion des clients par code SMS, sans mot de passe (HAILANDX.md §94, phase 1) — dans le style de l'accueil au sourire :
 *   1. « Votre numéro » : un grand champ, +224 déjà là, « Recevoir mon code » ;
 *   2. « Le code » : 6 cases (rempli tout seul sur Android à l'arrivée du SMS), « Renvoyer dans 30 s », « Changer de numéro »,
 *      « Ne donnez jamais ce code » ;
 *   3. nouveau compte seulement : prénom et nom, une seule fois. Un client qui a déjà un compte entre directement.
 * `cadre = 'page'` : page /connexion ; `cadre = 'etape'` : étape « Votre numéro » de la commande (nouveau client seulement, entre le
 * panier et la livraison : on ne mélange jamais deux étapes) ; `cadre = 'panier'` : version en carte.
 * On ne dit jamais si un numéro est inscrit avant le code : personne ne peut deviner qui a un compte.
 * Fondateurs (décision du fondateur, §94) : leur numéro est reconnu (`fn_connexion_fondateur`) ; pas de code SMS, un accueil à leur
 * prénom et leur code d'accès personnel (mot de passe du compte). Le même composant sert à HailandX, Vendeur, Flotte et Console.
 */
type Etape = 'numero' | 'code' | 'nom' | 'fondateur';
/** Couleurs : clair (HailandX, Vendeur, Console) ou nuit (Flotte). */
const COULEURS = {
  clair: { carte: 'bg-card', texte: 'text-ink', doux: 'text-muted', trait: 'outline-line', fort: 'outline-ink', focus: 'outline-blue', lien: 'text-blue-ink', bouton: 'bg-ink text-white', separ: 'border-line', pastille: 'bg-ink text-lime', puce: 'bg-sand text-ink', champFocus: 'focus:outline-ink', vide: 'placeholder:text-faint' },
  nuit: { carte: 'bg-night-card', texte: 'text-night-text', doux: 'text-night-muted', trait: 'outline-night-line', fort: 'outline-lime', focus: 'outline-lime', lien: 'text-lime', bouton: 'bg-lime text-ink', separ: 'border-night-line', pastille: 'bg-lime text-ink', puce: 'bg-night-line text-lime', champFocus: 'focus:outline-lime', vide: 'placeholder:text-night-muted' },
} as const;
const ATTENTE_S = 30; // Supabase : 30 s entre deux codes pour un numéro (réglage du fondateur).

/**
 * Connexion d'un fondateur avec son code d'accès, sans SMS (§94). Le code d'accès est celui que le fondateur a associé à son numéro
 * dans Supabase : un **code de connexion fixe** (« numéros d'essai » de la connexion par téléphone : aucun SMS n'est envoyé), ou, à
 * défaut, le mot de passe du compte. On essaie d'abord le mot de passe (aucun envoi), puis le code fixe.
 */
export async function connexionFondateur(sb: SupabaseClient, phone: string, code: string): Promise<{ error: { message: string } | null }> {
  const parMotDePasse = await sb.auth.signInWithPassword({ phone, password: code });
  if (!parMotDePasse.error) return { error: null };
  if (!/^\d{4,10}$/.test(code.trim())) return { error: parMotDePasse.error };
  // Numéro d'essai : la demande de code ne déclenche aucun SMS ; elle prépare seulement la vérification du code fixe.
  await sb.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
  const parCode = await sb.auth.verifyOtp({ phone, token: code.trim(), type: 'sms' });
  return { error: parCode.error ?? (parCode.data.session ? null : { message: 'invalid' }) };
}

/** Le sourire de l'accueil (même tracé que `Bienvenue`), en petit. */
export function Sourire({ className = 'h-[44px] w-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" className={className} aria-hidden="true">
      <path d="M14 30C40 104 180 104 206 30C174 90 46 90 14 30Z" fill="currentColor" stroke="currentColor" strokeWidth="10" strokeLinejoin="round" />
    </svg>
  );
}

export function ConnexionCode({ cadre = 'page', onConnecte, tone = 'clair', sousTitre, texteNom, entete, pied }: {
  cadre?: 'page' | 'panier' | 'etape';
  /** Appelé une fois connecté et nommé (page : aller à la suite). */
  onConnecte?: () => void;
  tone?: 'clair' | 'nuit';
  /** Phrase sous « Votre numéro » (par défaut : celle des clients). */
  sousTitre?: string;
  /** Phrase sous « Bienvenue » pour un nouveau compte. */
  texteNom?: string;
  /** Bandeau d'accueil de l'étape « numéro » (§119, Vendeur) : remplace le sourire et le grand titre ; le bouton suit alors le champ. */
  entete?: ReactNode;
  /** Sous le bouton de l'étape « numéro », en bas de page (aide). */
  pied?: ReactNode;
}) {
  const k = COULEURS[tone];
  const [prenomFondateur, setPrenomFondateur] = useState('');
  const [acces, setAcces] = useState('');
  const [voir, setVoir] = useState(false);
  const [etape, setEtape] = useState<Etape>('numero');
  const [tel, setTel] = useState('');
  const [e164, setE164] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [nom, setNom] = useState({ prenom: '', nom: '' });
  const [nouveau, setNouveau] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [attente, setAttente] = useState(0);
  const [echec, setEchec] = useState(false);
  const [focus, setFocus] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const page = cadre === 'page';
  const etapeCmd = cadre === 'etape';
  const plein = page || etapeCmd; // pleine page (boutons en bas) ; l'étape de commande a déjà son titre en haut

  useEffect(() => { setEchec(passageEchoue()); }, []);
  useEffect(() => { if (attente <= 0) return; const id = setTimeout(() => setAttente((a) => a - 1), 1000); return () => clearTimeout(id); }, [attente]);
  useEffect(() => { if (etape !== 'code') return; const id = setTimeout(() => codeRef.current?.focus(), 80); return () => clearTimeout(id); }, [etape]);
  // Android (Chrome) : le code se remplit tout seul à l'arrivée du SMS (norme WebOTP ; dernière ligne du SMS « @domaine #code »).
  // Ailleurs, le clavier propose le code (autocomplete="one-time-code").
  const verifierRef = useRef<(c: string) => void>(() => undefined);
  useEffect(() => {
    if (etape !== 'code' || typeof window === 'undefined' || !('OTPCredential' in window)) return;
    const ac = new AbortController();
    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal } as CredentialRequestOptions)
      .then((c) => { const v = ((c as unknown as { code?: string } | null)?.code ?? '').replace(/\D/g, '').slice(0, 6); if (v.length === 6) { setCode(v); verifierRef.current(v); } })
      .catch(() => undefined);
    return () => ac.abort();
  }, [etape, e164]);
  // Déjà connecté sans nom (compte ouvert ailleurs) : seulement le nom.
  useEffect(() => {
    void browserClient()?.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u && !u.is_anonymous && !(u.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()) setEtape('nom');
    });
  }, []);

  async function envoyer(e?: React.FormEvent) {
    e?.preventDefault(); setErreur(null);
    const n = etape === 'code' && e164 ? e164 : normalizeGnPhone(tel);
    if (!n) return setErreur('Ce numéro ne semble pas complet. Exemple : 622 12 34 56.');
    const sb = browserClient(); if (!sb) return setErreur('Connexion indisponible pour le moment.');
    setOccupe(true);
    // Fondateur reconnu à son numéro : pas de code SMS, son code d'accès (§94). Sans réponse de la base : code SMS, comme tous.
    if (etape === 'numero') {
      const { data: f } = await sb.rpc('fn_connexion_fondateur', { p_phone: n });
      if (typeof f === 'string') { setOccupe(false); setE164(n); setPrenomFondateur(f); setAcces(''); setEtape('fondateur'); return; }
    }
    const { error } = await sb.auth.signInWithOtp({ phone: n });
    setOccupe(false);
    if (error) return setErreur(/rate|too many|seconds/i.test(error.message) ? 'Trop de codes demandés pour ce numéro. Réessayez un peu plus tard.' : 'Le code n’a pas pu être envoyé. Réessayez dans un instant.');
    setE164(n); setCode(''); setAttente(ATTENTE_S); setEtape('code');
  }

  async function verifier(saisi: string) {
    const sb = browserClient(); if (!sb || !e164 || occupe || saisi.length !== 6) return;
    setErreur(null); setOccupe(true);
    const { data, error } = await sb.auth.verifyOtp({ phone: e164, token: saisi, type: 'sms' });
    setOccupe(false);
    if (error || !data.user) { setCode(''); setTimeout(() => codeRef.current?.focus(), 50); return setErreur('Code incorrect ou expiré. Vérifiez-le, ou demandez-en un nouveau.'); }
    const meta = (data.user.user_metadata ?? {}) as { full_name?: string; first_name?: string; last_name?: string };
    if (meta.full_name?.trim()) return onConnecte?.();
    setNouveau(Date.now() - new Date(data.user.created_at).getTime() < 10 * 60_000);
    setNom({ prenom: meta.first_name ?? '', nom: meta.last_name ?? '' });
    setEtape('nom');
  }

  verifierRef.current = (v) => { void verifier(v); };

  async function entrerFondateur(e: React.FormEvent) {
    e.preventDefault();
    const sb = browserClient(); if (!sb || !e164 || !acces) return;
    setErreur(null); setOccupe(true);
    const { error } = await connexionFondateur(sb, e164, acces);
    setOccupe(false);
    if (error) { setAcces(''); return setErreur(/rate|too many/i.test(error.message) ? 'Trop d’essais. Patientez quelques minutes.' : 'Code d’accès incorrect.'); }
    onConnecte?.();
  }

  async function enregistrerNom(e: React.FormEvent) {
    e.preventDefault();
    const sb = browserClient(); if (!sb) return;
    const prenom = nom.prenom.trim(); const famille = nom.nom.trim();
    if (!prenom) return setErreur('Indiquez au moins votre prénom.');
    setOccupe(true); setErreur(null);
    const d: Record<string, string> = { full_name: [prenom, famille].filter(Boolean).join(' '), first_name: prenom, last_name: famille };
    if (nouveau) d.origine = APP_COURANTE;
    const { error } = await sb.auth.updateUser({ data: d });
    setOccupe(false);
    if (error) return setErreur('Votre nom n’a pas pu être enregistré. Réessayez.');
    onConnecte?.();
  }

  const titre = page ? 'font-display text-[34px] font-semibold leading-[1.05] tracking-[-0.03em]' : 'font-display text-[24px] font-semibold leading-tight tracking-[-0.02em]';
  const bouton = `flex w-full items-center justify-center rounded-[20px] ${k.bouton} font-extrabold transition-opacity disabled:opacity-35 ${plein ? 'h-[60px] text-[17px]' : 'h-14 text-[16px]'}`;
  const champ = `h-[60px] w-full rounded-[20px] ${k.carte} px-5 text-[18px] font-semibold outline outline-1 -outline-offset-1 ${k.trait} focus:outline-2 focus:-outline-offset-2 ${k.champFocus}`;
  const retour = (cible: Etape) => (
    <button type="button" onClick={() => { setEtape(cible); setCode(''); setErreur(null); }} aria-label="Retour au numéro"
      className={`-ml-2 flex h-11 w-11 items-center justify-center rounded-full ${k.texte}`}><Icon name="back" size={22} stroke={2} /></button>
  );
  const alerte = erreur && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[14.5px] font-semibold text-[#8a2a1c]">{erreur}</p>;

  return (
    <div className={plein ? 'flex flex-1 flex-col' : 'flex flex-col rounded-[26px] bg-card p-5 outline outline-1 -outline-offset-1 outline-line-soft'}>
      {entete && etape === 'numero' ? entete : <div className={`flex items-center ${page ? 'h-11' : ''}`}>{page && (etape === 'code' || etape === 'fondateur') && retour('numero')}</div>}

      {etape === 'numero' && (
        <form onSubmit={envoyer} className="flex flex-1 flex-col gap-6">
          {entete ? <h2 className={`-mb-3 pt-6 text-[15px] font-extrabold ${k.texte}`}>Votre numéro</h2> : <div className={`flex flex-col gap-3 ${page ? 'pt-6' : ''}`}>
            {!etapeCmd && <Sourire className={page ? `h-[44px] w-[64px] ${k.texte}` : `h-[30px] w-[44px] ${k.texte}`} />}
            {!etapeCmd && <h1 className={titre}>Votre numéro</h1>}
            <p className={`text-[16px] font-semibold leading-snug ${k.doux}`}>{sousTitre ?? (page ? 'Nous vous envoyons un code par SMS. Pas de mot de passe.' : etapeCmd ? 'Pour suivre votre colis et recevoir votre code de remise. Nous vous envoyons un code par SMS, sans mot de passe.' : 'Pour suivre votre colis et recevoir le code de remise. Un code par SMS, pas de mot de passe.')}</p>
          </div>}
          {echec && <p role="status" className="rounded-[18px] bg-blue-soft px-4 py-3 text-[14px] font-semibold text-blue-ink">Le passage depuis l’autre application a expiré. Entrez votre numéro : c’est le même compte.</p>}
          <label className={`flex h-[68px] items-center gap-3 rounded-[22px] ${k.carte} px-5 outline outline-2 -outline-offset-2 ${k.fort}`}>
            <span className={`flex shrink-0 items-center gap-2 border-r ${k.separ} pr-3 text-[18px] font-bold ${k.doux}`}><span aria-hidden="true">🇬🇳</span>+224</span>
            <span className="sr-only">Numéro de téléphone</span>
            <input value={tel} onChange={(e) => { setErreur(null); setTel(groupPhone(e.target.value)); }} inputMode="tel" autoComplete="tel-national" autoFocus={page}
              placeholder="6xx xx xx xx" style={{ outline: "none" }} className={`h-full min-w-0 flex-1 bg-transparent font-display text-[24px] font-semibold tracking-[0.02em] outline-none ${k.vide}`} />
          </label>
          {alerte}
          {entete ? (
            <>
              <div className="-mt-2 flex flex-col gap-3">
                <button type="submit" disabled={occupe || normalizeGnPhone(tel) === null} className={bouton}>{occupe ? 'Envoi du code…' : 'Recevoir mon code'}</button>
                {sousTitre && <p className={`text-[14px] font-semibold leading-relaxed ${k.doux}`}>{sousTitre}</p>}
              </div>
              <div className="mt-auto flex flex-col gap-3">
                {pied}
                <p className={`text-center text-[12.5px] font-medium ${k.doux}`}>En continuant, vous acceptez les conditions d’utilisation de Hailand.</p>
              </div>
            </>
          ) : (
            <div className={`flex flex-col gap-3 ${plein ? 'mt-auto' : ''}`}>
              <button type="submit" disabled={occupe || normalizeGnPhone(tel) === null} className={bouton}>{occupe ? 'Envoi du code…' : 'Recevoir mon code'}</button>
              {page && <p className={`text-center text-[12.5px] font-medium ${k.doux}`}>En continuant, vous acceptez les conditions d’utilisation de Hailand.</p>}
            </div>
          )}
        </form>
      )}

      {etape === 'code' && e164 && (
        <form onSubmit={(e) => { e.preventDefault(); void verifier(code); }} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-2' : ''}`}>
            {page && <Sourire className={`h-[44px] w-[64px] ${k.texte}`} />}
            <h1 className={titre}>Le code</h1>
            <p className={`text-[16px] font-semibold leading-snug ${k.doux}`}>Envoyé par SMS au <b className={`whitespace-nowrap font-extrabold ${k.texte}`}>{formatGnPhone(e164)}</b></p>
          </div>
          {/* Un seul champ (le clavier et le remplissage automatique d'Android le voient), dessiné en 6 cases. */}
          <label className="relative block">
            <span className="sr-only">Code à 6 chiffres</span>
            <input ref={codeRef} value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} disabled={occupe} style={{ outline: "none" }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(v); setErreur(null); if (v.length === 6) void verifier(v); }}
              className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0" />
            <span aria-hidden="true" className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }, (_, i) => {
                const actif = i === Math.min(code.length, 5);
                return (
                  <span key={i} className={`flex aspect-[4/5] items-center justify-center rounded-[16px] ${k.carte} font-display text-[28px] font-semibold outline -outline-offset-2 ${actif && focus ? `outline-2 ${k.focus}` : code[i] ? `outline-2 ${k.fort}` : `outline-1 ${k.trait}`}`}>
                    {code[i] ?? ''}
                  </span>
                );
              })}
            </span>
          </label>
          {occupe && <p role="status" className={`text-center text-[15px] font-semibold ${k.doux}`}>Vérification…</p>}
          {alerte}
          <div className="flex items-center justify-between gap-3 text-[15px] font-bold">
            {attente > 0
              ? <span className={k.doux}>Renvoyer dans {attente} s</span>
              : <button type="button" onClick={() => void envoyer()} disabled={occupe} className={`h-11 ${k.lien}`}>Renvoyer le code</button>}
            <button type="button" onClick={() => { setEtape('numero'); setCode(''); setErreur(null); }} className={`h-11 ${k.lien}`}>Changer de numéro</button>
          </div>
          <p className={`flex items-start gap-3 rounded-[18px] bg-amber-soft px-4 py-3.5 text-[14.5px] font-semibold leading-snug text-[#6b5317] ${plein ? 'mt-auto' : ''}`}>
            <Icon name="shield" size={20} stroke={2.2} className="mt-0.5 shrink-0" />
            <span><b className="font-extrabold">Ne donnez jamais ce code</b>, même à quelqu’un qui dit appeler de la part de Hailand.</span>
          </p>
        </form>
      )}

      {etape === 'nom' && (
        <form onSubmit={enregistrerNom} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-6' : ''}`}>
            {!etapeCmd && <Sourire className={page ? `h-[44px] w-[64px] ${k.texte}` : `h-[30px] w-[44px] ${k.texte}`} />}
            <h1 className={titre}>Bienvenue</h1>
            <p className={`text-[16px] font-semibold leading-snug ${k.doux}`}>{texteNom ?? 'Comment vous appelez-vous ? Le livreur saura qui demander. On ne vous le demandera plus.'}</p>
          </div>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">Prénom
              <input value={nom.prenom} onChange={(e) => { setErreur(null); setNom((n) => ({ ...n, prenom: e.target.value })); }} autoComplete="given-name" autoFocus className={champ} />
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">Nom
              <input value={nom.nom} onChange={(e) => setNom((n) => ({ ...n, nom: e.target.value }))} autoComplete="family-name" className={champ} />
            </label>
          </div>
          {alerte}
          <button type="submit" disabled={occupe || !nom.prenom.trim()} className={`${bouton} ${plein ? 'mt-auto' : ''}`}>{occupe ? 'Enregistrement…' : 'Continuer'}</button>
        </form>
      )}

      {etape === 'fondateur' && e164 && (
        <form onSubmit={entrerFondateur} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-6' : ''}`}>
            <span aria-hidden="true" className={`flex h-[64px] w-[64px] items-center justify-center rounded-full font-display text-[28px] font-semibold ${k.pastille}`}>{(prenomFondateur || 'H').charAt(0).toUpperCase()}</span>
            <span className={`w-fit rounded-full px-3 py-1 text-[12.5px] font-extrabold uppercase tracking-[0.06em] ${k.puce}`}>Fondateur · Hailand</span>
            <h1 className={titre}>{prenomFondateur ? `Bon retour, ${prenomFondateur}` : 'Bon retour'}</h1>
            <p className={`text-[16px] font-semibold leading-snug ${k.doux}`}>Content de vous revoir. Entrez votre code d’accès personnel.</p>
          </div>
          <label className={`flex h-[64px] items-center gap-3 rounded-[20px] ${k.carte} pl-5 pr-2 outline outline-2 -outline-offset-2 ${k.fort}`}>
            <span className="sr-only">Code d’accès</span>
            <input value={acces} onChange={(e) => { setErreur(null); setAcces(e.target.value); }} type={voir ? 'text' : 'password'} autoComplete="current-password" autoFocus
              style={{ outline: 'none' }} className="h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold" />
            <button type="button" onClick={() => setVoir((v) => !v)} className={`h-11 shrink-0 rounded-xl px-3 text-[14px] font-extrabold ${k.lien}`}>{voir ? 'Masquer' : 'Afficher'}</button>
          </label>
          {alerte}
          <div className={`flex flex-col gap-3 ${plein ? 'mt-auto' : ''}`}>
            <button type="submit" disabled={occupe || !acces} className={bouton}>{occupe ? 'Connexion…' : 'Entrer'}</button>
            <button type="button" onClick={() => { setEtape('numero'); setAcces(''); setErreur(null); }} className={`h-11 text-[15px] font-bold ${k.lien}`}>Changer de numéro</button>
          </div>
        </form>
      )}
    </div>
  );
}
