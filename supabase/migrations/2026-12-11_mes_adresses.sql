-- 2026-12-11 — HAILANDX.md §85 (lot 4) : page « Mes adresses » du client dans HailandX.
-- Chaque adresse du compte, avec son nom, son quartier, sa commune, son Hailand Code, son niveau, sa position (vue satellite) et,
-- quand un livreur l'a relevée (§83–§84), la photo de la façade. Les points « à guider par appel » (§82) n'en font pas partie.
-- Ajout seulement : une fonction de lecture, pour le compte connecté.

create or replace function public.fn_mes_adresses()
returns table (id uuid, label text, landmark text, floor text, door text, hailand_code text, quartier text, commune text, level integer,
  lat double precision, lng double precision, facade_photo text, relevee boolean, temporary_until timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'connexion requise'; end if;
  return query
    select d.id, d.declared_label, d.declared_landmark, d.location_floor, d.location_door, d.hailand_code, q.nom, c.nom,
           public.fn_declaration_level(d.id),
           st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)),
           f.facade_photo, f.id is not null, d.temporary_until, d.created_at
      from public.declarations d
      left join public.quartiers q on q.id = d.quartier_id
      left join public.communes c on c.id = coalesce(d.commune_id, q.commune_id)
      left join lateral (select s.id, s.facade_photo from public.field_surveys s
                          where s.address_id = d.id and s.client_id = uid and s.status = 'accepte'
                          order by s.decided_at desc limit 1) f on true
     where d.user_id = uid and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       and (d.temporary_until is null or d.temporary_until > now())
     order by d.created_at desc;
end $$;
revoke all on function public.fn_mes_adresses() from public, anon;
grant execute on function public.fn_mes_adresses() to authenticated;
