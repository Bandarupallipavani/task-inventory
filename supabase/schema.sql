-- =====================================================================
-- VNR VJIET - Institutional Workflow Discovery
-- Run this once in the Supabase SQL Editor (Dashboard -> SQL Editor).
-- Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.submissions (
  id              uuid primary key default gen_random_uuid(),
  employee_name   text not null,
  employee_code   text,
  phone           text,
  department      text not null,
  designation     text not null,
  section         text,
  client_token    text,
  created_at      timestamptz not null default now()
);

-- Added after the first rollout: existing projects keep their submissions
-- table, so the column has to be added separately.
alter table public.submissions add column if not exists phone text;

create table if not exists public.activities (
  id                   uuid primary key default gen_random_uuid(),
  submission_id        uuid not null references public.submissions(id) on delete cascade,
  position             int  not null default 1,
  name                 text not null,
  purpose              text,
  initiated_by         text,
  process_steps        text,
  tools                text[] not null default '{}',
  tools_other          text,
  inputs_received      text,
  storage_location     text,
  people_involved      text,
  approvals            text,
  frequency            text,
  frequency_other      text,
  duration             text,
  volume_per_month     text,
  time_consuming_parts text,
  difficulties         text,
  additional_notes     text,
  created_at           timestamptz not null default now()
);

create index if not exists activities_submission_id_idx on public.activities(submission_id);
create index if not exists submissions_department_idx    on public.submissions(department);
create index if not exists submissions_created_at_idx    on public.submissions(created_at desc);

-- ---------------------------------------------------------------------
-- 2. Row level security
--    Employees (anon) can NOT read or write these tables directly.
--    They submit only through submit_workflow() below.
--    Signed-in admin users (Supabase Auth) can read everything.
-- ---------------------------------------------------------------------
alter table public.submissions enable row level security;
alter table public.activities  enable row level security;

-- Supabase grants broad table privileges to anon/authenticated by default.
-- Make them explicit so a policy mistake alone cannot open a write path.
revoke all on public.submissions from anon, authenticated;
revoke all on public.activities  from anon, authenticated;
grant usage  on schema public to anon, authenticated;
grant select on public.submissions, public.activities to authenticated;

drop policy if exists "admin can read submissions" on public.submissions;
create policy "admin can read submissions"
  on public.submissions for select
  to authenticated
  using (true);

drop policy if exists "admin can read activities" on public.activities;
create policy "admin can read activities"
  on public.activities for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------
