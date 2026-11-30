# 꿈 놀이터 리디자인 — 작업 인계 문서

이 문서는 클라우드 세션에서 하던 리디자인 작업을 맥미니의 Claude Code 세션이 그대로 이어받기 위한 것이다.
작업 브랜치에만 두는 문서다. **`main`에 머지하지 않는다** (GitHub Pages가 저장소 루트를 그대로 공개하므로 `docs/`도 공개된다). 실제 적용 PR을 올릴 때 `docs/redesign/`은 빼거나 지운다.

## 1. 지금 상태

- 사이트: https://rollplayground.com (GitHub Pages, 정적 사이트, Firebase Auth + Realtime Database)
- 리디자인은 **시안 검토 단계**다. 실제 사이트 코드는 아직 건드리지 않았다.
- 사용자가 시안 방향을 승인했고("시안은 괜찮은 것 같아"), 이미지 7장을 생성해 맥미니에 내려받아 두었다.
- **다음 할 일은 이미지 합성 → 시안에 적용 → 사용자 확인 → 실제 사이트 적용** 순서다.

### 이번 세션에서 이미 `main`에 반영된 것 (리디자인과 별개)

- `tools/magic-eraser.html` — AI 지우개. 브라우저 안 LaMa 모델로 지우기, 선택적으로 Gemini로 새로 그리기. 로그인한 선생님만 사용.
- 관리자 지정 기능 — `admins/{uid}`, 회원 관리 표에서 지정·해제, 허브 상단 "관리자" 버튼, 관리자 메뉴에 AI 지우개.
- Firebase 보안 규칙은 사용자가 콘솔에서 직접 게시했다 (저장소에는 없다).

## 2. 시안

- 디자인 캔버스: https://claude.ai/artifact/Sw9izbUv82sxu8CMskTmEX (사용자 계정으로만 열림. 사용자가 캔버스에서 직접 고쳤을 수 있으니 **이쪽이 최신**이다)
- 원본 사본: `docs/redesign/mockup/` (`Main.dc.html`, `Plays.dc.html`, `PlayDetail.dc.html`, `canvas.json`)
  - 캔버스 전용 형식이다. 일반 HTML과 거의 같고, 스타일은 전부 인라인이라 그대로 읽으면 색·간격·문구를 알 수 있다.
  - `{{accent}}`는 강조색 자리다. 기본값 `#2B7A32`.

### 컨셉 (토스 사이트에서 가져온 것은 "신뢰감을 만드는 방식"이지 로고·문구가 아니다)

- 화면마다 굵고 큰 제목 한 줄 + 짧은 설명 한 줄
- 흰 바탕과 넓은 여백 (기존의 따뜻한 베이지 배경 `#F7F6F2`를 걷어낸다)
- 강조색은 브랜드 초록 하나. 나머지는 먹색과 회색
- 이모지·손그림 장식 제거
- 신뢰 근거("아이들은 가입하지 않아요", "무료", "사진은 기기 안에서만")를 별도 구역으로 노출

### 색·모양

| 용도 | 값 |
|---|---|
| 강조(초록) | `#2B7A32` |
| 제목·본문 | `#191F28` |
| 보조 글 | `#4E5968` |
| 캡션 | `#6B7684` |
| 구역 배경 | `#F9FAFB`, `#F2F4F6` |
| 구분선 | `#E5E8EB` |
| 역할 놀이 | `#F0913D` / 틴트 `#FDF0E2` / 글자 `#97521A` |
| 언어 놀이 | `#7B62D6` / 틴트 `#EFEBFB` / 글자 `#4E3A97` |
| 수·탐구 놀이 | `#2F8FD6` / 틴트 `#E4F1FB` / 글자 `#1A5C8F` |

- 카드 모서리 24~32px, 버튼 14px, 버튼 높이 52~56px
- 글꼴: 시안은 Noto Sans KR로 그렸지만 **실제 사이트는 지금 쓰는 Pretendard를 그대로 쓴다**

### 화면 구성 (뎁스)

| 뎁스 | 화면 | 역할 |
|---|---|---|
| 1 | 홈 | 선생님에게 서비스를 소개. 놀이 카드 나열이 아니라 가치를 설명 |
| 2 | 놀이 | 놀이 목록. 영역별 필터 |
| 3 | 놀이 상세 | 소개 + 놀이법 + 시작 버튼. 지금의 `guides/*.html`을 여기로 합친다 |
| 4 | 놀이 화면 | 아이들이 쓰는 전체 화면. **지금의 밝은 놀이 톤을 유지**한다 (시안 없음) |

