'use client';
import { NiveauAdresse as Niveau } from '@hailandx/kit';
import { relireAdresses, type AdresseVue } from '@/lib/mesAdresses';

/** Niveau et façade d'une adresse du client (§120) ; le composant est partagé avec HailandX Vendeur (§122). */
export function NiveauAdresse({ a }: { a: AdresseVue }) {
  return <Niveau a={a} onChange={relireAdresses} pour="client" />;
}
