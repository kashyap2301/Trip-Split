create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  currency text not null default 'INR',
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (trip_id, user_id),
  check (left_at is null or left_at >= joined_at)
);

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  position int not null,
  name text not null,
  arrival timestamptz,
  departure timestamptz,
  notes text,
  mode_to_next text not null default 'car'
    check (mode_to_next in ('car', 'bus', 'train', 'flight', 'bike', 'walk')),
  version int not null default 1
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null,
  amount_paise bigint not null check (amount_paise > 0),
  category text not null
    check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  expense_at timestamptz not null,
  paid_by uuid not null references public.trip_members(id),
  split_type text not null check (split_type in ('equal', 'exact')),
  is_fixed boolean not null default false,
  version int not null default 1,
  created_at timestamptz not null default now()
);

create table public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  member_id uuid not null references public.trip_members(id) on delete cascade,
  share_paise bigint not null check (share_paise >= 0),
  force_included boolean not null default false,
  unique (expense_id, member_id)
);

create table public.settlements_paid (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  from_member uuid not null references public.trip_members(id),
  to_member uuid not null references public.trip_members(id),
  amount_paise bigint not null check (amount_paise > 0),
  paid_at timestamptz not null default now(),
  check (from_member <> to_member)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    new.raw_user_meta_data ->> 'name',
    new.email
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_trip_member(trip uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trip_members
    where trip_id = $1
      and user_id = auth.uid()
      and left_at is null
  );
$$;

create or replace function public.is_trip_admin(trip uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trip_members
    where trip_id = $1
      and user_id = auth.uid()
      and role = 'admin'
      and left_at is null
  );
$$;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements_paid enable row level security;

create policy profiles_select_own_or_shared
on public.profiles for select
using (
  id = auth.uid()
  or exists (
    select 1
    from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = auth.uid()
      and mine.left_at is null
      and theirs.user_id = profiles.id
  )
);

create policy profiles_update_own
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy trips_select_member
on public.trips for select
using (public.is_trip_member(id));

create policy trips_update_admin
on public.trips for update
using (public.is_trip_admin(id))
with check (public.is_trip_admin(id));

create policy trip_members_select_member
on public.trip_members for select
using (public.is_trip_member(trip_id));

create policy trip_members_update_admin
on public.trip_members for update
using (public.is_trip_admin(trip_id))
with check (public.is_trip_admin(trip_id));

create policy stops_select_member
on public.stops for select
using (public.is_trip_member(trip_id));

create policy stops_insert_member
on public.stops for insert
with check (public.is_trip_member(trip_id));

create policy stops_update_member
on public.stops for update
using (public.is_trip_member(trip_id))
with check (public.is_trip_member(trip_id));

create policy stops_delete_member
on public.stops for delete
using (public.is_trip_member(trip_id));

create policy expenses_select_member
on public.expenses for select
using (public.is_trip_member(trip_id));

create policy expenses_insert_member
on public.expenses for insert
with check (public.is_trip_member(trip_id));

create policy expense_shares_select_member
on public.expense_shares for select
using (
  exists (
    select 1
    from public.expenses
    where expenses.id = expense_shares.expense_id
      and public.is_trip_member(expenses.trip_id)
  )
);

create policy expense_shares_insert_member
on public.expense_shares for insert
with check (
  exists (
    select 1
    from public.expenses
    where expenses.id = expense_shares.expense_id
      and public.is_trip_member(expenses.trip_id)
  )
);

create policy settlements_select_member
on public.settlements_paid for select
using (public.is_trip_member(trip_id));

create or replace function public.create_trip(
  p_name text,
  p_origin text,
  p_destination text,
  p_start date,
  p_end date,
  p_currency text
)
returns setof public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  loop
    v_code := upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 6));
    exit when not exists (
      select 1 from public.trips where join_code = v_code
    );
  end loop;

  insert into public.trips (
    name, origin, destination, start_date, end_date, currency, join_code, created_by
  )
  values (
    p_name, p_origin, p_destination, p_start, p_end, coalesce(nullif(p_currency, ''), 'INR'),
    v_code, auth.uid()
  )
  returning * into v_trip;

  insert into public.trip_members (trip_id, user_id, role)
  values (v_trip.id, auth.uid(), 'admin');

  return next v_trip;
end;
$$;

create or replace function public.join_trip_by_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select id, status
    into v_trip_id, v_status
  from public.trips
  where upper(join_code) = upper(trim(p_code))
  limit 1;

  if v_trip_id is null then
    raise exception 'trip not found';
  end if;

  if v_status = 'closed' then
    raise exception 'trip is closed';
  end if;

  insert into public.trip_members (trip_id, user_id, role, joined_at)
  values (v_trip_id, auth.uid(), 'member', now())
  on conflict (trip_id, user_id) do nothing;

  return v_trip_id;
end;
$$;

revoke execute on function public.create_trip(text, text, text, date, date, text) from public;
grant execute on function public.create_trip(text, text, text, date, date, text) to authenticated;

revoke execute on function public.join_trip_by_code(text) from public;
grant execute on function public.join_trip_by_code(text) to authenticated;

-- required table grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