선생님이 보는 화면(1~3)은 전문적인 톤, 아이가 쓰는 화면(4)은 놀이 톤으로 나눈다.

## 3. 이미지

사용자가 정한 방향: **놀이 카드(1~3)는 3D 사물, 홈 설명 구역과 공유 미리보기(4~7)는 실사.**

생성된 파일은 맥미니의 **SSD 아래 `downloads` 폴더**에 있다고 한다. 정확한 경로와 파일 이름은 사용자에게 확인한다.

| # | 들어갈 자리 | 스타일 | 비율 |
|---|---|---|---|
| 1 | 놀이 카드: 카페 놀이 (홈 상단, 놀이 목록, 상세 상단) | 3D | 3:2 |
| 2 | 놀이 카드: 낱말 퀴즈 | 3D | 3:2 |
| 3 | 놀이 카드: 우리 반 조사 놀이 | 3D | 3:2 |
| 4 | 홈 "준비" 구역 | 실사 | 4:3 |
| 5 | 홈 "참여" 구역 | 실사 | 4:3 |
| 6 | 홈 "선생님 도구" 구역 | 실사 | 4:3 |
| 7 | 공유 미리보기(og:image, 1200×630). 왼쪽 1/3은 글자 자리 | 실사 | 1200×630 |

생성하지 않는 자리: 놀이 상세의 "이렇게 놀아요" 화면(실제 캡처 사용), 신뢰 구역 아이콘과 로고(SVG 유지), 홈 맨 아래 검은 띠(글자만).

### 합성 계획

프롬프트에서 태블릿 화면을 일부러 빈 흰색으로 생성하게 했다. 실제 놀이 화면을 넣어야 한다.

1. 각 사진에서 태블릿의 흰 화면 네 꼭짓점을 찾는다.
2. 실제 화면 캡처를 원근 변환해 그 자리에 넣는다. 손가락이 화면을 가리면 손가락이 위에 오도록 마스크 처리한다.
3. 화면 밝기·색온도를 사진에 맞춰 살짝 낮춘다 (그대로 넣으면 붙인 티가 난다).

| 이미지 | 넣을 화면 | 캡처 파일 |
|---|---|---|
| 1 카페 놀이 (키오스크) | 카페 놀이 주문 화면 | `assets/guide/screens/02-order.jpg` |
| 4 준비 | 카페 놀이 시작 화면 | `assets/guide/screens/01-start.jpg` |
| 5 참여 | 조사 놀이 투표 화면 | `assets/guide/survey/02-vote.jpg` |
| 6 선생님 도구 | AI 지우개 화면 | 캡처 없음 — `tools/magic-eraser.html`을 띄워 새로 캡처 |
| 7 공유 미리보기 | 카페 놀이 주문 화면 | `assets/guide/screens/02-order.jpg` |

이 매핑은 제안이고 사용자 확정을 받지 않았다. 2번·3번이 3D면 태블릿이 없어 합성할 것이 없다.

### 합성 후

- 결과물은 `assets/redesign/`에 넣는다 (웹용으로 리사이즈, WebP 또는 JPEG, 장당 300KB 이하 목표).
- 시안에 넣어 사용자에게 보여 준다. 실사가 들어가는 구역은 지금의 "파스텔 배경 + 도형" 대신 **사진이 카드를 채우는 구성**(`object-fit: cover`, 모서리 32px)으로 바꾼다.
- 7번은 왼쪽 빈 공간에 "꿈 놀이터"와 한 줄 소개를 얹어 `assets/og-image.png`를 교체한다.

## 4. 사용자 확인이 남은 것

- 시안 문구의 사실 여부: "아이 이름이나 연락처를 받는 화면이 없어요", "광고도 없어요". 카페 놀이는 다른 저장소(`kocaruce/cafe-kiosk`)라 확인하지 못했다.
- 놀이 목록의 "태블릿 2대 권장", "태블릿 1대"는 추정이다.
- 놀이 상세의 `[권장 인원]`, `[준비물 1]` 같은 대괄호는 실제 내용으로 채워야 한다. `guides/*.html`에서 가져올 수 있는지 먼저 본다.
- "놀이 제안하기"는 지금 없는 기능이다. 넣을지 미정.
- 강조색은 초록 유지를 권했고, 사용자가 반대하지 않았다.
- 아직 안 그린 시안: 휴대폰 폭 화면, 선생님 도구(AI 지우개) 화면.

