-- Refonte de la Console, lot R6 (HAILANDX.md §105.6) : santé du système et anomalies, clôture de journée, notes internes.
-- À appliquer seulement avec l'accord du fondateur. Une petite table (notes_internes) + 4 fonctions ; aucune donnée existante modifiée.
begin;

-- Notes internes de l'équipe sur une fiche (colis, personne, boutique). Jamais visibles des clients, vendeurs ni livreurs ; ne s'effacent pas.
create table if not exists public.notes_internes (
  id bigint generated always as identity primary key,
  cible text not null check (cible ~ '^(colis|personne|boutique):[0-9a-fA-F-]{36}$'),
  texte text not null check (length(btrim(texte)) between 2 and 1000),
  auteur uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists notes_internes_cible on public.notes_internes (cible, created_at desc);
alter table public.notes_internes enable row level security;
revoke all on public.notes_internes from anon, authenticated;
grant select on public.notes_internes to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notes_internes' and policyname = 'notes_internes_lecture_equipe') then
    create policy notes_internes_lecture_equipe on public.notes_internes for select to authenticated using (public.is_admin());
  end if;
end $$;

create or replace function public.fn_console_note_ajouter(p_cible text, p_texte text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  if p_cible is null or p_cible !~ '^(colis|personne|boutique):[0-9a-fA-F-]{36}$' then raise exception 'fiche inconnue'; end if;
  if length(btrim(coalesce(p_texte, ''))) < 2 then raise exception 'note vide'; end if;
  insert into public.notes_internes (cible, texte) values (p_cible, left(btrim(p_texte), 1000));
end $$;

create or replace function public.fn_console_notes(p_cible text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'texte', n.texte, 'le', n.created_at,
      'auteur', coalesce(nullif(btrim(a.full_name), ''), 'Équipe')) order by n.created_at desc)
    from public.notes_internes n left join public.agents a on a.id = n.auteur where n.cible = p_cible), '[]'::jsonb);
end $$;

