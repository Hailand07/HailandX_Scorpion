-- 2026-12-10 — HAILANDX.md §84 (lot 3) : HailandMap approuve ou refuse les relevés d'emplacement des livreurs (§83).
-- Approuver crée l'adresse du client à la porte relevée (nom et repère donnés à la porte), mesurée sur place : si la porte tombe
-- dans un bâtiment certifié, la base la rattache aussitôt (niveau 3) ; sinon l'agent la certifie depuis « Demandes » (parcours
-- existant « Certifier ce bâtiment »). Refuser demande un motif. Les agents voient la photo de la façade.
-- Ajouts, plus une règle élargie (fn_proof_readable : + agents pour les photos de façade des relevés). Aucune donnée modifiée.

alter table public.field_surveys add column if not exists address_id uuid references public.declarations(id) on delete set null;
comment on column public.field_surveys.address_id is 'Adresse du client créée (ou retrouvée) à l''approbation du relevé (§84)';

-- Photos privées (hx-preuves) : les agents de HailandMap voient aussi la photo de façade d'un relevé (rien d'autre).
create or replace function public.fn_proof_readable(p_path text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    public.is_admin()
    or split_part(p_path, '/', 1) = auth.uid()::text
    or exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
               where p.id::text = split_part(p_path, '/', 2) and (o.buyer_id = auth.uid() or public.fn_is_shop_member(p.shop_id)))
    or (public.is_agent() and exists (select 1 from public.field_surveys f where f.facade_photo = p_path)), false)
$$;

-- Liste des relevés pour HailandMap (agents) : avec le quartier, la commune et le prénom du livreur.
create or replace function public.fn_releves(p_status text default 'a_verifier')
returns table (id uuid, created_at timestamptz, status text, lat double precision, lng double precision, label text, repere text,
  facade_photo text, note text, decided_at timestamptz, address_id uuid, courier_name text, quartier text, commune text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  return query
    select f.id, f.created_at, f.status, f.lat, f.lng, f.label, f.repere, f.facade_photo, f.note, f.decided_at, f.address_id,
           c.full_name, a.quartier_nom, a.commune_nom
      from public.field_surveys f
      left join public.couriers c on c.user_id = f.courier_id
      left join lateral (select r.quartier_nom, r.commune_nom from public.fn_resolve_admin_address(f.lng, f.lat) r limit 1) a on true
     where p_status is null or f.status = p_status
     order by f.created_at desc
     limit 200;
end $$;
revoke all on function public.fn_releves(text) from public, anon;
grant execute on function public.fn_releves(text) to authenticated;

-- Approuver : l'adresse du client à la porte (ou la sienne déjà enregistrée à moins de 15 m). Renvoie son identifiant.
create or replace function public.fn_releve_accepter(p_survey uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.field_surveys; v_addr uuid;
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  select * into f from public.field_surveys where id = p_survey for update;
  if not found then raise exception 'relevé introuvable'; end if;
  if f.status <> 'a_verifier' then raise exception 'relevé déjà traité'; end if;
  select d.id into v_addr from public.declarations d
   where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
     and public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) <= 15
   order by d.created_at desc limit 1;
  if v_addr is null then
    begin
      insert into public.declarations (user_id, gps_point, gps_accuracy_m, located_by, detected_level, declared_label, declared_landmark)
      values (f.client_id, st_setsrid(st_makepoint(f.lng, f.lat), 4326), 5, 'gps', 1, f.label, f.repere)
      returning id into v_addr;
    exception when unique_violation then
      -- Le client a déjà une adresse dans ce même bâtiment : on la reprend.
      select d.id into v_addr from public.declarations d where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       order by public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) limit 1;
    end;
  end if;
  update public.field_surveys set status = 'accepte', address_id = v_addr, decided_by = auth.uid(), decided_at = now() where id = p_survey;
  perform private.notify(f.client_id, 'adresse', 'Votre adresse est enregistrée',
    'Le livreur a enregistré « ' || f.label || ' ». La prochaine fois, il vient directement à votre porte, sans indications.', '/compte');
  return v_addr;
end $$;
revoke all on function public.fn_releve_accepter(uuid) from public, anon;
grant execute on function public.fn_releve_accepter(uuid) to authenticated;

-- Refuser, avec un motif (10 caractères au moins) : le relevé reste dans l'historique ; aucune adresse n'est créée.
create or replace function public.fn_releve_refuser(p_survey uuid, p_note text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_note, ''))) < 10 then raise exception 'MOTIF_DE_REFUS' using hint = 'Indiquez un motif d''au moins 10 caractères.'; end if;
  update public.field_surveys set status = 'refuse', note = left(btrim(p_note), 500), decided_by = auth.uid(), decided_at = now()
   where id = p_survey and status = 'a_verifier';
  if not found then raise exception 'relevé introuvable ou déjà traité'; end if;
end $$;
revoke all on function public.fn_releve_refuser(uuid, text) from public, anon;
grant execute on function public.fn_releve_refuser(uuid, text) to authenticated;