-- 3. Submission function (the only write path for employees)
--    SECURITY DEFINER so it can insert past RLS, but it validates input
--    and is the only thing granted to the anon role.
-- ---------------------------------------------------------------------
create or replace function public.submit_workflow(employee jsonb, activities jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id   uuid;
  item     jsonb;
  idx      int := 0;
  emp_name text := btrim(coalesce(employee->>'employee_name', ''));
  emp_dept text := btrim(coalesce(employee->>'department', ''));
  emp_desg text := btrim(coalesce(employee->>'designation', ''));
  token    text := nullif(btrim(coalesce(employee->>'client_token', '')), '');
  emp_phone text := nullif(btrim(coalesce(employee->>'phone', '')), '');
begin
  -- store phone digits only, so the CSV is consistent however it was typed:
  -- "+91 98765 43210", "098765-43210" and "9876543210" all land the same way.
  if emp_phone is not null then
    emp_phone := regexp_replace(emp_phone, '\D', '', 'g');
    -- only strip a country/trunk code when the length proves it is one
    if length(emp_phone) = 12 and left(emp_phone, 2) = '91' then
      emp_phone := right(emp_phone, 10);
    elsif length(emp_phone) = 11 and left(emp_phone, 1) = '0' then
      emp_phone := right(emp_phone, 10);
    end if;
    emp_phone := nullif(emp_phone, '');
  end if;
  -- basic validation
  if emp_name = '' or emp_dept = '' or emp_desg = '' then
    raise exception 'Employee name, department and designation are required';
  end if;

  if jsonb_typeof(activities) <> 'array'
     or jsonb_array_length(activities) = 0 then
    raise exception 'At least one activity is required';
  end if;

  if jsonb_array_length(activities) > 50 then
    raise exception 'Too many activities in a single submission';
  end if;

  -- duplicate guard: same browser token already stored -> return that row
  if token is not null then
    select id into new_id
    from public.submissions
    where client_token = token
    limit 1;

    if new_id is not null then
      return new_id;
    end if;
  end if;

  -- duplicate guard: identical person submitting twice within 2 minutes
  select id into new_id
  from public.submissions
  where lower(employee_name) = lower(emp_name)
    and lower(department)    = lower(emp_dept)
    and created_at > now() - interval '2 minutes'
  limit 1;

  if new_id is not null then
    return new_id;
  end if;

  insert into public.submissions
    (employee_name, employee_code, phone, department, designation, section, client_token)
  values (
    left(emp_name, 200),
    left(nullif(btrim(coalesce(employee->>'employee_code', '')), ''), 100),
    left(emp_phone, 20),
    left(emp_dept, 200),
    left(emp_desg, 200),
    left(nullif(btrim(coalesce(employee->>'section', '')), ''), 300),
    token
  )
  returning id into new_id;

  for item in select * from jsonb_array_elements(activities)
  loop
    idx := idx + 1;

    if btrim(coalesce(item->>'name', '')) = '' then
      raise exception 'Activity % is missing a name', idx;
    end if;

    insert into public.activities (
      submission_id, position, name, purpose, initiated_by, process_steps,
      tools, tools_other, inputs_received, storage_location, people_involved,
      approvals, frequency, frequency_other, duration, volume_per_month,
      time_consuming_parts, difficulties, additional_notes
    ) values (
      new_id,
      idx,
      left(btrim(item->>'name'), 300),
      left(item->>'purpose', 4000),
      left(item->>'initiated_by', 1000),
      left(item->>'process_steps', 8000),
      coalesce(
        (select array_agg(left(t, 200))
         from jsonb_array_elements_text(
                case when jsonb_typeof(item->'tools') = 'array'
                     then item->'tools' else '[]'::jsonb end) as t),
        '{}'
      ),
      left(item->>'tools_other', 500),
      left(item->>'inputs_received', 4000),
      left(item->>'storage_location', 4000),
      left(item->>'people_involved', 4000),
      left(item->>'approvals', 4000),
      left(item->>'frequency', 100),
      left(item->>'frequency_other', 300),
      left(item->>'duration', 100),
      left(item->>'volume_per_month', 100),
      left(item->>'time_consuming_parts', 4000),
      left(item->>'difficulties', 4000),
      left(item->>'additional_notes', 4000)
    );
  end loop;

  return new_id;
end;
$$;

revoke all on function public.submit_workflow(jsonb, jsonb) from public;
grant execute on function public.submit_workflow(jsonb, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Optional: flat view for ad-hoc export straight from the dashboard
-- ---------------------------------------------------------------------
drop view if exists public.activity_export;

create view public.activity_export
with (security_invoker = true)
as
select
  s.id            as submission_id,
  s.created_at    as submitted_at,
  s.employee_name,
  s.employee_code,
  s.phone,
  s.department,
  s.designation,
  s.section,
  a.position      as activity_no,
  a.name          as activity_name,
  a.purpose,
  a.initiated_by,
  a.process_steps,
  array_to_string(a.tools, ' | ') as tools,
  a.tools_other,
  a.inputs_received,
  a.storage_location,
  a.people_involved,
  a.approvals,
  a.frequency,
  a.frequency_other,
  a.duration,
  a.volume_per_month,
  a.time_consuming_parts,
  a.difficulties,
  a.additional_notes
from public.submissions s
join public.activities  a on a.submission_id = s.id
order by s.created_at desc, a.position;

grant select on public.activity_export to authenticated;
