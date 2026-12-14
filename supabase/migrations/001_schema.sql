-- YouTube Growth Engine AI - schema (PostgreSQL / Supabase)
create extension if not exists "pgcrypto";

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- 1. users (profile, 1:1 with auth.users)
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, language text default 'id', theme text default 'light',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 2. channels
create table channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null, url text, youtube_channel_id text, niche text, sub_niche text,
  target_audience text, target_country text, target_language text, content_style text, description text,
  monetization_target text, data_source text default 'manual',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 3. channel_metrics (append-only daily snapshots; never overwritten -> history preserved)
create table channel_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  captured_on date not null, subscribers bigint, shorts_views bigint default 0, long_views bigint default 0,
  watch_hours numeric default 0, source text default 'manual',
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (channel_id, captured_on, source)
);
-- 4. growth_targets
create table growth_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  shorts_target bigint default 20000000, shorts_window_days int default 90,
  watch_hours_target numeric default 8000, watch_window_days int default 365,
  subscribers_target int default 1000, start_date date default current_date, is_active boolean default true,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 5. growth_campaigns
create table growth_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  target_id uuid references growth_targets(id) on delete set null,
  name text, shorts_per_day numeric, long_per_week numeric, content_distribution jsonb, assumptions jsonb, plan jsonb,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 6. content_ideas
create table content_ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid references channels(id) on delete set null,
  title text not null, description text, audience text, angle text, hook text, formats text[], keywords text[],
  reason text, priority text default 'medium', evidence_note text, status text default 'saved',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 7. competitor_channels
create table competitor_channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid references channels(id) on delete cascade,
  name text not null, url text, notes text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 8. competitor_videos
create table competitor_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  competitor_id uuid not null references competitor_channels(id) on delete cascade,
  title text not null, url text, views bigint, published_at date, format text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 9. content_scripts
create table content_scripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid references channels(id) on delete set null,
  idea_id uuid references content_ideas(id) on delete set null,
  kind text not null check (kind in ('short','long')), title text, body jsonb not null, version int default 1,
  ai_generation_id uuid, created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 10. storyboards
create table storyboards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  script_id uuid references content_scripts(id) on delete cascade,
  title text, status text default 'Idea',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 11. storyboard_scenes
create table storyboard_scenes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  storyboard_id uuid not null references storyboards(id) on delete cascade,
  scene_no int not null, seconds numeric, narration text, visual_direction text, image_prompt text, video_prompt text,
  status text default 'todo',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 12. production_assets
create table production_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  storyboard_id uuid references storyboards(id) on delete cascade,
  kind text check (kind in ('image','video','audio','voiceover','thumbnail','subtitle')),
  name text, storage_path text, external_url text, source text default 'manual', note text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 13. production_tasks
create table production_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  storyboard_id uuid references storyboards(id) on delete cascade,
  title text, stage text default 'Idea', checklist jsonb, due_date date,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 14. content_calendar
create table content_calendar (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid references channels(id) on delete cascade,
  task_id uuid references production_tasks(id) on delete set null,
  title text not null, content_type text default 'short', publish_date date not null, publish_time time,
  platform text default 'YouTube', status text default 'Idea', target_views bigint, video_url text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 15. published_videos
create table published_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  calendar_id uuid references content_calendar(id) on delete set null,
  youtube_video_id text, title text, content_type text check (content_type in ('short','long')),
  published_at timestamptz, url text, data_source text default 'manual',
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (channel_id, youtube_video_id)
);
-- 16. video_analytics (append-only snapshots)
create table video_analytics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  video_id uuid not null references published_videos(id) on delete cascade,
  captured_on date not null, views bigint, engaged_views bigint, watch_hours numeric, avg_view_duration_sec numeric,
  avg_view_pct numeric, subscribers_gained int, likes int, comments int, shares int, impressions bigint, ctr numeric,
  swiped_away_pct numeric, source text default 'manual',
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (video_id, captured_on, source)
);
-- 17. monetization_progress
create table monetization_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  captured_on date not null, shorts_qualified_views_window bigint, watch_hours_window numeric, subscribers int,
  requirements jsonb, copyright_status text, guidelines_status text, policy_status text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 18. ai_generations
create table ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  task text, provider text, model text, input jsonb, output jsonb, status text default 'ok', error text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 19. integrations (secrets are NEVER stored here in plaintext; tokens encrypted server-side)
create table integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null, status text default 'not_connected', config jsonb, encrypted_tokens text, last_checked_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (user_id, provider)
);
-- 20. notifications
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text, message text, read boolean default false, due_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 21. activity_logs
create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  action text, entity text, entity_id uuid, meta jsonb,
  created_at timestamptz default now(), updated_at timestamptz default now()
);

-- updated_at triggers + Row Level Security
do $$
declare t text;
begin
  for t in select unnest(array['users','channels','channel_metrics','growth_targets','growth_campaigns','content_ideas','competitor_channels','competitor_videos','content_scripts','storyboards','storyboard_scenes','production_assets','production_tasks','content_calendar','published_videos','video_analytics','monetization_progress','ai_generations','integrations','notifications','activity_logs'])
  loop
    execute format('create trigger trg_%1$s_updated before update on %1$s for each row execute function set_updated_at()', t);
    execute format('alter table %I enable row level security', t);
    if t = 'users' then
      execute 'create policy users_self on users for all using (id = auth.uid()) with check (id = auth.uid())';
    else
      execute format('create policy %1$s_owner on %1$s for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    end if;
  end loop;
end $$;

create index on channel_metrics (channel_id, captured_on);
create index on video_analytics (video_id, captured_on);
create index on content_calendar (user_id, publish_date);
