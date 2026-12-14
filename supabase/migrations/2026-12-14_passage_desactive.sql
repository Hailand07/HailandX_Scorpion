-- §118 — Sécurité des comptes : le passage de session entre applications est SUPPRIMÉ.
-- Un code ?passage=… dans une adresse partagée (lien de suivi, boutique…) connectait n'importe quel téléphone au compte de
-- l'expéditeur, et remplaçait sans prévenir une session déjà ouverte. Les applications n'en créent ni n'en échangent plus ;
-- ici, la base refuse aussi pour les anciennes versions encore en cache, et les codes non utilisés sont effacés.
-- À APPLIQUER UNIQUEMENT AVEC L'ACCORD DU FONDATEUR (base de production sans sauvegarde).

create or replace function public.fn_passage_creer(p_cible text)
returns text language plpgsql security definer set search_path = public as $$
begin
  raise exception 'passage désactivé (sécurité) : connectez-vous avec votre numéro et le code SMS';
end $$;

create or replace function public.fn_passage_consommer(p_code text, p_cible text)
returns uuid language sql security definer set search_path = public as $$ select null::uuid $$;

revoke execute on function public.fn_passage_creer(text) from public, anon;
grant execute on function public.fn_passage_creer(text) to authenticated;
revoke execute on function public.fn_passage_consommer(text, text) from public, anon, authenticated;
grant execute on function public.fn_passage_consommer(text, text) to service_role;

delete from public.account_passages where utilise_le is null;
