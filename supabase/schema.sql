-- MY LIFE 2027 database schema
-- Supabase Dashboard > SQL Editor에 전체 실행하세요.
create extension if not exists pgcrypto;

create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, target_date date,
 status text not null default 'active' check(status in ('active','done','paused')),
 created_at timestamptz not null default now()
);
create table if not exists public.tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete set null,
 title text not null, due_date date,
 completed boolean not null default false,
 priority text not null default 'normal' check(priority in ('low','normal','high')),
 created_at timestamptz not null default now()
);
create table if not exists public.events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, start_at timestamptz not null, end_at timestamptz,
 category text not null default '개인', family_member text, notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.career_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, record_type text not null default 'certificate',
 institution text, target_date date, status text not null default 'in_progress',
 notes text, created_at timestamptz not null default now()
);
create table if not exists public.transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, amount numeric(14,2) not null check(amount>0),
 transaction_type text not null check(transaction_type in ('income','expense')),
 category text not null, transaction_date date not null default current_date,
 notes text, created_at timestamptz not null default now()
);
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.career_records enable row level security;
alter table public.transactions enable row level security;
do $$
declare t text;
begin
 foreach t in array array['projects','tasks','events','career_records','transactions'] loop
  execute format('drop policy if exists "Users manage own %I" on public.%I',t,t);
  execute format('create policy "Users manage own %I" on public.%I for all using(auth.uid()=user_id) with check(auth.uid()=user_id)',t,t);
 end loop;
end $$;
create index if not exists idx_events_user_start on public.events(user_id,start_at);
create index if not exists idx_tasks_user_due on public.tasks(user_id,due_date);
create index if not exists idx_transactions_user_date on public.transactions(user_id,transaction_date);
