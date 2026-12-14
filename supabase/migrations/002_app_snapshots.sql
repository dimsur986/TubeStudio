-- Whole-workspace snapshot used by the web app for multi-device sync and by backend automation.
-- (The 21 relational tables in 001 remain the target model for server-side analytics/reporting.)
create table if not exists app_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table app_snapshots enable row level security;
create policy app_snapshots_owner on app_snapshots for all using (user_id = auth.uid()) with check (user_id = auth.uid());
