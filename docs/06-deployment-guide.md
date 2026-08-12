# 06. 배포 가이드 (Vercel + Supabase)

## 1. 이 문서의 목적
비전공자가 따라 해도 배포가 되도록, 그리고 AI 에이전트가 배포 설정 파일을 정확히 만들도록 절차와 설정값을 고정한다.

## 2. 사전 준비 (사람이 직접 해야 하는 것)

1. [Supabase](https://supabase.com)에서 새 프로젝트 생성 → `Project URL`, `anon public key`, `service_role key`를 발급받는다 (Settings → API).
2. `docs/02-database-schema.md`의 SQL을 Supabase SQL Editor에서 실행해 테이블을 만든다.
3. Supabase Authentication에서 이메일/비밀번호 로그인을 활성화한다 (기본 활성화되어 있는 경우가 많음).
4. [OpenAI](https://platform.openai.com)에서 API 키를 발급받는다.
5. [Vercel](https://vercel.com)에 GitHub 저장소를 연결해 새 프로젝트로 가져온다(Import).

## 3. 환경변수 설정 (Vercel 프로젝트 → Settings → Environment Variables)

| 키 | 값 출처 | 노출 범위 |
|---|---|---|
| `SUPABASE_URL` | Supabase Project URL | 서버 전용 |
| `SUPABASE_ANON_KEY` | Supabase anon public key | 서버 전용 (프론트는 백엔드 API만 호출하므로 프론트 번들에 넣지 않는다) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role key | 서버 전용, 절대 프론트/Git에 노출 금지 |
| `OPENAI_API_KEY` | OpenAI API 키 | 서버 전용 |

`.env.example`에는 키 이름만 적고 값은 비워둔다 (저장소 루트 파일, 이미 생성되어 있음).

## 4. `vercel.json` (고정 골격 — 이 구조를 기준으로 작성)

```json
{
  "version": 2,
  "builds": [
    { "src": "backend/api/**/*.js", "use": "@vercel/node" },
    { "src": "frontend/**", "use": "@vercel/static" }
  ],
  "routes": [
    { "src": "/api/(.*)", "dest": "backend/api/$1.js" },
    { "src": "/(.*)", "dest": "frontend/$1" }
  ]
}
```
- 정확한 라우팅 규칙은 실제 `backend/api/` 파일 구조(`docs/01`)에 맞춰 에이전트가 조정하되, "API 요청은 backend/api로, 그 외 정적 요청은 frontend로" 원칙은 유지한다.

## 5. 배포 절차

1. 로컬에서 `vercel` CLI로 `vercel dev` 실행 → 로컬에서 API/프론트가 정상 동작하는지 먼저 확인한다.
2. `main` 브랜치에 push하면 Vercel이 자동으로 프로덕션 배포한다 (Vercel-GitHub 연동 시 기본 동작).
3. PR을 올리면 Vercel이 자동으로 "Preview 배포" URL을 생성한다 — 리뷰어가 배포 전에 실제 화면을 확인할 수 있다.

## 6. 구현 범위
- `vercel.json`, 환경변수 문서화(`.env.example`)까지가 이 문서의 범위. 실제 Supabase/OpenAI 계정 생성은 사람이 수행한다 (에이전트가 대신 계정을 만들 수 없음).

## 7. 제약조건
- 서비스 롤 키(`SUPABASE_SERVICE_ROLE_KEY`)가 포함된 코드는 반드시 `backend/api/` 안에서만 import 되어야 하며, `frontend/`에서 절대 참조하지 않는다.
- 무료 요금제 기준 Vercel 서버리스 함수 실행 시간 제한(약 10초)을 넘지 않도록 OpenAI 타임아웃(8초, `docs/04`)을 지킨다.

## 8. 완료 기준
- [ ] Vercel 배포 URL로 접속해 회원가입부터 시뮬레이션까지 전체 플로우가 프로덕션 환경에서 동작한다.
- [ ] Vercel 대시보드 Environment Variables에 4개 키가 모두 등록되어 있고, 코드/Git에는 실제 값이 없다.

## 9. 검증 체크리스트
- [ ] 배포된 URL의 프론트엔드 소스 보기(View Source)/Network 탭에서 `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY` 값이 절대 노출되지 않는지 확인
- [ ] Vercel 함수 로그(Vercel 대시보드 → Functions → Logs)에서 `/api/simulate` 호출이 정상 200으로 기록되는지 확인
- [ ] `git log`/`git show`로 과거 커밋 이력에 `.env` 값이 실수로 커밋된 적 없는지 전체 검색 (`git log -p | grep -i "sk-"` 등)
