-- =====================================================================
--  My Franklin 2027 · Supabase 스키마
--  Supabase 대시보드 > SQL Editor > New query 에 전체 붙여넣고 Run
--  (여러 번 실행해도 안전하게 작성되어 있습니다)
-- =====================================================================

create extension if not exists pgcrypto;

-- 1) 프로필 · 사명서 ---------------------------------------------------
create table if not exists public.profile (
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  name        text,
  headline    text,
  email       text,
  phone       text,
  address     text,
  birth       text,
  intro       text,
  mission     text,
  core_values text,
  updated_at  timestamptz default now()
);

-- 2) 가족 구성원 --------------------------------------------------------
create table if not exists public.family_members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  color      text default '#111111',
  sort       int  default 0,
  created_at timestamptz default now()
);

-- 3) 일정 ---------------------------------------------------------------
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  title      text not null,
  start_date date not null,
  end_date   date not null,
  start_time text,
  end_time   text,
  member_id  uuid references public.family_members on delete set null,
  memo       text,
  created_at timestamptz default now()
);
create index if not exists events_range_idx on public.events (user_id, start_date, end_date);

-- 4) 플랜(목표) · 세부 단계 ---------------------------------------------
create table if not exists public.plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  year        int  default 2027,
  category    text default '기타',
  title       text not null,
  description text,
  start_date  date,
  target_date date,
  status      text default 'active',  -- active | done | hold
  sort        int  default 0,
  created_at  timestamptz default now()
);

create table if not exists public.milestones (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  plan_id    uuid not null references public.plans on delete cascade,
  title      text not null,
  due_date   date,
  done       boolean default false,
  done_at    date,
  sort       int default 0,
  created_at timestamptz default now()
);

-- 5) 할 일 (프랭클린 A/B/C) --------------------------------------------
create table if not exists public.tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  task_date  date not null,
  title      text not null,
  priority   text default 'B',     -- A | B | C
  rank       int  default 1,
  status     text default 'todo',  -- todo | doing | done | forwarded | canceled
  plan_id    uuid references public.plans on delete set null,
  memo       text,
  created_at timestamptz default now()
);
create index if not exists tasks_date_idx on public.tasks (user_id, task_date);

-- 6) D-Day --------------------------------------------------------------
create table if not exists public.ddays (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  title       text not null,
  target_date date not null,
  pinned      boolean default true,
  memo        text,
  created_at  timestamptz default now()
);

-- 7) 가계부 -------------------------------------------------------------
create table if not exists public.fin_categories (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  type      text not null check (type in ('income','expense')),
  name      text not null,
  budget    bigint default 0,
  is_growth boolean default false,   -- 자기계발 투자로 집계
  sort      int default 0
);

create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  tx_date     date not null,
  type        text not null check (type in ('income','expense')),
  category_id uuid references public.fin_categories on delete set null,
  amount      bigint not null,
  memo        text,
  created_at  timestamptz default now()
);
create index if not exists tx_date_idx on public.transactions (user_id, tx_date);

-- 8) 게시판 -------------------------------------------------------------
create table if not exists public.boards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  view_type   text default 'list',  -- list | card | gallery
  description text,
  sort        int default 0,
  created_at  timestamptz default now()
);

create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  board_id   uuid not null references public.boards on delete cascade,
  title      text not null,
  content    text,
  post_date  date default current_date,
  image_path text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 9) 갤러리 -------------------------------------------------------------
create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  path       text not null,
  caption    text,
  taken_date date default current_date,
  created_at timestamptz default now()
);

-- 10) 커리어 · 문서 ----------------------------------------------------
create table if not exists public.career_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  kind        text not null,  -- experience | education | certificate | training | project | award | language | skill
  title       text not null,
  org         text,
  role        text,
  start_date  date,
  end_date    date,
  is_current  boolean default false,
  description text,
  sort        int default 0,
  created_at  timestamptz default now()
);

create table if not exists public.documents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  kind       text not null,  -- cover (자기소개서)
  title      text not null,
  content    jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =====================================================================
--  보안: 로그인한 "본인" 데이터만 읽고 쓸 수 있도록 잠금 (RLS)
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['profile','family_members','events','plans','milestones','tasks',
                           'ddays','fin_categories','transactions','boards','posts','photos',
                           'career_items','documents']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- =====================================================================
--  사진 저장소 (비공개 버킷)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists photos_own on storage.objects;
create policy photos_own on storage.objects for all to authenticated
  using      (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
