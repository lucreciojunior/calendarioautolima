-- =====================================================================
-- Auto Lima Calendário — banco de dados (Supabase / Postgres)
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo > Run.
-- Pode rodar de novo sem perder dados (o admin só é criado se não existir).
--
-- Segurança:
--  * As tabelas têm RLS ligado e nenhuma política: ninguém lê ou grava direto.
--  * O site só acessa o banco pelas funções app_* abaixo, que exigem uma
--    sessão válida (token criado no login).
--  * Senhas são guardadas com bcrypt (pgcrypto), nunca em texto.
--  * 5 senhas erradas seguidas bloqueiam o usuário por 5 minutos.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- tabelas ----------
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  must_change boolean not null default false,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists app_users_username_key on public.app_users (lower(username));

create table if not exists public.app_sessions (
  token text primary key,
  user_id uuid not null references public.app_users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Os dados da escala (equipe, configurações e ajustes) em um único documento.
create table if not exists public.app_state (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.app_users enable row level security;
alter table public.app_sessions enable row level security;
alter table public.app_state enable row level security;
revoke all on public.app_users, public.app_sessions, public.app_state from anon, authenticated;

-- ---------- funções internas ----------
-- Devolve o usuário dono do token ou gera erro "Sessão expirada".
create or replace function public.app_session_user(p_token text)
returns public.app_users
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users;
begin
  select usr.* into u
  from public.app_sessions s
  join public.app_users usr on usr.id = s.user_id
  where s.token = p_token and s.expires_at > now();
  if not found then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '28000';
  end if;
  return u;
end;
$$;

-- ---------- funções usadas pelo site ----------
create or replace function public.app_login(p_username text, p_password text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users;
  v_token text;
begin
  delete from public.app_sessions where expires_at <= now();

  -- Falhas de login são devolvidas como {"error": ...} (e não como exceção),
  -- para a contagem de tentativas ficar gravada.
  select * into u from public.app_users where lower(username) = lower(trim(p_username));
  if not found then
    perform pg_sleep(0.4);
    return json_build_object('error', 'Usuário ou senha inválidos.');
  end if;
  if u.locked_until is not null and u.locked_until > now() then
    return json_build_object('error', 'Muitas tentativas. Tente de novo em alguns minutos.');
  end if;
  if u.password_hash <> crypt(p_password, u.password_hash) then
    update public.app_users
      set failed_attempts = failed_attempts + 1,
          locked_until = case when failed_attempts + 1 >= 5 then now() + interval '5 minutes' else null end
      where id = u.id;
    perform pg_sleep(0.4);
    return json_build_object('error', 'Usuário ou senha inválidos.');
  end if;

  update public.app_users set failed_attempts = 0, locked_until = null where id = u.id;
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.app_sessions (token, user_id, expires_at) values (v_token, u.id, now() + interval '30 days');
  return json_build_object('token', v_token, 'username', u.username, 'must_change', u.must_change);
end;
$$;

create or replace function public.app_me(p_token text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users := public.app_session_user(p_token);
begin
  return json_build_object('username', u.username, 'must_change', u.must_change);
end;
$$;

create or replace function public.app_logout(p_token text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  delete from public.app_sessions where token = p_token;
$$;

create or replace function public.app_get_state(p_token text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users := public.app_session_user(p_token);
  r public.app_state;
begin
  select * into r from public.app_state where id = 1;
  if not found then
    return null;
  end if;
  return json_build_object('data', r.data, 'updated_at', r.updated_at, 'updated_by', r.updated_by);
end;
$$;

create or replace function public.app_save_state(p_token text, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users := public.app_session_user(p_token);
  v_at timestamptz := now();
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' or not (p_data ? 'employees') then
    raise exception 'Dados inválidos.' using errcode = '22023';
  end if;
  insert into public.app_state (id, data, updated_at, updated_by)
  values (1, p_data, v_at, u.username)
  on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return v_at;
end;
$$;

create or replace function public.app_change_password(p_token text, p_old text, p_new text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  u public.app_users := public.app_session_user(p_token);
begin
  if u.password_hash <> crypt(p_old, u.password_hash) then
    raise exception 'Senha atual incorreta.' using errcode = '28P01';
  end if;
  if length(coalesce(p_new, '')) < 6 then
    raise exception 'A nova senha precisa ter pelo menos 6 caracteres.' using errcode = '22023';
  end if;
  update public.app_users set password_hash = crypt(p_new, gen_salt('bf')), must_change = false where id = u.id;
  -- encerra as outras sessões desse usuário
  delete from public.app_sessions where user_id = u.id and token <> p_token;
end;
$$;

-- ---------- permissões ----------
revoke all on function public.app_session_user(text) from public, anon, authenticated;
revoke all on function public.app_login(text, text) from public;
revoke all on function public.app_me(text) from public;
revoke all on function public.app_logout(text) from public;
revoke all on function public.app_get_state(text) from public;
revoke all on function public.app_save_state(text, jsonb) from public;
revoke all on function public.app_change_password(text, text, text) from public;
grant execute on function public.app_login(text, text) to anon, authenticated;
grant execute on function public.app_me(text) to anon, authenticated;
grant execute on function public.app_logout(text) to anon, authenticated;
grant execute on function public.app_get_state(text) to anon, authenticated;
grant execute on function public.app_save_state(text, jsonb) to anon, authenticated;
grant execute on function public.app_change_password(text, text, text) to anon, authenticated;

-- ---------- usuário inicial: admin / admin ----------
-- Troque a senha no primeiro acesso (Configurações > Conta).
insert into public.app_users (username, password_hash, must_change)
select 'admin', extensions.crypt('admin', extensions.gen_salt('bf')), true
where not exists (select 1 from public.app_users where lower(username) = 'admin');
