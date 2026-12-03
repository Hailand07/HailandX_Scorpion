-- 2026-12-16 — HAILANDX.md §94, phase 2 et décisions du fondateur (2026-12-02/03) : comptes et connexion.
-- 1. Fondateurs (comptes admin actifs de `agents`) : pas de code SMS. Après le numéro, l'écran les reconnaît (prénom) et demande leur
--    code d'accès personnel (le mot de passe de leur compte Supabase). Décision du fondateur : qu'un inconnu tape le numéro d'un
--    fondateur et voie l'écran du code d'accès est accepté (sans le code, pas d'accès).
-- 2. Vendeurs et livreurs : code secret à 4 chiffres, enregistré chiffré (bcrypt) dans `codes_secrets`, illisible par tous (même
--    l'équipe) ; 5 erreurs = 15 minutes de blocage ; un nouveau code (oubli) exige une connexion par code SMS de moins de 10 minutes.
-- 3. Actions d'argent (demande de retrait, moyen de versement) refusées sans code secret validé dans les 10 dernières minutes
--    (CODE_SECRET_REQUIS), contrôlé par la base. Les fondateurs (code d'accès) n'en ont pas besoin.
-- Ajouts seulement (une table, des fonctions, deux déclencheurs) ; aucune donnée existante modifiée.

-- ── 1. Fondateurs ────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Prénom du fondateur qui a ce numéro (pour l'accueil), sinon rien. Le numéro s'écrit avec ou sans +, espaces, tirets.
create or replace function public.fn_connexion_fondateur(p_phone text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(nullif(split_part(btrim(coalesce(nullif(btrim(u.raw_user_meta_data->>'first_name'), ''),
                                                    nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), a.full_name, '')), ' ', 1), ''), '')
    from public.agents a join auth.users u on u.id = a.id
   where a.active and a.role = 'admin'
     and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 9
     and u.phone = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
   limit 1
$$;
revoke all on function public.fn_connexion_fondateur(text) from public;
grant execute on function public.fn_connexion_fondateur(text) to anon, authenticated;

-- ── 2. Code secret ───────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.codes_secrets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  echecs integer not null default 0 check (echecs between 0 and 5),
  bloque_jusqu timestamptz,
  valide_le timestamptz,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
comment on table public.codes_secrets is 'Code secret à 4 chiffres des vendeurs et livreurs, chiffré (bcrypt) ; jamais lisible, même par l''équipe (§94)';
comment on column public.codes_secrets.code_hash is 'Code chiffré (bcrypt) : impossible de retrouver les chiffres';
comment on column public.codes_secrets.echecs is 'Erreurs de suite (5 = blocage de 15 minutes)';
comment on column public.codes_secrets.bloque_jusqu is 'Bloqué jusqu''à cette heure après 5 erreurs';
comment on column public.codes_secrets.valide_le is 'Dernière saisie juste : les actions d''argent sont permises 10 minutes après';
alter table public.codes_secrets enable row level security;
revoke all on public.codes_secrets from public, anon, authenticated;

-- Connexion par code SMS de moins de p_minutes (jeton de session : méthode « otp » et son heure).
create or replace function private.connexion_sms_recente(p_minutes integer) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) e
                  where e->>'method' in ('otp', 'sms') and coalesce((e->>'timestamp')::bigint, 0) >= extract(epoch from now())::bigint - p_minutes * 60)
$$;
revoke all on function private.connexion_sms_recente(integer) from public, anon, authenticated;

-- État pour l'écran : code choisi ? bloqué jusqu'à quand ? encore valide pour une action d'argent ?
create or replace function public.fn_code_secret_etat()
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object(
    'defini', c.user_id is not null,
    'bloque_jusqu', case when c.bloque_jusqu > now() then c.bloque_jusqu end,
    'valide', coalesce(c.valide_le > now() - interval '10 minutes', false),
    'peut_changer', c.user_id is null or private.connexion_sms_recente(10))
    from (select auth.uid() uid) me left join public.codes_secrets c on c.user_id = me.uid
   where me.uid is not null
$$;
revoke all on function public.fn_code_secret_etat() from public, anon;
grant execute on function public.fn_code_secret_etat() to authenticated;

-- Choisir le code (la première fois), ou un nouveau après « Code secret oublié » (connexion par code SMS de moins de 10 minutes).
create or replace function public.fn_code_secret_definir(p_code text)
returns void language plpgsql security definer set search_path = public, private, extensions, pg_temp as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'connexion requise' using errcode = '42501'; end if;
  if coalesce(p_code, '') !~ '^[0-9]{4}$' then raise exception 'CODE_INVALIDE' using hint = 'Le code secret fait 4 chiffres.'; end if;
  if p_code ~ '^(.)\1{3}$' or position(p_code in '01234567890') > 0 or position(p_code in '09876543210') > 0 then
    raise exception 'CODE_TROP_SIMPLE' using hint = 'Trop facile à deviner (1234, 0000…). Choisissez-en un autre.';
  end if;
  if exists (select 1 from public.codes_secrets where user_id = u) and not private.connexion_sms_recente(10) then
    raise exception 'CODE_DEJA_DEFINI' using hint = 'Pour changer de code secret, touchez « Code secret oublié » : un code SMS vous sera envoyé.';
  end if;
  insert into public.codes_secrets (user_id, code_hash, echecs, bloque_jusqu, valide_le, modifie_le)
  values (u, crypt(p_code, gen_salt('bf', 8)), 0, null, now(), now())
  on conflict (user_id) do update set code_hash = excluded.code_hash, echecs = 0, bloque_jusqu = null, valide_le = now(), modifie_le = now();
end $$;
revoke all on function public.fn_code_secret_definir(text) from public, anon;
grant execute on function public.fn_code_secret_definir(text) to authenticated;

-- Vérifier le code. Renvoie {ok, restants, bloque_jusqu} (pas d'exception : le compteur d'erreurs doit être enregistré).
create or replace function public.fn_code_secret_verifier(p_code text)
returns jsonb language plpgsql security definer set search_path = public, private, extensions, pg_temp as $$
declare c public.codes_secrets;
begin
  if auth.uid() is null then raise exception 'connexion requise' using errcode = '42501'; end if;
  select * into c from public.codes_secrets where user_id = auth.uid() for update;
  if not found then raise exception 'CODE_NON_DEFINI' using hint = 'Choisissez d''abord votre code secret.'; end if;
  if c.bloque_jusqu > now() then return jsonb_build_object('ok', false, 'restants', 0, 'bloque_jusqu', c.bloque_jusqu); end if;
  if coalesce(p_code, '') ~ '^[0-9]{4}$' and crypt(p_code, c.code_hash) = c.code_hash then
    update public.codes_secrets set echecs = 0, bloque_jusqu = null, valide_le = now() where user_id = c.user_id;
    return jsonb_build_object('ok', true, 'restants', 5, 'bloque_jusqu', null);
  end if;
  if c.echecs + 1 >= 5 then
    update public.codes_secrets set echecs = 0, bloque_jusqu = now() + interval '15 minutes', valide_le = null where user_id = c.user_id;
    return jsonb_build_object('ok', false, 'restants', 0, 'bloque_jusqu', now() + interval '15 minutes');
  end if;
  update public.codes_secrets set echecs = c.echecs + 1, bloque_jusqu = null where user_id = c.user_id;
  return jsonb_build_object('ok', false, 'restants', 5 - (c.echecs + 1), 'bloque_jusqu', null);
end $$;
revoke all on function public.fn_code_secret_verifier(text) from public, anon;
grant execute on function public.fn_code_secret_verifier(text) to authenticated;

-- ── 3. Actions d'argent : code secret validé dans les 10 dernières minutes ───────────────────────────────────────────────
create or replace function private.exiger_code_secret() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  -- Serveur (pas d'utilisateur), équipe et fondateurs (connectés par code d'accès) : pas de code secret.
  if auth.uid() is null or public.is_admin() then return new; end if;
  if not exists (select 1 from public.codes_secrets where user_id = auth.uid() and valide_le > now() - interval '10 minutes') then
    raise exception 'CODE_SECRET_REQUIS' using hint = 'Entrez votre code secret pour confirmer.';
  end if;
  return new;
end $$;
revoke all on function private.exiger_code_secret() from public, anon, authenticated;
drop trigger if exists payout_requests_code_secret on public.payout_requests;
create trigger payout_requests_code_secret before insert on public.payout_requests for each row execute function private.exiger_code_secret();
drop trigger if exists payout_methods_code_secret on public.payout_methods;
create trigger payout_methods_code_secret before insert or update on public.payout_methods for each row execute function private.exiger_code_secret();
