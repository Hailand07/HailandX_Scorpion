'use client';
import { useState } from 'react';
import { btn, PageHead } from '@/components/ConsoleShell';
import { ClientFiche } from '@/components/ClientFiche';

/** Clients (HAILANDX.md §95) : retrouver un client par son numéro, voir son historique et régler son paiement à la livraison. */
export default function ClientsPage() {
  const [saisie, setSaisie] = useState('');
  const [cherche, setCherche] = useState<string | null>(null);
  return (
    <>
      <PageHead title="Clients" sub="Historique et paiement à la livraison" />
      <form onSubmit={(e) => { e.preventDefault(); const d = saisie.replace(/\D/g, ''); setCherche(d.length === 9 ? `224${d}` : d); }} className="flex max-w-[520px] gap-2">
        <input value={saisie} onChange={(e) => setSaisie(e.target.value)} inputMode="tel" placeholder="Numéro du client, ex. 622 12 34 56" aria-label="Numéro du client"
          className="h-11 min-w-0 flex-1 rounded-[14px] border border-line bg-card px-3.5 text-[14.5px] font-semibold outline-none focus:border-blue" />
        <button type="submit" disabled={saisie.replace(/\D/g, '').length < 9} className={btn.dark}>Chercher</button>
      </form>
      {cherche && <div className="max-w-[520px]"><ClientFiche key={cherche} phone={cherche} /></div>}
    </>
  );
}
