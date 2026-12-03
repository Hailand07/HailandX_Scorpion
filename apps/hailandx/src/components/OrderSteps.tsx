'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@hailandx/kit';

/**
 * Étapes d'une commande (§88 ; §96, demande du fondateur : on ne mélange jamais deux grandes étapes). Client déjà connu : Panier,
 * Livraison, Paiement. Nouveau client (pas encore de compte sur ce téléphone) : Panier, **Votre numéro**, Livraison, Paiement — l'étape
 * du numéro n'apparaît que pour lui, et seulement le temps de cette commande (marque dans l'onglet).
 */
export type Etape = 'panier' | 'numero' | 'livraison' | 'paiement';
const NOMS: Record<Etape, string> = { panier: 'Panier', numero: 'Votre numéro', livraison: 'Livraison', paiement: 'Paiement' };
const MARQUE = 'hx-etape-numero';

/** Cette commande passe-t-elle par l'étape « Votre numéro » ? (nouveau client) */
export const avecEtapeNumero = (): boolean => { try { return sessionStorage.getItem(MARQUE) === '1'; } catch { return false; } };
export const marquerEtapeNumero = (oui: boolean) => { try { if (oui) sessionStorage.setItem(MARQUE, '1'); else sessionStorage.removeItem(MARQUE); } catch { /* stockage refusé */ } };

/**
 * En-tête d'une étape de commande (§78) : retour, « Étape 2 sur 4 » lisible, le nom de l'étape en très gros, et une barre épaisse
 * par étape. Compris d'un coup d'œil, même sans savoir bien lire.
 */
export function OrderSteps({ etape, back, backLabel, avecNumero = false }: { etape: Etape; back: string; backLabel: string; /** Panier d'un nouveau client : l'étape du numéro suivra. */ avecNumero?: boolean }) {
  const [numero, setNumero] = useState(etape === 'numero' || avecNumero);
  useEffect(() => { setNumero(etape === 'numero' || avecNumero || avecEtapeNumero()); }, [etape, avecNumero]);
  const etapes: Etape[] = numero ? ['panier', 'numero', 'livraison', 'paiement'] : ['panier', 'livraison', 'paiement'];
  const current = etapes.indexOf(etape) + 1;
  return (
    <header className="sticky top-0 z-20 flex flex-col gap-3 bg-bg/95 px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex items-center gap-2">
        <Link href={back} aria-label={backLabel} className="-ml-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card shadow-[0_1px_4px_rgba(18,20,28,0.08)]"><Icon name="back" size={22} stroke={2.4} /></Link>
        <span className="ml-1 text-[15px] font-extrabold text-muted">Étape {current} sur {etapes.length}</span>
      </div>
      <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight">{NOMS[etape]}</h1>
      <ol aria-label="Étapes de la commande" className={`grid gap-2 ${numero ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {etapes.map((s, i) => <li key={s} aria-current={i + 1 === current ? 'step' : undefined} className={`h-2.5 rounded-full ${i + 1 <= current ? 'bg-blue' : 'bg-line'}`}><span className="sr-only">{i + 1}. {NOMS[s]}</span></li>)}
      </ol>
    </header>
  );
}
