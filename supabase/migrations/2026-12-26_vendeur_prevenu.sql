-- Lot V5 (HAILANDX.md §104.5) : la boutique est prévenue quand un livreur accepte la mission (« Un livreur arrive ») et quand il
-- retire le colis (« Colis retiré »). Avant : seul le client l'était ; le vendeur devait actualiser sa page. Notification dans
-- l'application seulement (gratuite) ; pas de SMS. Autorisé par le fondateur le 2026-12-07 (toutes les migrations du plan §104).
-- Reprend notify_parcel_events (2026-12-03_incidents_livraison.sql) à l'identique, plus ces deux notifications.

create or replace function public.notify_parcel_events()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare buyer uuid; shop_name text; net integer; pm text; livreur text; code text := 'HX-' || upper(left(new.id::text, 4));
begin
  -- La « nouvelle commande » part de l'événement « cree » (notify_new_parcel), quand articles et montant sont connus.
  if tg_op = 'INSERT' then return new; end if;
  if new.status is not distinct from old.status then return new; end if;
  select o.buyer_id, o.payment_method into buyer, pm from public.orders o where o.id = new.order_id;
  select name into shop_name from public.shops where id = new.shop_id;
  -- Sortie d'un litige : c'est la décision (notify_dispute_resolved) qui prévient les deux parties.
  if old.status = 'litige' and new.status in ('remis', 'annule') then return new; end if;
  -- Incident à la porte (§73) : fn_courier_incident prévient lui-même le client, la boutique et l'équipe.
  if new.status = 'annule' and new.incident_kind is not null then return new; end if;
  case new.status
    when 'accepte' then
      perform private.notify(buyer, 'suivi', 'Un livreur a accepté votre colis', shop_name, '/commandes/' || new.order_id);
      -- Lot V5 (§104.5) : la boutique est prévenue que le livreur arrive (avant : seulement le client).
      select split_part(btrim(full_name), ' ', 1) into livreur from public.couriers where user_id = new.courier_id;
      perform private.notify_shop(new.shop_id, 'commande', 'Un livreur arrive · ' || code,
        coalesce(livreur, 'Le livreur Hailand') || ' vient retirer le colis : gardez-le prêt et montrez le QR.', '/vendeur/commandes/' || new.id);
    when 'retire' then
      perform private.notify(buyer, 'suivi', 'Votre colis est en route', 'Gardez votre code de remise à portée de main.', '/commandes/' || new.order_id);
      perform private.notify_shop(new.shop_id, 'commande', 'Colis retiré · ' || code, 'En route vers le client. Vous serez prévenu à la remise.', '/vendeur/commandes/' || new.id);
    when 'remis' then
      perform private.notify(buyer, 'suivi', 'Colis remis', 'Donnez votre avis sur ' || shop_name || '.', '/commandes/' || new.order_id);
      select amount_gnf into net from public.ledger_entries where parcel_id = new.id and account = 'shop' and kind = 'reglement_vendeur';
      perform private.notify_shop(new.shop_id, 'commande', 'Colis remis au client',
        case when net is null then 'La livraison est terminée.'
             when pm = 'hailandpay' then public.fn_gnf(net) || ' Syli versés dans le portefeuille HailandPay de la boutique (commission Hailand déduite).'
             else public.fn_gnf(net) || ' GNF ajoutés à votre solde (commission Hailand déduite).' end,
        '/vendeur/commandes/' || new.id);
    when 'annule' then
      if new.cancelled_by is distinct from 'acheteur' then
        perform private.notify(buyer, 'suivi', 'Colis annulé', shop_name || coalesce(' : ' || new.cancel_reason, '')
          || case when pm = 'hailandpay' then ' — vos Syli sont rendus dans votre portefeuille HailandPay.' else '' end, '/commandes/' || new.order_id);
      end if;
      -- Annulation pendant la mission (§45) : le livreur est prévenu ; s'il a le colis, il le rapporte à la boutique.
      if old.status in ('accepte', 'retire') and old.courier_id is not null then
        perform private.notify(old.courier_id, 'mission', 'Mission annulée',
          case when old.status = 'retire' then 'Rapportez le colis à ' || shop_name || ', puis touchez « Rendu à la boutique ». ' else '' end
          || case when new.cancel_courier_gnf > 0 then public.fn_gnf(new.cancel_courier_gnf) || ' GNF vous sont dus pour le déplacement.' else '' end, '/');
      end if;
      if new.cancelled_by = 'acheteur' then
        perform private.notify_shop(new.shop_id, 'commande', 'Commande annulée par le client',
          case when old.status = 'retire' then 'Le livreur vous rapporte le colis ; remettez les articles en rayon à son retour.' else 'Inutile de la préparer ; le stock est remis en rayon.' end, '/vendeur/commandes/' || new.id);
      elsif new.cancelled_by = 'equipe' then
        perform private.notify_shop(new.shop_id, 'commande', 'Colis annulé par l''équipe Hailand', coalesce(new.cancel_reason, 'Voir le détail de la commande.'), '/vendeur/commandes/' || new.id);
      end if;
    when 'litige' then
      perform private.notify_shop(new.shop_id, 'litige', 'Un acheteur a signalé un problème', 'Donnez votre version dans les échanges : l''équipe Hailand tranche.', '/vendeur/commandes/' || new.id);
      perform private.notify_admins('litige', 'Litige à traiter', shop_name, '/console/litiges');
    else null;
  end case;
  return new;
end $$;
