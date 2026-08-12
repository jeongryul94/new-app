# 02. 데이터베이스 스키마 (Supabase / PostgreSQL)

## 1. 이 문서의 목적
Supabase에 만들어야 하는 테이블, 컬럼, 타입, 관계를 정확히 지정한다. 여기 없는 테이블/컬럼을 임의로 추가하지 않는다. 추가가 꼭 필요하면 `docs/07-decision-log.md`에 사유를 남긴 뒤 진행한다.

## 2. 인증 (Supabase Auth)
- Supabase 기본 `auth.users` 테이블을 그대로 사용한다 (별도 users 테이블을 새로 만들지 않는다).
- 모든 사용자 데이터 테이블은 `user_id uuid references auth.users(id)`로 연결한다.
- 이메일/비밀번호 로그인만 v1 범위. 소셜 로그인은 out of scope.

## 3. 테이블 정의

### 3.1 `user_finance` (재정 기본 설정 — 사용자당 1행)
| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | uuid | PK, default gen_random_uuid() | |
| user_id | uuid | UNIQUE, NOT NULL, FK → auth.users(id) | 사용자당 한 행만 |
| monthly_income | integer | NOT NULL, default 2800000 | 월 수입 (원) |
| fixed_expense | integer | NOT NULL, default 1500000 | 고정 지출 |
| saving_goal | integer | NOT NULL, default 500000 | 월 저축 목표 |
| variable_spent | integer | NOT NULL, default 480000 | 이번 달 누적 변동 지출 |
| updated_at | timestamptz | NOT NULL, default now() | |

> 금액은 정수(원 단위, 소수점 없음)로 저장한다. `integer`로 충분하다 (최대 약 21억까지).

### 3.2 `expenses` (지출 기록 — 퀵 지출 추가 + 구매 확정 포함)
| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | uuid | PK, default gen_random_uuid() | |
| user_id | uuid | NOT NULL, FK → auth.users(id) | |
| category | text | NOT NULL | '식비' \| '교통' \| '쇼핑' \| '기타' \| '구매' 중 하나 (자유 텍스트지만 프론트는 이 값만 보냄) |
| emoji | text | NULL 허용 | 표시용 이모지 (예: 🍜) |
| amount | integer | NOT NULL, CHECK (amount > 0) | 금액 |
| memo | text | NULL 허용 | 예: 상품명 (구매 기록일 때) |
| created_at | timestamptz | NOT NULL, default now() | |

### 3.3 `simulations` (시뮬레이션 이력)
| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | uuid | PK, default gen_random_uuid() | |
| user_id | uuid | NOT NULL, FK → auth.users(id) | |
| product_name | text | NOT NULL | |
| price | integer | NOT NULL, CHECK (price > 0) | |
| status | text | NOT NULL, CHECK (status in ('ok','conditional','hold')) | 판정 결과 |
| months_needed | integer | NOT NULL, default 0 | |
| avail_at_time | integer | NOT NULL | 계산 당시 실제 가용액 (스냅샷, 감사용) |
| coach_message | text | NULL 허용 | OpenAI가 생성한 문구 (fallback 문구도 여기 저장) |
| created_at | timestamptz | NOT NULL, default now() | |

### 3.4 `reminders` (구매 대안 액션에서 등록되는 리마인더)
| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | uuid | PK, default gen_random_uuid() | |
| user_id | uuid | NOT NULL, FK → auth.users(id) | |
| name | text | NOT NULL | 예: "맥북 프로 M3 목표 저축" |
| monthly_amount | integer | NOT NULL, CHECK (monthly_amount > 0) | 매달 모아야 할 금액 |
| months_total | integer | NOT NULL | |
| months_left | integer | NOT NULL | |
| source_simulation_id | uuid | NULL, FK → simulations(id) | 어떤 시뮬레이션에서 생성됐는지 |
| created_at | timestamptz | NOT NULL, default now() | |

## 4. DDL (참고용 SQL — 에이전트는 Supabase 마이그레이션으로 이 내용을 그대로 적용)

```sql
create table user_finance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  monthly_income integer not null default 2800000,
  fixed_expense integer not null default 1500000,
  saving_goal integer not null default 500000,
  variable_spent integer not null default 480000,
  updated_at timestamptz not null default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  emoji text,
  amount integer not null check (amount > 0),
  memo text,
  created_at timestamptz not null default now()
);

create table simulations (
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

create table reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  monthly_amount integer not null check (monthly_amount > 0),
  months_total integer not null,
  months_left integer not null,
  source_simulation_id uuid references simulations(id) on delete set null,
  created_at timestamptz not null default now()
);
```

## 5. Row Level Security (RLS) — 필수, 생략 금지

모든 테이블에 RLS를 켜고, "본인 데이터만 조회/수정 가능" 정책을 건다:

```sql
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
```

백엔드(Node.js)는 `service_role` 키를 사용하므로 RLS를 우회할 수 있지만, **반드시 API 코드 내에서 요청자의 user_id로 필터링**해야 한다 (`docs/03` 참조). RLS는 최후 방어선이지 유일한 방어선이 아니다.

## 6. 구현 범위
- 위 4개 테이블 생성 + RLS 정책 적용까지가 이 문서의 범위.
- 시드(seed) 데이터는 만들지 않는다. 신규 가입자는 `user_finance` 기본값(PRD 기본값)으로 백엔드가 첫 로그인 시 자동 생성한다 (`docs/03` 참조).

## 7. 제약조건
- 모든 금액 컬럼은 음수가 될 수 없다는 보장이 없다면(예: variable_spent는 이론상 0 이상) 애플리케이션 레벨에서 검증하고, DB에는 최소한 `amount`/`price`/`monthly_amount`에 `CHECK (> 0)`을 반드시 건다.
- 테이블명/컬럼명은 snake_case로 통일한다 (Supabase 관례). API 응답 시 camelCase로 변환하는 책임은 백엔드에 있다 (`docs/03` 참조).

## 8. 완료 기준
- [ ] 4개 테이블이 Supabase 프로젝트에 생성되어 있다.
- [ ] 4개 테이블 모두 RLS가 켜져 있고 정책이 적용되어 있다.
- [ ] Supabase 대시보드 Table Editor에서 임의로 행을 하나씩 추가/조회했을 때 제약조건(CHECK)이 정상 동작한다 (예: amount에 0 입력 시 에러).

## 9. 검증 체크리스트
- [ ] Supabase SQL Editor에서 `select * from pg_policies where schemaname='public';` 실행 시 4개 테이블 모두 정책이 조회된다.
- [ ] 다른 사용자로 로그인한 상태에서 API를 통해 타인의 `user_id` 데이터를 조회 시도 → 빈 결과 또는 403이 반환되는지 확인.
- [ ] `user_finance`에 동일 `user_id`로 두 번째 행 삽입 시도 → UNIQUE 제약으로 실패하는지 확인.
