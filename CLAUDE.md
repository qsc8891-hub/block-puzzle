# 블록 퍼즐 (가제) — 작업 규칙

## 누구와 일하나
- 사용자는 **기획자**이고 코딩은 잘 모른다. 화면에 보이는 글자와 보고는 전부 **한국어**로, 어려운 말은 쉽게 풀어서 쓴다.
- 같은 사람이 만든 게임: 마총사 (`~/majongsa-game`). 광고·안드로이드 빌드 코드는 거기서 가져다 쓴다 (마총사 폴더는 고치지 않는다).

## 작업이 끝나면 이렇게 보고
1. 무엇을 만들었는지 (3줄 이내)
2. 직접 확인하는 방법 (순서대로)
3. 사용자가 봐 줄 것 (재미, 손맛, 보기 좋은지)
- 작은 결정은 알아서 정하고 "내가 정한 것"으로 따로 적는다. **게임 규칙을 바꾸는 건 먼저 물어본다.**
- 한 일은 `docs/작업기록.md`에 이어서 적는다.

## 규칙
- 숫자(점수, 레벨, 블록 모양 등)는 코드에 박지 말고 `data/` JSON에 둔다.
- **유료 결제(인앱 상품)는 넣지 않는다. 돈은 보상형 광고로만 번다** (2026-12-30 사용자 결정, '광고 제거' 상품도 안 넣음). 전면 광고(억지로 뜨는 광고)도 안 넣는다 (2026-12-21).
- 그림 파일 없이 블록·판·아이콘·효과를 전부 코드로 그린다 (`src/ui/kit.js`, `src/ui/icons.js`). AI 그림은 쓰지 않기로 했다 (2026-12-19).
- 화면 기준 크기 540×960 (세로). 폰이 더 길면 위아래로 최대 400 더 쓴다 (`src/view.js`의 EXTRA·TOP·BOT, 위 칸은 TOP 기준, 아래 칸은 BOT 기준). 선명하게 그리려고 카메라 확대(ZOOM)를 쓰므로 `setScrollFactor(0)`는 쓰지 않는다.

