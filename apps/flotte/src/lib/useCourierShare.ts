'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_COURIER_SHARE_BPS } from '@hailandx/commerce';
import { browserClient } from './supabase';

/** Réglages lus par la Flotte (table `settings`, lisible par tout compte connecté). */
interface Reglages { shareBps: number; debut: string | null; fin: string | null }

const DEFAUT: Reglages = { shareBps: DEFAULT_COURIER_SHARE_BPS, debut: null, fin: null };
let cached: Reglages | null = null;
let pending: Promise<Reglages> | null = null;

function charger(): Promise<Reglages> {
  if (cached) return Promise.resolve(cached);
  if (pending) return pending;
  const sb = browserClient();
  if (!sb) return Promise.resolve(DEFAUT);
  pending = Promise.resolve(
    sb.from('settings').select('key,value').in('key', ['courier_share_bps', 'livraison_debut', 'livraison_fin']).then(({ data }) => {
      const m = new Map(((data as { key: string; value: unknown }[] | null) ?? []).map((r) => [r.key, String(r.value ?? '').replace(/"/g, '')]));
      const bps = Number(m.get('courier_share_bps'));
      cached = { shareBps: Number.isFinite(bps) && bps > 0 ? bps : DEFAULT_COURIER_SHARE_BPS, debut: m.get('livraison_debut') || null, fin: m.get('livraison_fin') || null };
      return cached;
    }),
  ).catch(() => DEFAUT);
  return pending;
}

function useReglages(): Reglages {
  const [r, setR] = useState<Reglages>(cached ?? DEFAUT);
  useEffect(() => {
    let alive = true;
    void charger().then((v) => { if (alive) setR(v); });
    return () => { alive = false; };
  }, []);
  return r;
}

/** Part du livreur (`courier_share_bps`) : le gain affiché est frais × part, pas le frais entier (`HAILANDX.md` §68). */
export function useCourierShare(): number {
  return useReglages().shareBps;
}

/** Heures du créneau de livraison (`livraison_debut`, `livraison_fin`, §64), ou null tant qu'elles ne sont pas lues. */
export function useCreneauHeures(): { debut: string; fin: string } | null {
  const { debut, fin } = useReglages();
  return debut && fin ? { debut, fin } : null;
}
