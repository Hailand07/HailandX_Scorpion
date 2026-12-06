-- 2026-12-19 — HAILANDX.md §103.17, lot L1 de la refonte de Flotte (FLOTTE_SPECIFICATIONS.md §8.1) : UNE SEULE MISSION ACTIVE
-- par livreur (décision du fondateur du 2026-12-06, accord pour cette migration). Un livreur qui a un colis accepté ou en route,
-- ou un retour de produit pris (accepte / en_route), ne peut ni accepter une autre mission ni prendre un retour.
-- Modifie deux fonctions (fn_courier_accept, fn_retour_accepter) et ajoute une aide privée. Aucune donnée existante modifiée.

-- Mission en cours d'un livreur (null s'il est libre) : 'colis' ou 'retour'.
create or replace function private.mission_en_cours(p_courier uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when exists (select 1 from public.parcels x where x.courier_id = p_courier and x.status in ('accepte', 'retire')) then 'colis'
    when exists (select 1 from public.retours r where r.courier_id = p_courier and r.statut in ('accepte', 'en_route')) then 'retour'
  end
$$;
revoke all on function private.mission_en_cours(uuid) from public, anon, authenticated;

create or replace function public.fn_courier_accept(p_parcel uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.couriers; p public.parcels; pending integer;
begin
  -- Verrou sur le livreur : deux acceptations simultanées du même livreur ne passent pas toutes les deux.
  select * into c from public.couriers where user_id = auth.uid() for update;
  if not found or c.status <> 'valide' then raise exception 'compte livreur non validé'; end if;
  if not c.available then raise exception 'vous êtes indisponible'; end if;
  -- Une seule mission active (§103.17).
  if private.mission_en_cours(c.user_id) is not null then
    raise exception 'UNE_SEULE_MISSION : terminez votre livraison en cours avant d''en accepter une autre';
  end if;
  update public.parcels set status = 'accepte', courier_id = c.user_id where id = p_parcel and status = 'mission_proposee' returning * into p;
  if not found then raise exception 'mission déjà prise ou indisponible'; end if;
  -- Espèces à encaisser sur les missions déjà acceptées ou en route (pas encore remises).
  select coalesce(sum(x.cod_amount_gnf), 0) into pending from public.parcels x
   where x.courier_id = c.user_id and x.status in ('accepte', 'retire') and x.id <> p.id;
  if c.cash_balance_gnf + pending + p.cod_amount_gnf > c.cash_limit_gnf then
    update public.parcels set status = 'mission_proposee', courier_id = null where id = p_parcel;
    if c.cash_balance_gnf = 0 and pending = 0 then
      raise exception 'plafond d''espèces : cette mission demande d''encaisser % GNF, plus que votre plafond de % GNF. Demandez à l''équipe Hailand de le relever.',
        public.fn_gnf(p.cod_amount_gnf), public.fn_gnf(c.cash_limit_gnf);
    end if;
    raise exception 'plafond d''espèces : % GNF en main et % GNF à encaisser sur vos missions en cours ; avec les % GNF de cette mission, vous dépasseriez votre plafond de % GNF. Livrez ou reversez vos espèces d''abord.',
      public.fn_gnf(c.cash_balance_gnf), public.fn_gnf(pending), public.fn_gnf(p.cod_amount_gnf), public.fn_gnf(c.cash_limit_gnf);
  end if;
  insert into public.delivery_events (parcel_id, kind, actor_id) values (p_parcel, 'accepte', c.user_id);
  return 'accepte';
end $$;
revoke all on function public.fn_courier_accept(uuid) from public, anon;
grant execute on function public.fn_courier_accept(uuid) to authenticated;

create or replace function public.fn_retour_accepter(p_retour uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from public.couriers c where c.user_id = auth.uid() and c.status = 'valide' for update;
  if not found then raise exception 'réservé aux livreurs de la Flotte'; end if;
  -- Une seule mission active (§103.17) : un retour pris compte comme une mission.
  if private.mission_en_cours(auth.uid()) is not null then
    raise exception 'UNE_SEULE_MISSION : terminez votre livraison en cours avant de prendre ce retour';
  end if;
  update public.retours set statut = 'accepte', courier_id = auth.uid(), accepte_le = now() where id = p_retour and statut = 'a_recuperer';
  if not found then raise exception 'ce retour est déjà pris'; end if;
end $$;
revoke all on function public.fn_retour_accepter(uuid) from public, anon;
grant execute on function public.fn_retour_accepter(uuid) to authenticated;
