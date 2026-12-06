-- Lot L7 de la refonte de Flotte (HAILANDX.md §103.23, FLOTTE_SPECIFICATIONS.md §8.2 option A, décision du fondateur §103) :
-- SMS « Nouvelle mission » aux livreurs en service à moins de 20 km de la boutique, au plus un SMS par livreur toutes les 10 min.
-- Ajouts seulement : une sorte de SMS ('mission'), trois réglages, une fonction, un déclencheur. Aucune donnée existante modifiée.
--
-- Qui reçoit le SMS, quand un colis passe en « mission_proposee » (préparé par la boutique, ou mission rendue par un livreur) :
--   * livreur validé, en service (available), position envoyée il y a moins de 15 min, à moins de `sms_mission_rayon_km` de la boutique ;
--   * sans livraison ni retour en cours (règle « une seule mission », §103.17) ;
--   * pour un colis payable à la livraison : sans dépasser son plafond d'espèces avec ce colis ;
--   * pas déjà prévenu par un SMS « mission » depuis `sms_mission_pause_min` minutes, ni déjà prévenu pour ce colis.
-- `sms_mission_actif` = '0' coupe tout. Comme tous les SMS, une erreur ne bloque jamais la préparation du colis.

alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in (
  'en_route', 'proche', 'vendeur', 'attente', 'commande', 'annule', 'plafond', 'versement', 'adresse', 'connexion',
  'alerte_confirmation', 'alerte_bloque', 'alerte_litige', 'alerte_abime', 'alerte_retrait', 'alerte_especes', 'alerte_passerelle', 'resume',
  'mission'));

insert into public.settings (key, value) values ('sms_mission_actif', '1'), ('sms_mission_rayon_km', '20'), ('sms_mission_pause_min', '10')
on conflict (key) do nothing;

create or replace function private.sms_nouvelle_mission() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v_shop text; v_quartier text; v_lat double precision; v_lng double precision; v_gain integer;
  v_rayon_m integer; v_pause interval; v_url text; c record;
begin
  if new.status <> 'mission_proposee' or old.status is not distinct from 'mission_proposee' then return new; end if;
  if private.setting_int('sms_mission_actif', 1) <> 1 then return new; end if;
  begin
    select s.name, sq.nom, st_y(pt), st_x(pt) into v_shop, v_quartier, v_lat, v_lng
    from public.shops s
    join public.declarations sd on sd.id = s.declaration_id
    cross join lateral (select public.fn_declaration_point(sd.id) as pt) x
    left join public.quartiers sq on sq.id = sd.quartier_id
    where s.id = new.shop_id;
    if v_lat is null or v_lng is null then return new; end if;
    v_gain := round(new.delivery_fee_gnf * private.setting_int('courier_share_bps', 8000) / 10000.0)::integer;
    v_rayon_m := greatest(private.setting_int('sms_mission_rayon_km', 20), 1) * 1000;
    v_pause := make_interval(mins => greatest(private.setting_int('sms_mission_pause_min', 10), 1));
    v_url := private.setting_text('flotte_url', 'https://hailandx-flotte.vercel.app');
    for c in
      select k.user_id, coalesce(k.phone, u.phone) as phone,
             public.fn_haversine_m(k.last_lat, k.last_lng, v_lat, v_lng) as m
      from public.couriers k
      left join auth.users u on u.id = k.user_id
      where k.status = 'valide' and k.available
        and k.last_lat is not null and k.last_lng is not null and k.last_seen_at > now() - interval '15 minutes'
        and public.fn_haversine_m(k.last_lat, k.last_lng, v_lat, v_lng) <= v_rayon_m
        and private.mission_en_cours(k.user_id) is null
        and (new.cod_amount_gnf = 0 or k.cash_balance_gnf + new.cod_amount_gnf <= k.cash_limit_gnf)
      order by 3
      limit 30
    loop
      continue when c.phone is null;
      continue when exists (select 1 from public.sms_outbox o where o.kind = 'mission' and o.to_phone = private.sms_phone(c.phone)
                              and o.created_at > now() - v_pause);
      -- parcel_id laissé vide : l'index (parcel_id, kind) n'autorise qu'un SMS par colis et par sorte ; la clé évite les doublons.
      perform private.sms_direct('mission', 'livreur', c.phone,
        'Hailand : nouvelle mission a ' || replace(to_char(c.m / 1000.0, 'FM990.0'), '.', ',') || ' km, ' || public.fn_gnf(v_gain) || ' GNF pour vous ('
          || left(coalesce(v_shop, 'boutique'), 30) || coalesce(', ' || left(v_quartier, 25), '') || '). Ouvrez Flotte : ' || v_url || '/missions',
        'mission:' || new.id || ':' || c.user_id);
    end loop;
  exception when others then
    raise warning 'sms_nouvelle_mission(%) : %', new.id, sqlerrm;
  end;
  return new;
end $$;
revoke all on function private.sms_nouvelle_mission() from public, anon, authenticated;

drop trigger if exists parcels_sms_mission on public.parcels;
create trigger parcels_sms_mission after update of status on public.parcels
  for each row when (new.status = 'mission_proposee') execute function private.sms_nouvelle_mission();
