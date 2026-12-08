-- Lot C10 (HAILANDX.md §104.4, demande du fondateur, pages manuscrites du 2026-12-07) : le dossier de chaque acteur dans la
-- Console — client, vendeur, livreur : identité, adresses, commandes, boutiques, missions, argent (grand livre), litiges, avis,
-- incidents, trajets, journal. Tout ce qu'on sait d'un utilisateur, en une lecture. Autorisé par le fondateur le 2026-12-07.
-- Lecture seule ; chaque ouverture d'un dossier est notée au journal de la Console (« dossier_consulte »), car il montre les
-- adresses (décision du 2026-12-07 : domiciles visibles par les fondateurs et les opérateurs, consultations tracées).

create or replace function public.fn_console_dossier(p_user uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r jsonb; boutiques uuid[];
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  if not exists (select 1 from auth.users where id = p_user) and not exists (select 1 from public.couriers where user_id = p_user) then
    raise exception 'console : utilisateur introuvable';
  end if;
  select coalesce(array_agg(distinct s.id), '{}') into boutiques from public.shops s
   where s.owner_id = p_user or exists (select 1 from public.shop_members m where m.shop_id = s.id and m.user_id = p_user);
  perform private.journal('dossier_consulte', 'utilisateur', p_user::text, '{}'::jsonb);
  select jsonb_build_object(
    'identite', (select jsonb_build_object(
        'id', p_user,
        'nom', coalesce(nullif(btrim(pr.full_name), ''), c.full_name, nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Sans nom'),
        'telephone', coalesce(u.phone, pr.phone, c.phone),
        'inscrit_le', coalesce(u.created_at, c.created_at),
        'roles', to_jsonb(array_remove(array[
            case when exists (select 1 from public.orders o where o.buyer_id = p_user) then 'client' end,
            case when cardinality(boutiques) > 0 then 'vendeur' end,
            case when c.user_id is not null then 'livreur' end,
            case when exists (select 1 from public.agents a where a.id = p_user) then 'equipe' end], null)))
      from (select p_user id) x left join auth.users u on u.id = x.id left join public.profiles pr on pr.id = x.id::text left join public.couriers c on c.user_id = x.id),
    'adresses', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'code', d.hailand_code, 'libelle', d.declared_label, 'repere', d.declared_landmark,
        'quartier', q.nom, 'lat', st_y(coalesce(d.anchor_point, d.gps_point)), 'lng', st_x(coalesce(d.anchor_point, d.gps_point)), 'statut', d.status, 'certification', d.certification_status, 'batiment', d.certified_building_id, 'le', d.created_at) order by d.created_at desc)
      from public.declarations d left join public.quartiers q on q.id = d.quartier_id where d.user_id = p_user), '[]'::jsonb),
    'client', jsonb_build_object(
      'commandes', (select count(*) from public.orders where buyer_id = p_user),
      'montant_gnf', (select coalesce(sum(total_gnf), 0) from public.orders where buyer_id = p_user),
      'colis_remis', (select count(*) from public.parcels p join public.orders o on o.id = p.order_id where o.buyer_id = p_user and p.status = 'remis'),
      'colis_annules', (select count(*) from public.parcels p join public.orders o on o.id = p.order_id where o.buyer_id = p_user and p.status = 'annule'),
      'dernieres', coalesce((select jsonb_agg(x order by x.le desc) from (
          select o.id, o.created_at le, o.total_gnf, o.payment_method paiement, o.source,
                 (select jsonb_agg(jsonb_build_object('id', p.id, 'boutique', s.name, 'statut', p.status, 'montant_gnf', p.subtotal_gnf)) from public.parcels p join public.shops s on s.id = p.shop_id where p.order_id = o.id) colis
            from public.orders o where o.buyer_id = p_user order by o.created_at desc limit 50) x), '[]'::jsonb)),
    'boutiques', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nom', s.name, 'statut', s.status, 'proprietaire', s.owner_id = p_user, 'ouverte_le', s.created_at,
        'colis', (select count(*) from public.parcels p where p.shop_id = s.id and p.status <> 'annule'),
        'ventes_remises_gnf', (select coalesce(sum(p.subtotal_gnf), 0) from public.parcels p where p.shop_id = s.id and p.status = 'remis'),
        'annules_par_boutique', (select count(*) from public.parcels p where p.shop_id = s.id and p.status = 'annule' and p.cancelled_by = 'vendeur'),
        'solde_gnf', (select coalesce(sum(l.amount_gnf), 0) from public.ledger_entries l where l.account = 'shop' and l.account_id = s.id),
        'note', (select round(avg(rv.rating)::numeric, 1) from public.reviews rv where rv.shop_id = s.id and not rv.hidden),
        'avis', (select count(*) from public.reviews rv where rv.shop_id = s.id)) order by s.created_at)
      from public.shops s where s.id = any (boutiques)), '[]'::jsonb),
    'livreur', (select jsonb_build_object('statut', c.status, 'vehicule', c.vehicle, 'disponible', c.available, 'especes_en_main_gnf', c.cash_balance_gnf, 'plafond_especes_gnf', c.cash_limit_gnf,
        'vu_le', c.last_seen_at, 'lat', c.last_lat, 'lng', c.last_lng,
        'missions_remises', (select count(*) from public.parcels p where p.courier_id = p_user and p.status = 'remis'),
        'missions_en_cours', (select count(*) from public.parcels p where p.courier_id = p_user and p.status in ('accepte', 'retire')),
        'distance_km', (select coalesce(round(sum(p.distance_km)::numeric, 1), 0) from public.parcels p where p.courier_id = p_user and p.status = 'remis'),
        'gains_gnf', (select coalesce(sum(l.amount_gnf), 0) from public.ledger_entries l where l.account = 'courier' and l.account_id = p_user and l.kind = 'gain_livreur'),
        'jours_trajets', coalesce((select jsonb_agg(x order by x.jour desc) from (select t.at::date jour, count(*)::int points from public.trajets_points t where t.courier_id = p_user group by 1 order by 1 desc limit 60) x), '[]'::jsonb),
        'chemins_collectes', (select count(*) from public.chemins_dernier_km k where k.courier_id = p_user),
        'missions', coalesce((select jsonb_agg(x order by x.le desc) from (
            select p.id, coalesce(p.delivered_at, p.picked_up_at, p.created_at) le, s.name boutique, p.status statut, p.delivery_fee_gnf, p.distance_km, p.incident_kind incident
              from public.parcels p join public.shops s on s.id = p.shop_id where p.courier_id = p_user order by coalesce(p.delivered_at, p.picked_up_at, p.created_at) desc limit 50) x), '[]'::jsonb))
      from public.couriers c where c.user_id = p_user),
    'argent', jsonb_build_object(
      'soldes', coalesce((select jsonb_agg(x) from (select l.account compte, sum(l.amount_gnf)::bigint solde_gnf, count(*)::int ecritures from public.ledger_entries l
          where (l.account in ('buyer', 'courier', 'courier_cash') and l.account_id = p_user) or (l.account = 'shop' and l.account_id = any (boutiques)) group by 1) x), '[]'::jsonb),
      'ecritures', coalesce((select jsonb_agg(x order by x.le desc) from (select l.created_at le, l.account compte, l.kind sorte, l.amount_gnf montant_gnf, 'HX-' || upper(left(l.parcel_id::text, 4)) colis
          from public.ledger_entries l where (l.account in ('buyer', 'courier', 'courier_cash') and l.account_id = p_user) or (l.account = 'shop' and l.account_id = any (boutiques))
          order by l.created_at desc limit 100) x), '[]'::jsonb),
      'versements', coalesce((select jsonb_agg(jsonb_build_object('le', v.created_at, 'montant_gnf', v.amount_gnf, 'moyen', v.method, 'reference', v.provider_ref) order by v.created_at desc)
          from public.payouts v where v.courier_id = p_user or v.shop_id = any (boutiques)), '[]'::jsonb)),
    'litiges', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'le', d.created_at, 'motif', d.reason, 'statut', d.status, 'decision', d.resolution, 'rembourse_gnf', d.refund_gnf, 'boutique', s.name,
        'role', case when d.opened_by = p_user then 'ouvert par lui' when p.shop_id = any (boutiques) then 'contre sa boutique' else 'sur sa mission' end) order by d.created_at desc)
      from public.disputes d join public.parcels p on p.id = d.parcel_id join public.shops s on s.id = p.shop_id
      where d.opened_by = p_user or p.shop_id = any (boutiques) or p.courier_id = p_user), '[]'::jsonb),
    'avis_donnes', coalesce((select jsonb_agg(jsonb_build_object('le', rv.created_at, 'boutique', s.name, 'note', rv.rating, 'commentaire', rv.comment, 'masque', rv.hidden) order by rv.created_at desc)
      from public.reviews rv join public.shops s on s.id = rv.shop_id where rv.buyer_id = p_user), '[]'::jsonb),
    'incidents', coalesce((select jsonb_agg(jsonb_build_object('le', p.incident_at, 'sorte', p.incident_kind, 'note', p.incident_note, 'boutique', s.name, 'colis', 'HX-' || upper(left(p.id::text, 4)),
        'role', case when p.courier_id = p_user then 'livreur' when p.shop_id = any (boutiques) then 'boutique' else 'client' end) order by p.incident_at desc)
      from public.parcels p join public.orders o on o.id = p.order_id join public.shops s on s.id = p.shop_id
      where p.incident_kind is not null and (o.buyer_id = p_user or p.courier_id = p_user or p.shop_id = any (boutiques))), '[]'::jsonb),
    'journal', coalesce((select jsonb_agg(x order by x.le desc) from (select j.created_at le, j.action, coalesce(a.full_name, 'Équipe') qui, j.detail, j.motif
        from public.console_journal j left join public.agents a on a.id = j.actor_id
       where (j.target_id = p_user::text or j.target_id = any (select b::text from unnest(boutiques) b)) and j.action <> 'dossier_consulte'
       order by j.created_at desc limit 50) x), '[]'::jsonb),
    'consultations', (select count(*) from public.console_journal j where j.action = 'dossier_consulte' and j.target_id = p_user::text)
  ) into r;
  return r;
