-- 2026-12-07 — HAILANDX.md §78 : quartier de la boutique sur la fiche produit. Demande du fondateur : « une carte adresse de la
-- boutique, sous les informations du produit, qui indique juste le quartier ».
-- Seul le NOM du quartier d'une boutique OUVERTE est rendu (jamais le point GPS, le bâtiment ni l'adresse détaillée), lisible
-- sans compte comme le reste de la fiche. Ajout seulement. Aucune suppression.
create or replace function public.fn_shop_quartier(p_slug text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select q.nom from public.shops s
    join public.declarations d on d.id = s.declaration_id
    join public.quartiers q on q.id = d.quartier_id
   where s.slug = p_slug and s.status = 'ouverte'
$$;
revoke all on function public.fn_shop_quartier(text) from public;
grant execute on function public.fn_shop_quartier(text) to anon, authenticated;
