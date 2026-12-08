'use client';
import { useEffect } from 'react';
import { haversine } from './nav';
import type { Fix } from './useGeo';

/**
 * Trajets des livreurs (lot T1, `HAILANDX.md` §104.6) : pendant le service, Flotte garde des points de position et les envoie par
 * paquets (`fn_trajet_points`). Ils servent à la Console (historique des trajets, carte) et au dernier kilomètre (DK1).
 * Économie de données : un point toutes les 4 s au plus en mission (8 m parcourus ou 30 s), toutes les 15 s au plus hors mission
 * (25 m ou 2 min) ; envoi groupé toutes les 30 s ; quelques kilo-octets par livraison. Hors ligne, les points attendent sur le téléphone.
 */
export type Phase = 'libre' | 'vers_retrait' | 'vers_client';
export interface PointTrajet { at: string; lat: number; lng: number; acc: number; v: number | null; cap: number | null; phase: Phase; colis: string | null }
interface Dernier { at: number; lat: number; lng: number; phase: Phase; colis: string | null }

/** Précision au-delà de laquelle un point n'est pas gardé (mètres). */
export const PRECISION_MAX_M = 50;
const CLE = 'hx.trajet.file';
const MAX_FILE = 3000;
const PAQUET = 300;

/** Faut-il garder ce point ? */
export function garder(dernier: Dernier | null, fix: Pick<Fix, 'lat' | 'lng' | 'accuracy' | 'at'>, phase: Phase, colis: string | null): boolean {
  if (fix.accuracy > PRECISION_MAX_M) return false;
  if (!dernier || dernier.phase !== phase || dernier.colis !== colis) return true;
  const dt = fix.at - dernier.at;
  const d = haversine([dernier.lng, dernier.lat], [fix.lng, fix.lat]);
  return phase === 'libre' ? dt >= 15_000 && (d >= 25 || dt >= 120_000) : dt >= 4_000 && (d >= 8 || dt >= 30_000);
}

// File commune à tout Flotte (accueil et mission) : un seul « dernier point », une seule file sur le téléphone.
let dernier: Dernier | null = null;
let file: PointTrajet[] | null = null;
let envoiEnCours: Promise<void> | null = null;

function lire(): PointTrajet[] {
  if (file) return file;
  try { file = JSON.parse(localStorage.getItem(CLE) ?? '[]') as PointTrajet[]; } catch { file = []; }
  return file;
}
function ecrire() { try { localStorage.setItem(CLE, JSON.stringify(file ?? [])); } catch { /* stockage plein ou bloqué : la file reste en mémoire */ } }

/** Ajoute un point s'il doit être gardé. */
export function noterPoint(fix: Fix, phase: Phase, colis: string | null) {
  if (!garder(dernier, fix, phase, colis)) return;
  dernier = { at: fix.at, lat: fix.lat, lng: fix.lng, phase, colis };
  const f = lire();
  f.push({ at: new Date(fix.at).toISOString(), lat: fix.lat, lng: fix.lng, acc: Math.round(fix.accuracy), v: fix.speed, cap: fix.heading === null ? null : Math.round(fix.heading), phase, colis });
  if (f.length > MAX_FILE) f.splice(0, f.length - MAX_FILE);
  ecrire();
}

type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }> };
/** Envoie les points en attente (par paquets de 300). Une erreur laisse les points dans la file : ils repartiront au prochain envoi. */
export function envoyerTrajet(sb: Rpc | null): Promise<void> {
  if (!sb) return Promise.resolve();
  if (envoiEnCours) return envoiEnCours;
  envoiEnCours = (async () => {
    try {
      while (lire().length) {
        const paquet = lire().slice(0, PAQUET);
        const { error } = await sb.rpc('fn_trajet_points', { p_points: paquet });
        if (error) return;
        file = lire().slice(paquet.length);
        ecrire();
      }
    } finally { envoiEnCours = null; }
  })();
  return envoiEnCours;
}

/** Enregistre le trajet tant que `actif` (livreur en service) ; envoi toutes les 30 s, au retour du réseau et quand l'écran se cache. */
export function useTrajet(sb: Rpc | null, fix: Fix | null, actif: boolean, phase: Phase, colis: string | null) {
  useEffect(() => { if (actif && fix) noterPoint(fix, phase, colis); }, [actif, fix, phase, colis]);
  useEffect(() => {
    if (!actif || !sb) return;
    const go = () => void envoyerTrajet(sb);
    const cache = () => { if (document.visibilityState === 'hidden') go(); };
    const t = setInterval(go, 30_000);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', cache);
    return () => { clearInterval(t); window.removeEventListener('online', go); document.removeEventListener('visibilitychange', cache); go(); };
  }, [actif, sb]);
}
