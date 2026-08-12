# 05. 프론트엔드 UI 명세

## 1. 이 문서의 목적
화면 구성, 디자인 토큰, 인터랙션을 고정한다. **디자인의 정답은 `reference/ui-prototype.html`이다.** 이 문서는 그 프로토타입을 실제 API와 연결할 때 지켜야 할 규칙을 설명한다. 색상, 폰트, 레이아웃을 임의로 바꾸지 않는다.

## 2. 프로토타입 활용 방법 (에이전트 필수 작업)

1. `reference/ui-prototype.html`을 브라우저로 열어 모든 화면과 인터랙션(모달, 토스트, 게이지 애니메이션 등)을 직접 확인한다.
2. 이 파일의 `<style>` 내용을 `frontend/css/style.css`로 그대로 옮긴다.
3. 이 파일의 HTML 구조(화면 5개: 홈/시뮬레이터/리포트/로드맵/설정, 탭바, 모달, 토스트)를 `frontend/index.html`로 그대로 옮긴다.
4. 이 파일의 `<script>` 안에 있는 **JavaScript 로직 중 "화면 렌더링" 부분은 재사용**하되, 아래 부분만 실제 API 호출로 교체한다:
   - `state` 객체의 데이터 원본을 로컬 변수 → `/api/finance`, `/api/expenses`, `/api/reminders` 응답으로 교체
   - `analyze()` 함수(판정 계산) 호출 → 제거하고 `/api/simulate` 응답을 그대로 사용 (프론트에서 재계산 금지, `AGENTS.md` 6번 참조)
   - `openai` 관련 문구는 없으므로 `coachMessage`, `alternatives`를 API 응답 필드로 대체
   - localStorage/sessionStorage는 사용하지 않는다 (모든 영속 데이터는 Supabase). 로그인 세션 토큰만 메모리 변수 또는 Supabase SDK의 세션 관리 기능을 사용한다.

## 3. 디자인 토큰 (프로토타입에서 고정 추출 — 값 변경 금지)

```css
--purple-deep:#6C5CE7;
--purple-soft:#8C7AE6;
--purple-mist:#EFECFD;
--bg-ivory:#F8F9FA;
--bg-grey:#F1F3F5;
--card:#FFFFFF;
--ink:#2D3436;
--ink-soft:#636E72;
--ink-faint:#B2B8BD;
--ok:#00B894;
--ok-soft:#D7F5EC;
--warn:#F0932B;
--warn-soft:#FDECD8;
--hold:#EE5253;
--hold-soft:#FCE1E1;
```
- 폰트: Pretendard(본문/타이틀), Sora(금액 숫자 전용, `.num` 클래스)
- 모바일 프레임: 375×812, 라운드 코너, 하단 탭바 4개(홈/분석/시뮬레이터/설정)

## 4. 화면 ↔ API 매핑표

| 화면 | 진입 시 호출 API | 사용자 액션 → 호출 API |
|---|---|---|
| 홈 | `GET /api/finance`, `GET /api/expenses?limit=4`, `GET /api/reminders` | 퀵 지출 추가 → `POST /api/expenses` / 지출 삭제(X) → `DELETE /api/expenses/:id` / 리마인더 취소 → `DELETE /api/reminders/:id` |
| 시뮬레이터 | `GET /api/finance` (미리보기용 가용액 표시) | "분석 시작하기" → `POST /api/simulate` → 성공 시 리포트 화면 이동 |
| 리포트 | (시뮬레이터에서 넘어온 응답 데이터 그대로 렌더링, 별도 GET 없음) | "바로 구매하기"/"절반만 먼저" → `POST /api/expenses` (+ 절반은 `POST /api/reminders`) / "N개월 분할 모으기" → `POST /api/reminders` / "변동지출 줄이기" → `PUT /api/finance`(variableSpent 차감) 후 `POST /api/simulate` 재호출 / "예산 낮추기" → `POST /api/simulate` 새 가격으로 재호출 |
| 로드맵(분석 탭) | `GET /api/roadmap` | 없음 (읽기 전용) |
| 설정 | `GET /api/finance` | "저장하고 반영하기" → `PUT /api/finance` / "초기화" → `DELETE` 반복 호출로 지출·리마인더 전체 삭제 (또는 전용 초기화 엔드포인트를 `docs/07`에 결정 기록 후 추가) |

## 5. 로딩/에러 상태 (프로토타입에 없는 부분 — 신규 구현 필요)

- 모든 버튼은 API 호출 중 **중복 클릭 방지**를 위해 `disabled` 처리하고, 버튼 텍스트를 "처리 중..."으로 바꾸거나 스피너를 표시한다.
- API 실패 시(네트워크 오류, 4xx/5xx) 기존 토스트 컴포넌트(`showToast`)를 재사용해 `type='hold'`(빨간색)로 에러 메시지를 띄운다. 절대 화면을 하얗게 비우거나 alert()를 사용하지 않는다.
- 인증 만료(401) 시 로그인 화면으로 이동시킨다.

## 6. 신규 필요 화면 (프로토타입에는 없음)

- **로그인/회원가입 화면**: Supabase Auth 이메일/비밀번호 폼. 디자인은 기존 카드형 스타일(`.card`, `.field`, `.btn-primary`)을 그대로 재사용해서 톤을 맞춘다. 별도 화려한 디자인을 새로 만들지 않는다.

## 7. 구현 범위
- 프로토타입의 5개 화면 + 로그인 화면, 총 6개 화면을 실제 API 연동 버전으로 구현.
- 반응형은 375px 기준 모바일 뷰 하나만 지원 (데스크톱 별도 레이아웃은 out of scope, 프로토타입처럼 중앙 정렬된 디바이스 프레임으로 데스크톱에서도 노출 가능).

## 8. 제약조건
- React/Vue 등 프레임워크 사용 금지 (`AGENTS.md` 2번).
- 판정 계산은 프론트에서 절대 하지 않는다.
- 디자인 토큰(색상 hex 값)을 코드 내 다른 곳에 새로 하드코딩하지 말고 반드시 CSS 변수를 참조한다.

## 9. 완료 기준
- [ ] `reference/ui-prototype.html`과 나란히 놓고 비교했을 때 색상/레이아웃/컴포넌트 스타일이 시각적으로 동일하다.
- [ ] 4번 매핑표의 모든 화면-API 연결이 실제로 동작한다 (더미 데이터 없음).
- [ ] 새로고침(F5) 해도 로그인 세션과 데이터가 유지된다.

## 10. 검증 체크리스트
- [ ] 크롬 개발자도구 Network 탭에서 각 사용자 액션이 명세된 정확한 API를 호출하는지 확인
- [ ] 오프라인 상태(개발자도구 Network Offline)로 전환 후 액션 시도 → 에러 토스트가 뜨고 앱이 멈추지 않는지 확인
- [ ] iPhone SE 크기(375px)와 iPhone 14 Pro Max 크기(430px) 두 가지에서 레이아웃이 깨지지 않는지 확인