## 5. 이 저장소에서 일할 때 알아둘 것

- 맥미니 작업 폴더: `/Volumes/Mac Mini SSD 990pro/dev/kocaruce.github.io` (외장 SSD, APFS. 브랜치 `ccr-f7a9f70c-rchkmh`)
- 로컬 미리보기: `npx -y serve -l 8766 .` (`.claude/launch.json`에 있다)
- 빌드 단계가 없다. HTML·CSS·JS를 직접 고친다. 파일을 고치면 HTML의 `?v=` 쿼리를 올려 캐시를 깬다.
- 디자인 토큰은 `css/tokens.css`. `guide.css`·`admin.css`가 레거시 별칭을 참조하니 별칭은 지우지 않는다.
- 로그인: `js/firebase-config.js` → `js/auth.js`(모듈) → 페이지 스크립트. 놀이 페이지는 `window.watchAuth`로 로그인 여부를 확인한다.
- 관리자: 대표 관리자 UID는 `js/auth.js`의 `ADMIN_UID`. 지정 관리자는 `admins/{uid}`. 권한 확인은 `window.checkAdmin()`.
- 카페 놀이(`/cafe-kiosk/`)는 별도 저장소다. 이 저장소에는 링크만 있다.
- 변경은 브랜치에서 하고 초안 PR로 올린다. **머지는 사용자가 요청할 때만** 한다.
- 사용자는 한국어로 대화하고, 결과를 직접 눈으로 확인하는 것을 좋아한다. 확인하지 못한 것은 못 했다고 분명히 말한다.

## 6. 참고: 이미지 생성 프롬프트

다시 생성해야 할 때 쓴다. 각 프롬프트 끝에 해당 공통 문장을 붙인다.

### 3D 공통 문장 (1~3번)

```
Soft 3D render, matte clay-like material, rounded friendly shapes, simple geometry, soft studio lighting from top left, gentle contact shadow, centered composition with generous empty space, clean and minimal, premium product illustration. No text, no letters, no alphabet, no numbers, no logos, no people, no faces. No chalkboard, no apple, no school bus, no dollar signs or coins.
```

1. 카페 놀이
```
Three takeout juice cups with dome lids and straws in orange, peach and soft pink, standing side by side next to a small self-order kiosk stand with a blank screen and a small card reader, on a solid pale orange background (#FDF0E2).
```
2. 낱말 퀴즈
```
A playful crossword made of chunky blank square tiles in violet, lavender and white, a few tiles floating slightly above the grid, on a solid pale lavender background (#EFEBFB). All tiles are blank.
```
3. 우리 반 조사 놀이
```
Four columns of stacked chunky toy blocks at different heights forming a bar chart, in blue and light blue, one small golden crown resting on the tallest column, on a solid pale blue background (#E4F1FB).
```

### 실사 공통 문장 (4~7번)

```
Photorealistic editorial photograph, full-frame camera, 50mm lens, f/2.8, shallow depth of field, soft natural daylight from a large window, true-to-life colors, clean and uncluttered. Setting is a bright modern kindergarten classroom in South Korea: light birch wood low tables and shelves, pale floor, soft play mat, children wearing indoor shoes. Any hands shown are a 5-year-old Korean child's hands. No faces visible, no readable text, no letters, no logos, no brand names. Tablet screens are plain blank white.
```

4. 준비
```
A teacher's desk in an empty classroom before the children arrive, a tablet on a stand in the center ready to use, and pushed to the far side of the desk a stack of square origami colored paper, round-tip scissors, a glue stick and a small laminating machine, left unused. Quiet morning light, calm and tidy.
```
5. 참여
```
Close-up from behind and over the shoulder of a small child sitting on a play mat, the child's index finger tapping a tablet on a low stand, two other children seen from behind leaning in to watch, softly blurred. Sense of excitement and anticipation.
```
6. 선생님 도구
```
An adult woman's hands holding a tablet with a stylus at a wooden desk, as if retouching a photo, a few printed landscape photos of a green hill and a playground lying on the desk beside her, a white rectangular eraser and a cup of barley tea nearby. Seen from above at an angle, no face visible.
```
7. 공유 미리보기
```
Wide shot of a sunlit, empty kindergarten classroom, on the right side a low wooden table with a tablet on a stand, three takeout cups of colorful juice and a small stack of wooden blocks. The left third of the frame is a plain pale wall, softly out of focus, left empty for a headline.
```

