# 코드듀오 (CodeTutor) — 1:1 실시간 화상 코딩 과외 사이트 (목업)

> 포트폴리오용 목업 사이트입니다. 실제 운영하지 않으며, 상담 신청·개인정보 수집 기능은 없습니다.
> 모든 페이지 맨 위에 "PORTFOLIO" 안내 띠가 표시됩니다.

- 주소: https://codeduo.kr (GitHub Pages 정적 사이트)
- 코딩 과목 9개, 전국 중·고 5,729곳의 학교 페이지, 매일 자동으로 갱신되는 **과학·기술 뉴스(AI 요약·번역)**, 마크다운으로 쓰는 **개발 블로그**(Rust·Go)가 있습니다.
- 화면은 개발자 터미널 느낌으로 만들었습니다. 과목 카드마다 **코드가 타이핑되고 실행 결과가 그려지는 애니메이션**이 돕니다.

![첫 화면](docs/images/home.png)

> 스크린샷은 저장소 폴더를 로컬에서 띄우고 헤드리스 Chrome(1280×800, 모바일 390×844)으로 찍었습니다. 애니메이션 화면은 재생 도중의 한 장면입니다. 뉴스와 학교 급식·학사일정은 찍은 날(2026-12-09)의 실제 값입니다.

## 사이트 기능

| 페이지 | 주소 | 내용 |
|---|---|---|
| 메인 | `/` | 터미널 모양 과목 선택, 숫자 띠, **과목 카드 9개(코드 → 실행 결과 애니메이션)**, **1:1 수업 연결도(SVG 애니메이션)**, 수업 과정, FAQ |
| 과목 | `/python/`, `/c-language/` … 9개 | 학년별 수업, 로드맵, 한 번의 수업 흐름 |
| 뉴스 | `/news/` | 탭: 전체 / 과학·기술 / 블로그 / 공지. 과학·기술은 매체별 하위 탭과 **번역 ↔ 원문** 버튼 |
| 블로그 | `/blog/<글>/` | `posts/*.md`로 쓴 글. 뉴스 페이지에서는 제목을 누르면 그 자리에서 펼쳐짐 |
| 학교 | `/school/<학교코드>/` 5,729곳 | 학교 정보, **학사일정(월간)·급식표(주간) 실시간 조회**(나이스) |
| 지역 | `/region/<시·도>/` | 시·도별 중·고 목록 |
| 상담 팝업 | 모든 페이지 | 과목 고르기 → 상담 신청 2단계. 팝업 강조색이 고른 과목 색으로 바뀝니다. 목업이라 입력 폼은 없습니다 |
| 카톡 상담 버튼 | 모든 페이지 | 오른쪽 아래 떠 있는 버튼. 카카오톡 채널 링크로만 이동합니다 |

| 과목 카드 — 코드 실행 애니메이션 | 1:1 수업 연결도 (SVG) |
|---|---|
| ![과목 카드](docs/images/code-cards.png) | ![연결도](docs/images/diagram.png) |

| 성인·포트폴리오 와이드 카드 (빌드·배포 애니메이션) | 상담 팝업 (과목 색 반영) |
|---|---|
| ![와이드 카드](docs/images/portfolio-card.png) | ![상담 팝업](docs/images/lead.png) |

| 과학·기술 뉴스 — 번역/원문 전환 | 블로그 글 펼침 — 코드 창 |
|---|---|
| ![뉴스](docs/images/news-translated.png) | ![블로그](docs/images/blog-code.png) |

| 학교 — 학사일정 실시간 조회 | 모바일 첫 화면 |
|---|---|
| ![학교](docs/images/school.png) | <img src="docs/images/mobile.png" width="260" alt="모바일"> |

더 보기: [과목 페이지](docs/images/subject.png) · [뉴스 탭](docs/images/news.png) · [블로그 목록](docs/images/blog.png)

## 구조

