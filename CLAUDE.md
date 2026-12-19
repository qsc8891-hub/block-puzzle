# 블록 퍼즐 (가제) — 작업 규칙

## 누구와 일하나
- 사용자는 **기획자**이고 코딩은 잘 모른다. 화면에 보이는 글자와 보고는 전부 **한국어**로, 어려운 말은 쉽게 풀어서 쓴다.
- 같은 사람이 만든 게임: 마총사 (`~/majongsa-game`). 광고·결제·안드로이드 빌드 코드는 거기서 가져다 쓴다 (마총사 폴더는 고치지 않는다).

## 작업이 끝나면 이렇게 보고
1. 무엇을 만들었는지 (3줄 이내)
2. 직접 확인하는 방법 (순서대로)
3. 사용자가 봐 줄 것 (재미, 손맛, 보기 좋은지)
- 작은 결정은 알아서 정하고 "내가 정한 것"으로 따로 적는다. **게임 규칙을 바꾸는 건 먼저 물어본다.**
- 한 일은 `docs/작업기록.md`에 이어서 적는다.

## 규칙
- 숫자(점수, 레벨, 블록 모양 등)는 코드에 박지 말고 `data/` JSON에 둔다.
- 그림 파일 없이 블록·판·아이콘·효과를 전부 코드로 그린다 (`src/ui/kit.js`, `src/ui/icons.js`). AI 그림은 쓰지 않기로 했다 (2026-12-19).
- 화면 기준 크기 540×960 (세로). 선명하게 그리려고 카메라 확대(ZOOM)를 쓰므로 `setScrollFactor(0)`는 쓰지 않는다.

## 폴더
- `src/game/engine.js` — 게임 규칙 (판, 블록 놓기, 줄 지우기, 점수, 이기고 지기, 장애물: 나무 상자·얼음·덩굴·돌·시한폭탄). 화면 코드와 분리되어 있어서 자동 플레이(봇)도 같은 규칙을 쓴다.
- `src/game/bot.js` — 자동 플레이. 레벨 난이도를 재는 데 쓴다.
- `src/scenes/MapScene.js` — 로비(홈): 위에 하트·코인, 아래 탭 5개(클래식/이벤트/지도/상점/테마). `src/scenes/GameScene.js` — 게임 판 + 판 중 부스터 + 이기고 지기.
- `src/game/economy.js` — 코인·하트·부스터·연승·광고 횟수. 숫자는 `data/economy.json`.
- `src/ui/kit.js` 버튼·창·리본·알약 칸, `src/ui/icons.js` 아이콘(코드로 그림), `src/ui/dialogs.js` 레벨 시작·부스터 사기·하트·보상 창.
- `src/game/sound.js` — 효과음 (소리 파일 없이 코드로 만든 소리).
- `data/pieces.json` — 블록 모양 37개와 난이도별 등장 비율. `data/levels.json` — 레벨 60개 (1~20 초록 숲, 21~40 푸른 바다, 41~60 노을 사막). 새 장애물은 10레벨마다: 얼음 21, 덩굴 31, 돌 41, 시한폭탄 51.
- `src/game/theme.js` + `data/themes.json` — 테마 5개 (블록 색·판·게임 배경). 레벨을 깨거나 코인으로 삼.
- `src/game/daily.js` + `data/daily.json` — 이벤트: 오늘의 퍼즐(날짜마다 다른 판, 하트 안 씀) + 출석 보상(7일). 보상 숫자는 `data/economy.json`.
- `scripts/make-levels.mjs` — 레벨 자동 생성 + 난이도 맞추기. `scripts/check-levels.mjs` — 성공률 다시 재기. `scripts/make-daily.mjs` — 오늘의 퍼즐 21개. `scripts/check-economy.mjs` — 코인이 얼마나 모이나.

## 명령
- 실행: `npm run dev` → 브라우저에서 http://localhost:5281
- 레벨 다시 만들기: `npm run levels` (하나만: `npm run levels -- 15`, 범위: `npm run levels -- 31-60`)
- 오늘의 퍼즐 다시 만들기: `npm run daily`
- 코인 흐름 재기: `npm run economy`
- 레벨 성공률 재기: `npm run check` (하나만: `npm run check -- 15`)
- 배포용 파일 만들기: `npm run build`

## 올린 곳
- 깃허브 저장소(공개): https://github.com/qsc8891-hub/block-puzzle
- 게임 주소: https://qsc8891-hub.github.io/block-puzzle/ — main에 올리면 몇 분 뒤 자동으로 새로 올라간다 (`.github/workflows/pages.yml`).

## 기획서
- Claude 문서 "레벨형 블록 퍼즐 기획서 (가제)": https://claude.ai/artifact/NjwYf9Ky4Ed5ukouDeHaGK