얼굴은 넣지 않는다(손·뒷모습만). 생성 이미지를 실제 원아 사진이나 이용 후기처럼 보이게 쓰지 않는다.

---

## 7. 작업 기록 — 이미지 자리 정리와 합성 (2026-11-30, 맥미니 세션)

### 받은 이미지와 자리

맥미니 `/Volumes/Mac Mini SSD 990pro/Downloads`에 Gemini 생성 이미지가 **16장** 있었고,
그중 7장이 §3 표의 자리에 맞았다. 나머지 9장은 같은 자리를 다르게 그린 변형이라 쓰지 않았다.

| # | 자리 | 파일 (`Gemini_Generated_Image_…`) |
|---|---|---|
| 1 | 놀이 카드: 카페 놀이 | `sn71kt…` 주스 3잔 + 빈 화면 키오스크, 연주황 배경 |
| 2 | 놀이 카드: 낱말 퀴즈 | `enlo6q…` 보라·라벤더·흰 빈 타일 크로스워드 |
| 3 | 놀이 카드: 우리 반 조사 놀이 | `9u9tb3…` 파란 블록 막대그래프 + 금색 왕관 |
| 4 | 홈 "준비" | `5z3apf…` 빈 교실 책상의 태블릿, 옆에 색종이·가위·풀·코팅기 |
| 5 | 홈 "참여" | `5clfig…` 아이 셋, 앞 아이가 태블릿을 누른다 |
| 6 | 홈 "선생님 도구" | `dyobp5…` 어른 손이 스타일러스로 태블릿, 인화 사진·찻잔 |
| 7 | 공유 미리보기 | `sns2xd…` 교실 전경, 오른쪽 책상 위 태블릿, 왼쪽 1/3은 빈 벽 |

### 합성한 것

§3 합성 계획대로 태블릿·키오스크의 빈 흰 화면에 실제 놀이 화면을 넣었다.

| 이미지 | 넣은 화면 |
|---|---|
| 1 카페 놀이 (키오스크) | `assets/guide/screens/02-order.jpg` |
| 4 준비 | `assets/guide/screens/01-start.jpg` |
| 5 참여 | `assets/guide/survey/02-vote.jpg` |
| 6 선생님 도구 | AI 지우개 첫 화면을 새로 캡처 (`docs/redesign/capture-magic-eraser.jpg`) |
| 7 공유 미리보기 | `assets/guide/screens/02-order.jpg` |

2번·3번은 태블릿이 없어 합성할 것이 없다 (계획에 적힌 대로다).

방법은 `docs/redesign/composite.py`에 남겼다. 화면 네 꼭짓점 좌표가 그 안에 박혀 있어,
같은 사진이면 그대로 다시 돌릴 수 있다. 요점 셋:

- **조명**: 빈 흰 화면 자체를 조명맵으로 삼아 곱한다. 그 흰색이 곧 이 사진이 흰색을 담아낸
  결과라, 밝기·색온도는 물론 유리 반사와 그늘까지 저절로 따라온다.
- **가림**: 5번의 손가락, 6번의 손과 스타일러스는 살색과 주변 대비로 찾아 원본을 위에 남긴다.
- **비율**: 캔버스는 겉보기 비율이 아니라 화면의 **실제** 비율(4:3 등)로 깐다.
  비스듬히 놓인 태블릿에서 겉보기로 깔면 내용이 미리 눌린 채 들어간다.

### 결과물

`assets/redesign/` — 전부 300KB 이하 JPEG.

| 파일 | 크기 | 자리 |
|---|---|---|
| `card-cafe.jpg` | 1200×800 | 1 |
| `card-word.jpg` | 1200×800 | 2 |
| `card-survey.jpg` | 1200×800 | 3 |
| `home-prepare.jpg` | 1200×900 | 4 |
| `home-join.jpg` | 1200×900 | 5 |
| `home-tools.jpg` | 1200×900 | 6 |
| `og-base.jpg` | 1200×630 | 7 (글자 얹기 전 바탕) |

### 남은 것