| 파일 | 줄 수 | 하는 일 |
|---|---|---|
| [build.mjs](build.mjs) | 443 | 모든 페이지·sitemap·robots 만들기, 구문 강조, 과목 카드·연결도 SVG 생성 |
| [template.html](template.html) | 76 | 공통 틀 (`{{MAIN}}` 등 자리 채우기) |
| [style.css](style.css) | 507 | 디자인과 애니메이션 전부 |
| [app.js](app.js) | 59 | 상담 팝업, 뉴스 탭, 번역 버튼, 블로그 펼침 |
| [school.js](school.js) | 99 | 학교 페이지 급식·학사일정 (나이스 실시간) |
| [fetch-news.mjs](fetch-news.mjs) | 48 | 과학·기술 매체 RSS 수집 |
| [summarize.mjs](summarize.mjs) | 60 | 새 기사만 Gemini로 요약·번역해 저장 |
| [md.mjs](md.mjs) | 52 | 블로그용 작은 마크다운 변환기 |
| [school-guide.mjs](school-guide.mjs) | 107 | 학교급별 안내 문구 |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | | 푸시할 때 + 매일 아침 6시 자동 수집·번역·빌드·배포 |

`build.mjs`는 MuanTutor와 같은 구조입니다. `template.html`의 `{{이름}}` 자리를 채우고, 빠진 값이 있으면 빌드를 멈춥니다. 결과 HTML은 저장소에 함께 커밋합니다.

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

### 3. 전국 중·고 학교 페이지

- 학교 목록은 FirstTeacher의 NEIS 자료에서 **중·고만** 추린 [data/schools.json](data/schools.json)을 씁니다.
- 개교 예정이라 학교코드가 없는 곳은 뺍니다.
- 빌드할 때 학교 수가 5,000곳보다 많은지, 학교코드가 겹치지 않는지 `assert`로 확인합니다.
- 급식·학사일정은 [school.js](school.js)가 방문자 브라우저에서 나이스를 직접 부릅니다. 하루씩 나눠 7일씩 묶어 보내고, 마지막 요청의 결과만 그립니다(MuanTutor와 같은 방식).

### 4. 배포 캐시 문제

GitHub Pages는 파일을 10분 동안 캐시합니다. 그래서 CSS·JS 주소 뒤에 **파일 내용의 해시**(`?v=1a2b3c4d`)를 붙입니다. 파일이 바뀌면 주소도 바뀌므로 브라우저가 새 파일을 받습니다.

```js
const V = createHash('md5').update(['style.css', 'app.js', 'school.js'].map((f) => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 8);
```

## 화면(UI) 효과

### 과목 카드 — 코드 타이핑 → 실행 결과 (9초 반복)

카드 하나는 **코드 창**과 **실행 결과**로 나뉩니다.

- 코드 줄마다 순번 `--d`를 붙여 한 줄씩 나타나게 합니다.
- 실행 결과의 요소들은 코드가 다 나온 뒤의 순번을 받아 이어서 나타납니다.
- 모든 애니메이션의 주기를 9초로 맞췄습니다. 그래서 서로 어긋나지 않고, 끝에서 함께 사라졌다가 다시 시작합니다.

| 과목 | 실행 결과 연출 |
|---|---|
| 블록 코딩 | 무대 위 캐릭터가 걷고 점프하면서 점수 별이 하나씩 켜짐 (`walk`) |
| 파이썬 | 점수 막대 그래프가 자라고 평균선이 그어진 뒤, 평균 이상 학생이 출력됨 (`grow`) |
| C언어 | 1부터 10까지 칸이 차례로 채워지고 `sum = 55` |
| 자바 | 클래스 상자 → `new →` → 객체 상자 (UML 그림) |
| 웹 개발 | 미니 브라우저의 할 일 목록에 항목이 추가됨 |
| 알고리즘 | 그래프 노드를 DFS 순서로 방문하며 색이 바뀜 (`visit`) |
| 정보 내신 | 배열을 순차 탐색하며 ✗ ✗ ✓ |
| AI·데이터 | 월별 막대 그래프, 가장 큰 달 강조 |
| 성인·포트폴리오 | 와이드 카드: `git push` → 빌드 → 포트폴리오 사이트가 조각조각 그려지고 `● LIVE` |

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

### 1:1 수업 연결도 — SVG + SMIL 애니메이션

`build.mjs`가 SVG를 직접 만듭니다. 연결도는 다음 요소로 이루어져 있습니다.

