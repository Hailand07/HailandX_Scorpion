-- 2026-12-09 — HAILANDX.md §83 (lot 2) : relevé de l'emplacement du client par le livreur, à la remise.
-- Depuis §82, le client n'indique plus chez lui : le livreur l'appelle pour les indications, la première fois. À la porte, il
-- enregistre la position exacte (fn_mission_fix_dropoff, existante), photographie la façade, demande le nom de l'adresse
-- (Domicile, Travail, Autre) ; à la validation de la remise, le relevé part ici, « à vérifier ». HailandMap l'approuve ensuite
-- (lot 3) et le client retrouve l'adresse dans « Mes adresses » (lot 4). C'est le plan §46, en version courte.
-- Ajouts seulement : une table, une fonction, des règles de lecture. Aucune donnée existante modifiée.

create table if not exists public.field_surveys (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null unique references public.parcels(id) on delete cascade,
  courier_id uuid not null,
  client_id uuid not null,
  -- Point « à guider par appel » de la commande (§82) : remplacé par l'adresse relevée une fois le relevé approuvé (lot 3).
  declaration_id uuid references public.declarations(id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  accuracy_m real,
  facade_photo text not null check (length(facade_photo) <= 300),
  label text not null check (label in ('Domicile', 'Travail', 'Autre')),
  repere text check (repere is null or length(repere) <= 200),
  status text not null default 'a_verifier' check (status in ('a_verifier', 'accepte', 'refuse')),
  note text check (note is null or length(note) <= 500),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.field_surveys is 'Relevés d''emplacement faits par les livreurs à la remise (position de la porte, photo de façade, nom de l''adresse), à vérifier dans HailandMap (§83)';
create index if not exists field_surveys_status_idx on public.field_surveys (status, created_at);

alter table public.field_surveys enable row level security;
-- Lecture : le livreur voit ses relevés ; les agents (HailandMap) et l'équipe les voient tous. Écriture : par fonction seulement.
-- (Pas de DROP POLICY : il se bloque sur ce projet ; la règle n'est créée que si elle manque.)
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'field_surveys' and policyname = 'field_surveys_lecture') then
    create policy field_surveys_lecture on public.field_surveys for select to authenticated
      using (courier_id = auth.uid() or public.is_agent() or public.is_admin());
  end if;
end $$;
revoke all on public.field_surveys from anon;
revoke insert, update, delete on public.field_surveys from authenticated;

-- Relevé envoyé par le livreur juste après la remise (« remis » depuis moins d'une heure), pour une adresse « à guider par
-- appel » : la position est celle de la porte (corrigée à la porte), sinon sa dernière position connue (moins de 15 min).
create or replace function public.fn_releve_emplacement(p_parcel uuid, p_photo text, p_label text, p_repere text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  p public.parcels; o public.orders; d public.declarations; c public.couriers;
  v_lat double precision; v_lng double precision; v_id uuid;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found or uid is null or p.courier_id is distinct from uid then raise exception 'colis introuvable'; end if;
  if p.status <> 'remis' or p.delivered_at is null or p.delivered_at < now() - interval '1 hour' then
    raise exception 'le relevé se fait juste après la remise du colis';
  end if;
  select * into o from public.orders where id = p.order_id;
  select * into d from public.declarations where id = o.delivery_declaration_id;
  if coalesce(d.located_by, 'gps') <> 'appel' then raise exception 'cette adresse n''est pas à relever'; end if;
  if p_label is null or p_label not in ('Domicile', 'Travail', 'Autre') then raise exception 'nom d''adresse attendu : Domicile, Travail ou Autre'; end if;
  if p_photo is null or split_part(p_photo, '/', 1) <> uid::text or split_part(p_photo, '/', 2) <> p_parcel::text then
    raise exception 'photo de la façade attendue';
  end if;
  if p.dropoff_fix_lat is not null then
    v_lat := p.dropoff_fix_lat; v_lng := p.dropoff_fix_lng;
  else
    select * into c from public.couriers where user_id = uid;
    if c.last_lat is null or c.last_seen_at is null or c.last_seen_at < now() - interval '15 minutes' then
      raise exception 'position inconnue : activez la localisation';
    end if;
    v_lat := c.last_lat; v_lng := c.last_lng;
  end if;
  insert into public.field_surveys (parcel_id, courier_id, client_id, declaration_id, lat, lng, facade_photo, label, repere)
  values (p_parcel, uid, o.buyer_id, d.id, v_lat, v_lng, p_photo, p_label, nullif(btrim(left(coalesce(p_repere, ''), 200)), ''))
  on conflict (parcel_id) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'emplacement déjà relevé pour ce colis'; end if;
  return v_id;
end $$;
revoke all on function public.fn_releve_emplacement(uuid, text, text, text) from public, anon;
grant execute on function public.fn_releve_emplacement(uuid, text, text, text) to authenticated;
