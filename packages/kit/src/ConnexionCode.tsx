'use client';
import { useEffect, useRef, useState } from 'react';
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
 * `cadre = 'page'` : page /connexion ; `cadre = 'panier'` : le même parcours dans le panier, avant la première commande.
 * On ne dit jamais si un numéro est inscrit avant le code : personne ne peut deviner qui a un compte.
 */
type Etape = 'numero' | 'code' | 'nom';
const ATTENTE_S = 30; // Supabase : 30 s entre deux codes pour un numéro (réglage du fondateur).

/** Le sourire de l'accueil (même tracé que `Bienvenue`), en petit. */
export function Sourire({ className = 'h-[44px] w-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" className={className} aria-hidden="true">
      <path d="M14 30C40 104 180 104 206 30C174 90 46 90 14 30Z" fill="currentColor" stroke="currentColor" strokeWidth="10" strokeLinejoin="round" />
    </svg>
  );
}

export function ConnexionCode({ cadre = 'page', onConnecte }: {
  cadre?: 'page' | 'panier';
  /** Appelé une fois le client connecté et nommé (page : aller à la suite). */
  onConnecte?: () => void;
}) {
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
  const bouton = `flex w-full items-center justify-center rounded-[20px] bg-ink font-extrabold text-white transition-opacity disabled:opacity-35 ${page ? 'h-[60px] text-[17px]' : 'h-14 text-[16px]'}`;
  const champ = 'h-[60px] w-full rounded-[20px] bg-card px-5 text-[18px] font-semibold outline outline-1 -outline-offset-1 outline-line focus:outline-2 focus:-outline-offset-2 focus:outline-ink';
  const retour = (cible: Etape) => (
    <button type="button" onClick={() => { setEtape(cible); setCode(''); setErreur(null); }} aria-label="Retour au numéro"
      className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-ink"><Icon name="back" size={22} stroke={2} /></button>
  );
  const alerte = erreur && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[14.5px] font-semibold text-[#8a2a1c]">{erreur}</p>;

  return (
    <div className={page ? 'flex flex-1 flex-col' : 'flex flex-col rounded-[26px] bg-card p-5 outline outline-1 -outline-offset-1 outline-line-soft'}>
      <div className={`flex items-center ${page ? 'h-11' : ''}`}>{page && etape === 'code' && retour('numero')}</div>

      {etape === 'numero' && (
        <form onSubmit={envoyer} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-6' : ''}`}>
            <Sourire className={page ? 'h-[44px] w-[64px] text-ink' : 'h-[30px] w-[44px] text-ink'} />
            <h1 className={titre}>Votre numéro</h1>
            <p className="text-[16px] font-semibold leading-snug text-muted">{page ? 'Nous vous envoyons un code par SMS. Pas de mot de passe.' : 'Pour suivre votre colis et recevoir le code de remise. Un code par SMS, pas de mot de passe.'}</p>
          </div>
          {echec && <p role="status" className="rounded-[18px] bg-blue-soft px-4 py-3 text-[14px] font-semibold text-blue-ink">Le passage depuis l’autre application a expiré. Entrez votre numéro : c’est le même compte.</p>}
          <label className="flex h-[68px] items-center gap-3 rounded-[22px] bg-card px-5 outline outline-2 -outline-offset-2 outline-ink">
            <span className="flex shrink-0 items-center gap-2 border-r border-line pr-3 text-[18px] font-bold text-muted"><span aria-hidden="true">🇬🇳</span>+224</span>
            <span className="sr-only">Numéro de téléphone</span>
            <input value={tel} onChange={(e) => { setErreur(null); setTel(groupPhone(e.target.value)); }} inputMode="tel" autoComplete="tel-national" autoFocus={page}
              placeholder="6xx xx xx xx" style={{ outline: "none" }} className="h-full min-w-0 flex-1 bg-transparent font-display text-[24px] font-semibold tracking-[0.02em] outline-none placeholder:text-faint" />
          </label>
          {alerte}
          <div className={`flex flex-col gap-3 ${page ? 'mt-auto' : ''}`}>
            <button type="submit" disabled={occupe || normalizeGnPhone(tel) === null} className={bouton}>{occupe ? 'Envoi du code…' : 'Recevoir mon code'}</button>
            {page && <p className="text-center text-[12.5px] font-medium text-muted">En continuant, vous acceptez les conditions d’utilisation de Hailand.</p>}
          </div>
        </form>
      )}

      {etape === 'code' && e164 && (
        <form onSubmit={(e) => { e.preventDefault(); void verifier(code); }} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-2' : ''}`}>
            {page && <Sourire className="h-[44px] w-[64px] text-ink" />}
            <h1 className={titre}>Le code</h1>
            <p className="text-[16px] font-semibold leading-snug text-muted">Envoyé par SMS au <b className="whitespace-nowrap font-extrabold text-ink">{formatGnPhone(e164)}</b></p>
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
                  <span key={i} className={`flex aspect-[4/5] items-center justify-center rounded-[16px] bg-card font-display text-[28px] font-semibold outline -outline-offset-2 ${actif && focus ? 'outline-2 outline-blue' : code[i] ? 'outline-2 outline-ink' : 'outline-1 outline-line'}`}>
                    {code[i] ?? ''}
                  </span>
                );
              })}
            </span>
          </label>
          {occupe && <p role="status" className="text-center text-[15px] font-semibold text-muted">Vérification…</p>}
          {alerte}
          <div className="flex items-center justify-between gap-3 text-[15px] font-bold">
            {attente > 0
              ? <span className="text-muted">Renvoyer dans {attente} s</span>
              : <button type="button" onClick={() => void envoyer()} disabled={occupe} className="h-11 text-blue-ink">Renvoyer le code</button>}
            <button type="button" onClick={() => { setEtape('numero'); setCode(''); setErreur(null); }} className="h-11 text-blue-ink">Changer de numéro</button>
          </div>
          <p className={`flex items-start gap-3 rounded-[18px] bg-amber-soft px-4 py-3.5 text-[14.5px] font-semibold leading-snug text-[#6b5317] ${page ? 'mt-auto' : ''}`}>
            <Icon name="shield" size={20} stroke={2.2} className="mt-0.5 shrink-0" />
            <span><b className="font-extrabold">Ne donnez jamais ce code</b>, même à quelqu’un qui dit appeler de la part de Hailand.</span>
          </p>
        </form>
      )}

      {etape === 'nom' && (
        <form onSubmit={enregistrerNom} className="flex flex-1 flex-col gap-6">
          <div className={`flex flex-col gap-3 ${page ? 'pt-6' : ''}`}>
            <Sourire className={page ? 'h-[44px] w-[64px] text-ink' : 'h-[30px] w-[44px] text-ink'} />
            <h1 className={titre}>Bienvenue</h1>
            <p className="text-[16px] font-semibold leading-snug text-muted">Comment vous appelez-vous ? Le livreur saura qui demander. On ne vous le demandera plus.</p>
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
          <button type="submit" disabled={occupe || !nom.prenom.trim()} className={`${bouton} ${page ? 'mt-auto' : ''}`}>{occupe ? 'Enregistrement…' : 'Continuer'}</button>
        </form>
      )}
    </div>
  );
}
