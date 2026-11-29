-- 2026-12-06 — HAILANDX.md §77 : alertes SMS de l'équipe et SMS aux livreurs et vendeurs. Demande du fondateur.
-- « Je peux indiquer mon numéro spécial fondateur, pour recevoir tous les messages importants ou urgents ; et depuis la Console,
-- ajouter d'autres numéros (les admins) qui recevront les mêmes messages : si je manque un message, eux ne le zapperont pas. »
--  * Numéros d'alerte (team_alert_phones) : gérés par le fondateur dans Console → SMS ; chaque numéro actif reçoit chaque alerte.
--  * Alertes de l'équipe (kind 'alerte_*', audience 'equipe') :
--      alerte_confirmation — commande à confirmer par téléphone depuis 15 min (réglage alerte_confirmation_min) ;
--      alerte_bloque       — colis prêt sans livreur depuis 45 min, livraison prévue aujourd'hui (alerte_bloque_min) ;
--      alerte_litige       — un client signale un problème ;
--      alerte_abime        — un livreur signale un colis abîmé (§73) ;
--      alerte_retrait      — une boutique ou un livreur demande un retrait (l'argent est envoyé à la main, §62) ;
--      alerte_especes      — un livreur atteint son plafond d'espèces ;
--      alerte_passerelle   — le téléphone passerelle ne répond plus (voir fn_sms_veille : la passerelle ne peut pas annoncer
--                            sa propre panne ; le serveur prévient par Twilio s'il est configuré, et toujours dans la Console) ;
--      resume              — bilan du jour, chaque soir à 20 h 03 (Conakry = UTC), réglage alertes_resume.
--  * Livreur : 'plafond' (plafond d'espèces atteint, reverser) et 'versement' (argent envoyé). Vendeur : 'versement'.
--  * sms_outbox accepte des SMS sans colis (parcel_id, order_id facultatifs), un destinataire (audience) et une clé anti-doublon.
--  * Tâches planifiées (pg_cron) : chaque minute, alertes périodiques puis demande d'envoi au serveur HailandX (pg_net) ;
--    toutes les 5 minutes, veille du téléphone passerelle (/api/sms/veille) ; chaque soir, le bilan.
-- Ajouts, contraintes élargies et create or replace seulement. Aucune suppression de données.

-- ── 1. File des SMS : SMS sans colis, destinataire, clé anti-doublon ─────────────────────────────────────────────────────
alter table public.sms_outbox alter column parcel_id drop not null;
alter table public.sms_outbox alter column order_id drop not null;
alter table public.sms_outbox add column if not exists audience text not null default 'client';
alter table public.sms_outbox add column if not exists dedupe_key text;
alter table public.sms_outbox drop constraint if exists sms_outbox_audience_check;
alter table public.sms_outbox add constraint sms_outbox_audience_check check (audience in ('client', 'vendeur', 'livreur', 'equipe'));
alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in (
  'en_route', 'proche', 'vendeur', 'attente', 'commande', 'annule', 'plafond', 'versement',
  'alerte_confirmation', 'alerte_bloque', 'alerte_litige', 'alerte_abime', 'alerte_retrait', 'alerte_especes', 'alerte_passerelle', 'resume'));
create unique index if not exists sms_outbox_dedupe_key on public.sms_outbox (dedupe_key) where dedupe_key is not null;
comment on column public.sms_outbox.audience is 'Destinataire : client, vendeur, livreur ou equipe (alertes, §77)';
comment on column public.sms_outbox.dedupe_key is 'Clé anti-doublon d''un SMS sans colis ou d''une alerte (§77)';
update public.sms_outbox set audience = 'vendeur' where kind = 'vendeur' and audience = 'client';

-- ── 2. Numéros d'alerte de l'équipe ──────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.team_alert_phones (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^\+[0-9]{8,15}$'),
  label text not null check (length(label) between 1 and 60),
  active boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
comment on table public.team_alert_phones is 'Numéros qui reçoivent les alertes SMS de l''équipe (fondateur, admins), gérés dans Console → SMS (§77)';
alter table public.team_alert_phones enable row level security;
revoke all on public.team_alert_phones from anon, authenticated;
grant select on public.team_alert_phones to authenticated;
drop policy if exists team_alert_phones_read on public.team_alert_phones;
create policy team_alert_phones_read on public.team_alert_phones for select to authenticated using (public.is_admin());

create or replace function public.fn_console_alert_phone_add(p_phone text, p_label text) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_phone text := private.sms_phone(p_phone); v_label text := nullif(btrim(coalesce(p_label, '')), ''); v uuid;
begin
  if not public.fn_is_fondateur() then raise exception 'réservé au fondateur'; end if;
  if v_phone is null then raise exception 'numéro illisible (ex. 620 00 00 00 ou +224 620 00 00 00)'; end if;
  if v_label is null then raise exception 'indiquez à qui est ce numéro'; end if;
  if (select count(*) from public.team_alert_phones) >= 10 then raise exception '10 numéros au plus'; end if;
  insert into public.team_alert_phones (phone, label) values (v_phone, left(v_label, 60))
  on conflict (phone) do update set label = excluded.label, active = true returning id into v;
  perform private.journal('alerte_numero_ajoute', 'alertes', v::text, jsonb_build_object('nom', left(v_label, 60), 'fin', right(v_phone, 2)));
  return v;
end $$;

create or replace function public.fn_console_alert_phone_set(p_id uuid, p_active boolean) returns boolean
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not public.fn_is_fondateur() then raise exception 'réservé au fondateur'; end if;
  update public.team_alert_phones set active = p_active where id = p_id;
  if not found then raise exception 'numéro introuvable'; end if;
  perform private.journal(case when p_active then 'alerte_numero_active' else 'alerte_numero_coupe' end, 'alertes', p_id::text, '{}'::jsonb);
  return p_active;
end $$;

create or replace function public.fn_console_alert_phone_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.team_alert_phones;
begin
  if not public.fn_is_fondateur() then raise exception 'réservé au fondateur'; end if;
  delete from public.team_alert_phones where id = p_id returning * into r;
  if not found then raise exception 'numéro introuvable'; end if;
  perform private.journal('alerte_numero_retire', 'alertes', p_id::text, jsonb_build_object('nom', r.label, 'fin', right(r.phone, 2)));
end $$;
revoke all on function public.fn_console_alert_phone_add(text, text), public.fn_console_alert_phone_set(uuid, boolean), public.fn_console_alert_phone_remove(uuid) from public, anon;
grant execute on function public.fn_console_alert_phone_add(text, text), public.fn_console_alert_phone_set(uuid, boolean), public.fn_console_alert_phone_remove(uuid) to authenticated;

-- ── 3. Mise en file d'un SMS sans colis, et d'une alerte à toute l'équipe ────────────────────────────────────────────────
create or replace function private.sms_direct(p_kind text, p_audience text, p_phone text, p_body text, p_key text, p_parcel uuid default null, p_order uuid default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_phone text := private.sms_phone(p_phone);
begin
  if v_phone is null or p_body is null then return; end if;
  insert into public.sms_outbox (kind, audience, parcel_id, order_id, to_phone, body, dedupe_key)
  values (p_kind, p_audience, p_parcel, p_order, v_phone, left(p_body, 320), p_key)
  on conflict do nothing;
exception when others then
  -- Comme sms_enqueue : un SMS ne bloque jamais l'action qui l'a déclenché.
  raise warning 'sms_direct(%, %) : %', p_kind, p_key, sqlerrm;
end $$;

-- Une alerte = un SMS par numéro actif (clé : alerte + numéro) et, toujours, une notification dans la Console.
create or replace function private.sms_team(p_kind text, p_body text, p_key text, p_title text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare t record;
begin
  for t in select phone from public.team_alert_phones where active loop
    perform private.sms_direct(p_kind, 'equipe', t.phone, 'Hailand ALERTE : ' || p_body, p_key || ':' || t.phone);
  end loop;
  if p_title is not null then
    begin perform private.notify_admins('alerte', p_title, left(p_body, 200), p_link);
    exception when others then raise warning 'sms_team(%) notification : %', p_key, sqlerrm; end;
  end if;
exception when others then
  raise warning 'sms_team(%) : %', p_key, sqlerrm;
end $$;
revoke all on function private.sms_direct(text, text, text, text, text, uuid, uuid), private.sms_team(text, text, text, text, text) from public, anon, authenticated;

-- ── 4. Alertes sur événement ─────────────────────────────────────────────────────────────────────────────────────────────
create or replace function private.alerte_litige() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare shop text; total integer;
begin
  select s.name, p.subtotal_gnf + p.delivery_fee_gnf into shop, total from public.parcels p join public.shops s on s.id = p.shop_id where p.id = new.parcel_id;
  perform private.sms_team('alerte_litige', 'un client signale un probleme sur un colis ' || left(coalesce(shop, ''), 30) || ' (' || public.fn_gnf(coalesce(total, 0))
    || ' GNF). A trancher : ' || private.setting_text('console_url', 'https://hailand-console.vercel.app') || '/litiges', 'litige:' || new.id);
  return new;
end $$;
drop trigger if exists disputes_alerte on public.disputes;
create trigger disputes_alerte after insert on public.disputes for each row execute function private.alerte_litige();

create or replace function private.alerte_abime() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare shop text;
begin
  if new.incident_kind = 'abime' and old.incident_kind is distinct from 'abime' then
    select name into shop from public.shops where id = new.shop_id;
    perform private.sms_team('alerte_abime', 'colis ' || left(coalesce(shop, ''), 30) || ' signale abime par le livreur, client rembourse. Photo : '
      || private.setting_text('console_url', 'https://hailand-console.vercel.app') || '/incidents', 'abime:' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists parcels_alerte_abime on public.parcels;
create trigger parcels_alerte_abime after update of incident_kind on public.parcels for each row execute function private.alerte_abime();

create or replace function private.alerte_retrait() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare who text;
begin
  if new.status <> 'demande' then return new; end if;
  select coalesce((select 'la boutique ' || name from public.shops where id = new.shop_id), (select 'le livreur ' || full_name from public.couriers where user_id = new.courier_id), 'un compte') into who;
  perform private.sms_team('alerte_retrait', left(who, 45) || ' demande un retrait de ' || public.fn_gnf(new.amount_gnf) || ' GNF (' || new.method || '). A envoyer : '
    || private.setting_text('console_url', 'https://hailand-console.vercel.app') || '/argent', 'retrait:' || new.id);
  return new;
end $$;
drop trigger if exists payout_requests_alerte on public.payout_requests;
create trigger payout_requests_alerte after insert on public.payout_requests for each row execute function private.alerte_retrait();

-- Livreur : plafond d'espèces atteint (au passage du seuil seulement) → SMS au livreur et alerte à l'équipe.
create or replace function private.alerte_plafond() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare phone text;
begin
  if new.cash_balance_gnf >= new.cash_limit_gnf and new.cash_limit_gnf > 0 and old.cash_balance_gnf < old.cash_limit_gnf then
    select coalesce(new.phone, u.phone) into phone from auth.users u where u.id = new.user_id;
    perform private.sms_direct('plafond', 'livreur', coalesce(phone, new.phone), 'Hailand Flotte : vous avez ' || public.fn_gnf(new.cash_balance_gnf)
      || ' GNF d''especes, plafond atteint. Reversez-les a Hailand pour recevoir a nouveau des missions payables a la livraison.',
      'plafond:' || new.user_id || ':' || extract(epoch from now())::bigint);
    perform private.sms_team('alerte_especes', 'le livreur ' || left(new.full_name, 30) || ' a ' || public.fn_gnf(new.cash_balance_gnf)
      || ' GNF d''especes (plafond atteint). A recuperer : ' || private.setting_text('console_url', 'https://hailand-console.vercel.app') || '/livreurs',
      'especes:' || new.user_id || ':' || extract(epoch from now())::bigint);
  end if;
  return new;
end $$;
drop trigger if exists couriers_alerte_plafond on public.couriers;
create trigger couriers_alerte_plafond after update of cash_balance_gnf, cash_limit_gnf on public.couriers for each row execute function private.alerte_plafond();

-- Versement envoyé → SMS au vendeur (propriétaire, sinon WhatsApp de la boutique) ou au livreur.
create or replace function private.sms_versement() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare phone text; body text := 'HailandX : versement de ' || public.fn_gnf(new.amount_gnf) || ' GNF envoye sur votre compte ' || new.method
  || ' ' || chr(8226) || chr(8226) || right(new.account_number, 2) || '. Merci de votre confiance.';
begin
  if new.shop_id is not null then
    select coalesce(private.sms_phone(u.phone), private.sms_phone(s.whatsapp)) into phone
      from public.shops s left join public.shop_members m on m.shop_id = s.id and m.role = 'proprietaire' left join auth.users u on u.id = m.user_id
     where s.id = new.shop_id order by u.phone is null limit 1;
    perform private.sms_direct('versement', 'vendeur', phone, replace(body, chr(8226), '*'), 'versement:' || new.id);
  else
    select coalesce(c.phone, u.phone) into phone from public.couriers c left join auth.users u on u.id = c.user_id where c.user_id = new.courier_id;
    perform private.sms_direct('versement', 'livreur', phone, replace(body, chr(8226), '*'), 'versement:' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists payouts_sms on public.payouts;
create trigger payouts_sms after insert on public.payouts for each row execute function private.sms_versement();
revoke all on function private.alerte_litige(), private.alerte_abime(), private.alerte_retrait(), private.alerte_plafond(), private.sms_versement() from public, anon, authenticated;

-- ── 5. Alertes périodiques, bilan du soir, veille du téléphone passerelle ────────────────────────────────────────────────
insert into public.settings (key, value) values ('alerte_confirmation_min', '15'), ('alerte_bloque_min', '45'), ('alertes_resume', '1') on conflict (key) do nothing;

create or replace function private.sms_alertes_periodiques() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; n integer := 0; console text := private.setting_text('console_url', 'https://hailand-console.vercel.app');
  conf integer := private.setting_int('alerte_confirmation_min', 15); bloque integer := private.setting_int('alerte_bloque_min', 45);
begin
  -- Commandes à confirmer par téléphone depuis trop longtemps (dernières 24 h : on ne réveille pas de vieilles commandes).
  for r in select o.id, o.total_gnf, o.payment_method, o.created_at from public.orders o
            where o.confirmation = 'a_confirmer' and o.created_at < now() - make_interval(mins => conf) and o.created_at > now() - interval '24 hours'
              and not exists (select 1 from public.sms_outbox s where s.dedupe_key like 'confirm:' || o.id || ':%') loop
    perform private.sms_team('alerte_confirmation', 'commande de ' || public.fn_gnf(r.total_gnf) || ' GNF ('
      || case when r.payment_method = 'livraison' then 'especes' else 'payee en ligne' end || ') a confirmer depuis '
      || floor(extract(epoch from now() - r.created_at) / 60) || ' min. Appelez le client : ' || console || '/confirmations', 'confirm:' || r.id);
    n := n + 1;
  end loop;
  -- Colis prêts sans livreur, à livrer aujourd'hui.
  for r in select p.id, s.name, p.ready_at since from public.parcels p join public.orders o on o.id = p.order_id join public.shops s on s.id = p.shop_id
            where p.status = 'mission_proposee' and (o.delivery_date is null or o.delivery_date <= current_date)
              and p.ready_at < now() - make_interval(mins => bloque) and p.ready_at > now() - interval '24 hours'
              and not exists (select 1 from public.sms_outbox x where x.dedupe_key like 'bloque:' || p.id || ':%') loop
    perform private.sms_team('alerte_bloque', 'colis ' || left(coalesce(r.name, ''), 30) || ' pret depuis ' || floor(extract(epoch from now() - r.since) / 60)
      || ' min, aucun livreur ne l''a accepte. Voir : ' || console, 'bloque:' || r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Bilan du jour (Conakry = UTC), un SMS par numéro.
create or replace function private.sms_resume_du_jour() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c integer; ca bigint; remis integer; annul integer; inc integer; ok integer; ko integer;
begin
  if private.setting_text('alertes_resume', '1') <> '1' then return; end if;
  select count(*), coalesce(sum(total_gnf), 0) into c, ca from public.orders where created_at::date = current_date;
  remis := (select count(*) from public.parcels where status = 'remis' and delivered_at::date = current_date);
  annul := (select count(*) from public.delivery_events where kind = 'annule' and created_at::date = current_date);
  inc := (select count(*) from public.parcels where incident_at::date = current_date);
  ok := (select count(*) from public.sms_outbox where created_at::date = current_date and status in ('remis', 'envoye'));
  ko := (select count(*) from public.sms_outbox where created_at::date = current_date and status in ('echec', 'abandonne'));
  perform private.sms_team('resume', 'bilan du ' || to_char(current_date, 'DD/MM') || ' : ' || c || ' commande' || case when c > 1 then 's' else '' end
    || ' (' || public.fn_gnf(ca::integer) || ' GNF), ' || remis || ' remise' || case when remis > 1 then 's' else '' end || ', ' || annul || ' annulation'
    || case when annul > 1 then 's' else '' end || ', ' || inc || ' incident' || case when inc > 1 then 's' else '' end
    || '. SMS : ' || ok || ' partis, ' || ko || ' en echec.', 'resume:' || current_date);
end $$;

-- Veille du téléphone passerelle, appelée par le serveur (/api/sms/veille) qui seul connaît la passerelle.
-- Renvoie 'alerte' (hors ligne depuis 15 min, une fois toutes les 2 h), 'retour' (de nouveau en ligne) ou 'rien',
-- et les numéros à prévenir (le serveur leur écrit par Twilio : la passerelle ne peut pas annoncer sa propre panne).
create table if not exists private.sms_veille (cle text primary key, valeur timestamptz);
create or replace function public.fn_sms_veille(p_en_ligne boolean, p_vu timestamptz)
returns table (action text, phones text[])
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare hors timestamptz; derniere timestamptz; nums text[];
begin
  select array_agg(phone) into nums from public.team_alert_phones where active;
  select valeur into hors from private.sms_veille where cle = 'hors_ligne_depuis';
  select valeur into derniere from private.sms_veille where cle = 'derniere_alerte';
  if p_en_ligne then
    if hors is not null then
      delete from private.sms_veille where cle in ('hors_ligne_depuis', 'derniere_alerte');
      perform private.sms_team('alerte_passerelle', 'le telephone SMS est de nouveau en ligne. Les SMS en attente partent.', 'passerelle-retour:' || extract(epoch from now())::bigint,
        'Téléphone SMS de nouveau en ligne', '/console/sms');
      return query select 'retour'::text, nums;
      return;
    end if;
    return query select 'rien'::text, nums;
    return;
  end if;
  insert into private.sms_veille (cle, valeur) values ('hors_ligne_depuis', coalesce(p_vu, now())) on conflict (cle) do nothing;
  select valeur into hors from private.sms_veille where cle = 'hors_ligne_depuis';
  if hors < now() - interval '15 minutes' and (derniere is null or derniere < now() - interval '2 hours') then
    insert into private.sms_veille (cle, valeur) values ('derniere_alerte', now()) on conflict (cle) do update set valeur = excluded.valeur;
    perform private.notify_admins('alerte', 'Téléphone SMS hors ligne', 'Plus de nouvelles depuis ' || to_char(hors, 'HH24:MI') || ' : vérifiez qu''il est allumé, chargé et connecté.', '/console/sms');
    return query select 'alerte'::text, nums;
    return;
  end if;
  return query select 'rien'::text, nums;
end $$;
revoke all on function private.sms_alertes_periodiques(), private.sms_resume_du_jour() from public, anon, authenticated;
revoke all on function public.fn_sms_veille(boolean, timestamptz) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.fn_sms_veille(boolean, timestamptz) to service_role;
  end if;
end $$;

-- Demande d'envoi au serveur HailandX (pg_net) : sans elle, une alerte attendrait qu'une page ou la Flotte vide la file.
create or replace function private.sms_appel_serveur(p_path text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net') then
    execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := ''{"Content-Type": "application/json"}''::jsonb)'
      using private.setting_text('hailandx_url', 'https://hailandx-hdxk.vercel.app') || p_path;
  end if;
exception when others then
  raise warning 'sms_appel_serveur(%) : %', p_path, sqlerrm;
end $$;

-- Chaque minute : alertes périodiques, puis envoi s'il y a quelque chose en file.
create or replace function private.sms_minute() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.sms_alertes_periodiques();
  if exists (select 1 from public.sms_outbox where status = 'a_envoyer' or (status = 'echec' and attempts < 3 and created_at > now() - interval '6 hours')) then
    perform private.sms_appel_serveur('/api/sms/envoyer');
  end if;
end $$;
revoke all on function private.sms_appel_serveur(text), private.sms_minute() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname in ('hailandx-sms-minute', 'hailandx-sms-veille', 'hailandx-sms-bilan');
    perform cron.schedule('hailandx-sms-minute', '* * * * *', 'select private.sms_minute()');
    perform cron.schedule('hailandx-sms-veille', '*/5 * * * *', 'select private.sms_appel_serveur(''/api/sms/veille'')');
    perform cron.schedule('hailandx-sms-bilan', '3 20 * * *', 'select private.sms_resume_du_jour()');
  end if;
end $$;