- **7번에 글자를 얹지 않았다.** 왼쪽 1/3에 넣을 "꿈 놀이터"와 한 줄 소개 문구를
  사용자에게 확인한 뒤 `assets/og-image.png`를 교체한다.

## 8. 작업 기록 — 표시 처리, 선생님 도구 화면, 시안 적용 (2026-11-30, 맥미니 세션)

- **Gemini 표시**: 원본 사진 오른쪽 아래의 ✦ 표시를 주변 배경으로 메웠다 (`composite.py`의 `load()`).
  눈에 보이는 표시만 없앤 것이고, 이미지 안의 보이지 않는 워터마크(SynthID)는 그대로다.
- **6번 화면 교체**: AI 지우개에 사진을 올리고 한 군데 칠한 편집 화면으로 바꿨다.
  올린 사진은 6번 사진 속 책상 위 인화 사진을 펴서 뽑은 것이다 (`sample-playground.jpg`).
  캡처는 `capture-eraser.js`(puppeteer-core + 설치된 Chrome, 로컬 미리보기 서버 필요)로 찍는다.
  로그인은 스텁으로 대체했고, 버튼의 "Gemini" 작은 글자는 캡처에서만 숨겼다.
- **다시 만들기**: `python composite.py` 한 번으로 원본 → 표시 메움 → 합성 → `assets/redesign/*.jpg`까지 나온다
  (opencv-python-headless, numpy 필요. 원본 폴더가 다르면 `SRC=…`로 지정).
- **시안**: 캔버스와 `mockup/` 세 화면의 도형 자리를 이미지로 바꿨다. 홈의 준비·참여·선생님 도구 구역은
  사진이 카드를 채운다 (`object-fit: cover`, 4:3, 모서리 32px). 놀이 카드는 3:2.
  `mockup/`의 `/_blob/…` 주소는 캔버스 안에서만 열린다. 실제 사이트에서는 `assets/redesign/`을 쓴다.
- 사용자가 시안을 확인했고, 실제 사이트에 적용했다 (§9).

## 9. 작업 기록 — 실제 사이트 적용 (2026-11-30, 맥미니 세션)

- **새 톤은 `css/site.css` 한 파일**이다. `<body class="site">` 안에서만 토큰을 바꾼다.
  `tokens.css`는 건드리지 않아 관리자 화면과 놀이 화면(4뎁스)은 그대로다.
- **홈** `index.html`: 시안 구성 그대로. 후원 구역(카카오페이·계좌·기록 남기기)은 기능이라 남기고
  마지막 검은 띠 아래 `#donate`에 새 톤으로 두었다.
- **놀이 목록** `plays/index.html`(주소 `/plays/`) 신규. 영역 필터는 페이지 안 스크립트 몇 줄.
- **놀이 상세**는 `guides/*.html`을 그대로 쓴다(주소 유지). 머리 부분을 시안의 상세 구성
  (영역·제목·시작 버튼·카드 이미지·기기/연령/시간)으로 바꾸고, 아래 놀이법 본문은 내용을 유지한 채
  `guide.css`를 새 톤에 맞췄다. 이모지는 모두 뺐다. 맨 아래에 "다른 놀이"를 붙였다.
- 시안과 다르게 한 것:
  - "놀이 제안하기" 버튼은 없는 기능이라 넣지 않았다.
  - 상세의 "인원" 대신 놀이법에 적혀 있던 "권장 연령"을 썼다. 기기·시간도 놀이법 값이다.
  - "사진은 내 기기 밖으로 나가지 않아요"는 '새로 그리기'가 Google로 사진 일부를 보내므로
    "지우기는 내 기기 안에서만 처리돼요"로 고쳤다. 신뢰 구역 문구도 같은 이유로 고쳤다.
- 아직 사용자 확인이 필요한 문구: "아이 이름이나 연락처를 받는 화면이 없어요", "광고도 없어요" (§4).
- 공유 미리보기: `docs/redesign/og.html`을 `capture-og.js`로 찍어 `assets/og-image.png`를 교체했다.
  문구는 "꿈 놀이터" + 홈 첫 문장 + "태블릿 한 대로 바로 여는 교실 놀이". 주소에 `?v=rd1`을 붙였다.
- 남은 것: 로그인 창·마이페이지의 톤(이모지 포함)은 예전 그대로,
  `privacy.html`·`terms.html`도 예전 톤.
