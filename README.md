# LeeYeJunZeroPortfolio (CodeTutor) — 개인 포트폴리오 사이트

> LeeYeJunZero의 개인 포트폴리오입니다. 개인정보를 모으는 기능은 없습니다.

- 주소: https://codeduo.kr (GitHub Pages 정적 사이트)
- [github.com/LeeYeJunZero](https://github.com/LeeYeJunZero)의 공개 저장소·프로필 기준 **스킬 9개**, **공개 프로젝트 8개**, 스터디 저장소, 개발 블로그(Rust·Go), 매일 자동 갱신되는 **과학·기술 뉴스(AI 요약·번역)**가 있습니다.
- 메인 맨 위에는 **지금 기획하고 있는 기업·기관용 협업 플랫폼**의 출발점·구상·확장 구조·계획을 애니메이션으로 자세히 보여 줍니다.
- 화면은 개발자 터미널 느낌입니다. 스킬 카드마다 **코드가 타이핑되고 실행 결과가 그려지는 애니메이션**이 돕니다.

![첫 화면](docs/images/home.png)

> 스크린샷은 저장소 폴더를 로컬에서 띄우고 헤드리스 Chrome(1280×800, 모바일 390×844)으로 찍었습니다. 애니메이션 화면은 재생 도중의 한 장면입니다. 뉴스는 찍은 날(2026-12-09)의 실제 값입니다.

## 사이트 기능

| 페이지 | 주소 | 내용 |
|---|---|---|
| 메인 | `/` | 터미널 창 **"제가 가진 스킬이에요"**(맨 위 **네이버 블로그 칸 — 빌드할 때 RSS로 받은 최근 글 3개**, 그 아래 스킬 9개 버튼), 숫자 띠, **현재 만들고 있는 프로젝트 — 협업 플랫폼**(구상도 SVG + 6개 블록), **스킬 카드 9개(코드 → 실행 결과 애니메이션)**, **프로젝트 카드 8개**(GitHub·사이트 링크), 스터디 저장소·도구, 하는 일 4가지 |
| 스킬 | `/unreal/`, `/unity/`, `/c-language/`, `/java/`, `/python/`, `/web/`, `/rust/`, `/database/`, `/deploy/` | 그 스킬로 만든 프로젝트, 예시 코드와 다룬 것, 저장소 기록 기준 타임라인 |
| 뉴스 | `/news/` | 탭: 전체 / 과학·기술 / 블로그 / 공지. 과학·기술은 매체별 하위 탭과 **번역 ↔ 원문** 버튼 |
| 블로그 | `/blog/<글>/` | `posts/*.md`로 쓴 글. 뉴스 페이지에서는 제목을 누르면 그 자리에서 펼쳐짐 |

| 현재 만들고 있는 프로젝트 — 협업 플랫폼 | 구상도 (SVG) |
|---|---|
| ![진행 중](docs/images/building.png) | ![구상도](docs/images/diagram.png) |

| 출발점 · 차별점 · 구상하는 기능 | 계획 · 솔직한 현재 상태 |
|---|---|
| ![출발점](docs/images/collab-origin.png) | ![계획](docs/images/collab-plan.png) |

| 구상하는 기능 — 게이지가 차례로 차오르는 중 | 여섯 개가 다 차면 COMPLETE |
|---|---|
| ![게이지](docs/images/ideas-mid.png) | ![완료](docs/images/ideas-done.png) |

| 스킬 카드 — 코드 실행 애니메이션 | 프로젝트 카드 |
|---|---|
| ![스킬 카드](docs/images/skills.png) | ![프로젝트](docs/images/projects.png) |

| Git·배포 와이드 카드 (빌드·배포 애니메이션) |
|---|
| ![와이드 카드](docs/images/deploy-card.png) |

| 스킬 페이지 (C++ · Unreal) | 스킬 페이지 — 타임라인 |
|---|---|
| ![스킬 페이지](docs/images/skill-page.png) | ![타임라인](docs/images/skill-timeline.png) |

| 과학·기술 뉴스 — 번역/원문 전환 | 블로그 글 펼침 — 코드 창 |
|---|---|
| ![뉴스](docs/images/news-translated.png) | ![블로그](docs/images/blog-code.png) |

| 모바일 첫 화면 |
|---|
| <img src="docs/images/mobile.png" width="260" alt="모바일"> |

더 보기: [뉴스 탭](docs/images/news.png) · [블로그 목록](docs/images/blog.png)

## 구조

| 파일 | 하는 일 |
|---|---|
| [build.mjs](build.mjs) | 모든 페이지·sitemap·robots 만들기, 구문 강조, 스킬·프로젝트 데이터, 스킬 카드, 진행 중 프로젝트 섹션과 구상도 SVG 생성 |
| [template.html](template.html) | 공통 틀 (`{{MAIN}}` 등 자리 채우기) |
| [style.css](style.css) | 디자인과 애니메이션 전부 |
| [app.js](app.js) | 동작 줄이기, 뉴스 탭, 번역 버튼, 블로그 펼침 |
| [fetch-news.mjs](fetch-news.mjs) | 과학·기술 매체 RSS 수집 |
| [fetch-blog.mjs](fetch-blog.mjs) | 네이버 블로그 RSS → `data/blog-naver.json` (빌드할 때마다, Rust·Go 자동 분류) |
| [summarize.mjs](summarize.mjs) | 새 기사만 Gemini로 요약·번역해 저장 |
| [md.mjs](md.mjs) | 블로그용 작은 마크다운 변환기 |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | 푸시할 때 + 매일 아침 6시 자동 수집·번역·빌드·배포 |

`build.mjs`는 `template.html`의 `{{이름}}` 자리를 채우고, 빠진 값이 있으면 빌드를 멈춥니다. 결과 HTML은 저장소에 함께 커밋합니다.

### 스킬·프로젝트 데이터

스킬과 프로젝트는 `build.mjs` 맨 위의 배열 두 개로 정합니다. 바꾸고 `node build.mjs`를 다시 돌리면 메인의 스킬 버튼·카드·프로젝트 카드·스킬 페이지가 모두 바뀝니다.

```js
// build.mjs
const TRACKS = [ // 스킬: 카드 색, 이름, 예시 코드, 프로젝트, 다룬 것, 타임라인
  { slug: 'unreal', c: '#f87171', n: 'C++ · Unreal', sub: 'Unreal Engine 5 게임', file: 'Tyranno.cpp', lang: 'c',
    code: 'void ATyranno::Attack() { … }',
    projects: [['Old Boxer Tyranno', 'Unreal 5 3인칭 액션 게임 …', 'Old-boxer-Tyranno-Where-is-his-daughter'], …],
    courses: ['Enhanced Input (키보드·게임패드)', …],
    road: [['2024.04', '개발 시작', '이동·점프, 향상된 입력으로 게임패드 지원'], …] },
  …
];
const PROJECTS = [ // [이름, 설명, 태그, 저장소, 사이트]
  ['soheejae', '수제 원목 가구 공방 소개 사이트', ['Web'], 'soheejae', 'https://leeyejunzero.github.io/soheejae/'],
  …
];
```

첫 화면의 스킬 버튼은 예전처럼 JS로 그리지 않고, 빌드할 때 스킬 페이지로 가는 링크로 만듭니다.

```js
const tiles = TRACKS.map((t) => `<a class="subj" style="${vars(t)}" href="${t.slug}/"><span>${t.n}</span><i>${t.sub}</i></a>`).join('');
```

## 구현 상세

아래 코드는 저장소에 있는 실제 코드에서 뽑았습니다(일부 줄임).

### 1. 매일 자동 갱신되는 과학·기술 뉴스

```
GitHub Actions (매일 06:07 KST, cron '7 21 * * *')
  ① fetch-news.mjs  → 매체 RSS 4곳에서 기사 제목·도입부 수집 (본문은 가져오지 않음)
  ② summarize.mjs   → 아직 번역 안 된 기사만 Gemini 로 요약·번역 → data/it-summaries.json
  ③ 번역 결과만 저장소에 커밋 ("[skip ci]" 로 다시 돌지 않게)
  ④ build.mjs       → 뉴스 페이지 다시 만들기
  ⑤ data/it-news.json 삭제 후 Pages 배포 (매체 설명문은 공개하지 않음)
```

**① RSS 수집** ([fetch-news.mjs](fetch-news.mjs))

- 라이브러리 없이 정규식으로 `<item>`을 읽습니다. CDATA, HTML 엔티티, 인코딩된 태그(`&lt;br&gt;`)까지 풉니다.
- 기사 ID는 링크 주소의 MD5 앞 10자리입니다. 같은 기사를 두 번 번역하지 않도록 이 ID로 구분합니다.
- 피드 하나가 실패해도 나머지로 진행합니다. 모두 실패하면 기존 목록을 그대로 둡니다.
- 파일 안에 `assert`로 된 자체 검사가 있어서, 파일을 실행할 때마다 파서를 먼저 확인합니다.

```js
const text = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(/* 숫자 엔티티 */) : ENT[e] ?? m))
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); // 인코딩된 태그(&lt;br&gt;)는 풀린 뒤에 한 번 더 지움
export function parse(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const link = text(tag(it, 'link'));
    return { id: createHash('md5').update(link).digest('hex').slice(0, 10), source, title: text(tag(it, 'title')), link, /* date, desc */ };
  }).filter((x) => x.title && /^https?:\/\//.test(x.link));
}
```

**② AI 요약·번역** ([summarize.mjs](summarize.mjs))

- 새 기사만 15건씩 묶어 Gemini에 보냅니다. 응답 형식은 **JSON 스키마로 강제**합니다(`responseJsonSchema`).
- 기사마다 받는 값:
  - `it`: 과학·기술 기사인가. 실적·투자·인사·홍보 기사는 `false`로 걸러 냅니다.
  - `en`: 원문을 베끼지 않고 새로 쓴 쉬운 영어 2~3문장
  - `ko`: `en`의 한국어 번역
  - `title`: 기사 제목의 한국어 번역
  - `tag`: 분야 13개 중 하나
- **AI 응답을 그대로 믿지 않습니다.** 요청하지 않은 기사 ID나 내용이 빈 항목은 버립니다.
- 다시 시도하는 경우:
  - 무료 등급이 붐비면(429·503) 1분 쉬고 두 번까지 다시 보냅니다.
  - 키·모델 오류(400·401·403·404)는 다시 해도 같으므로 바로 끝냅니다.
- 최근 400건만 보관합니다.

```js
// AI 응답 중 요청한 기사이고 내용이 온전한 것만 저장 형식으로
const accept = (rows, batch) => Object.fromEntries(rows.flatMap((r) => {
  const x = batch.find((b) => b.id === r.id);
  if (!x || (r.it && !(r.title && r.en?.length && r.ko?.length))) return [];
  return [[x.id, { source: x.source, date: x.date, orig: x.title, it: r.it, en: r.en, title: r.title, ko: r.ko, tag: r.tag }]];
}));
```

API 키는 저장소 Secret(`GEMINI_API_KEY`)에만 있고 코드에는 없습니다. 키가 없으면 번역 단계만 건너뜁니다.

**③ 번역 버튼 — API 호출 없음**: 영어와 한국어를 **둘 다 HTML에 넣어 두고** 버튼은 보이는 쪽만 바꿉니다. 방문자가 버튼을 눌러도 비용이 들지 않고 바로 바뀝니다.

```js
// app.js
document.querySelectorAll('[data-tr]').forEach((b) => b.addEventListener('click', () => {
  const [en, ko] = ['en', 'ko'].map((l) => b.closest('article').querySelector(`[lang=${l}]`));
  ko.hidden = !ko.hidden; en.hidden = !ko.hidden;
  b.textContent = ko.hidden ? '번역' : '원문';
}));
```

**매체 표시**

- 로고는 상표라서 쓰지 않습니다. 대신 매체마다 색과 이니셜 배지를 붙입니다(Quanta = 보라 `QM`, MIT Tech Review = 주황 `TR` 등).
- 기사 목록은 세로 타임라인 모양으로 보여 줍니다.
- 탭 주소 `#it`·`#blog`·`#notice`로 들어오면 그 탭을 바로 엽니다(`history.replaceState`).

### 2. 마크다운 블로그

**네이버 블로그 자동 가져오기** — `build.mjs`가 맨 먼저 `fetch-blog.mjs`를 불러 [네이버 블로그](https://blog.naver.com/tqtq2224) RSS를 읽고 `data/blog-naver.json`에 새 글을 더합니다. Actions가 매일 아침 6시와 푸시할 때 빌드하므로 하루 한 번 이상 자동으로 갱신됩니다. (Actions에서 받은 파일은 커밋하지 않아서, RSS 목록에서 밀려난 아주 옛 글은 로컬에서 빌드·커밋해 둔 것만 남습니다.)

- 분류: 네이버 카테고리가 `Rust`·`Go`면 그대로, 아니면 제목 앞머리(`Rust …`, `Go …`, `Golang …`)로. 둘 다 아니면(게임 글 등) 개발 블로그 목록에는 넣지 않습니다.
- 제목 `Rust 구현·설계 08 | …`에서 연재 이름과 편 번호를 읽어 카드에 `Rust 구현·설계 · 08편`처럼 붙입니다. 새 편이 올라오면 다음 빌드에 자동으로 붙고, 첫 화면 숫자(`N편 개발 블로그`)도 늘어납니다.
- 사이트에 옮겨 둔 글(`posts/*.md`)은 머리말 `naver: 글 번호`로 네이버 글과 짝지어 두 번 나오지 않게 하고, 나머지는 네이버로 가는 카드(`네이버 ↗`, 7일 안이면 `NEW`)로 보여 줍니다.
- 네이버에서 받아 오지 못한 날은 전에 받아 둔 글로 빌드합니다.

![네이버 글 카드](docs/images/blog-naver.png)

- `posts/글주소.md`에 머리말(`title`, `date`, `summary`, `tags`)과 본문을 쓰면 빌드가 `blog/글주소/` 페이지를 만들고 뉴스 페이지 목록에도 넣습니다.
- 이름이 `_`로 시작하는 파일은 초안이라 건너뜁니다.
- 날짜 형식이나 파일 이름이 틀리면 빌드를 멈춥니다.

[md.mjs](md.mjs)는 이 블로그에 필요한 문법만 처리하는 52줄짜리 변환기입니다.

- 처리하는 문법: 제목, 문단, 목록, 인용, 코드 블록, 굵게, 인라인 코드, 링크, 이미지
- `![설명](파일.mp4)`은 `<video autoplay loop muted>`로 바꿔 GIF 대신 씁니다.
- 외부 링크는 새 창으로 엽니다.
- 모든 글자를 먼저 이스케이프한 뒤 문법을 바꾸므로, 글 안의 `<`가 HTML로 실행되지 않습니다.

````md
```rust src/main.rs      ← 언어 뒤에 파일 이름을 적으면 코드 창 제목이 됩니다
fn main() { … }
```
````

```js
// build.mjs — 코드 블록은 터미널 창 모양 + 구문 강조
const codeBlock = (c, info) => { const [lang, ...name] = info.split(' '); return term(esc(name.join(' ') || lang || 'code'), `<pre>${hl(c, /* rust·go·py… */)}</pre>`); };
```

**구문 강조 `hl()`**: 정규식 하나로 주석, 문자열, 숫자, 예약어, 함수 호출을 찾아 색을 입힙니다.

- 언어: Python, C/Java, Rust, Go, 블록 코딩(한국어 예약어)
- Rust의 `'a`는 문자열이 아니라 라이프타임이라 따로 처리합니다.
- `assert` 4개로 결과를 확인합니다.

```js
assert.equal(hl('if (n2 < 10) go();', 'c'), '<span class="k">if</span> (n2 &lt; <span class="n">10</span>) <span class="f">go</span>();');
assert.equal(hl("fn f<'a>(x: &'a str)", 'rust'), "<span class=\"k\">fn</span> f&lt;'a&gt;(x: &amp;'a str)");
```

블로그 글을 펼친 채 다 읽고 접으면 그 글의 제목 위치로 스크롤을 되돌립니다. 긴 글을 접은 뒤에 위치를 잃지 않게 하기 위해서입니다.

### 3. 배포 캐시 문제

GitHub Pages는 파일을 10분 동안 캐시합니다. 그래서 CSS·JS 주소 뒤에 **파일 내용의 해시**(`?v=1a2b3c4d`)를 붙입니다. 파일이 바뀌면 주소도 바뀌므로 브라우저가 새 파일을 받습니다.

```js
const V = createHash('md5').update(['style.css', 'app.js'].map((f) => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 8);
```

## 화면(UI) 효과

### 스킬 카드 — 코드 타이핑 → 실행 결과 (9초 반복)

카드 하나는 **코드 창**과 **실행 결과**로 나뉩니다.

- 코드 줄마다 순번 `--d`를 붙여 한 줄씩 나타나게 합니다.
- 실행 결과의 요소들은 코드가 다 나온 뒤의 순번을 받아 이어서 나타납니다.
- 모든 애니메이션의 주기를 9초로 맞췄습니다. 그래서 서로 어긋나지 않고, 끝에서 함께 사라졌다가 다시 시작합니다.

| 스킬 | 실행 결과 연출 |
|---|---|
| C++ · Unreal | 무대 위 캐릭터가 걷고 점프하면서 Score 별이 하나씩 켜짐 (`walk`) |
| C# · Unity | `Player` 클래스 상자 → `Play →` → 객체 상자 (UML 그림) |
| C | `./rpg` 실행, 슬라임 HP가 줄어 0이 되고 경험치 +12 |
| Java | 배열을 순차 탐색하며 ✗ ✗ ✓, `find(nums, 8) → 2` |
| Python | 점수 막대 그래프가 자라고 평균선이 그어진 뒤, 평균 이상 출력 (`grow`) |
| Web | 미니 브라우저의 할 일 목록에 항목이 추가됨 |
| Rust · Go | `cargo run` 뒤 작업 3개가 차례로 `ok` |
| DB | `GROUP BY` 결과가 월별 막대로, 가장 큰 달 강조 |
| Git · 배포 | 와이드 카드: `git push` → 빌드 → 배포한 사이트(FirstTeacher·MuanTutor·JapanIntl)가 조각조각 그려지고 `● LIVE` |

```js
// build.mjs — 코드 줄과 결과 요소에 순번
const codeLines = (t) => t.code.split('\n').map((l, i) => `<span class="ln" style="--d:${i}">${hl(l, t.lang)}</span>`).join('');
const D = (d, cls = '') => `class="${cls}" style="--d:${d}"`;   // 결과 요소: 코드 줄 다음 번호부터
```
```css
/* style.css — 9초 주기 안에서 4%에 나타나 88%까지 머물고 사라짐 */
.ln{display:block;animation:ln 9s infinite both;animation-delay:calc(var(--d)*var(--u))}
@keyframes ln{0%{opacity:0;transform:translateX(-6px)}4%,88%{opacity:1;transform:none}…}
.bp{animation:bp 9s infinite both;animation-delay:calc(var(--d)*var(--u,.7s))}
.grow{transform-origin:bottom;animation:grow 9s infinite both;animation-delay:calc(var(--d)*var(--u,.5s))}
@keyframes grow{0%{transform:scaleY(0)}5%,88%{transform:none}…}
```

구문 강조기 `hl()`은 언어별 예약어 목록만 바꿔 씁니다. SQL(`--` 주석)과 셸(`#` 주석)을 더했고, 빌드할 때 `assert`로 확인합니다.

```js
const cm = lang === 'py' || lang === 'sh' ? '#[^\\n]*' : lang === 'sql' ? '--[^\\n]*' : '\\/\\/[^\\n]*';
assert.equal(hl('SELECT n -- c', 'sql'), '<span class="k">SELECT</span> n <span class="c">-- c</span>');
```

### 진행 중 프로젝트 — 기업·기관용 협업 플랫폼 (SVG + SMIL + CSS 애니메이션)

메인 맨 위(스킬보다 먼저)에 지금 기획하고 있는 **협업 플랫폼**을 보여 줍니다. 회사마다 다른 업무 흐름을 구성하고, 업무 배정·진행 관리·보고서 같은 반복 업무를 AI가 돕고, 기능은 플러그인으로 붙이는 구상입니다. 구상도는 `build.mjs`가 SVG로 직접 만들고, 나머지 6개 블록은 CSS 애니메이션입니다.

**구상도 (SVG)**

| 요소 | 움직임 | 구현 |
|---|---|---|
| 팀원 · 보고서 창 | 코드 줄이 차례로 타이핑되고 지워짐, 보고서 쪽 체크 표시가 그려졌다 지워짐 | `<animate attributeName="width">` + `keyTimes`, 체크는 `stroke-dashoffset` |
| 세 통로 (flow·ai·plugin) | 점선이 흐르고 점이 오가며, **업무 이름표(`업무 #12`, `보고서 초안`)가 통로를 따라 흘러감** | `stroke-dashoffset`, `<animateMotion>` + `<mpath>` (점과 `<text>` 모두) |
| AI 알약 | 맥박처럼 뛰고, 신호 점이 플랫폼으로 날아가면 플랫폼 테두리가 초록으로 번쩍이고 `✓ 담당자 배정 완료`가 떴다 사라짐 | `keyPoints="0;1;1"`로 한 번만 날아가게, 플랫폼 `<rect>`의 `stroke`를 같은 6초 주기로 |
| 확장 프로그램 상자 | Spreadsheet → Git 형상관리 → 회사별 맞춤 기능 → 직접 만든 플러그인이 2.5초씩 바뀜 | 문구마다 `opacity` `keyTimes`를 1/4씩 밀어 10초 주기 |

```js
// build.mjs — 통로를 따라 흘러가는 업무 이름표
const tag = (id, dur, begin, t) => `<text font-size="10" fill="#fbbf24" font-family="monospace" text-anchor="middle" dy="-9">${t}<animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"><mpath href="#${id}"/></animateMotion></text>`;
// AI 신호: 6초 중 앞 1/4 동안만 날아가고 사라짐
`<circle r="5" fill="#4ade80"><animateMotion dur="6s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.25;1" calcMode="linear"><mpath href="#ch-ai-top"/></animateMotion>…</circle>`
```

**블록별 CSS 애니메이션**

| 블록 | 내용 | 움직임 (keyframes) |
|---|---|---|
| 제목 | `One Workspace, Your Way.` | 글자마다 튀어 오르며 등장(`ssRise`), 이후 한 글자씩 빛이 지나감(`ssGlow`) · 상태 배지 점이 퍼짐(`ssPing`) · 특징 알약이 둥실(`ssFloat`) |
| 01 출발점 | 카카오톡 자료 유출 궁금증 → 전달 뒤 통제 문제 → SNS 구상과 한계 → 기업·기관으로 방향 전환 → 협업툴 | 세로 줄이 자라고(`ssGrow`) 번호 점이 차례로 켜짐(`ssDot`) |
| 02 차별점 | 슬랙·노션 따라 하기, 폐쇄망·보안(이미 있음) vs 프로세스 + AI, Plugin · PaaS(구상) | 강조가 2초씩 아래로 옮겨 가며 칸이 오른쪽으로 밀림(`ssState`) |
| 03 구상하는 기능 | 업무 프로세스 구성, AI 업무 배정, 진행 상황 관리, 보고서 작성, 플러그인 연동, 올인원 업무 환경 (카드마다 다른 색) | 카드를 ㄹ자(1→2→3↓4←5←6)로 놓고 **파이프로 연결**(늘 흐르는 점선). 게이지가 01부터 1%씩 100%까지 차오르고, **다 차면 카드가 그 색으로 번쩍·고리가 퍼지고 숫자가 튀어오름**(`ssBurst`·`ssPct`), 이어서 다음 카드로 가는 파이프가 그 색으로 그려지고 화살촉과 흐르는 점이 켜짐. 위 BUILD 막대가 전체 진행률. 여섯 개가 다 차면 가운데에 **`✓ COMPLETE`**(`ssDone`), 3초 뒤 처음부터. 숫자·파이프는 `app.js`가 그리고(배치가 바뀌면 `ResizeObserver`로 다시), 화면에 보일 때만 돌아감 |
| 04 확장 구조 | 협업 플랫폼 · AI 자동화 · Plugin · PaaS(장기) | 칩이 하나씩 튀어나옴(`ssPop`) |
| 05 계획 | 지금(기획 ✓) → 2027년 1분기 MVP → 창업지원사업 평가 → 고객 요구 조사 → 구체화 → PoC → 맞춤 업무 시스템·SI | 다음 단계(MVP) 카드가 맥박(`ssNext`·`ssPing`) |
| 06 솔직한 현재 상태 | PoC 기업 없음, 차별점 미검증, 기능 범위, 방향 변경에 열려 있음 | — |

```css
/* style.css — 출발점: 세로 줄이 10초 동안 자라고, 번호 점이 차례로 켜짐 */
.ss-steps::after{…;transform-origin:top;animation:ssGrow 10s linear infinite}
@keyframes ssGrow{0%{transform:scaleY(0)}84%,96%{transform:scaleY(1)}100%{transform:scaleY(1);opacity:0}}
/* 움직임 줄이기: 이 섹션의 CSS 애니메이션을 모두 끔 */
@media (prefers-reduced-motion:reduce){.building *,.building *::before,.building *::after{animation:none!important}}
```

블록 내용은 `build.mjs`의 배열(`ORIGIN`, `EDGE`, `IDEAS`, `LAYERS`, `PLAN`, `NOW`)에서 만들어서, 구상이 바뀌면 배열만 고치면 됩니다.

SVG 안의 SMIL 애니메이션은 CSS로 멈출 수 없습니다. 그래서 **동작 줄이기** 설정이 켜진 방문자에게는 JS로 4.5초 시점에 멈춰 둡니다. 블로그의 반복 영상도 자동 재생을 끄고 재생 버튼을 보여 줍니다.

```js
// app.js
if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('svg').forEach((s) => { s.setCurrentTime?.(4.5); s.pauseAnimations?.(); });
```

### 그 밖의 효과

- **터미널 스타일**: 메뉴 `./진행 중`·`./스킬`, 섹션 머리 `// SKILLS`, 창 위 신호등 점 세 개, 고정폭 글꼴, 첫 화면 `leeyejunzero skills --list` 프롬프트
- **깜빡임**: 터미널 커서 `▋`가 깜빡입니다(`blink`).
- **스킬 색**: 스킬마다 다른 색을 줍니다(`--c`, `--fill`, `--on` 변수). 스킬 버튼 왼쪽 띠, 카드 테두리, 스킬 페이지 강조색이 같은 색을 따라갑니다.
- **스킬 버튼에 마우스**: 2px 떠오르고 테두리가 초록으로 바뀝니다.
- **프로젝트·하는 일 카드에 마우스**: 카드가 3px 떠오르고 테두리가 밝아집니다.
- **뉴스 기사**: 기사에 마우스를 올리면 타임라인 점이 매체 색으로 커지며 번집니다(`dotPing`). 매체 머리말 아래 빛줄기가 흐릅니다(`obar`).

## 빌드·배포

```bash
node fetch-news.mjs                   # (선택) 뉴스 수집 → data/it-news.json
GEMINI_API_KEY=… node summarize.mjs   # (선택) 새 기사 번역 → data/it-summaries.json
node build.mjs                        # 모든 페이지 다시 만들기
```

`main`에 push하거나 매일 아침 6시(KST)가 되면 [pages.yml](.github/workflows/pages.yml)이 위 과정을 돌려 GitHub Pages에 배포합니다(`CNAME` = codeduo.kr).
