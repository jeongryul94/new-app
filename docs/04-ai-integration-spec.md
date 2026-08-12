# 04. AI(OpenAI API) 연동 명세

## 1. 이 문서의 목적
OpenAI API를 "어디에", "어떤 규칙으로" 사용하는지 고정한다. 가장 중요한 원칙: **AI는 숫자를 계산하거나 만들어내지 않는다. 서버가 계산한 숫자를 문장으로 자연스럽게 표현하는 역할만 한다.**

## 2. 사용 위치
- `POST /api/simulate` 내부에서만 OpenAI를 호출한다. (v1 범위는 이 한 곳뿐. 다른 곳에서 임의로 AI 호출을 추가하지 않는다.)
- 호출 파일: `backend/api/_lib/openai.js`

## 3. 왜 AI를 쓰는가
정적 템플릿 문구(`"${months}개월 후 구매 시..."`)만으로도 동작은 하지만, AI는 사용자의 구체적인 숫자와 상황(예: 부족 금액이 큰지 작은지, 몇 개월이 걸리는지)에 맞춰 **더 자연스럽고 다양한 톤의 코칭 문장**을 생성해 매번 다른 표현을 준다. 계산 결과 자체는 AI 호출 전에 이미 확정되어 있다.

## 4. 모델 및 파라미터 (고정값 — 임의 변경 금지)

| 항목 | 값 |
|---|---|
| 모델 | `gpt-4o-mini` |
| temperature | 0.7 |
| max_tokens | 300 |
| response_format | `{ "type": "json_object" }` (JSON 모드 강제) |
| timeout | 8000ms |

## 5. 시스템 프롬프트 (고정 — 이 내용을 그대로 사용)

```
당신은 "BUY:OK"라는 소비 플래너 앱의 AI 코치입니다.
사용자가 사고 싶은 물건에 대해 이미 계산이 끝난 재정 데이터가 주어집니다.
당신의 역할은 이 숫자를 바탕으로 따뜻하지만 현실적인 코칭 문장을 한국어로 작성하는 것입니다.

규칙:
1. 절대 새로운 금액이나 개월 수를 만들어내지 마세요. 반드시 입력으로 주어진 숫자만 언급하세요.
2. "돈을 쓰지 마세요", "참으세요" 같은 무조건적인 절약 표현을 쓰지 마세요.
3. 목표(저축)를 지키면서 구매할 수 있는 현실적인 방법에 초점을 맞추세요.
4. 문장은 2~3문장, 존댓말, 이모지는 최대 1개까지만 사용하세요.
5. 반드시 아래 JSON 형식으로만 응답하세요. 다른 텍스트를 절대 추가하지 마세요.

{
  "coachMessage": "string",
  "alternatives": [
    { "type": "string", "title": "string", "description": "string" }
  ]
}
```

## 6. 사용자 프롬프트 템플릿 (서버가 매번 이 형식으로 채워서 전달)

```
[상품명] {productName}
[가격] {price}원
[판정 결과] {status}  // ok | conditional | hold
[이번 달 실제 가용액] {availNow}원
[다음 달 예상 가용액] {nextMonthAvailable}원
[부족 금액] {shortfall}원
[필요 개월수] {monthsNeeded}개월

위 상황에 맞는 coachMessage 1개와, 아래 옵션들에 대한 title/description을 각각 작성해주세요.
옵션 목록: {alternativeTypesList}
```

- `alternativeTypesList`는 `docs/03`의 status별 alternatives type 목록을 그대로 넘긴다 (예: conditional/hold → `["installment","cutSpending","lowerBudget"]`, ok → `["purchaseNow","halfPurchase"]`).
- 각 옵션의 구체적 금액(`monthlyAmount`, `cutAmount`, `suggestedBudget` 등)은 **AI가 아니라 `calc.js`가 먼저 계산**하고, AI는 그 금액을 문장에 자연스럽게 녹이는 역할만 한다. 즉 금액 숫자는 서버가 프롬프트에 이미 텍스트로 박아서 넘긴다.

## 7. Fallback 규칙 (필수 구현 — 절대 생략 금지)

OpenAI 호출이 아래 중 하나라도 해당하면 **에러를 던지지 않고** 정적 템플릿으로 즉시 대체한다:
- 8초 타임아웃 초과
- API 키 누락/인증 실패
- 응답이 JSON 파싱 불가
- 네트워크 오류

정적 fallback 템플릿 (`backend/api/_lib/openai.js`에 하드코딩):
```js
const FALLBACK = {
  ok: (r) => `지금 사도 저축 목표를 그대로 지킬 수 있어요! 구매 후에도 ${formatWon(r.remaining)}의 여유가 남아요.`,
  conditional: (r) => `${r.monthsNeeded}개월 후 구매 시 저축 목표를 유지하면서 안전하게 구매 가능합니다!`,
  hold: (r) => `지금 무리하게 사면 저축 목표가 흔들릴 수 있어요. 예산을 조정하거나 조금 더 긴 계획으로 접근해보는 걸 추천해요.`
};
```
이 문구는 `reference/ui-prototype.html`에 이미 구현되어 있던 문구와 동일해야 한다 (일관성 유지).

## 8. 비용/속도 고려사항 (비전공자용 설명)
- `gpt-4o-mini`는 OpenAI 모델 중 가볍고 저렴한 편이라 응답이 빠르고 비용이 적게 든다. 이 앱의 문구 생성처럼 짧은 텍스트 생성에 적합하다.
- 매 시뮬레이션마다 1회 호출되므로, 사용자가 버튼을 여러 번 연타하지 않도록 프론트에서 요청 중 버튼을 비활성화한다 (`docs/05` 참조).

## 9. 보안
- `OPENAI_API_KEY`는 백엔드 환경변수로만 존재하며, 절대 프론트엔드로 전달되지 않는다. 프론트는 `/api/simulate`만 호출한다.

## 10. 구현 범위
- `backend/api/_lib/openai.js`: OpenAI 호출 함수, JSON 파싱, fallback 처리, 타임아웃 처리.
- `POST /api/simulate`에서 이 함수를 호출하도록 연결.

## 11. 제약조건
- AI가 반환한 금액 관련 숫자가 서버 계산값과 다르게 "새로 생성"되었는지 검증하는 로직은 v1에서는 프롬프트 규칙으로만 통제한다 (별도 사후검증 로직은 out of scope). 단, `alternatives`의 구체적 금액 필드(`action` 객체)는 AI 응답이 아니라 **항상 서버 calc.js 결과값을 그대로 사용**하고, AI 응답의 `title`/`description` 텍스트만 채택한다.

## 12. 완료 기준
- [ ] OpenAI API 키가 없는 상태(.env에서 제거)로 실행해도 `/api/simulate`가 정상적으로 fallback 문구를 반환하며 500 에러가 나지 않는다.
- [ ] 정상 키가 있을 때 실제 OpenAI 응답이 JSON으로 파싱되어 `coachMessage`에 반영된다.

## 13. 검증 체크리스트
- [ ] `.env`에서 `OPENAI_API_KEY`를 지우고 시뮬레이션 실행 → 정적 fallback 문구가 정상 반환되는지 확인
- [ ] 정상 키로 시뮬레이션 3회 실행 → 매번 문구가 조금씩 다르게 나오되, 금액/개월수 숫자는 항상 서버 계산값과 정확히 일치하는지 육안 확인
- [ ] 의도적으로 8초 이상 걸리도록 네트워크를 느리게 만든 테스트(또는 timeout 값을 100ms로 임시 변경) 시 fallback으로 정상 전환되는지 확인
