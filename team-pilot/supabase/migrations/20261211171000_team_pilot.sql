create schema if not exists cc_private;
revoke all on schema cc_private from public, anon, authenticated;
grant usage on schema cc_private to authenticated;

create table public.cc_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table public.cc_members (
  company_id uuid references public.cc_companies on delete cascade,
  user_id uuid references auth.users on delete cascade,
  display_name text not null,
  role text not null check (role in ('leitung', 'kueche')),
  primary key (company_id, user_id)
);
create table cc_private.invites (
  company_id uuid references public.cc_companies on delete cascade,
  email text not null check (email = lower(btrim(email))),
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  expires_at timestamptz not null default now() + interval '1 day',
  primary key (company_id, email)
);
create table public.cc_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.cc_companies on delete cascade,
  title text not null,
  released boolean not null default false,
  unique (company_id, id)
);
create table public.cc_event_costs (
  event_id uuid primary key references public.cc_events on delete cascade,
  amount_cents integer not null check (amount_cents >= 0)
);
create table public.cc_stations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  event_id uuid not null,
  label text not null,
  assignee uuid,
  foreign key (company_id, event_id) references public.cc_events (company_id, id) on delete cascade,
  foreign key (company_id, assignee) references public.cc_members (company_id, user_id) on delete set null (assignee)
);
create table public.cc_tasks (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.cc_stations on delete cascade,
  label text not null,
  done boolean not null default false,
  revision integer not null default 0
);
create index on public.cc_members (user_id);
create index on public.cc_events (company_id);
create index on public.cc_stations (event_id);
create index on public.cc_tasks (station_id);

create function cc_private.member_role(company uuid) returns text
language sql stable security definer set search_path = ''
as $$ select role from public.cc_members where company_id = company and user_id = auth.uid() $$;
revoke all on function cc_private.member_role(uuid) from public, anon;
grant execute on function cc_private.member_role(uuid) to authenticated;

alter table public.cc_companies enable row level security;
alter table public.cc_members enable row level security;
alter table public.cc_events enable row level security;
alter table public.cc_event_costs enable row level security;
alter table public.cc_stations enable row level security;
alter table public.cc_tasks enable row level security;
revoke all on public.cc_companies, public.cc_members, public.cc_events, public.cc_event_costs, public.cc_stations, public.cc_tasks from public, anon, authenticated;
grant select on public.cc_companies, public.cc_members, public.cc_events, public.cc_event_costs, public.cc_stations, public.cc_tasks to authenticated;

create policy cc_company_read on public.cc_companies for select to authenticated using (cc_private.member_role(id) is not null);
create policy cc_member_read on public.cc_members for select to authenticated using (cc_private.member_role(company_id) is not null);
create policy cc_event_read on public.cc_events for select to authenticated using (
  cc_private.member_role(company_id) is not null and (released or cc_private.member_role(company_id) = 'leitung')
);
create policy cc_cost_read on public.cc_event_costs for select to authenticated using (
  exists (select 1 from public.cc_events e where e.id = event_id and cc_private.member_role(e.company_id) = 'leitung')
);
create policy cc_station_read on public.cc_stations for select to authenticated using (
  exists (select 1 from public.cc_events e where e.id = event_id)
);
create policy cc_task_read on public.cc_tasks for select to authenticated using (
  exists (select 1 from public.cc_stations s where s.id = station_id)
);

create function public.cc_prepare_invite(company uuid, email_address text, person_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if cc_private.member_role(company) is distinct from 'leitung' then raise insufficient_privilege; end if;
  if email_address is null or length(email_address) > 254 or lower(btrim(email_address)) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Unvollständige E-Mail-Adresse' using errcode = '22023';
  end if;
  insert into cc_private.invites (company_id, email, display_name)
  values (company, lower(btrim(email_address)), btrim(person_name))
  on conflict (company_id, email) do update set display_name = excluded.display_name, expires_at = excluded.expires_at;
end $$;

create function public.cc_accept_invites() returns void
language plpgsql security definer set search_path = '' as $$
declare verified_address text;
begin
  select lower(email) into verified_address from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if verified_address is null then raise insufficient_privilege; end if;
  with accepted as (
    delete from cc_private.invites where email = verified_address and expires_at > now() returning company_id, display_name
  )
  insert into public.cc_members (company_id, user_id, display_name, role)
  select company_id, auth.uid(), display_name, 'kueche' from accepted
  on conflict do nothing;
end $$;

create function public.cc_assign(station uuid, person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.cc_stations s set assignee = person where s.id = station and cc_private.member_role(s.company_id) = 'leitung';
  if not found then raise insufficient_privilege; end if;
end $$;

create function public.cc_check_task(task uuid, expected integer, completed boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare target record;
begin
  select t.station_id, s.assignee, s.company_id, e.released into target
    from public.cc_tasks t join public.cc_stations s on s.id = t.station_id join public.cc_events e on e.id = s.event_id
    where t.id = task for share of s, e;
  if not found or not (coalesce(cc_private.member_role(target.company_id) = 'leitung', false) or
    (coalesce(cc_private.member_role(target.company_id) = 'kueche' and target.assignee = auth.uid(), false) and target.released))
  then raise insufficient_privilege; end if;
  update public.cc_tasks set done = completed, revision = revision + 1 where id = task and revision = expected;
  return found;
end $$;

revoke all on function public.cc_prepare_invite(uuid,text,text), public.cc_accept_invites(), public.cc_assign(uuid,uuid), public.cc_check_task(uuid,integer,boolean) from public, anon;
grant execute on function public.cc_prepare_invite(uuid,text,text), public.cc_accept_invites(), public.cc_assign(uuid,uuid), public.cc_check_task(uuid,integer,boolean) to authenticated;
grant all on public.cc_companies, public.cc_members, public.cc_events, public.cc_event_costs, public.cc_stations, public.cc_tasks to service_role;
alter publication supabase_realtime add table public.cc_tasks, public.cc_stations, public.cc_members;
