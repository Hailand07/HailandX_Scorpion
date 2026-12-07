-- Lot V3 (HAILANDX.md §104.5) : publier ou modifier un produit en UNE seule opération. Autorisé par le fondateur le 2026-12-07
-- (toutes les migrations du plan §104).
-- Avant : l'éditeur de Vendeur faisait jusqu'à 5 écritures successives (fiche, offre, variantes…) ; une coupure au milieu laissait un
-- produit à moitié créé (fiche sans offre, offre sans variante). Maintenant : tout est enregistré, ou rien.
-- Les deux fonctions s'exécutent avec les droits du vendeur connecté (SECURITY INVOKER) : les règles d'accès existantes
-- (products_insert, offers_write, variants_write) s'appliquent exactement comme avant.

create or replace function public.fn_produit_publier(
  p_shop uuid, p_produit uuid, p_nom text, p_slug text, p_categorie text, p_description text, p_attributs jsonb,
  p_section uuid, p_prix integer, p_prix_barre integer, p_photos text[], p_etat text, p_note text, p_variantes jsonb)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_prod uuid; v_slug text; v_offre uuid;
begin
  if jsonb_typeof(p_variantes) <> 'array' or jsonb_array_length(p_variantes) = 0 then raise exception 'produit : ajoutez au moins une variante.'; end if;
  if p_produit is null then
    insert into public.catalog_products (slug, name, category_id, created_by, description, attributes)
    values (p_slug, btrim(p_nom), p_categorie, auth.uid(), nullif(btrim(p_description), ''), coalesce(p_attributs, '{}'::jsonb))
    returning id, slug into v_prod, v_slug;
  else
    select id, slug into v_prod, v_slug from public.catalog_products where id = p_produit;
    if v_prod is null then raise exception 'produit : fiche introuvable.'; end if;
  end if;
  insert into public.offers (shop_id, product_id, section_id, price_gnf, compare_at_gnf, photo_paths, condition, description)
  values (p_shop, v_prod, p_section, p_prix, p_prix_barre, coalesce(p_photos, '{}'), coalesce(p_etat, 'neuf'), nullif(btrim(p_note), ''))
  returning id into v_offre;
  insert into public.offer_variants (offer_id, label, stock)
  select v_offre, btrim(x->>'label'), (x->>'stock')::integer from jsonb_array_elements(p_variantes) x;
  return jsonb_build_object('offer_id', v_offre, 'product_id', v_prod, 'slug', v_slug);
exception when unique_violation then
  if sqlerrm ~ 'offers_shop_id_product_id_key' then raise exception 'produit : vous proposez déjà ce produit, modifiez-le dans la liste.' using errcode = '23505'; end if;
  if sqlerrm ~ 'slug' then raise exception 'produit : ce lien existe déjà, réessayez.' using errcode = '23505'; end if;
  raise exception 'produit : deux variantes portent le même nom.' using errcode = '23505';
end $$;

create or replace function public.fn_produit_modifier(
  p_offre uuid, p_prix integer, p_prix_barre integer, p_section uuid, p_actif boolean, p_photos text[], p_etat text, p_note text,
  p_fiche boolean, p_description text, p_attributs jsonb, p_variantes jsonb, p_supprimees uuid[])
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_prod uuid; x jsonb;
begin
  update public.offers set price_gnf = p_prix, compare_at_gnf = p_prix_barre, section_id = p_section, active = p_actif, photo_paths = coalesce(p_photos, '{}'),
         condition = coalesce(p_etat, 'neuf'), description = nullif(btrim(p_note), '')
   where id = p_offre returning product_id into v_prod;
  if v_prod is null then raise exception 'produit : introuvable dans votre boutique.'; end if;
  -- Fiche commune : seul son créateur la complète (fn_product_update_details le vérifie).
  if p_fiche then perform public.fn_product_update_details(v_prod, coalesce(p_description, ''), coalesce(p_attributs, '{}'::jsonb)); end if;
  if coalesce(array_length(p_supprimees, 1), 0) > 0 then
    delete from public.offer_variants where offer_id = p_offre and id = any (p_supprimees);
  end if;
  for x in select * from jsonb_array_elements(coalesce(p_variantes, '[]'::jsonb)) loop
    if coalesce(x->>'id', '') <> '' then
      update public.offer_variants set label = btrim(x->>'label'), stock = (x->>'stock')::integer where id = (x->>'id')::uuid and offer_id = p_offre;
    else
      insert into public.offer_variants (offer_id, label, stock) values (p_offre, btrim(x->>'label'), (x->>'stock')::integer);
    end if;
  end loop;
  if not exists (select 1 from public.offer_variants where offer_id = p_offre) then raise exception 'produit : gardez au moins une variante.'; end if;
exception
  when foreign_key_violation then raise exception 'produit : une variante déjà commandée ne se supprime pas, mettez plutôt son stock à 0.' using errcode = '23503';
  when unique_violation then raise exception 'produit : deux variantes portent le même nom.' using errcode = '23505';
end $$;

revoke all on function public.fn_produit_publier(uuid, uuid, text, text, text, text, jsonb, uuid, integer, integer, text[], text, text, jsonb),
  public.fn_produit_modifier(uuid, integer, integer, uuid, boolean, text[], text, text, boolean, text, jsonb, jsonb, uuid[]) from public, anon;
grant execute on function public.fn_produit_publier(uuid, uuid, text, text, text, text, jsonb, uuid, integer, integer, text[], text, text, jsonb),
  public.fn_produit_modifier(uuid, integer, integer, uuid, boolean, text[], text, text, boolean, text, jsonb, jsonb, uuid[]) to authenticated;
