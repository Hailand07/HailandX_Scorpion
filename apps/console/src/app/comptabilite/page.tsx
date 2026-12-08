'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Ancienne adresse de la Comptabilité (avant la refonte §105.4) : renvoie vers Argent → Comptes. */
export default function AncienneComptabilite() {
  const router = useRouter();
  useEffect(() => { router.replace('/argent/comptes'); }, [router]);
  return null;
}
