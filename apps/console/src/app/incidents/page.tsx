'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';

interface Row { id: string; incident_kind: string; incident_note: string | null; incident_photo: string | null; incident_at: string; cancel_reason: string | null; shops: { name: string } | null }
const KIND: Record<string, [string, string]> = {
  absent: ['Client absent', 'bg-sand'],
  refuse: ['Colis refusé', 'bg-amber-soft text-[#7a5500]'],
  abime: ['Colis abîmé', 'bg-[#fde8e4] text-[#a3321f]'],
};

/**
 * Incidents à la porte (HAILANDX.md §73) : colis rapportés à la boutique parce que le client était absent, l'a refusé, ou qu'il
 * était abîmé. Pour un colis abîmé, le client est remboursé en entier et le livreur n'a pas d'indemnité automatique : l'équipe
 * regarde la photo et décide (indemnité, responsabilité de la boutique).
 */
export default function IncidentsPage() {
  const { sb } = useConsole();
  const [list, setList] = useState<Row[] | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const { data, error } = await sb.from('parcels').select('id,incident_kind,incident_note,incident_photo,incident_at,cancel_reason,shops(name)').not('incident_kind', 'is', null).order('incident_at', { ascending: false }).limit(60);
    if (error) { setList([]); return; }
    const rows = (data as unknown as Row[] | null) ?? [];
    setList(rows);
    const urls: Record<string, string> = {};
    await Promise.all(rows.filter((r) => r.incident_photo).map(async (r) => {
      const s = await sb.storage.from('hx-preuves').createSignedUrl(r.incident_photo!, 600);
      if (s.data?.signedUrl) urls[r.id] = s.data.signedUrl;
    }));
    setPhotos(urls);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <PageHead title="Incidents de livraison" />
      <p className="text-[13.5px] font-semibold text-muted">Colis rapportés à la boutique par le livreur. Client absent ou refus : le déplacement du livreur est payé et retenu sur le remboursement (espèces : paiement à la livraison suspendu 30 jours). Colis abîmé : client remboursé en entier, à vous de décider pour le livreur et la boutique.</p>
      {list?.length === 0 && <p className="rounded-[22px] border border-line-soft bg-card px-5 py-5 text-[14px] font-semibold text-muted">Aucun incident pour l’instant.</p>}
      {list && list.length > 0 && (
        <Panel label="Incidents de livraison" className="overflow-hidden">
          <ul>
            {list.map((r, i) => { const [label, tone] = KIND[r.incident_kind] ?? [r.incident_kind, 'bg-sand']; return (
              <li key={r.id} className={`flex gap-3 px-[18px] py-3 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
                {photos[r.id] && <a href={photos[r.id]} target="_blank" rel="noopener noreferrer" className="shrink-0">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photos[r.id]} alt={`Photo : ${label}`} className="h-16 w-16 rounded-xl object-cover" /></a>}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13.5px] font-extrabold">{r.shops?.name ?? 'Boutique'}</span>
                    <span className="flex items-center gap-2 text-[12px] font-bold text-muted"><span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${tone}`}>{label}</span>{ago(r.incident_at)}</span>
                  </div>
                  <p className="text-[13px] font-semibold text-muted">{r.cancel_reason ?? r.incident_note}</p>
                </div>
              </li>
            ); })}
          </ul>
        </Panel>
      )}
    </>
  );
}