end $$;

-- Recherche d'un acteur par numéro ou par nom (clients, vendeurs, livreurs) : 20 résultats au plus.
create or replace function public.fn_console_acteurs(p_q text)
returns table (id uuid, nom text, telephone text, roles text[]) language plpgsql stable security definer set search_path = public, pg_temp as $$
declare chiffres text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g'); txt text := btrim(coalesce(p_q, ''));
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  if length(txt) < 2 then return; end if;
  return query
  with candidats as (
    select u.id from auth.users u where length(chiffres) >= 4 and u.phone like '%' || chiffres || '%'
    union select pr.id::uuid from public.profiles pr where pr.id ~ '^[0-9a-f-]{36}$' and ( pr.full_name ilike '%' || txt || '%' or (length(chiffres) >= 4 and pr.phone like '%' || chiffres || '%'))
    union select c.user_id from public.couriers c where c.full_name ilike '%' || txt || '%' or (length(chiffres) >= 4 and c.phone like '%' || chiffres || '%')
    union select s.owner_id from public.shops s where s.name ilike '%' || txt || '%'
  )
  select k.id, coalesce(nullif(btrim(pr.full_name), ''), c.full_name, 'Sans nom'), coalesce(u.phone, pr.phone, c.phone),
         array_remove(array[
           case when exists (select 1 from public.orders o where o.buyer_id = k.id) then 'client' end,
           case when exists (select 1 from public.shops s where s.owner_id = k.id) then 'vendeur' end,
           case when c.user_id is not null then 'livreur' end], null)
    from candidats k left join auth.users u on u.id = k.id left join public.profiles pr on pr.id = k.id::text left join public.couriers c on c.user_id = k.id
   where k.id is not null limit 20;
end $$;

revoke all on function public.fn_console_dossier(uuid), public.fn_console_acteurs(text) from public, anon;
grant execute on function public.fn_console_dossier(uuid), public.fn_console_acteurs(text) to authenticated;
