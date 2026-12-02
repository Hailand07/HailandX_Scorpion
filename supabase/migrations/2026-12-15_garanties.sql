-- 2026-12-15 — HAILANDX.md §93 : garantie réglable par catégorie et par produit ; signalement avec photos et motifs limités.
-- Décisions du fondateur (2026-12-02) : le client vérifie le produit à la porte (§91) ; après la remise, il ne peut signaler que
-- ce que la vérification ne pouvait pas montrer (il ne fonctionne pas, ce n'est pas ce qu'il a commandé, il manque une pièce),
-- avec 1 à 3 photos, pendant la garantie du produit. La garantie (aucune, 1 h, 24 h, 48 h, 7 jours ; « non ouvert seulement »)
-- se règle par catégorie et par produit, par l'équipe Hailand seulement (Console), et elle est figée sur l'article à la commande.
-- Ajouts (colonnes, réglage, fonctions) ; contrainte des motifs élargie ; fn_open_dispute remplacée (nouveaux paramètres) ;
-- fn_proof_writable élargie (l'acheteur dépose ses photos de litige). Seules données écrites : les garanties de départ des
-- catégories (tableau validé par le fondateur) et le réglage par défaut (48 h).

-- ── 1. Garantie : catégorie, produit, article commandé ──────────────────────────────────────────────────────────────────
alter table public.categories add column if not exists garantie_heures integer check (garantie_heures is null or garantie_heures between 0 and 720);
alter table public.categories add column if not exists garantie_non_ouvert boolean not null default false;
comment on column public.categories.garantie_heures is 'Garantie après la remise, en heures (0 = aucune : vérification à la porte seulement ; vide = réglage par défaut) (§93)';
comment on column public.categories.garantie_non_ouvert is 'Repris seulement non ouvert, jamais essayé (§93)';
alter table public.catalog_products add column if not exists garantie_heures integer check (garantie_heures is null or garantie_heures between 0 and 720);
alter table public.catalog_products add column if not exists garantie_non_ouvert boolean;
comment on column public.catalog_products.garantie_heures is 'Garantie propre au produit, en heures (vide = celle de sa catégorie) (§93)';
comment on column public.catalog_products.garantie_non_ouvert is 'Règle « non ouvert » propre au produit (vide = celle de sa catégorie) (§93)';
alter table public.order_items add column if not exists garantie_heures integer;
alter table public.order_items add column if not exists garantie_non_ouvert boolean;
comment on column public.order_items.garantie_heures is 'Garantie figée à la commande, en heures (§93)';
comment on column public.order_items.garantie_non_ouvert is 'Règle « non ouvert » figée à la commande (§93)';

insert into public.settings (key, value) values ('garantie_heures_defaut', '48') on conflict (key) do nothing;

-- Garanties de départ (tableau validé par le fondateur) : aucune pour l'alimentaire, la santé et les animaux ; 24 h, non ouvert,
-- pour la beauté ; les autres catégories suivent le réglage par défaut (48 h). Seulement si rien n'a encore été réglé.
update public.categories set garantie_heures = 0 where id in ('alimentation', 'boissons', 'restauration', 'sante', 'animaux') and garantie_heures is null;
update public.categories set garantie_heures = 24, garantie_non_ouvert = true where id in ('beaute', 'parfums', 'meches-perruques') and garantie_heures is null;

-- Garantie d'un produit : la sienne, sinon celle de sa catégorie, sinon le réglage par défaut.
create or replace function public.fn_garantie_produit(p_product uuid)
returns table (heures integer, non_ouvert boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(cp.garantie_heures, c.garantie_heures, private.setting_int('garantie_heures_defaut', 48)),
         coalesce(cp.garantie_non_ouvert, c.garantie_non_ouvert, false)
    from public.catalog_products cp left join public.categories c on c.id = cp.category_id
   where cp.id = p_product
$$;
revoke all on function public.fn_garantie_produit(uuid) from public;
grant execute on function public.fn_garantie_produit(uuid) to anon, authenticated;

-- À la commande, la garantie est figée sur l'article : un réglage changé plus tard ne touche pas les commandes passées.
create or replace function private.order_item_garantie() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record;
begin
  if new.garantie_heures is null then
    select * into g from public.offers o, public.fn_garantie_produit(o.product_id) where o.id = new.offer_id;
    if found then new.garantie_heures := g.heures; new.garantie_non_ouvert := g.non_ouvert; end if;
  end if;
  return new;
end $$;
revoke all on function private.order_item_garantie() from public, anon, authenticated;
drop trigger if exists order_items_garantie on public.order_items;
create trigger order_items_garantie before insert on public.order_items for each row execute function private.order_item_garantie();

-- Garantie de chaque article d'un colis, avec sa fin (remise + durée) : pour l'acheteur, la boutique et l'équipe.
create or replace function public.fn_garantie_articles(p_parcel uuid)
returns table (item_id uuid, name text, heures integer, non_ouvert boolean, fin timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
                  where p.id = p_parcel and (o.buyer_id = auth.uid() or public.fn_is_shop_member(p.shop_id) or public.is_admin())) then
    raise exception 'colis introuvable';
  end if;
  return query
    select oi.id, oi.name_snapshot, g.h, g.n,
           case when p.status = 'remis' and p.delivered_at is not null then p.delivered_at + make_interval(hours => g.h) end
      from public.order_items oi
      join public.parcels p on p.id = oi.parcel_id
      left join public.offers o on o.id = oi.offer_id
      left join lateral public.fn_garantie_produit(o.product_id) gp on true
      cross join lateral (select coalesce(oi.garantie_heures, gp.heures, private.setting_int('garantie_heures_defaut', 48)) h,
                                 coalesce(oi.garantie_non_ouvert, gp.non_ouvert, false) n) g
     where oi.parcel_id = p_parcel
     order by oi.name_snapshot;
end $$;
revoke all on function public.fn_garantie_articles(uuid) from public, anon;
grant execute on function public.fn_garantie_articles(uuid) to authenticated;

-- ── 2. Réglage par l'équipe (Console → Garanties), inscrit au journal ────────────────────────────────────────────────────
create or replace function public.fn_console_garantie_categorie(p_categorie text, p_heures integer, p_non_ouvert boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c public.categories;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand' using errcode = '42501'; end if;
  if p_heures is not null and p_heures not in (0, 1, 24, 48, 168) then raise exception 'durée non prévue (aucune, 1 h, 24 h, 48 h ou 7 jours)'; end if;
  select * into c from public.categories where id = p_categorie for update;
  if not found then raise exception 'catégorie introuvable'; end if;
  update public.categories set garantie_heures = p_heures, garantie_non_ouvert = coalesce(p_non_ouvert, false) where id = p_categorie;
  perform private.journal('garantie_categorie', 'categorie', p_categorie, jsonb_build_object('nom', c.name,
    'avant', jsonb_build_object('heures', c.garantie_heures, 'non_ouvert', c.garantie_non_ouvert),
    'apres', jsonb_build_object('heures', p_heures, 'non_ouvert', coalesce(p_non_ouvert, false))));
end $$;
revoke all on function public.fn_console_garantie_categorie(text, integer, boolean) from public, anon;
grant execute on function public.fn_console_garantie_categorie(text, integer, boolean) to authenticated;

-- p_heures vide = le produit suit sa catégorie.
create or replace function public.fn_console_garantie_produit(p_produit uuid, p_heures integer, p_non_ouvert boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare cp public.catalog_products;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand' using errcode = '42501'; end if;
  if p_heures is not null and p_heures not in (0, 1, 24, 48, 168) then raise exception 'durée non prévue (aucune, 1 h, 24 h, 48 h ou 7 jours)'; end if;
  select * into cp from public.catalog_products where id = p_produit for update;
  if not found then raise exception 'produit introuvable'; end if;
  update public.catalog_products set garantie_heures = p_heures, garantie_non_ouvert = case when p_heures is null then null else p_non_ouvert end where id = p_produit;
  perform private.journal('garantie_produit', 'produit', p_produit::text, jsonb_build_object('nom', cp.name,
    'avant', jsonb_build_object('heures', cp.garantie_heures, 'non_ouvert', cp.garantie_non_ouvert),
    'apres', jsonb_build_object('heures', p_heures, 'non_ouvert', case when p_heures is null then null else p_non_ouvert end)));
end $$;
revoke all on function public.fn_console_garantie_produit(uuid, integer, boolean) from public, anon;
grant execute on function public.fn_console_garantie_produit(uuid, integer, boolean) to authenticated;

-- ── 3. Signalement : article, motifs limités, photos ─────────────────────────────────────────────────────────────────────
alter table public.disputes add column if not exists order_item_id uuid references public.order_items(id) on delete set null;
alter table public.disputes add column if not exists photos text[] not null default '{}';
comment on column public.disputes.order_item_id is 'Article concerné (§93)';
comment on column public.disputes.photos is 'Photos du client (stockage privé hx-preuves, 1 à 3 après la remise) (§93)';
alter table public.disputes drop constraint if exists disputes_photos_check;
alter table public.disputes add constraint disputes_photos_check check (cardinality(photos) <= 3);
alter table public.disputes drop constraint if exists disputes_reason_check;
alter table public.disputes add constraint disputes_reason_check check (reason in (
  'non_recu', 'ne_fonctionne_pas', 'non_conforme', 'piece_manquante',
  'endommage', 'different', 'autre')); -- les trois derniers : anciens litiges seulement

-- L'acheteur dépose ses photos de litige dans <acheteur>/<colis>/litige-… (colis en route ou remis).
create or replace function public.fn_proof_writable(p_path text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(split_part(p_path, '/', 1) = auth.uid()::text and (
      exists (select 1 from public.parcels p where p.id::text = split_part(p_path, '/', 2) and p.courier_id = auth.uid() and p.status = 'retire')
      or (split_part(p_path, '/', 3) like 'litige-%'
          and exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
                       where p.id::text = split_part(p_path, '/', 2) and o.buyer_id = auth.uid() and p.status in ('retire', 'remis')))), false)
$$;

drop function if exists public.fn_open_dispute(uuid, text, text);
create or replace function public.fn_open_dispute(p_parcel uuid, p_reason text, p_details text default null, p_item uuid default null, p_photos text[] default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels; o public.orders; it public.order_items; h integer; d uuid; ph text;
begin
  select * into p from public.parcels where id = p_parcel for update;
  if not found then raise exception 'colis introuvable'; end if;
  select * into o from public.orders where id = p.order_id;
  if o.buyer_id <> auth.uid() then raise exception 'seul l''acheteur peut signaler un problème'; end if;
  if exists (select 1 from public.disputes where parcel_id = p_parcel) then raise exception 'un problème est déjà signalé pour ce colis'; end if;
  if p.status = 'retire' then
    -- En route : seulement « je n'ai pas reçu le colis » (le produit n'a pas encore été vérifié).
    if p_reason <> 'non_recu' then raise exception 'MOTIF_EN_ROUTE' using hint = 'Tant que le colis est en route, seul « Je n''ai pas reçu le colis » peut être signalé.'; end if;
  elsif p.status = 'remis' then
    -- Après la remise : ce que la vérification à la porte ne pouvait pas montrer, pour un article, pendant sa garantie, avec photos.
    if p_reason not in ('ne_fonctionne_pas', 'non_conforme', 'piece_manquante') then
      raise exception 'MOTIF_APRES_REMISE' using hint = 'Après la remise : « Il ne fonctionne pas », « Ce n''est pas ce que j''ai commandé » ou « Il manque une pièce ».';
    end if;
    select * into it from public.order_items where id = p_item and parcel_id = p_parcel;
    if not found then raise exception 'ARTICLE_REQUIS' using hint = 'Choisissez l''article concerné.'; end if;
    h := coalesce(it.garantie_heures,
                  (select g.heures from public.offers ofr, public.fn_garantie_produit(ofr.product_id) g where ofr.id = it.offer_id),
                  private.setting_int('garantie_heures_defaut', 48));
    if h <= 0 then raise exception 'GARANTIE_AUCUNE' using hint = 'Ce produit n''a pas de garantie après la vérification à la porte.'; end if;
    if p.delivered_at + make_interval(hours => h) < now() then
      raise exception 'GARANTIE_TERMINEE' using hint = 'La garantie de ce produit est terminée.';
    end if;
    if coalesce(cardinality(p_photos), 0) not between 1 and 3 then raise exception 'PHOTOS_REQUISES' using hint = 'Ajoutez 1 à 3 photos du produit.'; end if;
    foreach ph in array p_photos loop
      if split_part(ph, '/', 1) <> auth.uid()::text or split_part(ph, '/', 2) <> p_parcel::text or split_part(ph, '/', 3) not like 'litige-%' then
        raise exception 'photo invalide';
      end if;
    end loop;
  else
    raise exception 'on ne peut signaler un problème qu''une fois le colis en route ou remis';
  end if;
  insert into public.disputes (parcel_id, opened_by, reason, details, order_item_id, photos)
  values (p_parcel, auth.uid(), p_reason, nullif(btrim(p_details), ''), case when p.status = 'remis' then p_item end,
          case when p.status = 'remis' then p_photos else '{}' end)
  returning id into d;
  update public.parcels set status = 'litige' where id = p_parcel;
  insert into public.delivery_events (parcel_id, kind, actor_id) values (p_parcel, 'litige', auth.uid());
  return d;
end $$;
revoke all on function public.fn_open_dispute(uuid, text, text, uuid, text[]) from public, anon;
grant execute on function public.fn_open_dispute(uuid, text, text, uuid, text[]) to authenticated;
