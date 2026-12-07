create or replace function public.add_expense(
  p_trip uuid,
  p_title text,
  p_amount_paise bigint,
  p_category text,
  p_expense_at timestamptz,
  p_paid_by uuid,
  p_split_type text,
  p_is_fixed boolean,
  p_shares jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expense_id uuid;
  v_trip_status text;
  v_is_admin boolean;
  v_share jsonb;
  v_member_id uuid;
  v_share_paise bigint;
  v_force_included boolean;
  v_seen_members uuid[] := '{}'::uuid[];
  v_share_count int;
  v_share_sum bigint := 0;
  v_joined_at timestamptz;
  v_left_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select status
    into v_trip_status
  from public.trips
  where id = p_trip;

  if v_trip_status is null then
    raise exception 'trip not found';
  end if;

  if not exists (
    select 1
    from public.trip_members
    where trip_id = p_trip
      and user_id = auth.uid()
      and left_at is null
  ) then
    raise exception 'caller is not a member of the trip';
  end if;

  if v_trip_status <> 'active' then
    raise exception 'trip is not active';
  end if;

  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'amount_paise must be greater than zero';
  end if;

  if not exists (
    select 1
    from public.trip_members
    where id = p_paid_by
      and trip_id = p_trip
  ) then
    raise exception 'paid_by is not a member of the trip';
  end if;

  if p_shares is null or jsonb_typeof(p_shares) <> 'array'
     or jsonb_array_length(p_shares) = 0 then
    raise exception 'at least one share is required';
  end if;

  select public.is_trip_admin(p_trip) into v_is_admin;

  select jsonb_array_length(p_shares) into v_share_count;

  for v_share in
    select value from jsonb_array_elements(p_shares)
  loop
    if v_share->>'member_id' is null
       or v_share->>'share_paise' is null then
      raise exception 'each share requires member_id and share_paise';
    end if;

    begin
      v_member_id := (v_share->>'member_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'share member_id must be a valid uuid';
    end;

    begin
      v_share_paise := (v_share->>'share_paise')::bigint;
    exception when invalid_text_representation then
      raise exception 'share_paise must be an integer';
    end;

    v_force_included := coalesce((v_share->>'force_included')::boolean, false);

    if v_share_paise < 0 then
      raise exception 'share_paise cannot be negative';
    end if;

    if v_member_id = any(v_seen_members) then
      raise exception 'duplicate share member';
    end if;
    v_seen_members := array_append(v_seen_members, v_member_id);
    v_share_sum := v_share_sum + v_share_paise;

    select joined_at, left_at
      into v_joined_at, v_left_at
    from public.trip_members
    where id = v_member_id
      and trip_id = p_trip;

    if not found then
      raise exception 'share member is not a member of the trip';
    end if;

    if not (
      v_joined_at <= p_expense_at
      and (v_left_at is null or p_expense_at < v_left_at)
    ) and not (v_force_included and v_is_admin) then
      raise exception 'share member is not eligible for this expense';
    end if;
  end loop;

  if v_share_sum <> p_amount_paise then
    raise exception 'shares must sum exactly to amount_paise';
  end if;

  insert into public.expenses (
    trip_id, title, amount_paise, category, expense_at, paid_by,
    split_type, is_fixed, version
  )
  values (
    p_trip, p_title, p_amount_paise, p_category, p_expense_at, p_paid_by,
    p_split_type, p_is_fixed, 1
  )
  returning id into v_expense_id;

  for v_share in
    select value from jsonb_array_elements(p_shares)
  loop
    insert into public.expense_shares (
      expense_id, member_id, share_paise, force_included
    )
    values (
      v_expense_id,
      (v_share->>'member_id')::uuid,
      (v_share->>'share_paise')::bigint,
      coalesce((v_share->>'force_included')::boolean, false)
    );
  end loop;

  return v_expense_id;
end;
$$;

create or replace function public.mark_member_left(
  p_member uuid,
  p_left_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_trip_status text;
  v_user_id uuid;
  v_created_by uuid;
begin
  select tm.trip_id, tm.user_id, t.status, t.created_by
    into v_trip_id, v_user_id, v_trip_status, v_created_by
  from public.trip_members tm
  join public.trips t on t.id = tm.trip_id
  where tm.id = p_member;

  if not found then
    raise exception 'member not found';
  end if;
  if not public.is_trip_admin(v_trip_id) then
    raise exception 'caller is not a trip admin';
  end if;
  if v_trip_status <> 'active' then
    raise exception 'trip is not active';
  end if;
  if v_user_id = v_created_by then
    raise exception 'trip creator cannot be marked left';
  end if;

  update public.trip_members
  set left_at = p_left_at
  where id = p_member;
end;
$$;

create or replace function public.close_trip(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_trip_admin(p_trip) then
    raise exception 'caller is not a trip admin';
  end if;
  if not exists (
    select 1 from public.trips where id = p_trip and status = 'active'
  ) then
    raise exception 'trip is not active';
  end if;

  update public.trips
  set status = 'closed'
  where id = p_trip;
end;
$$;

create or replace function public.add_stop(
  p_trip uuid,
  p_after_position int,
  p_name text,
  p_arrival timestamptz,
  p_departure timestamptz,
  p_notes text,
  p_mode text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_position int;
  v_stop_id uuid;
begin
  if not public.is_trip_member(p_trip) then
    raise exception 'caller is not a member of the trip';
  end if;

  select count(*) into v_count from public.stops where trip_id = p_trip;

  if p_after_position < -1 or p_after_position >= v_count then
    raise exception 'invalid position';
  end if;

  v_position := p_after_position + 1;

  update public.stops
  set position = position + 1
  where trip_id = p_trip and position >= v_position;

  insert into public.stops (
    trip_id, position, name, arrival, departure, notes, mode_to_next
  )
  values (
    p_trip, v_position, p_name, p_arrival, p_departure, p_notes, p_mode
  )
  returning id into v_stop_id;

  return v_stop_id;
end;
$$;

create or replace function public.delete_stop(p_stop uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_position int;
begin
  select trip_id, position into v_trip_id, v_position
  from public.stops
  where id = p_stop;

  if not found then
    raise exception 'stop not found';
  end if;
  if not public.is_trip_member(v_trip_id) then
    raise exception 'caller is not a member of the trip';
  end if;

  delete from public.stops where id = p_stop;

  update public.stops
  set position = position - 1
  where trip_id = v_trip_id and position > v_position;
end;
$$;

create or replace function public.move_stop(
  p_stop uuid,
  p_new_position int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_old_position int;
  v_count int;
  v_original_position int;
begin
  select trip_id, position into v_trip_id, v_old_position
  from public.stops
  where id = p_stop;

  if not found then
    raise exception 'stop not found';
  end if;
  if not public.is_trip_member(v_trip_id) then
    raise exception 'caller is not a member of the trip';
  end if;

  select count(*) into v_count from public.stops where trip_id = v_trip_id;
  if p_new_position < 0 or p_new_position >= v_count then
    raise exception 'invalid position';
  end if;
  if p_new_position = v_old_position then
    return;
  end if;

  update public.stops
  set position = position + 1000000
  where trip_id = v_trip_id;

  update public.stops
  set position = p_new_position
  where id = p_stop;

  if v_old_position < p_new_position then
    update public.stops
    set position = (position - 1000000) - 1
    where trip_id = v_trip_id
      and id <> p_stop
      and position - 1000000 > v_old_position
      and position - 1000000 <= p_new_position;
  elsif v_old_position > p_new_position then
    update public.stops
    set position = (position - 1000000) + 1
    where trip_id = v_trip_id
      and id <> p_stop
      and position - 1000000 >= p_new_position
      and position - 1000000 < v_old_position;
  end if;

  update public.stops
  set position = position - 1000000
  where trip_id = v_trip_id
    and id <> p_stop;
end;
$$;

create or replace function public.update_stop(
  p_stop uuid,
  p_expected_version int,
  p_name text,
  p_arrival timestamptz,
  p_departure timestamptz,
  p_notes text,
  p_mode text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_updated int;
begin
  select trip_id into v_trip_id from public.stops where id = p_stop;
  if not found then
    raise exception 'stop not found';
  end if;
  if not public.is_trip_member(v_trip_id) then
    raise exception 'caller is not a member of the trip';
  end if;

  update public.stops
  set name = p_name,
      arrival = p_arrival,
      departure = p_departure,
      notes = p_notes,
      mode_to_next = p_mode,
      version = version + 1
  where id = p_stop
    and version = p_expected_version;

  get diagnostics v_updated = row_count;
  if v_updated = 1 then
    return;
  end if;
  raise exception 'conflict';
end;
$$;

create or replace function public.update_stop_mode(
  p_stop uuid,
  p_expected_version int,
  p_mode text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip_id uuid;
  v_updated int;
begin
  select trip_id into v_trip_id from public.stops where id = p_stop;
  if not found then
    raise exception 'stop not found';
  end if;
  if not public.is_trip_member(v_trip_id) then
    raise exception 'caller is not a member of the trip';
  end if;

  update public.stops
  set mode_to_next = p_mode,
      version = version + 1
  where id = p_stop
    and version = p_expected_version;

  get diagnostics v_updated = row_count;
  if v_updated = 1 then
    return;
  end if;
  raise exception 'conflict';
end;
$$;

create or replace function public.mark_settlement_paid(
  p_trip uuid,
  p_from uuid,
  p_to uuid,
  p_amount_paise bigint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_trip_member(p_trip) then
    raise exception 'caller is not a member of the trip';
  end if;
  if not exists (
    select 1 from public.trips where id = p_trip and status = 'closed'
  ) then
    raise exception 'trip is not closed';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'amount_paise must be greater than zero';
  end if;
  if p_from = p_to then
    raise exception 'settlement members must be different';
  end if;
  if not exists (
    select 1 from public.trip_members where id = p_from and trip_id = p_trip
  ) then
    raise exception 'from member is not in the trip';
  end if;
  if not exists (
    select 1 from public.trip_members where id = p_to and trip_id = p_trip
  ) then
    raise exception 'to member is not in the trip';
  end if;

  insert into public.settlements_paid (
    trip_id, from_member, to_member, amount_paise
  )
  values (p_trip, p_from, p_to, p_amount_paise)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.add_expense(uuid, text, bigint, text, timestamptz, uuid, text, boolean, jsonb) from public;
grant execute on function public.add_expense(uuid, text, bigint, text, timestamptz, uuid, text, boolean, jsonb) to authenticated;

revoke execute on function public.mark_member_left(uuid, timestamptz) from public;
grant execute on function public.mark_member_left(uuid, timestamptz) to authenticated;

revoke execute on function public.close_trip(uuid) from public;
grant execute on function public.close_trip(uuid) to authenticated;

revoke execute on function public.add_stop(uuid, int, text, timestamptz, timestamptz, text, text) from public;
grant execute on function public.add_stop(uuid, int, text, timestamptz, timestamptz, text, text) to authenticated;

revoke execute on function public.delete_stop(uuid) from public;
grant execute on function public.delete_stop(uuid) to authenticated;

revoke execute on function public.move_stop(uuid, int) from public;
grant execute on function public.move_stop(uuid, int) to authenticated;

revoke execute on function public.update_stop(uuid, int, text, timestamptz, timestamptz, text, text) from public;
grant execute on function public.update_stop(uuid, int, text, timestamptz, timestamptz, text, text) to authenticated;

revoke execute on function public.update_stop_mode(uuid, int, text) from public;
grant execute on function public.update_stop_mode(uuid, int, text) to authenticated;

revoke execute on function public.mark_settlement_paid(uuid, uuid, uuid, bigint) from public;
grant execute on function public.mark_settlement_paid(uuid, uuid, uuid, bigint) to authenticated;
