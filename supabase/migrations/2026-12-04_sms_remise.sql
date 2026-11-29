-- 2026-12-04 — HAILANDX.md §75 : SMS envoyés par la passerelle Android du fondateur (sms-gate.app), avec la confirmation de remise.
-- La passerelle prévient notre serveur (/api/sms/passerelle, signature vérifiée) quand un SMS est remis au téléphone du client
-- ou a échoué ; la file des SMS (§72) l'enregistre :
--  * statut 'remis' (SMS arrivé sur le téléphone du destinataire) et colonne delivered_at ;
--  * échec signalé après coup : statut 'echec' (nouvel essai automatique, 3 au plus, puis 'abandonne'), avec la raison ;
--  * fn_sms_delivery : réservée au serveur d'envoi (service_role), comme fn_sms_claim et fn_sms_result.
-- Ajouts seulement (colonne, valeur autorisée, fonction). Aucune suppression de données.

alter table public.sms_outbox add column if not exists delivered_at timestamptz;
comment on column public.sms_outbox.delivered_at is 'SMS remis au téléphone du destinataire (confirmation de la passerelle, §75)';
alter table public.sms_outbox drop constraint if exists sms_outbox_status_check;
alter table public.sms_outbox add constraint sms_outbox_status_check
  check (status in ('a_envoyer', 'envoi', 'envoye', 'simule', 'echec', 'abandonne', 'remis'));
create index if not exists sms_outbox_provider_ref_idx on public.sms_outbox (provider_ref) where provider_ref is not null;

create or replace function public.fn_sms_delivery(p_ref text, p_event text, p_reason text default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  if p_ref is null or p_event not in ('remis', 'echec') then return 'ignore'; end if;
  if p_event = 'remis' then
    update public.sms_outbox set status = 'remis', delivered_at = now() where provider_ref = p_ref and status in ('envoye', 'echec');
  else
    update public.sms_outbox set status = case when attempts >= 3 then 'abandonne' else 'echec' end,
      error = left('passerelle : ' || coalesce(nullif(btrim(p_reason), ''), 'échec d''envoi'), 300)
     where provider_ref = p_ref and status = 'envoye';
  end if;
  get diagnostics n = row_count;
  return case when n > 0 then 'ok' else 'inconnu' end;
end $$;
revoke all on function public.fn_sms_delivery(text, text, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.fn_sms_delivery(text, text, text) to service_role;
  end if;
end $$;
