-- Pitcher trainer: database voor accounts, teams, sleutels per speler, één toestel per speler,
-- schema's van de coach en loggen door de coach. Plak dit in Supabase > SQL Editor en klik Run.
-- Veilig om opnieuw te draaien: alles gebruikt "if not exists" of "create or replace".

create extension if not exists pgcrypto;

-- ---------- tabellen ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  role text not null default 'player' check (role in ('player','coach')),
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  seats int not null check (seats between 1 and 200),
  created_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_coaches (
  team_id uuid not null references public.teams on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (team_id, user_id)
);

-- Eén plek = één sleutel = maximaal één speler.
create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams on delete cascade,
  code text not null unique,
  label text,
  player_id uuid references auth.users on delete set null,
  activated_at timestamptz
);
create unique index if not exists seats_one_team_per_player on public.seats (player_id) where player_id is not null;
create index if not exists seats_team on public.seats (team_id);

-- Het ene toestel waarop een speler actief is.
create table if not exists public.devices (
  user_id uuid primary key references auth.users on delete cascade,
  device_id text not null,
  bound_at timestamptz not null default now(),
  switch_month text,
  switches int not null default 0,
  released boolean not null default false
);

-- Dezelfde documenten als in de app: profile, lifts, games, throws, logs, own, bp, s/<datum>, t/<id>.
create table if not exists public.docs (
  user_id uuid not null references auth.users on delete cascade,
  key text not null check (length(key) between 1 and 80),
  data jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (user_id, key)
);

-- Workouts en gooidagen die de coach inplant (voor één speler, een groep of het hele team).
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams on delete cascade,
  player_id uuid references auth.users on delete cascade,
  grp text,
  day date not null,
  kind text not null check (kind in ('workout','throw')),
  title text,
  data jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create index if not exists plans_team_day on public.plans (team_id, day);

-- ---------- hulpfuncties ----------
create or replace function public.is_team_coach(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_coaches where team_id = t and user_id = auth.uid())
$$;

create or replace function public.is_coach_of(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seats s join team_coaches c on c.team_id = s.team_id
                 where s.player_id = p and c.user_id = auth.uid())
$$;

create or replace function public.my_team() returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from seats where player_id = auth.uid()
$$;

-- Wat de coach mag lezen: gooien, workouts, PR's en belasting. Niet: logs (check-in, gezondheid, klachten).
create or replace function public.coach_can_read(k text) returns boolean
language sql immutable as $$
  select k in ('profile','lifts','games','throws','own','bp') or k like 's/%' or k like 't/%'
$$;

-- Wat de coach voor een speler mag loggen: workouts en gooisessies.
create or replace function public.coach_can_write(k text) returns boolean
language sql immutable as $$
  select k like 's/%' or k like 't/%'
$$;

-- Schrijft de speler vanaf zijn gekoppelde toestel? De app stuurt de header x-device-id mee.
create or replace function public.device_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from devices where user_id = auth.uid()
    and device_id = coalesce(current_setting('request.headers', true)::json ->> 'x-device-id', ''))
$$;

create or replace function public.new_code() returns text
language plpgsql volatile as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text := 'PT-'; i int;
begin
  for i in 1..8 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); if i = 4 then c := c || '-'; end if; end loop;
  return c;
end $$;

-- ---------- rechten voor teamplekken (later gevuld door betalingen) ----------
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  seats int not null default 0 check (seats between 0 and 1000),
  note text,
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists ent_read on public.entitlements;
create policy ent_read on public.entitlements for select to authenticated using (user_id = auth.uid());
grant select on public.entitlements to authenticated;

-- Zonder betaald abonnement: één proefteam van maximaal 3 pitchers.
create or replace function public.seat_allowance() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select seats from entitlements where user_id = auth.uid()), 3)
       - coalesce((select sum(seats) from teams where created_by = auth.uid()), 0)
$$;

