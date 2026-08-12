# 03. 백엔드 API 명세 (Node.js, Vercel Serverless Functions)

## 1. 이 문서의 목적
프론트엔드가 호출할 모든 API의 경로, 요청/응답 형식, 에러 처리를 고정한다. 여기 없는 엔드포인트를 임의로 만들지 않는다.

## 2. 공통 규칙

- **Base URL**: 배포 후에는 `https://<vercel-domain>/api/...`, 로컬 개발 시 `http://localhost:3000/api/...`
- **인증**: 모든 요청 헤더에 `Authorization: Bearer <supabase access token>` 포함. 백엔드는 이 토큰으로 Supabase에서 사용자를 검증하고 `user_id`를 추출한다. 토큰이 없거나 유효하지 않으면 `401 Unauthorized` 반환.
- **응답 포맷**: 모든 응답은 JSON, camelCase 필드명 고정.
  - 성공: `{ "success": true, "data": { ... } }`
  - 실패: `{ "success": false, "error": { "code": "STRING_CODE", "message": "사람이 읽을 수 있는 메시지" } }`
- **금액 계산은 서버에서만 수행**: 프론트엔드는 어떤 엔드포인트에서도 판정 로직을 재계산하지 않는다. `backend/api/_lib/calc.js`의 함수만 사용한다.

## 3. 엔드포인트 목록

### 3.1 `GET /api/finance`
사용자의 재정 기본 설정을 조회한다. 첫 호출 시 `user_finance` 행이 없으면 PRD 기본값으로 자동 생성 후 반환한다.

응답 예:
```json
{
  "success": true,
  "data": {
    "monthlyIncome": 2800000,
    "fixedExpense": 1500000,
    "savingGoal": 500000,
    "variableSpent": 480000,
    "availableNow": 320000,
    "nextMonthAvailable": 800000
  }
}
```
`availableNow`, `nextMonthAvailable`은 저장값이 아니라 `calc.js`로 매번 계산해서 내려준다 (DB에는 저장하지 않음, 항상 최신값 보장).

### 3.2 `PUT /api/finance`
재정 기본 설정을 수정한다.

요청 body:
```json
{ "monthlyIncome": 2800000, "fixedExpense": 1500000, "savingGoal": 500000, "variableSpent": 480000 }
```
- 4개 필드 모두 필수, 모두 0 이상의 정수. 하나라도 누락/음수면 `400 VALIDATION_ERROR`.
- 응답은 3.1과 동일한 형식.

### 3.3 `GET /api/expenses?limit=20`
최근 지출 기록 목록 조회 (최신순).

응답:
```json
{ "success": true, "data": [ { "id": "uuid", "category": "식비", "emoji": "🍜", "amount": 10000, "memo": null, "createdAt": "2026-08-12T09:00:00Z" } ] }
```

### 3.4 `POST /api/expenses`
지출 추가. 추가 즉시 `user_finance.variable_spent`에 amount를 더해서 갱신한다 (트랜잭션으로 처리).

요청 body:
```json
{ "category": "식비", "emoji": "🍜", "amount": 10000, "memo": null }
```
- `category`는 `'식비'|'교통'|'쇼핑'|'기타'|'구매'` 중 하나. `amount`는 1 이상 정수.
- 응답: 생성된 expense 객체 + 갱신된 `variableSpent`, `availableNow`.

### 3.5 `DELETE /api/expenses/:id`
지출 삭제. 삭제 즉시 `variable_spent`에서 해당 amount를 뺀다 (0 미만으로 내려가지 않도록 0으로 clamp).

응답: `{ "success": true, "data": { "deletedId": "uuid", "variableSpent": 470000, "availableNow": 330000 } }`

### 3.6 `POST /api/simulate`
핵심 판정 API. `PRD.md` 6번 공식으로 3단계 판정 후, OpenAI로 코칭 문구를 생성하고, `simulations` 테이블에 기록한다.

요청 body:
```json
{ "productName": "맥북 프로 M3", "price": 2500000 }
```

응답:
```json
{
  "success": true,
  "data": {
    "simulationId": "uuid",
    "productName": "맥북 프로 M3",
    "price": 2500000,
    "status": "conditional",
    "monthsNeeded": 2,
    "availNow": 320000,
    "nextMonthAvailable": 800000,
    "remaining": -2180000,
    "shortfall": 2180000,
    "coachMessage": "2개월 후 구매 시 저축 목표를 유지하면서 안전하게 구매 가능합니다!",
    "alternatives": [
      { "type": "installment", "title": "2개월 분할 모으기", "description": "매달 1,090,000원씩 모으면...", "action": { "monthlyAmount": 1090000, "months": 2 } },
      { "type": "cutSpending", "title": "변동지출 줄이고 이번 달에", "description": "...", "action": { "cutAmount": 144000 } },
      { "type": "lowerBudget", "title": "가격 낮은 대안 찾아보기", "description": "...", "action": { "suggestedBudget": 320000 } }
    ]
  }
}
```
- `status`가 `ok`일 때 `alternatives`의 `type`은 `purchaseNow`, `halfPurchase` 두 가지로 구성한다 (`docs/05` UI와 매핑).
- `price`는 1 이상 정수 필수. `productName`은 1자 이상 100자 이하 문자열 필수.

