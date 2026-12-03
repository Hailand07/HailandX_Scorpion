-- 2026-12-17 — HAILANDX.md §94 (décision 3 du fondateur, accord du 2026-12-03) : SMS « Nouvelle connexion » aux vendeurs, livreurs
-- et à l'équipe quand leur compte s'ouvre sur un téléphone jamais vu ; chaque connexion de l'équipe est inscrite au Journal.
-- Chaque téléphone a un identifiant tiré au hasard, gardé dans le navigateur (aucune donnée de l'appareil n'est lue).
-- Le tout premier téléphone d'un compte est enregistré sans SMS (sinon tous les comptes existants en recevraient un).
-- Ajouts seulement : une table, deux fonctions, une sorte de SMS ('connexion'). Aucune donnée existante modifiée.

create table if not exists public.appareils_connus (
  user_id uuid not null references auth.users(id) on delete cascade,
  appareil text not null check (appareil ~ '^[A-Za-z0-9_-]{16,64}$'),
  application text not null check (application in ('hailandx', 'vendeur', 'flotte', 'console', 'hailandmap', 'navigationx')),
  premiere_connexion timestamptz not null default now(),
  derniere_connexion timestamptz not null default now(),
  primary key (user_id, appareil)
);
comment on table public.appareils_connus is 'Téléphones déjà utilisés par un compte (identifiant tiré au hasard) : un téléphone nouveau déclenche le SMS « Nouvelle connexion » (vendeurs, livreurs, équipe) (§94)';
comment on column public.appareils_connus.appareil is 'Identifiant tiré au hasard et gardé dans le navigateur ; ne dit rien du téléphone';
comment on column public.appareils_connus.application is 'Application ouverte lors de la première connexion sur ce téléphone';
alter table public.appareils_connus enable row level security;
revoke all on public.appareils_connus from public, anon, authenticated;

alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in (
  'en_route', 'proche', 'vendeur', 'attente', 'commande', 'annule', 'plafond', 'versement', 'adresse', 'connexion',
  'alerte_confirmation', 'alerte_bloque', 'alerte_litige', 'alerte_abime', 'alerte_retrait', 'alerte_especes', 'alerte_passerelle', 'resume'));

-- Nom affiché de l'application dans le SMS.
create or replace function private.nom_application(p_app text) returns text language sql immutable as $$
  select case p_app when 'hailandx' then 'HailandX' when 'vendeur' then 'HailandX Vendeur' when 'flotte' then 'Flotte Hailand'
    when 'console' then 'Hailand Console' when 'hailandmap' then 'HailandMap' when 'navigationx' then 'NavigationX' else 'Hailand' end
$$;
revoke all on function private.nom_application(text) from public, anon, authenticated;

-- Appelée par l'application après la connexion (une fois par session). Renvoie true si ce téléphone est nouveau pour le compte.
create or replace function public.fn_connexion_appareil(p_appareil text, p_application text)
returns boolean language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  u uuid := auth.uid();
  v_nouveau boolean;
  v_autres integer;
  v_equipe boolean;
  v_vendeur boolean;
  v_livreur boolean;
  v_phone text;
  v_quand text;
begin
  if u is null then raise exception 'connexion requise' using errcode = '42501'; end if;
  if coalesce(p_appareil, '') !~ '^[A-Za-z0-9_-]{16,64}$' then raise exception 'appareil invalide'; end if;
  if coalesce(p_application, '') not in ('hailandx', 'vendeur', 'flotte', 'console', 'hailandmap', 'navigationx') then raise exception 'application inconnue'; end if;

  select count(*) into v_autres from public.appareils_connus where user_id = u and appareil <> p_appareil;
  insert into public.appareils_connus (user_id, appareil, application) values (u, p_appareil, p_application)
  on conflict (user_id, appareil) do update set derniere_connexion = now()
  returning (xmax = 0) into v_nouveau;

  v_equipe := exists (select 1 from public.agents a where a.id = u and a.active);
  -- Équipe : chaque connexion est inscrite au Journal (§94, phase 3).
  if v_equipe then
    perform private.journal('connexion', 'compte', u::text, jsonb_build_object('application', p_application, 'nouveau_telephone', v_nouveau and v_autres > 0));
  end if;

  -- SMS seulement pour un téléphone nouveau d'un compte qui en avait déjà un, et seulement vendeurs, livreurs, équipe.
  if v_nouveau and v_autres > 0 then
    v_vendeur := exists (select 1 from public.shop_members m where m.user_id = u);
    v_livreur := exists (select 1 from public.couriers c where c.user_id = u);
    if v_equipe or v_vendeur or v_livreur then
      select phone into v_phone from auth.users where id = u;
      v_quand := to_char(now() at time zone 'Africa/Conakry', 'DD/MM') || ' à ' || to_char(now() at time zone 'Africa/Conakry', 'HH24:MI');
      perform private.sms_direct('connexion', case when v_equipe then 'equipe' when v_vendeur then 'vendeur' else 'livreur' end, v_phone,
        'Hailand : nouvelle connexion à votre compte (' || private.nom_application(p_application) || ') depuis un autre téléphone, le ' || v_quand
          || '. Si ce n''est pas vous, contactez Hailand tout de suite.',
        'connexion:' || u || ':' || p_appareil);
    end if;
  end if;
  return v_nouveau and v_autres > 0;
end $$;
revoke all on function public.fn_connexion_appareil(text, text) from public, anon;
grant execute on function public.fn_connexion_appareil(text, text) to authenticated;
