-- MY LIFE 2027: namespaced database schema
-- Run the entire script in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.days27_projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, target_date date,
 status text not null default 'active' check(status in ('active','done','paused')),
 created_at timestamptz not null default now()
);
create table if not exists public.days27_tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 project_id uuid references public.days27_projects(id) on delete set null,
 title text not null, due_date date,
 completed boolean not null default false,
 priority text not null default 'normal' check(priority in ('low','normal','high')),
 created_at timestamptz not null default now()
);
create table if not exists public.days27_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, start_at timestamptz not null, end_at timestamptz,
 category text not null default '개인', family_member text, notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.days27_career_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, record_type text not null default 'certificate',
 institution text, target_date date, status text not null default 'in_progress',
 notes text, created_at timestamptz not null default now()
);
create table if not exists public.days27_transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, amount numeric(14,2) not null check(amount>0),
 transaction_type text not null check(transaction_type in ('income','expense')),
 category text not null, transaction_date date not null default current_date,
 notes text, created_at timestamptz not null default now()
);

alter table public.days27_projects enable row level security;
alter table public.days27_tasks enable row level security;
alter table public.days27_events enable row level security;
alter table public.days27_career_records enable row level security;
alter table public.days27_transactions enable row level security;

do $$
declare t text; p text;
begin
 foreach t in array array['projects','tasks','events','career_records','transactions'] loop
  p := 'days27_users_manage_own_' || t;
  execute format('drop policy if exists %I on public.days27_%I',p,t);
  execute format('create policy %I on public.days27_%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',p,t);
 end loop;
end $$;

create index if not exists days27_idx_events_user_start on public.days27_events(user_id,start_at);
create index if not exists days27_idx_tasks_user_due on public.days27_tasks(user_id,due_date);
create index if not exists days27_idx_transactions_user_date on public.days27_transactions(user_id,transaction_date);

-- Explicit API grants: RLS policies still enforce per-user row access.
grant select, insert, update, delete on public.days27_projects to authenticated;
grant select, insert, update, delete on public.days27_tasks to authenticated;
grant select, insert, update, delete on public.days27_events to authenticated;
grant select, insert, update, delete on public.days27_career_records to authenticated;
grant select, insert, update, delete on public.days27_transactions to authenticated;
