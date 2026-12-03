'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { browserClient, sessionPrete } from './supabase';
import { CodeSecret } from './CodeSecret';
import type { Tone } from './tons';

/**
 * Verrou au code secret de Vendeur et Flotte (HAILANDX.md §94, phase 2, décisions du fondateur) :
 * - pas encore de code : « Choisissez votre code secret », puis « Confirmez » ;
 * - à l'ouverture après 15 minutes sans utiliser l'application, et sur un nouveau téléphone : « Bonjour Mamadou, entrez votre code
 *   secret » ; 5 erreurs = 15 minutes de blocage ; « Code secret oublié ? » = déconnexion, code SMS, puis nouveau code ;
 * - avant chaque action d'argent : `confirmerCodeSecret(...)` ouvre une feuille avec le pavé (la base refuse l'action sans code
 *   validé depuis moins de 10 minutes).
 * Les fondateurs (code d'accès) ne sont jamais verrouillés. Si la base ne connaît pas encore le code secret (migration pas
 * appliquée), rien n'est bloqué.
 */
const VU_KEY = 'hx.code-secret.vu';
const OUBLI_KEY = 'hx.code-secret.oubli';
const INACTIF_MS = 15 * 60_000;

type Etat = { defini: boolean; bloque_jusqu: string | null; valide: boolean; peut_changer: boolean };
type Ecran = 'attente' | 'libre' | 'choisir' | 'confirmer' | 'ouvrir';
type Demande = { titre: string; detail?: string; resoudre: (ok: boolean) => void };

const lireVu = () => { try { return Number(localStorage.getItem(VU_KEY) ?? NaN); } catch { return NaN; } };
const marquerVu = () => { try { localStorage.setItem(VU_KEY, String(Date.now())); } catch { /* stockage refusé */ } };
const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

// Demandes de confirmation (actions d'argent) : un seul verrou par page les reçoit.
let demander: ((d: Omit<Demande, 'resoudre'>) => Promise<boolean>) | null = null;

/** Avant une action d'argent : demande le code secret. Renvoie false si la personne annule. */
export function confirmerCodeSecret(d: { titre: string; detail?: string }): Promise<boolean> {
  return demander ? demander(d) : Promise.resolve(true);
}