-- Account en alle gegevens verwijderen (eis van Apple en de AVG).
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- acties (alleen via deze functies) ----------
create or replace function public.create_team(p_name text, p_seats int) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_seats < 1 or p_seats > 200 then raise exception 'bad_seats'; end if;
  if p_seats > seat_allowance() then raise exception 'seat_limit'; end if;
  insert into teams (name, seats, created_by) values (trim(p_name), p_seats, auth.uid()) returning id into t;
  insert into team_coaches values (t, auth.uid());
  insert into profiles (id, role) values (auth.uid(), 'coach') on conflict (id) do update set role = 'coach';
  for i in 1..p_seats loop
    loop
      begin insert into seats (team_id, code) values (t, new_code()); exit;
      exception when unique_violation then null; end;
    end loop;
  end loop;
  return t;
end $$;

create or replace function public.claim_seat(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare s seats; tn text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into s from seats where code = upper(trim(p_code)) for update;
  if not found then raise exception 'unknown_key'; end if;
  if s.player_id = auth.uid() then select name into tn from teams where id = s.team_id; return tn; end if;
  if s.player_id is not null then raise exception 'key_in_use'; end if;
  if exists (select 1 from seats where player_id = auth.uid()) then raise exception 'already_in_team'; end if;
  update seats set player_id = auth.uid(), activated_at = now() where id = s.id;
  insert into profiles (id) values (auth.uid()) on conflict (id) do nothing;
  select name into tn from teams where id = s.team_id;
  return tn;
end $$;

-- Coach maakt een plek vrij: speler eruit, nieuwe sleutel, coach ziet niets meer van die speler.
create or replace function public.release_seat(p_seat uuid) returns text
language plpgsql security definer set search_path = public as $$
declare s seats; c text;
begin
  select * into s from seats where id = p_seat for update;
  if not found or not is_team_coach(s.team_id) then raise exception 'not_allowed'; end if;
  loop
    begin c := new_code(); update seats set player_id = null, activated_at = null, code = c where id = s.id; exit;
    exception when unique_violation then null; end;
  end loop;
  return c;
end $$;

create or replace function public.label_seat(p_seat uuid, p_label text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from seats where id = p_seat and is_team_coach(team_id)) then raise exception 'not_allowed'; end if;
  update seats set label = left(trim(p_label), 60) where id = p_seat;
end $$;

-- Koppelt dit toestel. Een nieuw toestel neemt het over (het oude wordt uitgelogd),
-- maximaal 3 keer per maand; daarna moet de coach het vrijgeven.
create or replace function public.bind_device(p_device text) returns text
language plpgsql security definer set search_path = public as $$
declare d devices; m text := to_char(now(), 'YYYY-MM');
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(coalesce(p_device, '')) < 16 then raise exception 'bad_device'; end if;
  select * into d from devices where user_id = auth.uid() for update;
  if not found then insert into devices (user_id, device_id, switch_month) values (auth.uid(), p_device, m); return 'ok'; end if;
  if d.device_id = p_device then return 'ok'; end if;
  if d.released then
    update devices set device_id = p_device, bound_at = now(), released = false where user_id = auth.uid(); return 'ok';
  end if;
  if coalesce(d.switch_month, '') <> m then d.switches := 0; end if;
  if d.switches >= 3 then raise exception 'device_limit'; end if;
  update devices set device_id = p_device, bound_at = now(), switch_month = m, switches = d.switches + 1 where user_id = auth.uid();
  return 'ok';
end $$;

-- Het oude toestel vraagt of het nog actief is; zo niet, dan logt de app uit.
create or replace function public.device_active(p_device text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from devices where user_id = auth.uid() and device_id = p_device)
$$;

create or replace function public.release_device(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_coach_of(p_player) then raise exception 'not_allowed'; end if;
  update devices set released = true where user_id = p_player;
end $$;

-- Teamoverzicht voor de coach: plekken met speler, e-mail en laatste activiteit.
drop function if exists public.team_roster(uuid);
create or replace function public.team_roster(p_team uuid)
returns table (seat_id uuid, code text, label text, player_id uuid, player_name text, email text, activated_at timestamptz, last_sync timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.code, s.label, s.player_id, p.name, u.email::text, s.activated_at,
         (select max(updated_at) from docs where user_id = s.player_id)
  from seats s left join profiles p on p.id = s.player_id left join auth.users u on u.id = s.player_id
  where s.team_id = p_team and is_team_coach(p_team)
  order by s.label nulls last, s.code
$$;

create or replace function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into profiles (id, name) values (auth.uid(), left(trim(p_name), 60))
  on conflict (id) do update set name = excluded.name;
end $$;

-- Alles wat de app over de ingelogde gebruiker moet weten.
create or replace function public.me() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', auth.uid(),
    'role', coalesce((select role from profiles where id = auth.uid()), 'player'),
    'name', (select name from profiles where id = auth.uid()),
    'team', (select json_build_object('id', t.id, 'name', t.name) from seats s join teams t on t.id = s.team_id where s.player_id = auth.uid()),
    'allowance', seat_allowance(),
    'coach_of', (select coalesce(json_agg(json_build_object('id', t.id, 'name', t.name, 'seats', t.seats) order by t.created_at), '[]'::json)
                 from team_coaches c join teams t on t.id = c.team_id where c.user_id = auth.uid()))
$$;


-- ---------- toegangsregels (row level security) ----------
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_coaches enable row level security;
alter table public.seats enable row level security;
alter table public.devices enable row level security;
alter table public.docs enable row level security;
alter table public.plans enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or is_coach_of(id));
drop policy if exists profiles_ins on public.profiles;
create policy profiles_ins on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'player');
drop policy if exists profiles_upd on public.profiles;
create policy profiles_upd on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated using (is_team_coach(id) or id = my_team());
drop policy if exists teams_upd on public.teams;
create policy teams_upd on public.teams for update to authenticated using (is_team_coach(id)) with check (is_team_coach(id));

