# 01. 기술 스택 & 아키텍처

## 1. 이 문서의 목적
비전공자도 "이 앱이 어떤 구조로 동작하는지" 이해할 수 있도록 설명하고, AI 에이전트가 폴더/파일을 어디에 만들어야 하는지 정확히 지정한다.

## 2. 전체 그림 (쉬운 설명)

- **프론트엔드(Front-End)**: 사용자가 실제로 보는 화면. 순수 HTML/CSS/JS로 만든 모바일 웹 앱.
- **백엔드(Back-End)**: 화면 뒤에서 계산과 저장을 담당하는 서버. Node.js로 만들고, Vercel의 "서버리스 함수(Serverless Function)"로 배포한다. (평소에 켜져 있는 서버가 아니라, 요청이 올 때만 실행되는 방식 — 별도 서버 관리 불필요)
- **DB(Supabase)**: 사용자의 재정 정보, 지출 기록, 리마인더를 저장하는 데이터베이스. Google 스프레드시트처럼 표(테이블) 형태로 저장된다고 생각하면 된다.
- **AI(OpenAI API)**: 계산된 숫자를 바탕으로 사람이 읽기 좋은 코칭 문장을 생성해주는 역할만 한다. AI가 금액을 계산하지 않는다.

## 3. 요청 흐름 (예: 시뮬레이션 실행)

```
[사용자] 상품명/가격 입력 → "분석 시작" 탭
     │
     ▼
[프론트엔드] POST /api/simulate 요청 (body: productName, price)
     │
     ▼
[백엔드 Node.js]
  1) Supabase에서 이 사용자의 재정 데이터(수입/고정지출/저축목표/변동지출) 조회
  2) PRD.md 6번 공식으로 3단계 판정 계산 (서버에서만 계산)
  3) 계산 결과(숫자, 판정 상태)를 OpenAI API에 프롬프트로 전달 → 코칭 문구 생성 요청
  4) OpenAI 응답 실패 시 → 정적 fallback 문구 사용 (docs/04 참조)
  5) 판정 결과를 Supabase의 simulations 테이블에 기록
     │
     ▼
[프론트엔드] 응답 받은 JSON으로 리포트 화면 렌더링
```

## 4. 디렉터리 구조 (반드시 이 구조를 따를 것)

```
buyok-app/
├── frontend/
│   ├── index.html            # 앱 진입점 (홈 화면 포함 SPA 형태)
│   ├── css/
│   │   └── style.css         # reference/ui-prototype.html의 CSS 변수·스타일을 그대로 이관
│   ├── js/
│   │   ├── api.js            # 백엔드 API 호출 함수 모음 (fetch 래퍼)
│   │   ├── state.js          # 프론트 화면 상태 관리 (판정 로직 계산 금지, 표시만)
│   │   ├── screens/          # 화면별 렌더링 함수 (home.js, sim.js, report.js, roadmap.js, settings.js)
│   │   └── main.js           # 초기화, 라우팅(화면 전환), 이벤트 바인딩
│   └── assets/                # 아이콘 등 정적 리소스
│
├── backend/
│   └── api/                   # Vercel이 이 폴더 안 파일을 자동으로 서버리스 함수로 인식
│       ├── finance.js         # GET/PUT /api/finance
│       ├── expenses.js        # GET/POST /api/expenses, DELETE /api/expenses/:id
│       ├── simulate.js        # POST /api/simulate
│       ├── reminders.js       # GET/POST /api/reminders, DELETE /api/reminders/:id
│       ├── roadmap.js         # GET /api/roadmap
│       └── _lib/
│           ├── supabaseClient.js  # Supabase 클라이언트 초기화 (service role key 사용, 서버 전용)
│           ├── calc.js            # PRD.md 6번 판정 공식 구현 (단일 진실 공급원)
│           └── openai.js          # OpenAI 호출 래퍼 + fallback 처리
│
├── vercel.json                 # 라우팅/빌드 설정 (docs/06 참조)
├── package.json
├── .env.example
└── .gitignore                  # .env, node_modules 등 포함
```

## 5. 왜 이렇게 나누는가 (비전공자용 설명)

- `backend/api/_lib/calc.js`에 판정 공식을 딱 한 곳에만 둔다. 여러 파일에 같은 계산식이 복사되면 나중에 하나만 고치고 다른 곳을 놓쳐서 숫자가 어긋나는 버그가 생기기 때문이다.
- 프론트엔드는 "그리는 역할", 백엔드는 "계산하고 저장하는 역할"로 완전히 분리한다. 그래야 나중에 계산 로직이 바뀌어도 화면 코드를 건드릴 필요가 없다.

## 6. 구현 범위 (이 문서 기준)

- 이 문서에서 실제로 구현할 것: 위 디렉터리 구조를 생성하고, `package.json`, `.env.example`, `.gitignore`, `vercel.json` 기본 골격을 채운다.
- 각 API 파일의 상세 로직은 `docs/03`, DB 스키마는 `docs/02`, UI는 `docs/05`를 따른다.

## 7. 제약조건

- 프론트엔드는 번들러(Webpack/Vite) 없이 브라우저에서 바로 동작해야 한다 (스크립트 태그로 로드). 빌드 단계가 필요한 프레임워크 도입 금지.
- 백엔드는 반드시 Vercel Serverless Functions 규칙(파일 하나 = 엔드포인트 하나, 또는 Express 앱을 하나의 함수로 감싸는 방식 중 `docs/06`에 정의된 방식)을 따른다.
- Node.js 버전은 Vercel 기본 지원 LTS 버전(20.x)을 사용한다.

## 8. 완료 기준

- [ ] 위 디렉터리 구조가 저장소에 실제로 존재한다.
- [ ] `npm install` 후 로컬에서 `vercel dev`(또는 `node backend/...`)로 서버가 에러 없이 실행된다.
- [ ] `.env.example`에 필요한 환경변수 키 이름이 모두 나열되어 있다 (값은 비워둠).

## 9. 검증 체크리스트

- [ ] `.env` 파일이 `.gitignore`에 포함되어 있고 실수로 커밋되지 않았는지 `git status`로 확인
- [ ] `backend/api/_lib/calc.js` 외에 판정 공식이 중복 구현된 파일이 없는지 검색(`grep -r "avail"`)으로 확인
- [ ] `frontend/index.html`을 로컬에서 열었을 때 콘솔에 404 에러(파일 경로 오류)가 없는지 확인
