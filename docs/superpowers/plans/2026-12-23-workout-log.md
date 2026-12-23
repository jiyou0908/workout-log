# 운동 기록 앱 구현 계획

**Goal:** 폰에서 헬스 기록을 적고, 달력으로 보고, 제미나이에게 피드백을 받는 웹앱.

**Architecture:** 빌드 없는 정적 PWA. 계산은 DOM 없는 `log.js`에 모아 `node --test`로 확인하고, `app.js`가 화면을 그린다. 제미나이 호출은 `coach.js`에만 있다.

**Tech Stack:** HTML, CSS, ES 모듈. 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-23-workout-log-design.md`

**실행 방식:** 이 세션에서 순서대로 직접 구현한다.

## Global Constraints

- 런타임 의존성 0, 빌드 단계 없음. GitHub Pages 하위 경로에서도 동작하도록 상대 경로만 쓴다.
- 색 코드는 `style.css`의 CSS 변수에만 둔다. 라이트 바탕 `#ffffff`, 하단 바 `#f4f5f6`.
- 글자를 치는 칸은 16px, 누르는 영역은 44px.
- 사용자와 AI의 글은 `textContent`로만 넣는다.
- localStorage와 캐시 이름은 `workout`으로 시작한다. `*.github.io`는 같은 계정의 다른 페이지와 저장소를 함께 쓴다.
- 모델 `gemini-3.5-flash-lite`, 주소 `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, 키는 `x-goog-api-key` 헤더.

## Review Focus

- 한글을 조합하는 중간("렛ㅍ", "렛푸")에도 추천이 사라지지 않는다. → Task 1 테스트
- 소수점을 쉼표로 치거나("12,5") 이상한 값("1.2.3")을 쳐도 조용히 틀린 숫자가 되지 않는다. → Task 1 테스트
- 깨졌거나 남이 만든 백업 파일이 지금 기록을 망가뜨리지 않는다. → Task 1 테스트
- 앱을 켜둔 채 자정이 지나면 기록이 전날로 들어가지 않는다. → Task 5에서 확인
- 저장 실패와 읽을 수 없는 저장값을 알리고, 원본을 지우지 않는다. → Task 5에서 확인

## Task 1: 기록 계산 (`log.js`, `log.test.js`)

Produces:
- `PARTS: string[]`, `dateKey(d?: Date): "YYYY-MM-DD"` (현지 날짜)
- `parseNum(s: string): number | null` — 0 이상 9999 이하, `,`는 `.`으로 본다. 그 밖은 `null`
- `sameName(a, b): boolean` — 띄어쓰기와 대소문자 무시
- `suggest(days, query, limit = 5): {name, sets, date}[]` — 이름마다 최신 하나, 최근 순. 자모로 풀어서 비교
- `workedDays(days): string[]` — 운동이 있는 날짜, 오름차순
- `readBackup(text): days` — 모르는 필드는 버리고, 형식이 틀리면 `Error`
- `asText(days, n = 30): string` — 코치에게 보낼 최근 n일

- [x] 사진과 같은 형태의 예시로 테스트 작성, 실패 확인, 구현, 통과 확인, 커밋

## Task 2: 기록 화면과 달력 (`index.html`, `style.css`, `app.js`, `fonts/`)

Consumes: Task 1 전체.

- [x] 기록: 날짜 제목, 부위 고르기 창, 목록, 고정 입력칸과 추천, 세트 수정 창, 삭제 되돌리기
- [x] 달력: 월 이동, 미래 날짜 막기, 고른 날 기록, "수정"으로 기록 화면 이동
- [x] 자정 넘김, 저장 실패, 깨진 저장값 처리
- [x] 폰 폭에서 눌러보고 커밋

## Task 3: 코치와 설정 (`coach.js`, `app.js`)

Produces: `ask(key, history: {role, text}[], days): Promise<string>`. 실패하면 화면에 그대로 보여줄 한국어 메시지를 가진 `Error`.

- 잘못된 키는 `400`과 `API_KEY_INVALID`로 온다(직접 확인함). `401`, `403`도 키 문제로 본다. `429`는 한도, `503`은 혼잡.
- [x] 키 안내, 채팅, 바로 묻기, 실패 후 다시 보내기, 설정 창(키, 백업, 대화 지우기)
- [x] 가짜 키로 실제 오류를, 가로챈 응답으로 성공 화면을 확인하고 커밋

## Task 4: 설치와 문서 (`sw.js`, `manifest.webmanifest`, `icons/`, `README.md`, `LICENSE`)

- [x] 서비스 워커: 캐시를 먼저 보여주고 뒤에서 새로 받는다
- [x] 서버를 끈 상태에서 열리는지 확인하고 커밋

## Task 5: 전체 확인

- [x] 라이트, 다크, 폰 폭에서 처음부터 끝까지 한 번 써보고 Review Focus 항목을 확인
