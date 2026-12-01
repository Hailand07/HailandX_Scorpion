'use client';
import { myAddresses } from '@/lib/addresses';
import { lireRetour, type Retour } from '@/lib/retour';
import { useEffect, useState } from 'react';
import Link from 'next/link';

import { browserClient, Icon, ListRow, RappelMotDePasse, Screen, unreadNotifications, useSession, signOutHailand } from '@hailandx/kit';
import { maskPhone } from '@hailandx/commerce';
import { Chargement } from '@hailandx/ui';

/**
 * « Mon espace » de l'acheteur (§86) : ses commandes, ses adresses, ses informations. Le client venu par un lien y arrive par le bouton
 * « Mon espace » de la fiche et de la boutique ; aucun lien vers l'accueil (parcours fermé, décision du 2026-10-30).
 */
export default function AccountPage() {
  const session = useSession();
  const [retour, setRetour] = useState<Retour | null>(null);
  useEffect(() => { setRetour(lireRetour()); }, []);
  const [counts, setCounts] = useState<{ addr: number; unread: number; encours: number } | null>(null);

  useEffect(() => {
    const sb = browserClient(); const uid = session?.user.id;
    if (!sb || !uid) return;
    Promise.all([
      myAddresses(sb, uid).then((l) => ({ count: l.filter((x) => !x.temporary_until).length })),
      unreadNotifications(sb, 'acheteur'),
      sb.from('orders').select('parcels(status)').eq('buyer_id', uid).order('created_at', { ascending: false }).limit(50)
        .then(({ data }) => ((data as { parcels: { status: string }[] }[] | null) ?? []).flatMap((o) => o.parcels).filter((p) => !['remis', 'annule', 'litige'].includes(p.status)).length),
    ]).then(([a, n, e]) => setCounts({ addr: a.count ?? 0, unread: n, encours: e }));
  }, [session]);

  if (session === undefined) return <Screen className="pt-6"><Chargement /></Screen>;

  if (session === null) {
    return (
      <Screen className="justify-center gap-6 px-6 pb-28">
        <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-ink text-lime"><Icon name="phone" size={30} stroke={1.8} /></span>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight">Votre numéro suffit</h1>
          <p className="text-[15px] font-semibold leading-relaxed text-muted">Un code par SMS, et vous retrouvez vos commandes et vos adresses. Pas de mot de passe.</p>
        </div>
        <Link href="/connexion?next=/compte" className="flex h-14 items-center justify-center rounded-[18px] bg-ink text-[16px] font-extrabold text-white">Me connecter</Link>
        <Link href="/aide" className="flex h-11 items-center self-center text-[13.5px] font-bold text-muted">Aide et contact</Link>
      </Screen>
    );
  }

  const meta = (session.user.user_metadata ?? {}) as { full_name?: string; first_name?: string };
  const prenom = (meta.first_name || meta.full_name || '').trim().split(/\s+/)[0];
  return (
    <Screen className="gap-[18px] pt-6">
      {/* §87 : le client venu par un lien revient où il était (la fiche ou la boutique d'où il a ouvert « Mon espace »), sans passer par l'accueil. */}
      {retour && (
        <Link href={retour.href} aria-label={`Retour : ${retour.titre}`} className="-ml-1 flex h-11 w-fit items-center gap-1.5 pr-3 text-[15px] font-extrabold text-blue-ink">
          <Icon name="back" size={20} stroke={2.2} />Retour
        </Link>
      )}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[28px] font-semibold tracking-tight">Mon espace</h1>
        <p className="text-[16px] font-semibold text-muted">{prenom ? `Bonjour ${prenom} · ` : ''}{maskPhone(session.user.phone)}</p>
      </div>

      {/* §86 : le client venu par un lien arrive ici par « Mon espace » (fiche, boutique). Trois grandes portes, rien d'autre. */}
      <nav aria-label="Mon espace" className="flex flex-col gap-2.5">
        <Porte href="/commandes" icon="box" titre="Mes commandes" detail={counts?.encours ? `${counts.encours} en cours` : 'Suivre un colis, voir un reçu'} accent={Boolean(counts?.encours)} />
        <Porte href="/compte/adresses" icon="pin" titre="Mes adresses" detail={counts ? (counts.addr ? `${counts.addr} adresse${counts.addr > 1 ? 's' : ''} · Hailand Code` : 'Pas encore d’adresse') : ' '} />
        <Porte href="/compte/informations" icon="user" titre="Mes informations" detail="Nom et numéro" />
      </nav>

      <RappelMotDePasse />

      <div className="overflow-hidden rounded-[20px] border border-line-soft bg-card">
        <ListRow href="/notifications" icon="bell" label="Notifications" value={counts?.unread ? <span className="rounded-full bg-blue-soft px-2 py-0.5 text-[12px] font-extrabold text-blue">{counts.unread} nouvelle{counts.unread > 1 ? 's' : ''}</span> : null} />
        <ListRow href="/compte/securite" icon="shield" label="Mot de passe et e-mail" />
        <ListRow href="/aide" icon="help" label="Aide et contact" last />
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button type="button" onClick={async () => { await signOutHailand(browserClient()); window.location.replace('/connexion?next=/compte'); }} className="h-[52px] w-full rounded-2xl border border-line bg-card text-[15px] font-extrabold">Se déconnecter</button>
        <Link href="/compte/supprimer" className="flex h-11 items-center text-[13px] font-bold text-[#a3321f]">Supprimer mon compte</Link>
      </div>
    </Screen>
  );
}

/** Une grande porte de « Mon espace » : icône, titre en gros, une ligne d'explication. */
function Porte({ href, icon, titre, detail, accent }: { href: string; icon: 'box' | 'pin' | 'user'; titre: string; detail: string; accent?: boolean }) {
  return (
    <Link href={href} className="flex min-h-[84px] items-center gap-4 rounded-[24px] border border-line-soft bg-card px-4 py-3.5">
      <span aria-hidden="true" className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] ${accent ? 'bg-blue text-white' : 'bg-blue-soft text-blue'}`}><Icon name={icon} size={26} stroke={2} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-display text-[20px] font-semibold leading-tight">{titre}</span>
        <span className={`truncate text-[15px] font-semibold ${accent ? 'text-blue-ink' : 'text-muted'}`}>{detail}</span>
      </span>
      <Icon name="chevron" size={18} stroke={2.2} className="text-faint" />
    </Link>
  );
}