export function VerrouCodeSecret({ tone = 'clair', children }: { tone?: Tone; children: ReactNode }) {
  const [ecran, setEcran] = useState<Ecran>('attente');
  const [actif, setActif] = useState(false); // false : fondateur, visiteur ou base pas prête → jamais de code
  const [prenom, setPrenom] = useState('');
  const [premier, setPremier] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const [bloque, setBloque] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [demande, setDemande] = useState<Demande | null>(null);
  const actifRef = useRef(false);
  const nuit = tone === 'nuit';

  const evaluer = useCallback(async () => {
    const sb = browserClient(); if (!sb) return setEcran('libre');
    await sessionPrete();
    const { data: s } = await sb.auth.getSession();
    const u = s.session?.user;
    if (!u || u.is_anonymous) { actifRef.current = false; setActif(false); return setEcran('libre'); }
    const meta = (u.user_metadata ?? {}) as { first_name?: string; full_name?: string };
    setPrenom((meta.first_name || meta.full_name || '').trim().split(/\s+/)[0] ?? '');
    const [{ data: admin }, { data: e, error }] = await Promise.all([sb.rpc('is_admin'), sb.rpc('fn_code_secret_etat')]);
    if (admin === true || error || !e) { actifRef.current = false; setActif(false); return setEcran('libre'); }
    actifRef.current = true; setActif(true);
    const etat = e as Etat;
    let oubli = false; try { oubli = sessionStorage.getItem(OUBLI_KEY) === '1'; } catch { /* rien */ }
    if (!etat.defini || (oubli && etat.peut_changer)) { setPremier(null); return setEcran('choisir'); }
    setBloque(etat.bloque_jusqu ? `Trop d’essais. Réessayez à ${heure(etat.bloque_jusqu)}, ou touchez « Code secret oublié » : un code SMS vous sera envoyé.` : null);
    const vu = lireVu();
    if (!Number.isFinite(vu) || Date.now() - vu > INACTIF_MS) return setEcran('ouvrir');
    marquerVu(); setEcran('libre');
  }, []);

  useEffect(() => {
    void evaluer();
    const sb = browserClient();
    const { data } = sb?.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') void evaluer(); }) ?? { data: null };
    return () => data?.subscription.unsubscribe();
  }, [evaluer]);

  // Activité : tant que l'application sert, l'heure « vue » avance ; au retour après 15 minutes, on reverrouille.
  useEffect(() => {
    if (!actif) return;
    let dernier = 0;
    const bouge = () => { const n = Date.now(); if (n - dernier > 30_000) { dernier = n; if (ecran === 'libre') marquerVu(); } };
    const retour = () => {
      if (document.visibilityState !== 'visible') { if (ecran === 'libre') marquerVu(); return; }
      const vu = lireVu();
      if (ecran === 'libre' && (!Number.isFinite(vu) || Date.now() - vu > INACTIF_MS)) setEcran('ouvrir');
    };
    window.addEventListener('pointerdown', bouge, { passive: true });
    document.addEventListener('visibilitychange', retour);
    return () => { window.removeEventListener('pointerdown', bouge); document.removeEventListener('visibilitychange', retour); };
  }, [actif, ecran]);

  // Confirmation avant une action d'argent.
  useEffect(() => {
    demander = (d) => (actifRef.current ? new Promise<boolean>((resoudre) => { setErreur(null); setDemande({ ...d, resoudre }); }) : Promise.resolve(true));
    return () => { demander = null; };
  }, []);

  async function verifier(code: string, fin: () => void) {
    const sb = browserClient(); if (!sb) return;
    setOccupe(true); setErreur(null);
    const { data, error } = await sb.rpc('fn_code_secret_verifier', { p_code: code });
    setOccupe(false); setEssai((n) => n + 1);
    const r = data as { ok: boolean; restants: number; bloque_jusqu: string | null } | null;
    if (error || !r) return setErreur('Vérification impossible. Réessayez.');
    if (r.ok) { setBloque(null); marquerVu(); return fin(); }
    if (r.bloque_jusqu) return setBloque(`Trop d’essais. Réessayez à ${heure(r.bloque_jusqu)}, ou touchez « Code secret oublié » : un code SMS vous sera envoyé.`);
    setErreur(`Code incorrect. Encore ${r.restants} essai${r.restants > 1 ? 's' : ''}.`);
  }

  async function definir(code: string) {
    const sb = browserClient(); if (!sb) return;
    setOccupe(true);
    const { error } = await sb.rpc('fn_code_secret_definir', { p_code: code });
    setOccupe(false); setEssai((n) => n + 1);
    if (error) { setPremier(null); setEcran('choisir'); return setErreur(/TROP_SIMPLE/.test(error.message) ? 'Trop facile à deviner (1234, 0000…). Choisissez-en un autre.' : 'Le code n’a pas pu être enregistré. Recommencez.'); }
    try { sessionStorage.removeItem(OUBLI_KEY); } catch { /* rien */ }
    marquerVu(); setErreur(null); setEcran('libre');
  }

  async function oublie() {
    try { sessionStorage.setItem(OUBLI_KEY, '1'); localStorage.removeItem(VU_KEY); } catch { /* rien */ }
    const sb = browserClient();
    await sb?.auth.signOut({ scope: 'local' }).catch(() => undefined);
    location.assign(`/connexion?next=${encodeURIComponent(location.pathname)}`);
  }

  const fond = `fixed inset-0 z-[900] mx-auto flex max-w-md flex-col px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] ${nuit ? 'bg-night text-night-text' : 'bg-bg text-ink'}`;
  const lien = `h-11 text-[15px] font-bold ${nuit ? 'text-lime' : 'text-blue-ink'}`;
  const lienOubli = <button type="button" onClick={() => void oublie()} className={lien}>Code secret oublié ?</button>;

  return (
    <>
      {/* L'application reste montée derrière le verrou (rien n'est perdu) ; elle n'apparaît qu'une fois libre. */}
      <div aria-hidden={ecran !== 'libre'} className={ecran === 'libre' ? '' : 'invisible'}>{children}</div>
      {ecran === 'choisir' && (
        <div className={fond}><CodeSecret key={`c${essai}`} tone={tone} titre="Choisissez votre code secret" erreur={erreur} occupe={occupe}
          sousTitre="4 chiffres, que vous seul connaissez. Il protège votre argent : retraits, versements, espèces."
          onComplet={(c) => { setErreur(null); setPremier(c); setEcran('confirmer'); }} /></div>
      )}
      {ecran === 'confirmer' && (
        <div className={fond}><CodeSecret key={`f${essai}`} tone={tone} titre="Confirmez votre code secret" sousTitre="Tapez-le une deuxième fois." occupe={occupe}
          onComplet={(c) => { if (c === premier) void definir(c); else { setEssai((n) => n + 1); setPremier(null); setEcran('choisir'); setErreur('Les deux codes ne sont pas pareils. Recommencez.'); } }} /></div>
      )}
      {ecran === 'ouvrir' && (
        <div className={fond}><CodeSecret key={`o${essai}`} tone={tone} initiale={prenom || undefined} titre={prenom ? `Bonjour ${prenom}` : 'Bonjour'} sousTitre="Entrez votre code secret"
          erreur={erreur} bloque={bloque} occupe={occupe} bas={lienOubli} onComplet={(c) => void verifier(c, () => setEcran('libre'))} /></div>
      )}
      {demande && ecran === 'libre' && (
        <div className="fixed inset-0 z-[950] flex flex-col justify-end bg-black/45" onClick={() => { demande.resoudre(false); setDemande(null); }}>
          <div onClick={(e) => e.stopPropagation()} className={`mx-auto flex h-[88dvh] w-full max-w-md flex-col rounded-t-[30px] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 ${nuit ? 'bg-night text-night-text' : 'bg-bg text-ink'}`}>
            <span className={`mx-auto h-1.5 w-10 rounded-full ${nuit ? 'bg-night-line' : 'bg-line'}`} />
            <CodeSecret key={`d${essai}`} tone={tone} titre={demande.titre} sousTitre={<>{demande.detail}{demande.detail && <br />}Entrez votre code secret pour confirmer.</>}
              erreur={erreur} bloque={bloque} occupe={occupe}
              bas={<button type="button" onClick={() => { demande.resoudre(false); setDemande(null); }} className={`h-11 text-[15px] font-bold ${nuit ? 'text-night-muted' : 'text-muted'}`}>Annuler</button>}
              onComplet={(c) => void verifier(c, () => { demande.resoudre(true); setDemande(null); })} />
          </div>
        </div>
      )}
    </>
  );
}
