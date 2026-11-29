-- Pinboard: visitors leave sticky notes around Niel's photo.
--
-- Security model (no accounts):
--   * Anyone can read notes.
--   * Nobody writes the tables directly. Posting, moving and deleting go
--     through the functions below (SECURITY DEFINER), which validate input,
--     rate-limit by a salted hash of the client IP, and check permission.
--   * Posting returns a random token, kept only in the poster's browser;
--     the database keeps just its SHA-256. That token lets the poster move
--     or delete their own note.
--   * The admin code is never stored in the repo or the client: only its
--     bcrypt hash lives in private.admin_secret (set separately).

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The notes everyone sees ---------------------------------------------------------
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  message text not null check (char_length(message) between 1 and 280),
  x real not null check (x between -3000 and 3000),
  y real not null check (y between -3000 and 3000),
  color text not null default 'paper' check (color in ('paper', 'butter', 'kraft', 'ink')),
  tilt real not null default 0 check (tilt between -6 and 6),
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;
create policy "Anyone can read notes" on public.notes for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.notes from anon, authenticated;
grant select on public.notes to anon, authenticated;

-- Live updates for the board.
alter publication supabase_realtime add table public.notes;

-- What only the server knows -------------------------------------------------------
create table private.note_secrets (
  note_id uuid primary key references public.notes (id) on delete cascade,
  owner_hash text not null,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index on private.note_secrets (ip_hash, created_at);

create table private.admin_secret (
  id int primary key default 1 check (id = 1),
  code_hash text not null
);

create table private.salt (
  id int primary key default 1 check (id = 1),
  value text not null default encode(extensions.gen_random_bytes(16), 'hex')
);
insert into private.salt default values;

-- Helpers --------------------------------------------------------------------------
create or replace function private.client_ip_hash() returns text
language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.digest(
      coalesce(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), 'unknown')
        || (select value from private.salt where id = 1),
      'sha256'),
    'hex')
$$;

create or replace function private.is_admin(p_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.code_hash = extensions.crypt(p_code, s.code_hash) from private.admin_secret s where s.id = 1),
    false)
$$;

create or replace function private.may_change(p_id uuid, p_token text, p_admin_code text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_admin_code is not null and private.is_admin(p_admin_code) then
    return true;
  end if;
  return p_token is not null and exists (
    select 1 from private.note_secrets s
    where s.note_id = p_id and s.owner_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  );
end
$$;

-- Public API -----------------------------------------------------------------------

-- True when the code is the admin code (typed into the name field).
create or replace function public.board_admin_check(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  -- A small delay makes guessing slow.
  perform pg_sleep(0.3);
  return private.is_admin(p_code);
end
$$;

create or replace function public.board_post(
  p_name text, p_message text, p_x real, p_y real, p_color text, p_tilt real
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_message text := btrim(coalesce(p_message, ''));
  v_ip text := private.client_ip_hash();
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_id uuid;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 40 then
    raise exception 'Please enter a name (up to 40 characters).' using errcode = '22023';
  end if;
  if char_length(v_message) < 1 or char_length(v_message) > 280 then
    raise exception 'Notes are 1 to 280 characters.' using errcode = '22023';
  end if;
  if private.is_admin(v_name) then
    raise exception 'Please use your real name.' using errcode = '22023';
  end if;
  -- Rate limits: 5 notes per visitor per 10 minutes, 600 notes on the board.
  if (select count(*) from private.note_secrets where ip_hash = v_ip and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'That is a lot of notes! Try again in a few minutes.' using errcode = '22023';
  end if;
  if (select count(*) from public.notes) >= 600 then
    raise exception 'The board is full right now.' using errcode = '22023';
  end if;

  insert into public.notes (name, message, x, y, color, tilt)
  values (
    v_name, v_message,
    greatest(-3000, least(3000, p_x)), greatest(-3000, least(3000, p_y)),
    case when p_color in ('paper', 'butter', 'kraft', 'ink') then p_color else 'paper' end,
    greatest(-6, least(6, coalesce(p_tilt, 0)))
  )
  returning id into v_id;

  insert into private.note_secrets (note_id, owner_hash, ip_hash)
  values (v_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), v_ip);

  return json_build_object('id', v_id, 'token', v_token);
end
$$;

create or replace function public.board_move(p_id uuid, p_x real, p_y real, p_token text, p_admin_code text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_change(p_id, p_token, p_admin_code) then
    raise exception 'You can only move your own notes.' using errcode = '42501';
  end if;
  update public.notes
  set x = greatest(-3000, least(3000, p_x)), y = greatest(-3000, least(3000, p_y))
  where id = p_id;
  return found;
end
$$;

create or replace function public.board_delete(p_id uuid, p_token text, p_admin_code text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_change(p_id, p_token, p_admin_code) then
    raise exception 'You can only delete your own notes.' using errcode = '42501';
  end if;
  delete from public.notes where id = p_id;
  return found;
end
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.board_admin_check(text) from public;
revoke all on function public.board_post(text, text, real, real, text, real) from public;
revoke all on function public.board_move(uuid, real, real, text, text) from public;
revoke all on function public.board_delete(uuid, text, text) from public;
grant execute on function public.board_admin_check(text) to anon, authenticated;
grant execute on function public.board_post(text, text, real, real, text, real) to anon, authenticated;
grant execute on function public.board_move(uuid, real, real, text, text) to anon, authenticated;
grant execute on function public.board_delete(uuid, text, text) to anon, authenticated;
