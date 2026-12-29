-- CampusFlow: initial schema.
-- Put this file in supabase/migrations/.
-- Rules that must never break live here, so no API route can skip them.

-- 1. Tables -------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null check (char_length(full_name) between 1 and 100),
  reg_no      text unique,
  created_at  timestamptz not null default now()
);

create table public.chapters (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  description text not null default '',
  created_at  timestamptz not null default now()
);

create table public.chapter_members (
  chapter_id  uuid not null references public.chapters (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  primary key (chapter_id, user_id)
);

create table public.events (
  id                     uuid primary key default gen_random_uuid(),
  chapter_id             uuid not null references public.chapters (id),
  created_by             uuid not null default auth.uid() references public.profiles (id),
  title                  text not null check (char_length(title) between 3 and 120),
  description            text not null default '' check (char_length(description) <= 5000),
  category               text not null default 'workshop'
                         check (category in ('workshop','talk','hackathon','competition','other')),
  venue                  text check (btrim(venue) <> ''),
  starts_at              timestamptz,
  ends_at                timestamptz,
  registration_closes_at timestamptz,
  capacity               int check (capacity > 0),
  questions              jsonb not null default '[]' check (jsonb_typeof(questions) = 'array'),
  poster_url             text,
  status                 text not null default 'draft'
                         check (status in ('draft','published','cancelled')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  -- A draft may be incomplete. Anything published may not.
  constraint published_is_complete check (
    status = 'draft' or (
      venue is not null and starts_at is not null and ends_at is not null
      and registration_closes_at is not null and capacity is not null)),
  constraint ends_after_start    check (ends_at > starts_at),
  constraint closes_before_start check (registration_closes_at <= starts_at)
);
create index events_upcoming_idx on public.events (starts_at) where status = 'published';
create index events_chapter_idx  on public.events (chapter_id);

create table public.registrations (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  status        text not null check (status in ('confirmed','waitlisted','cancelled')),
  answers       jsonb not null default '{}'
                check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 8000),
  ticket_code   uuid not null unique default gen_random_uuid(),
  queued_at     timestamptz not null default clock_timestamp(),
  checked_in_at timestamptz,
  unique (event_id, user_id)
);
create index registrations_queue_idx on public.registrations (event_id, status, queued_at);
create index registrations_user_idx  on public.registrations (user_id);

create table public.saved_events (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  event_id   uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  event_id   uuid references public.events (id) on delete cascade,
  kind       text not null check (kind in ('updated','cancelled','promoted')),
  message    text not null,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- 2. Helpers ------------------------------------------------------------------

create function public.is_organizer(p_chapter uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chapter_members
                 where chapter_id = p_chapter and user_id = auth.uid())
$$;

-- Seat counts are public; who registered is not.
create function public.seats_taken(e public.events)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.registrations
  where event_id = e.id and status = 'confirmed'
$$;

-- 0 means "not on the waitlist".
create function public.my_waitlist_position(p_event uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int
  from public.registrations me
  join public.registrations w
    on w.event_id = me.event_id and w.status = 'waitlisted'
   and (w.queued_at, w.id) <= (me.queued_at, me.id)
  where me.event_id = p_event and me.user_id = auth.uid() and me.status = 'waitlisted'
$$;

-- 3. Registration -------------------------------------------------------------

-- Internal only: fills free seats from the front of the waitlist.
create function public.promote_waitlist(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_free  int;
begin
  select * into v_event from public.events where id = p_event for update;
  if v_event.status <> 'published' then return; end if;

  v_free := v_event.capacity - (select count(*) from public.registrations
                                where event_id = p_event and status = 'confirmed');

  with next_in_line as (
    select id from public.registrations
    where event_id = p_event and status = 'waitlisted'
    order by queued_at, id
    limit greatest(v_free, 0)
  ), promoted as (
    update public.registrations r set status = 'confirmed'
    from next_in_line n where r.id = n.id
    returning r.user_id
  )
  insert into public.notifications (user_id, event_id, kind, message)
  select user_id, p_event, 'promoted',
         'A seat opened up. You are confirmed for ' || v_event.title
  from promoted;
end $$;

create function public.register_for_event(p_event uuid, p_answers jsonb default '{}')
returns public.registrations
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := auth.uid();
  v_event public.events;
  v_reg   public.registrations;
  v_taken int;
begin
  if v_user is null then raise exception 'NOT_SIGNED_IN'; end if;

  -- Row lock: registrations for this one event now run one at a time.
  select * into v_event from public.events where id = p_event for update;
  if v_event.id is null or v_event.status = 'draft' then
    raise exception 'EVENT_NOT_FOUND';
  end if;

  select * into v_reg from public.registrations
  where event_id = p_event and user_id = v_user;
  if v_reg.status in ('confirmed','waitlisted') then return v_reg; end if;  -- safe to retry

  if v_event.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if now() >= v_event.registration_closes_at then raise exception 'REGISTRATION_CLOSED'; end if;

  if exists (
    select 1 from jsonb_array_elements(v_event.questions) q
    where coalesce((q ->> 'required')::boolean, false)
      and case when q ->> 'type' = 'checkbox'
               then coalesce(p_answers ->> (q ->> 'id'), '') <> 'true'
               else btrim(coalesce(p_answers ->> (q ->> 'id'), '')) = ''
          end
  ) then raise exception 'MISSING_ANSWERS'; end if;

  select count(*) into v_taken from public.registrations
  where event_id = p_event and status = 'confirmed';

  insert into public.registrations as r (event_id, user_id, status, answers)
  values (p_event, v_user,
          case when v_taken < v_event.capacity then 'confirmed' else 'waitlisted' end,
          coalesce(p_answers, '{}'))
  on conflict (event_id, user_id) do update   -- registering again after cancelling
    set status = excluded.status, answers = excluded.answers,
        queued_at = clock_timestamp(), ticket_code = gen_random_uuid(),
        checked_in_at = null
  returning * into v_reg;

  return v_reg;
end $$;

create function public.cancel_registration(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_old   text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;

  select * into v_event from public.events where id = p_event for update;
  if v_event.id is null then raise exception 'EVENT_NOT_FOUND'; end if;

  select status into v_old from public.registrations
  where event_id = p_event and user_id = auth.uid();
  if v_old is null or v_old = 'cancelled' then return; end if;  -- safe to retry
  if now() >= v_event.starts_at then raise exception 'EVENT_STARTED'; end if;

  update public.registrations set status = 'cancelled'
  where event_id = p_event and user_id = auth.uid();

  if v_old = 'confirmed' then perform public.promote_waitlist(p_event); end if;
end $$;

create function public.check_in(p_event uuid, p_ticket uuid)
returns public.registrations
language plpgsql security definer set search_path = '' as $$
declare
  v_reg public.registrations;
begin
  if not exists (select 1 from public.events e
                 where e.id = p_event and public.is_organizer(e.chapter_id)) then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_reg from public.registrations
  where ticket_code = p_ticket and event_id = p_event for update;

  if v_reg.id is null then raise exception 'TICKET_NOT_FOUND'; end if;
  if v_reg.status <> 'confirmed' then raise exception 'NOT_CONFIRMED'; end if;
  if v_reg.checked_in_at is not null then raise exception 'ALREADY_CHECKED_IN'; end if;

  update public.registrations set checked_in_at = now()
  where id = v_reg.id returning * into v_reg;
  return v_reg;
end $$;

-- 4. Event rules --------------------------------------------------------------

create function public.guard_event_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if (old.status, new.status) not in (('draft','draft'), ('draft','published'),
       ('published','published'), ('published','cancelled')) then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;
  if new.chapter_id <> old.chapter_id then raise exception 'CANNOT_MOVE_EVENT'; end if;
  if old.status = 'draft' and new.status = 'published' and new.starts_at <= now() then
    raise exception 'STARTS_IN_PAST';
  end if;
  if new.capacity < (select count(*) from public.registrations
                     where event_id = old.id and status = 'confirmed') then
    raise exception 'CAPACITY_BELOW_CONFIRMED';
  end if;
  if new.questions is distinct from old.questions
     and exists (select 1 from public.registrations where event_id = old.id) then
    raise exception 'QUESTIONS_LOCKED';
  end if;
  new.updated_at := now();
  return new;
end $$;

create function public.after_event_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind text;
begin
  if new.status = 'cancelled' then
    v_kind := 'cancelled';
  elsif old.status = 'published'
    and (new.starts_at, new.ends_at, new.venue)
        is distinct from (old.starts_at, old.ends_at, old.venue) then
    v_kind := 'updated';
  end if;

  if v_kind is not null then
    insert into public.notifications (user_id, event_id, kind, message)
    select user_id, new.id, v_kind,
           new.title || case v_kind when 'cancelled' then ' has been cancelled'
                                    else ': the time or venue changed' end
    from public.registrations
    where event_id = new.id and status <> 'cancelled';
  end if;

  if new.capacity > old.capacity then perform public.promote_waitlist(new.id); end if;
  return null;
end $$;

create trigger events_guard before update on public.events
  for each row execute function public.guard_event_update();
create trigger events_after after update on public.events
  for each row execute function public.after_event_update();

-- 5. Accounts -----------------------------------------------------------------

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(coalesce(
            nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
            split_part(new.email, '@', 1)), 100));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auth hook: only VIT student accounts can sign up.
-- Turn it on under Authentication > Hooks (local: auth.hook.before_user_created).
create function public.hook_vit_email_only(event jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  if lower(event -> 'user' ->> 'email') like '%@vitstudent.ac.in' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Sign in with your @vitstudent.ac.in account'));
end $$;

-- 6. Row-level security -------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.chapters        enable row level security;
alter table public.chapter_members enable row level security;
alter table public.events          enable row level security;
alter table public.registrations   enable row level security;
alter table public.saved_events    enable row level security;
alter table public.notifications   enable row level security;

create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "organizers read their registrants" on public.profiles for select to authenticated
  using (exists (select 1 from public.registrations r
                 join public.events e on e.id = r.event_id
                 where r.user_id = profiles.id and public.is_organizer(e.chapter_id)));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "chapters are public" on public.chapters for select using (true);

create policy "read own memberships" on public.chapter_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy "published events are public" on public.events for select
  using (status <> 'draft' or public.is_organizer(chapter_id));
create policy "organizers create drafts" on public.events for insert to authenticated
  with check (public.is_organizer(chapter_id)
              and created_by = (select auth.uid()) and status = 'draft');
create policy "organizers edit their events" on public.events for update to authenticated
  using (public.is_organizer(chapter_id)) with check (public.is_organizer(chapter_id));
create policy "organizers delete their drafts" on public.events for delete to authenticated
  using (public.is_organizer(chapter_id) and status = 'draft');

-- No insert, update or delete policy: registrations change only through functions.
create policy "own or organized registrations" on public.registrations
  for select to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.events e
                    where e.id = event_id and public.is_organizer(e.chapter_id)));

create policy "own saved events" on public.saved_events for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.events e where e.id = event_id));

create policy "read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mark own notifications" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 7. Grants (explicit, so the result doesn't depend on project defaults) -------

revoke all on all tables in schema public from anon, authenticated;
grant select on public.chapters, public.events to anon, authenticated;
grant select on public.profiles, public.chapter_members, public.registrations,
                public.saved_events, public.notifications to authenticated;
grant insert, update, delete on public.events to authenticated;
grant insert, delete on public.saved_events to authenticated;
grant update (full_name, reg_no) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on all tables in schema public to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_organizer(uuid), public.seats_taken(public.events)
  to anon, authenticated;
grant execute on function public.register_for_event(uuid, jsonb),
  public.cancel_registration(uuid), public.check_in(uuid, uuid),
  public.my_waitlist_position(uuid) to authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.hook_vit_email_only(jsonb) to supabase_auth_admin;
