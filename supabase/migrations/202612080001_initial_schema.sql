-- FLINT initial schema. Apply to a new Supabase project only after reviewing it.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#8DC99B',
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid,
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  icon text not null default '✳',
  color text not null default '#8DC99B',
  tracking_type text not null check (tracking_type in ('simple_daily','flexible_schedule','measurable_target')),
  target_value numeric(12,3) check (target_value is null or target_value > 0),
  target_unit text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories(id, user_id) on delete set null (category_id),
  unique (id, user_id)
);

create table public.habit_schedules (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null,
  user_id uuid not null,
  weekdays smallint[] not null check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  effective_from date not null default current_date,
  effective_until date,
  created_at timestamptz not null default now(),
  check (effective_until is null or effective_until >= effective_from),
  foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade
);

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null,
  user_id uuid not null,
  completion_date date not null,
  is_complete boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade,
  unique (habit_id, completion_date)
);

create table public.habit_measurements (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null,
  user_id uuid not null,
  measurement_date date not null,
  value numeric(12,3) not null check (value >= 0),
  unit text not null,
  recorded_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  target_value numeric(12,3),
  current_value numeric(12,3) not null default 0 check (current_value >= 0),
  unit text,
  starts_on date not null default current_date,
  ends_on date,
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  xp integer not null default 0 check (xp >= 0)
);

create table public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid,
  label text not null default '',
  reminder_time time not null,
  weekdays smallint[] not null default array[0,1,2,3,4,5,6]::smallint[] check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  browser_notifications boolean not null default false,
  updated_at timestamptz not null default now()
);

create index habits_user_active_idx on public.habits(user_id, is_archived);
create index completions_user_date_idx on public.habit_completions(user_id, completion_date desc);
create index measurements_user_habit_date_idx on public.habit_measurements(user_id, habit_id, measurement_date desc);
create index schedules_habit_effective_idx on public.habit_schedules(habit_id, effective_from, effective_until);
create index goals_user_status_idx on public.goals(user_id, status, ends_on);
create index reminders_user_enabled_idx on public.reminders(user_id, enabled);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.habits enable row level security;
alter table public.habit_schedules enable row level security;
alter table public.habit_completions enable row level security;
alter table public.habit_measurements enable row level security;
alter table public.goals enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.reminders enable row level security;
alter table public.notifications enable row level security;
alter table public.user_preferences enable row level security;

create policy "profiles are private to their owner" on public.profiles for all using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "categories are private to their owner" on public.categories for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "habits are private to their owner" on public.habits for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "schedules are private to their owner" on public.habit_schedules for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "completions are private to their owner" on public.habit_completions for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "measurements are private to their owner" on public.habit_measurements for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "goals are private to their owner" on public.goals for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "achievements are readable by signed in users" on public.achievements for select to authenticated using (true);
create policy "user achievements are private to their owner" on public.user_achievements for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reminders are private to their owner" on public.reminders for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications are private to their owner" on public.notifications for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "preferences are private to their owner" on public.user_preferences for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
