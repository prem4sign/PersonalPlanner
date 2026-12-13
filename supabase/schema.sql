-- Run once in the Supabase SQL Editor.
create table public.planner_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.planner_data enable row level security;

-- This project opts out of automatic Data API grants. Expose only the
-- operations the signed-in planner needs; RLS below limits them to one row.
grant usage on schema public to authenticated;
grant select, insert, update on table public.planner_data to authenticated;
revoke all on table public.planner_data from anon;

create policy "Read own planner"
  on public.planner_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Create own planner"
  on public.planner_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own planner"
  on public.planner_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
