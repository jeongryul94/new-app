# AGENTS.md — AI 에이전트 작업 규칙

이 문서는 Claude Code 등 AI 코딩 에이전트가 이 저장소에서 작업할 때 **반드시 지켜야 하는 규칙**입니다.
사람이 지시하지 않은 부분은 추측하지 말고, 아래 "모를 때 행동 규칙"을 따르세요.

---

## 1. 문서 읽는 순서 (작업 시작 전 필수)

1. `PRD.md` — 무엇을 만드는지
2. `docs/01-tech-stack-architecture.md` — 전체 구조
3. `docs/02-database-schema.md` — DB 테이블
4. `docs/03-backend-api-spec.md` — API 명세
5. `docs/04-ai-integration-spec.md` — OpenAI 연동 규칙
6. `docs/05-frontend-ui-spec.md` — UI 명세 + `reference/ui-prototype.html`
7. `docs/06-deployment-guide.md` — 배포 방법

**이 순서를 건너뛰고 코드부터 작성하지 마세요.** 특히 `docs/03`(API 명세)과 `docs/02`(DB 스키마)를 확인하지 않고 임의로 엔드포인트나 테이블 컬럼을 만들면 안 됩니다.

## 2. 기술 스택 (고정 — 임의 변경 금지)

| 영역 | 기술 | 비고 |
|---|---|---|
| Front-End | HTML, CSS, JavaScript (Vanilla) | React/Vue 등 프레임워크 임의 도입 금지. 프로토타입(`reference/ui-prototype.html`)과 동일한 방식(순수 JS) 유지 |
| Back-End | Node.js | Express 사용 (`docs/01` 참조). NestJS 등으로 임의 변경 금지 |
| AI | OpenAI API | 모델명 등 세부사항은 `docs/04` 고정값 사용 |
| DB | Supabase (PostgreSQL) | ORM 없이 `@supabase/supabase-js` 클라이언트 사용 |
| 배포 | Vercel | `vercel.json` 구조는 `docs/06` 그대로 사용 |

이유 없이 라이브러리/프레임워크를 추가하지 마세요. 꼭 필요하면 `docs/07-decision-log.md`에 사유를 먼저 기록하고 진행하세요.

## 3. 모를 때 행동 규칙 (중요)

- 명세에 없는 값(예: 색상 코드, 문구, 판정 기준)을 **절대 임의로 만들지 마세요.**
- 명세가 애매하면: (1) `reference/ui-prototype.html`의 실제 동작을 우선 기준으로 삼고, (2) 그래도 모르면 `docs/07-decision-log.md`에 질문을 적고 **가장 보수적인 기본값**으로 임시 구현한 뒤, 커밋 메시지와 PR 설명에 "확인 필요" 표시를 남기세요.
- 금액/판정 로직처럼 사용자 재정에 영향을 주는 부분은 절대 추측하지 말고 `PRD.md` 6번 공식을 그대로 구현하세요.

## 4. 코딩 규칙

- 파일/폴더 구조는 `docs/01-tech-stack-architecture.md`의 디렉터리 트리를 그대로 따른다.
- 모든 API 응답은 `docs/03`에 정의된 JSON 형식을 정확히 따른다 (필드명 임의 변경 금지, camelCase 고정).
- 환경변수(`OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)는 **절대 코드에 하드코딩하지 않는다.** 반드시 `.env` / Vercel 환경변수로만 사용하고, `.env`는 `.gitignore`에 포함되어야 한다.
- 금액 계산은 반드시 서버(Node.js)에서만 수행한다. 프론트엔드에서 판정 로직을 다시 계산하지 않는다 (`docs/03` 참조).
- 커밋 단위는 기능 단위로 작게 나눈다 (예: "feat: 지출 추가 API 구현", "feat: 홈 화면 게이지 연동"). 한 커밋에 여러 화면을 몰아넣지 않는다.

## 5. 완료 처리 규칙 (Definition of Done 확인 없이 "완료"라고 보고 금지)

작업을 완료했다고 보고하기 전에 반드시:
1. 해당 기능이 속한 `docs/` 문서의 "검증 체크리스트"를 모두 실제로 실행해서 통과를 확인한다.
2. 브라우저에서 직접 클릭해보고 콘솔 에러가 없는지 확인한다.
3. Supabase 테이블에 데이터가 실제로 저장/조회되는지 대시보드에서 눈으로 확인한다.
4. 위 3가지를 확인하지 못했다면 "완료"가 아니라 "구현했으나 미검증"이라고 명시한다.

## 6. 절대 하지 말 것 (Guardrails)

- ❌ `PRD.md` 6번의 3단계 판정 공식을 다른 방식으로 바꾸기
- ❌ OpenAI API가 금액/판정 결과를 새로 만들어내게 하기 (AI는 문구만 생성, 숫자는 서버 계산값을 프롬프트에 주입해서 인용만 하게 할 것 — `docs/04` 참조)
- ❌ 사용자 인증 없이 다른 사용자의 데이터를 조회 가능하게 열어두기 (Supabase RLS 미적용 상태로 배포 금지)
- ❌ API 키, 서비스 롤 키를 프론트엔드 코드에 노출
- ❌ `reference/ui-prototype.html`의 디자인 톤(퍼플 계열, 카드형 UI, 모달/토스트 패턴)을 임의로 다른 스타일로 교체
- ❌ `docs/` 문서와 다른 필드명/엔드포인트 경로를 임의로 사용

## 7. 질문 및 의사결정 기록

작업 중 애매한 부분이나 스스로 내린 결정은 `docs/07-decision-log.md`에 날짜와 함께 남기세요. 이는 나중에 사람이 검토할 때 "AI가 왜 이렇게 구현했는지" 추적하기 위함입니다.

## 8. 폴더 구조 요약

```
buyok-app/
├── AGENTS.md              # 이 문서 (작업 규칙)
├── PRD.md                 # 제품 요구사항
├── .env.example            # 필요한 환경변수 목록 (실제 값은 넣지 않음)
├── docs/
│   ├── 01-tech-stack-architecture.md
│   ├── 02-database-schema.md
│   ├── 03-backend-api-spec.md
│   ├── 04-ai-integration-spec.md
│   ├── 05-frontend-ui-spec.md
│   ├── 06-deployment-guide.md
│   └── 07-decision-log.md   # 에이전트가 작업하며 직접 채워나가는 파일
├── reference/
│   └── ui-prototype.html   # 디자인/인터랙션 참고용 정적 프로토타입 (수정 금지, 참고만)
├── frontend/                # 실제 프론트엔드 코드 (에이전트가 이 폴더에 작성)
└── backend/
    └── api/                 # Vercel Serverless Functions (Node.js) — 에이전트가 이 폴더에 작성
```