- **학생·선생님 화면**: 코드 줄이 차례로 타이핑되고 지워집니다. 줄마다 `keyTimes`를 다르게 주되 주기(`dur`)는 같게 해서 서로 어긋나지 않습니다.
- **가운데 세션과 세 통로**(화상·화면 공유·코드 에디터): 점선이 흐르고(`stroke-dashoffset`), 데이터 점(패킷)이 양방향으로 오갑니다(`<animateMotion>` + `<mpath>`).
- **학생 쪽**: CAM 표시가 깜빡이고, 입력 중인 점 세 개가 움직입니다.
- **선생님 쪽**: MIC 표시가 깜빡이고, 음성 파형 막대 4개가 움직이고, 빨간 포인터가 코드 줄을 짚으며 지나갑니다.
- **아래쪽 LOG 상자**: REC가 깜빡이고, 수업 기록 문구 3개가 진행 막대와 함께 3초씩 바뀝니다.

```js
// build.mjs — 코드 줄 타이핑 (모두 같은 dur 안에서 keyTimes 로 순서를 줘서 어긋나지 않음)
const lines = (rows, dur) => rows.map(([y, w, c], i) => {
  const s = (i * 0.13).toFixed(2), e = (i * 0.13 + 0.1).toFixed(2);
  return `<rect … width="${w}"><animate attributeName="width" values="0;0;${w};${w};0" keyTimes="0;${s};${e};.92;1" dur="${dur}s" repeatCount="indefinite"/></rect>`;
}).join('');
// 통로를 따라 오가는 점: rev 이면 keyPoints="1;0" 으로 거꾸로
const packet = (id, c, dur, rev, begin) => `<circle r="5" fill="${c}"><animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"${rev ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}><mpath href="#${id}"/></animateMotion></circle>`;
```

SVG 안의 SMIL 애니메이션은 CSS로 멈출 수 없습니다. 그래서 **동작 줄이기** 설정이 켜진 방문자에게는 JS로 4.5초 시점(코드 줄과 기록 문구가 다 보이는 순간)에 멈춰 둡니다. 블로그의 반복 영상도 자동 재생을 끄고 재생 버튼을 보여 줍니다.

```js
// app.js
if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('svg').forEach((s) => { s.setCurrentTime?.(4.5); s.pauseAnimations?.(); });
```

### 카톡 상담 버튼

오른쪽 아래 버튼에 여러 연출을 겹쳐 시선을 끕니다.

| 연출 | keyframes |
|---|---|
| 처음에 아래에서 튀어 오르며 등장 | `kfIn` |
| 버튼 둘레로 퍼지는 파동 | `kfPing` |
| 표면을 지나가는 빛 | `kfShine` |
| 아이콘이 가끔 흔들림 | `kfWiggle` |
| 온라인 점이 번짐 | `kfDot` |
| 말풍선: "입력 중…" 점 세 개 → 메시지("코딩 궁금한 거, 바로 물어보세요!")로 바뀜 | `kfBounce` → `kfType` / `kfMsg` |

### 그 밖의 효과

- **터미널 스타일**: 메뉴 `./과목`, 섹션 머리 `// TRACKS`, 창 위 신호등 점 세 개, 고정폭 글꼴
- **깜빡임**: 첫 화면 `LIVE` 점과 터미널 커서 `▋`가 깜빡입니다(`blink`).
- **수업 과정 화살표**: 단계 사이의 점선 화살표가 오른쪽으로 흐릅니다(`flow`).
- **과목 색**: 과목마다 빨주노초파남보 색을 줍니다(`--c`, `--fill`, `--on` 변수). 과목 버튼, 카드 테두리, 상담 팝업 강조색이 고른 과목 색을 따라갑니다.
- **상담 팝업**: `popIn`으로 나타나고, 위쪽 진행 막대 3칸으로 단계를 보여 줍니다.
- **뉴스 기사**: 기사에 마우스를 올리면 타임라인 점이 매체 색으로 커지며 번집니다(`dotPing`). 매체 머리말 아래 빛줄기가 흐릅니다(`obar`).
- **카드에 마우스**: 카드가 3px 떠오르고 테두리가 과목 색으로 바뀝니다.

## 빌드·배포

```bash
node fetch-news.mjs                   # (선택) 뉴스 수집 → data/it-news.json
GEMINI_API_KEY=… node summarize.mjs   # (선택) 새 기사 번역 → data/it-summaries.json
node build.mjs                        # 모든 페이지 다시 만들기
```

`main`에 push하거나 매일 아침 6시(KST)가 되면 [pages.yml](.github/workflows/pages.yml)이 위 과정을 돌려 GitHub Pages에 배포합니다(`CNAME` = codeduo.kr).
