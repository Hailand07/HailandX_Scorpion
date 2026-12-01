'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BackHeader, browserClient, Icon, Screen, useSession } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

interface Adresse {
  id: string; label: string | null; landmark: string | null; floor: string | null; door: string | null; hailand_code: string | null;
  quartier: string | null; commune: string | null; level: number | null; lat: number; lng: number;
  facade_photo: string | null; relevee: boolean; temporary_until: string | null; created_at: string;
}

/** Vue du ciel de l'adresse (image fixe Mapbox, satellite), avec un repère sur la porte. */
const vueDuCiel = (a: Adresse) =>
  TOKEN ? `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/pin-l+3346f0(${a.lng},${a.lat})/${a.lng},${a.lat},18.2,0/600x400@2x?access_token=${TOKEN}&attribution=false&logo=false` : null;

/**
 * « Mes adresses » (§85, lot 4) : chaque adresse du compte en grand — son nom, son quartier, son Hailand Code, la photo de la façade
 * prise par le livreur et la vue du ciel. Depuis §82, le client n'ajoute plus d'adresse sur une carte : à la commande, il choisit
 * « Un autre endroit », le livreur l'appelle pour les indications, puis enregistre la porte ; l'adresse apparaît ici une fois vérifiée.
 */
export default function MesAdressesPage() {
  const session = useSession();
  const sb = browserClient();
  const [list, setList] = useState<Adresse[] | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!sb || !session) return;
    void sb.rpc('fn_mes_adresses').then(async ({ data }) => {
      const l = (data as Adresse[] | null) ?? [];
      setList(l);
      const ph: Record<string, string> = {};
      await Promise.all(l.filter((a) => a.facade_photo).map(async (a) => {
        const r = await sb.storage.from('hx-preuves').createSignedUrl(a.facade_photo!, 3600);
        if (r.data?.signedUrl) ph[a.id] = r.data.signedUrl;
      }));
      setPhotos(ph);
    });
  }, [sb, session]);

  return (
    <Screen className="gap-4 pt-4">
      <BackHeader href="/compte" title="Mes adresses" label="Retour à mon espace" />
      {session === null ? (
        <section className="flex flex-col gap-4 rounded-[26px] bg-card px-6 py-7">
          <p className="text-[17px] font-semibold leading-snug">Entrez votre numéro pour voir vos adresses. Un code arrive par SMS.</p>
          <Link href="/connexion?next=/compte/adresses" className="flex h-14 items-center justify-center rounded-[18px] bg-ink text-[16px] font-extrabold text-white">Me connecter</Link>
        </section>
      )
        : list === null ? <Chargement />
        : list.length === 0 ? (
          <section className="flex flex-col items-center gap-3 rounded-[26px] bg-card px-6 py-8 text-center">
            <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-soft text-blue"><Icon name="pin" size={30} stroke={2.2} /></span>
            <h2 className="font-display text-[22px] font-semibold">Pas encore d’adresse</h2>
            <p className="text-[16px] font-semibold leading-snug text-muted">À votre prochaine commande, le livreur vous appelle pour vous trouver, puis enregistre votre porte. Elle apparaîtra ici.</p>
          </section>
        ) : (
          <>
            {list.map((a) => <Carte key={a.id} a={a} photo={photos[a.id] ?? null} />)}
            <p className="rounded-[20px] bg-card px-4 py-3.5 text-[15px] font-semibold leading-snug text-muted">
              <span className="font-extrabold text-ink">Une nouvelle adresse ?</span> À la commande, choisissez « Un autre endroit » : le livreur vous appelle, puis l’enregistre.
            </p>
          </>
        )}
    </Screen>
  );
}

function Carte({ a, photo }: { a: Adresse; photo: string | null }) {
  const ciel = vueDuCiel(a);
  const lieu = [a.quartier, a.commune].filter(Boolean).join(' · ');
  const precision = [a.floor && `Étage ${a.floor}`, a.door && `Porte ${a.door}`, a.landmark].filter(Boolean).join(' · ');
  return (
    <article className="flex flex-col overflow-hidden rounded-[26px] bg-card">
      {(photo || ciel) && (
        <div className={`grid gap-0.5 bg-line-soft ${photo && ciel ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {/* eslint-disable @next/next/no-img-element */}
          {photo && <figure className="relative"><img src={photo} alt="Façade, photographiée par le livreur" className="aspect-[4/3] w-full object-cover" /><figcaption className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-extrabold text-white">Façade</figcaption></figure>}
          {ciel && <figure className="relative"><img src={ciel} alt="Vue du ciel de l’adresse" className={`${photo ? 'aspect-[4/3]' : 'aspect-[16/9]'} w-full object-cover`} /><figcaption className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-extrabold text-white">Vue du ciel</figcaption></figure>}
          {/* eslint-enable @next/next/no-img-element */}
        </div>
      )}
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate font-display text-[24px] font-semibold leading-tight">{a.label || 'Mon adresse'}</h2>
            <span className="text-[16px] font-semibold text-muted">{lieu || 'Quartier en cours d’identification'}</span>
          </div>
          {a.level === 3
            ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-ok-soft px-3 py-1.5 text-[13px] font-extrabold text-ok"><Icon name="check" size={14} stroke={3} />Certifiée</span>
            : a.relevee ? <span className="shrink-0 rounded-full bg-blue-soft px-3 py-1.5 text-[13px] font-extrabold text-blue-ink">Relevée</span> : null}
        </div>
        {a.hailand_code && (
          <div className="flex flex-col gap-0.5 rounded-[18px] bg-ink px-4 py-3 text-white">
            <span className="text-[13px] font-bold text-white/70">Hailand Code</span>
            <span className="font-display text-[19px] font-semibold tracking-[0.04em] text-lime">{a.hailand_code}</span>
          </div>
        )}
        {precision && <p className="text-[15px] font-semibold leading-snug">{precision}</p>}
        <p className="flex items-center gap-2 text-[15px] font-bold text-ok"><Icon name="truck" size={18} stroke={2.2} />Le livreur vient directement à cette porte.</p>
      </div>
    </article>
  );
}