## 폴더
- `src/game/engine.js` — 게임 규칙 (판, 블록 놓기, 줄 지우기, 점수, 이기고 지기, 장애물: 나무 상자·얼음·덩굴·돌·시한폭탄·눈 더미·자물쇠 상자). 화면 코드와 분리되어 있어서 자동 플레이(봇)도 같은 규칙을 쓴다.
- `src/game/bot.js` — 자동 플레이. 레벨 난이도를 재는 데 쓴다.
- `src/scenes/MapScene.js` — 로비(홈): 위에 하트·코인, 아래 탭 5개(클래식/이벤트/지도/상점/테마). `src/scenes/GameScene.js` — 게임 판 + 판 중 부스터 + 이기고 지기.
- 지도 바닥: `src/ui/mapWorld.js`(배치·칠하는 법) → `src/ui/mapWorker.js`(뒤에서 칠함) → `src/ui/mapGround.js`(화면 근처 조각 관리). 지도에 새로 넣는 것은 `buildCull()` 전에 `content`에 넣어야 화면 밖에서 안 그려진다.
- `src/ui/mapArt.js` — 지도 장식 그림(나무·집·배 등), `src/ui/mapStones.js` — 그중 돌·얼음(바위·절벽·피라미드·옛 기둥·눈 언덕·얼음 수정·이글루). 새 장식은 `mapArt.js`의 `LIST`에 넣고 `mapWorld.js`에서 놓는다. 2026-12-31에 그림 전체를 다시 그렸고, 그 전 그림은 `apk/그림_백업_1231/`에 있다.
- `src/ui/backdrop.js` — 게임 판·로비 탭 뒤의 배경 풍경 (테마마다 하나, `data/themes.json`의 `scene`). 그늘 색은 검정을 섞지 말고 `paint.js`의 `dim()`을 쓴다 (탁해지지 않게 색을 살려 어둡게 함).
- `src/game/economy.js` — 코인·하트(무한 하트 포함)·부스터·연승(처음 깨는 레벨만 쌓이고 끊김)·광고 횟수. 숫자는 `data/economy.json`. 상점 하트·부스터는 코인으로도 광고로도 받는다 (부스터마다 광고 하루 2번, `ads.item`). 무한 하트는 기능만 있고 지금은 주는 곳이 없다.
- `src/ui/kit.js` 버튼·창·리본·알약 칸, `src/ui/icons.js` 아이콘(코드로 그림), `src/ui/dialogs.js` 레벨 시작·부스터 사기·하트·보상 창.
- `src/game/sound.js` — 효과음 (소리 파일 없이 코드로 만든 소리).
- `data/pieces.json` — 블록 모양 37개와 난이도별 등장 비율. `data/levels.json` — 레벨 80개, 블록 순서는 레벨마다 고정(`seed`)이라 다시 해도 같은 블록이 나온다. 부스터가 뽑는 것은 `engine.js`의 `irng`로 따로 굴려서 부스터를 써도 순서가 안 바뀐다 (1~20 초록 숲, 21~40 푸른 바다, 41~60 노을 사막, 61~80 눈꽃 설산). 새 장애물은 10레벨마다: 얼음 21, 덩굴 31, 돌 41, 시한폭탄 51, 눈 더미 61, 자물쇠 상자 71.
- `src/game/theme.js` + `data/themes.json` — 테마 5개 (블록 색·판·게임 배경). 레벨을 깨거나 코인으로 삼.
- `src/game/daily.js` + `data/daily.json` — 이벤트: 오늘의 퍼즐(날짜마다 다른 판, 하트 안 씀, 장애물 판은 그 장애물을 배운 뒤에만) + 출석 보상(7일). 보상 숫자는 `data/economy.json`.
- `src/platform/index.js` — 광고 창구 (게임 화면은 이것만 부름). 앱에서는 `src/platform/android.js`가 진짜 광고(`admob.js`, 애드몹 보상형)·저장 한 벌 더·뒤로 버튼을 꽂고, 웹에서는 "광고 자리" 창. 광고 번호는 `data/app.json`(지금 구글 시험 광고).
- `src/i18n/` — 7개 나라 말(en·ja·zh-Hant·de·fr·es·pt). 코드와 data에는 한국어만 쓰고, 화면에 그릴 때 `<말>.json`에서 찾아 바꾼다. **화면 글자를 새로 넣거나 고치면 7개 json도 같이 고치고 `npm run i18n`으로 확인한다.** 번역은 그 나라 게임에서 실제로 쓰는 말로 (`docs/번역_기준/`을 먼저 본다). 긴 글은 `text()`의 `maxW`·`maxH`로 칸에 맞춘다.
- `scripts/i18n/` — `collect.mjs`(빠진 번역 찾기), `fonts.py`(글씨체에 쓰는 글자만 담기 — 일본어·중국어에 새 글자가 생기면 다시), `shots.js`(개발 화면에서 말마다 모든 화면을 한 장에 그려 넘치는 글자 찾기).
- `src/ui/handGuide.js` + `data/guide.json` — 레벨 1·2 손가락 안내. 졌을 때 "다시 해도 같은 블록이 나와요" 안내 횟수도 `data/guide.json`(`sameBlocksTimes`). `src/platform/notify.js` — 폰 알림(앱에서만, 숫자는 `data/app.json`). `src/platform/contact.js` — 문의 메일·버전.
- `android/` — 안드로이드 앱 껍데기 (마총사에서 가져옴, git에 올림). 아이콘·시작 화면은 `tools/icon.js`가 코드로 그림.
- `scripts/make-levels.mjs` — 레벨 자동 생성 + 난이도 맞추기. `scripts/check-levels.mjs` — 성공률 다시 재기. `scripts/make-daily.mjs` — 오늘의 퍼즐 24개. `scripts/check-economy.mjs` — 코인이 얼마나 모이나.

## 명령
- 실행: `npm run dev` → 브라우저에서 http://localhost:5281
- 레벨 다시 만들기: `npm run levels` (하나만: `npm run levels -- 15`, 범위: `npm run levels -- 31-60`)
- 오늘의 퍼즐 다시 만들기: `npm run daily`
- 코인 흐름 재기: `npm run economy`
- 번역 빠진 것 찾기: `npm run i18n`
- 레벨 성공률 재기: `npm run check` (하나만: `npm run check -- 15`)
- 배포용 파일 만들기: `npm run build`
- 안드로이드 시험용 앱: `npm run build:android` → `apk/블록퍼즐_시험.apk` · 가짜 폰에서 켜기: `npm run android:emu` (다른 작업이 쓰는 가짜 폰은 건드리지 말 것)
- 플레이 콘솔에 올릴 파일: `npm run build:aab` (먼저 `npm run android:key`로 서명 열쇠 한 번, 열쇠는 `~/.blockpuzzle/` — 저장소에 절대 안 올림)

## 올린 곳
- 깃허브 저장소(공개): https://github.com/qsc8891-hub/block-puzzle
- 게임 주소: https://qsc8891-hub.github.io/block-puzzle/ — main에 올리면 몇 분 뒤 자동으로 새로 올라간다 (`.github/workflows/pages.yml`).

## 기획서
- Claude 문서 "레벨형 블록 퍼즐 기획서 (가제)": https://claude.ai/artifact/NjwYf9Ky4Ed5ukouDeHaGK