drop policy if exists coaches_read on public.team_coaches;
create policy coaches_read on public.team_coaches for select to authenticated using (is_team_coach(team_id));

drop policy if exists seats_read on public.seats;
create policy seats_read on public.seats for select to authenticated using (is_team_coach(team_id) or player_id = auth.uid());

drop policy if exists devices_read on public.devices;
create policy devices_read on public.devices for select to authenticated using (user_id = auth.uid());

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (user_id = auth.uid() or (is_coach_of(user_id) and coach_can_read(key)));
drop policy if exists docs_ins on public.docs;
create policy docs_ins on public.docs for insert to authenticated
  with check ((user_id = auth.uid() and device_ok()) or (is_coach_of(user_id) and coach_can_write(key)));
drop policy if exists docs_upd on public.docs;
create policy docs_upd on public.docs for update to authenticated
  using ((user_id = auth.uid() and device_ok()) or (is_coach_of(user_id) and coach_can_write(key)))
  with check ((user_id = auth.uid() and device_ok()) or (is_coach_of(user_id) and coach_can_write(key)));

drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to authenticated
  using (is_team_coach(team_id) or (team_id = my_team() and (player_id is null or player_id = auth.uid())));
drop policy if exists plans_write on public.plans;
create policy plans_write on public.plans for all to authenticated
  using (is_team_coach(team_id)) with check (is_team_coach(team_id));

-- updated_by en updated_at altijd door de server gezet
create or replace function public.stamp() returns trigger language plpgsql as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists docs_stamp on public.docs;
create trigger docs_stamp before insert or update on public.docs for each row execute function public.stamp();
create or replace function public.stamp_plan() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists plans_stamp on public.plans;
create trigger plans_stamp before insert or update on public.plans for each row execute function public.stamp_plan();

-- ---------- rechten ----------
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
-- Spelers en coaches mogen alleen hun naam wijzigen, niet hun rol of het aantal plekken.
grant select, insert on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, insert, update on public.docs to authenticated;
grant select on public.teams to authenticated;
grant update (name) on public.teams to authenticated;
grant select on public.team_coaches, public.seats, public.devices to authenticated;
grant select, insert, update, delete on public.plans to authenticated;
grant execute on function public.create_team(text,int), public.claim_seat(text), public.release_seat(uuid),
  public.label_seat(uuid,text), public.bind_device(text), public.device_active(text), public.release_device(uuid),
  public.team_roster(uuid), public.set_name(text), public.me(), public.seat_allowance(), public.delete_account(), public.is_team_coach(uuid), public.is_coach_of(uuid), public.my_team(),
  public.coach_can_read(text), public.coach_can_write(text), public.device_ok() to authenticated;
