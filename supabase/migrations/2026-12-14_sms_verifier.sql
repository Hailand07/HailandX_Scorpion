-- 2026-12-14 — HAILANDX.md §91 : vérification du produit à la porte. Le SMS « colis en route » dit au client de donner son code
-- de remise APRÈS avoir vérifié le produit (le code vaut accord sur l'état visible). Accord du fondateur.
-- private.sms_enqueue reprise à l'identique, seul ce texte change. Aucune donnée modifiée.

-- Reprend 2026-12-05 ; seul le texte 'en_route' change.
create or replace function private.sms_enqueue(p_parcel uuid, p_kind text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels; o public.orders; shop text; phone text; body text;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found then return; end if;
  select * into o from public.orders where id = p.order_id;
  select name into shop from public.shops where id = p.shop_id;
  if p_kind = 'vendeur' then
    -- Le propriétaire de la boutique (numéro de son compte), sinon le WhatsApp de la boutique.
    select coalesce(private.sms_phone(u.phone), private.sms_phone(s.whatsapp)) into phone
      from public.shops s left join public.shop_members m on m.shop_id = s.id and m.role = 'proprietaire' left join auth.users u on u.id = m.user_id
     where s.id = p.shop_id order by u.phone is null limit 1;
  else
    phone := private.sms_phone(o.buyer_phone);
  end if;
  if phone is null then return; end if;
  -- Un seul SMS (160 caractères, alphabet GSM : é, è, à passent ; ê, ç, î non) : pas de lien, le suivi est dans l'application.
  body := case p_kind
    when 'vendeur' then 'HailandX - ' || left(coalesce(shop, ''), 30) || ' : nouvelle commande confirmee, ' || public.fn_gnf(p.subtotal_gnf)
      || ' GNF. Preparez-la : ' || private.setting_text('vendeur_url', 'https://hailandx-vendeur-gn.vercel.app') || '/commandes'
    when 'en_route' then 'HailandX : votre colis ' || left(coalesce(shop, ''), 30) || ' est en route. Code de remise : ' || p.handover_code
      || ', à donner au livreur après avoir vérifié le produit.'
    when 'attente' then 'HailandX : le livreur est devant chez vous avec votre colis ' || left(coalesce(shop, ''), 30) || '. Il attend '
      || private.setting_int('absent_attente_min', 10) || ' min, puis le rapporte. Code : ' || p.handover_code || '.'
    -- Exception à « pas de lien » : le client qui paie en espèces n'a que ce SMS pour retrouver son suivi.
    when 'commande' then 'HailandX : commande recue, payable a la livraison.' || case when o.confirmation = 'a_confirmer' then ' Hailand vous appelle.' else '' end
      || ' Suivi : ' || private.setting_text('hailandx_url', 'https://hailandx-hdxk.vercel.app') || '/commandes/' || o.id
    when 'annule' then 'HailandX : votre colis ' || left(coalesce(shop, ''), 25) || ' est annule'
      || coalesce(' (' || left(regexp_replace(p.cancel_reason, '\s+', ' ', 'g'), 45) || ')', '') || '. '
      || case when o.payment_method = 'livraison' then 'Vous ne payez rien.' else 'Vous etes rembourse.' end
    else 'HailandX : le livreur arrive dans 10 min environ avec votre colis ' || left(coalesce(shop, ''), 30) || '. Préparez votre code de remise.'
  end;
  insert into public.sms_outbox (kind, parcel_id, order_id, to_phone, body) values (p_kind, p.id, o.id, phone, left(body, 320))
  on conflict (parcel_id, kind) do nothing;
exception when others then
  -- Un SMS ne doit jamais bloquer un retrait, une position ou une confirmation : en cas de souci, il est simplement omis.
  raise warning 'sms_enqueue(%, %) : %', p_parcel, p_kind, sqlerrm;
end $$;
revoke all on function private.sms_enqueue(uuid, text) from public, anon, authenticated;