### 3.7 `POST /api/reminders`
대안 액션("N개월 분할 모으기", "절반만 먼저") 확정 시 리마인더를 생성한다.

요청 body:
```json
{ "name": "맥북 프로 M3 목표 저축", "monthlyAmount": 1090000, "monthsTotal": 2, "sourceSimulationId": "uuid" }
```
응답: 생성된 reminder 객체.

### 3.8 `GET /api/reminders`
활성 리마인더 목록 조회 (`monthsLeft > 0`).

### 3.9 `DELETE /api/reminders/:id`
리마인더 취소.

### 3.10 `GET /api/roadmap`
가장 최근 시뮬레이션(`simulations` 테이블 최신 1건) 기준으로 Phase 타임라인 데이터를 계산해서 반환한다. 계산 로직은 `calc.js`의 결과를 그대로 사용하고, 문구만 이 엔드포인트에서 조립한다.

응답:
```json
{
  "success": true,
  "data": {
    "productName": "맥북 프로 M3",
    "phases": [
      { "label": "Phase 1", "status": "done", "title": "이번 달 저축 목표 유지", "description": "..." },
      { "label": "Phase 2", "status": "current", "title": "1개월차 자금 확보", "description": "..." },
      { "label": "Phase 3", "status": "next", "title": "맥북 프로 M3 구매 시점", "description": "..." }
    ]
  }
}
```

## 4. 에러 코드 표

| code | HTTP status | 상황 |
|---|---|---|
| UNAUTHORIZED | 401 | 토큰 없음/만료 |
| VALIDATION_ERROR | 400 | 요청 필드 누락/형식 오류 |
| NOT_FOUND | 404 | 존재하지 않는 리소스 id |
| AI_SERVICE_UNAVAILABLE | 200 (에러 아님) | OpenAI 호출 실패 시 — `docs/04` fallback 규칙에 따라 정상 응답으로 처리하고 `coachMessage`에 fallback 문구를 담는다. 절대 500으로 실패시키지 않는다 |
| INTERNAL_ERROR | 500 | 그 외 서버 오류 |

## 5. 구현 범위
- 위 3.1~3.10 엔드포인트 전체 구현.
- 인증 미들웨어(토큰 검증 → user_id 추출) 공통 함수 구현.

## 6. 제약조건
- 모든 엔드포인트는 반드시 `user_id`로 필터링된 쿼리만 실행한다 (다른 사용자 데이터 접근 절대 금지).
- `POST /api/simulate`는 OpenAI 응답을 최대 8초까지 기다리고, 초과 시 fallback 문구로 즉시 응답한다 (사용자를 무한 대기시키지 않는다).
- 모든 입력값은 서버에서 재검증한다 (프론트 검증을 신뢰하지 않는다).

## 7. 완료 기준
- [ ] 10개 엔드포인트가 명세된 요청/응답 형식대로 정확히 동작한다.
- [ ] 인증 없이 호출 시 모두 401을 반환한다.
- [ ] 판정 로직 결과가 `PRD.md` 6번 공식과 100% 일치한다 (아래 테스트 케이스로 검증).

## 8. 검증 체크리스트 (calc.js 단위 테스트 — 최소 이 5개 케이스 통과 필수)

| 케이스 | income | fixed | saving | spent | price | 기대 status | 기대 monthsNeeded |
|---|---|---|---|---|---|---|---|
| 1 | 2,800,000 | 1,500,000 | 500,000 | 480,000 | 300,000 | ok | 0 |
| 2 | 2,800,000 | 1,500,000 | 500,000 | 480,000 | 2,500,000 | conditional | 2 |
| 3 | 2,800,000 | 1,500,000 | 500,000 | 480,000 | 10,000,000 | hold | (24 도달) |
| 4 | 2,800,000 | 2,300,000 | 500,000 | 0 | 100,000 | hold | nextAvail이 0 이하라 무한정 불가 |
| 5 | 2,800,000 | 1,500,000 | 500,000 | 320,000 | 320,000 | ok | 0 (경계값, remaining == 0) |

- [ ] Postman/Thunder Client 등으로 위 5개 케이스를 `/api/simulate`에 실제 호출하여 응답값이 표와 일치하는지 확인한다.
