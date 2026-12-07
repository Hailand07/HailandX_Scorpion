-- Lot C8 (HAILANDX.md §104.4), second temps : le versement direct n'est plus possible, tout passe par
-- fn_versement_preparer puis fn_versement_decider (rôle finance). Autorisé par le fondateur le 2026-12-07.
-- ⚠️ À appliquer en production APRÈS la mise en ligne de la Console qui utilise l'approbation (sinon le bouton « Versé »
-- de l'ancienne Console échoue). fn_versement_decider, qui appartient au propriétaire de la base, continue de l'appeler.
revoke execute on function public.fn_payout_record(text, uuid, integer, text) from public, anon, authenticated;