-- Santé du système et anomalies : l'état des services dont dépend Hailand, et les situations anormales repérées par des règles simples.
create or replace function public.fn_console_sante() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare v_hors timestamptz; v_taches jsonb := null; v_anomalies jsonb;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  select valeur into v_hors from private.sms_veille where cle = 'hors_ligne_depuis';
  -- Tâches automatiques (pg_cron) : dernière exécution de chacune. Absent sur un banc d'essai : on le dit au lieu d'échouer.
  begin
    execute $q$select jsonb_agg(jsonb_build_object('nom', j.jobname, 'statut', d.status, 'fin', d.end_time) order by j.jobname)
      from cron.job j left join lateral (select status, end_time from cron.job_run_details r where r.jobid = j.jobid order by end_time desc nulls last limit 1) d on true$q$ into v_taches;
  exception when others then v_taches := null;
  end;
  v_anomalies := coalesce((select jsonb_agg(a) from (
    -- Colis en livraison depuis plus de 3 h
    select jsonb_build_object('regle', 'livraison_longue', 'id', p.id, 'texte', 'Colis ' || upper(left(replace(p.id::text, '-', ''), 6)) || ' en livraison depuis ' || floor(extract(epoch from now() - p.picked_up_at) / 3600) || ' h', 'lien', '/colis/' || p.id) a
      from public.parcels p where p.status = 'retire' and p.picked_up_at < now() - interval '3 hours'
    union all
    -- Livreur avec un colis en main mais sans position depuis 30 min
    select jsonb_build_object('regle', 'livreur_muet', 'id', c.user_id, 'texte', coalesce(c.full_name, 'Un livreur') || ' a un colis en main mais n''envoie plus sa position depuis ' || floor(extract(epoch from now() - c.last_seen_at) / 60) || ' min', 'lien', '/dossiers/' || c.user_id)
      from public.couriers c where c.last_seen_at < now() - interval '30 minutes' and exists (select 1 from public.parcels p where p.courier_id = c.user_id and p.status in ('accepte', 'retire'))
    union all
    -- Code de remise faux au moins 2 fois en 7 jours pour un même livreur
    select jsonb_build_object('regle', 'codes_faux', 'id', e.actor_id, 'texte', coalesce(max(c.full_name), 'Un livreur') || ' : ' || count(*) || ' codes de remise faux en 7 jours', 'lien', '/dossiers/' || e.actor_id)
      from public.delivery_events e left join public.couriers c on c.user_id = e.actor_id
     where e.kind = 'code_faux' and e.created_at > now() - interval '7 days' and e.actor_id is not null group by e.actor_id having count(*) >= 2
    union all
    -- Boutique qui annule souvent (3 colis ou plus en 7 jours)
    select jsonb_build_object('regle', 'boutique_annule', 'id', s.id, 'texte', s.name || ' a annulé ' || count(*) || ' colis en 7 jours', 'lien', '/dossiers/' || s.owner_id)
      from public.parcels p join public.shops s on s.id = p.shop_id
     where p.status = 'annule' and p.cancelled_by = 'vendeur' and p.created_at > now() - interval '7 days' group by s.id, s.name, s.owner_id having count(*) >= 3
    union all
    -- Même numéro client : 3 commandes annulées ou plus en 7 jours
    select jsonb_build_object('regle', 'client_annule', 'id', o.buyer_phone, 'texte', 'Le numéro ' || o.buyer_phone || ' a ' || count(distinct o.id) || ' commandes annulées en 7 jours', 'lien', '/dossiers/' || max(o.buyer_id::text))
      from public.orders o join public.parcels p on p.order_id = o.id
     where p.status = 'annule' and o.created_at > now() - interval '7 days' and o.buyer_phone is not null group by o.buyer_phone having count(distinct o.id) >= 3
  ) t), '[]'::jsonb);
  return jsonb_build_object(
    'sms', jsonb_build_object(
      'passerelle_hors_ligne_depuis', v_hors,
      'en_attente', (select count(*) from public.sms_outbox where status in ('a_envoyer', 'envoi')),
      'plus_ancien_en_attente', (select min(created_at) from public.sms_outbox where status in ('a_envoyer', 'envoi')),
      'partis_24h', (select count(*) from public.sms_outbox where created_at > now() - interval '24 hours' and status in ('envoye', 'remis')),
      'echecs_24h', (select count(*) from public.sms_outbox where created_at > now() - interval '24 hours' and status in ('echec', 'abandonne')),
      'dernier_parti', (select max(sent_at) from public.sms_outbox)),
    'paiement', jsonb_build_object('mode', (select value from public.settings where key = 'payment_mode'),
      'dernier_paiement_en_ligne', (select max(created_at) from public.orders where payment_method <> 'livraison' and payment_status in ('bloque', 'libere'))),
    'resume_du_soir', (select value from public.settings where key = 'alertes_resume'),
    'taches', v_taches,
    'anomalies', v_anomalies);
end $$;

-- Clôture de journée : inscrit au journal ce qui reste ouvert au moment de clôturer, avec la note de la personne.
create or replace function public.fn_console_cloturer(p_bilan jsonb, p_note text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  if exists (select 1 from public.console_journal where action = 'journee_cloturee' and target_id = current_date::text) then
    raise exception 'la journée est déjà clôturée';
  end if;
  perform private.journal('journee_cloturee', 'journee', current_date::text, coalesce(p_bilan, '{}'::jsonb), nullif(btrim(coalesce(p_note, '')), ''));
end $$;

revoke all on function public.fn_console_note_ajouter(text, text), public.fn_console_notes(text), public.fn_console_sante(), public.fn_console_cloturer(jsonb, text) from public, anon;
grant execute on function public.fn_console_note_ajouter(text, text), public.fn_console_notes(text), public.fn_console_sante(), public.fn_console_cloturer(jsonb, text) to authenticated;

commit;
