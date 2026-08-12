-- BUY:OK 데이터베이스 스키마 (Supabase / PostgreSQL)
-- Supabase 대시보드 > SQL Editor 에서 이 파일을 실행하면 됩니다.
-- 적용 기준: docs/02-database-schema.md

-- gen_random_uuid() 확장 보장 (Supabase 기본 포함, 없으면 활성화)
create extension if not exists pgcrypto;

-- ============================================================
-- 1. user_finance (재정 기본 설정 — 사용자당 1행)
-- ============================================================
create table if not exists user_finance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  monthly_income integer not null default 2800000,
  fixed_expense integer not null default 1500000,
  saving_goal integer not null default 500000,
  variable_spent integer not null default 480000,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2. expenses (지출 기록 — 퀵 지출 추가 + 구매 확정 포함)
-- ============================================================
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  emoji text,
  amount integer not null check (amount > 0),
  memo text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 3. simulations (시뮬레이션 이력)
-- ============================================================
create table if not exists simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null,
  price integer not null check (price > 0),
  status text not null check (status in ('ok','conditional','hold')),
  months_needed integer not null default 0,
  avail_at_time integer not null,
  coach_message text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 4. reminders (구매 대안 액션에서 등록되는 리마인더)
-- ============================================================
create table if not exists reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  monthly_amount integer not null check (monthly_amount > 0),
  months_total integer not null,
  months_left integer not null,
  source_simulation_id uuid references simulations(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 5. Row Level Security (RLS) — 본인 데이터만 접근
-- ============================================================
alter table user_finance enable row level security;
alter table expenses enable row level security;
alter table simulations enable row level security;
alter table reminders enable row level security;

create policy "본인 데이터만 접근" on user_finance
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "본인 데이터만 접근" on expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "본인 데이터만 접근" on simulations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "본인 데이터만 접근" on reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- 6. 인덱스 (조회 성능)
-- ============================================================
create index if not exists idx_expenses_user_created on expenses (user_id, created_at desc);
create index if not exists idx_simulations_user_created on simulations (user_id, created_at desc);
create index if not exists idx_reminders_user on reminders (user_id);
