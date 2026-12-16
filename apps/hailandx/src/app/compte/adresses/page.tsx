'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BackHeader, Icon, Screen, useSession } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';
import { AdresseCarte, AdresseLigne } from '@/components/AdresseCarte';
import { NiveauAdresse } from '@/components/NiveauAdresse';
import { garderActuelle, lireActuelle, ordonner, useMesAdresses } from '@/lib/mesAdresses';

/**
 * « Mes adresses » (§85, refaite au §89 à la demande du fondateur : « toutes les cartes alignées, on se perd vite ») :
 * - en haut, seule en grand, l'**adresse de livraison actuelle** (vue du ciel et façade à faire défiler, quartier, Hailand Code) ;
 * - dessous, les **autres adresses**, repliées en petites cartes ; dépliée, une autre adresse montre la même carte complète,
 *   marquée « Autre adresse », avec « Utiliser pour la livraison » (elle passe alors en haut).
 * §120 : sous chaque adresse ouverte, son niveau (Point GPS → Bâtiment trouvé → Certifiée) et la photo de la façade (ajouter,
 *   remplacer, ou signaler celle du livreur). Une nouvelle adresse s'ajoute à la commande : « Livrer à un autre endroit », le livreur appelle, puis relève la porte.
 */
export default function MesAdressesPage() {
  const session = useSession();
  const list = useMesAdresses();
  const [actuelle, setActuelle] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);
  useEffect(() => { setActuelle(lireActuelle()); }, []);

  const rangees = list ? ordonner(list, actuelle) : null;
  const [premiere, ...autres] = rangees ?? [];
  const choisir = (id: string) => { garderActuelle(id); setActuelle(id); setOuverte(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <Screen className="gap-4 pt-4">
      <BackHeader href="/compte" title="Mes adresses" label="Retour à mon espace" />
      {session === null ? (
        <section className="flex flex-col gap-4 rounded-[26px] bg-card px-6 py-7">
          <p className="text-[17px] font-semibold leading-snug">Entrez votre numéro pour voir vos adresses. Un code arrive par SMS.</p>
          <Link href="/connexion?next=/compte/adresses" className="flex h-14 items-center justify-center rounded-[18px] bg-ink text-[16px] font-extrabold text-white">Me connecter</Link>
        </section>
      ) : rangees === null ? <Chargement />
        : !premiere ? (
          <section className="flex flex-col items-center gap-3 rounded-[26px] bg-card px-6 py-8 text-center">
            <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-soft text-blue"><Icon name="pin" size={30} stroke={2.2} /></span>
            <h2 className="font-display text-[22px] font-semibold">Pas encore d’adresse</h2>
            <p className="text-[16px] font-semibold leading-snug text-muted">À votre prochaine commande, le livreur vous appelle pour trouver votre porte, puis l’enregistre ici.</p>
          </section>
        ) : (
          <>
            <AdresseCarte a={premiere} etiquette={<Etiquette actuelle />}><NiveauAdresse a={premiere} /></AdresseCarte>

            {autres.length > 0 && (
              <section aria-labelledby="autres" className="flex flex-col gap-2.5 pt-2">
                <h2 id="autres" className="px-1 text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted">Autres adresses · {autres.length}</h2>
                {autres.map((a) => ouverte === a.id ? (
                  <AdresseCarte key={a.id} a={a} actuelle={false} etiquette={
                    <div className="flex items-center justify-between gap-2">
                      <Etiquette />
                      <button type="button" onClick={() => setOuverte(null)} className="h-9 px-1 text-[14px] font-bold text-muted">Replier</button>
                    </div>
                  }>
                    <NiveauAdresse a={a} />
                    <button type="button" onClick={() => choisir(a.id)} className="flex h-[52px] items-center justify-center rounded-[16px] bg-blue text-[16px] font-extrabold text-white">Utiliser pour la livraison</button>
                  </AdresseCarte>
                ) : (
                  <AdresseLigne key={a.id} a={a} onClick={() => setOuverte(a.id)} />
                ))}
              </section>
            )}
          </>
        )}
    </Screen>
  );
}

/** Dit clairement si la carte est l'adresse de livraison actuelle ou une autre adresse. */
function Etiquette({ actuelle = false }: { actuelle?: boolean }) {
  return actuelle
    ? <span className="flex w-fit items-center gap-1.5 rounded-full bg-blue px-3 py-1 text-[13px] font-extrabold text-white"><Icon name="truck" size={15} stroke={2.2} />Adresse de livraison actuelle</span>
    : <span className="w-fit rounded-full bg-bg px-3 py-1 text-[13px] font-extrabold text-muted">Autre adresse</span>;
}
