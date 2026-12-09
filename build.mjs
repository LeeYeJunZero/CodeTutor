// node build.mjs → template.html 틀로 메인(포트폴리오)·스킬·뉴스·블로그 페이지와 sitemap.xml 생성
import fs from 'node:fs';
import assert from 'node:assert';
import { md, frontMatter } from './md.mjs';

// 이름·도메인은 여기만 바꾸고 다시 빌드
const NAME = 'LeeYeJunZeroPortfolio', NAME_HTML = 'LeeYeJunZero<b>Portfolio</b>', SITE = 'https://codeduo.kr/';
const GITHUB = 'https://github.com/LeeYeJunZero';
const repo = (r) => `${GITHUB}/${r}`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ───── 코드 카드용 간단 구문 강조 ─────
const KW = {
  py: 'def|return|for|in|if|else|elif|while|import|as|from|print|True|False|None|and|or|not|class',
  c: 'int|void|return|for|if|else|while|char|bool|true|false|const|let|new|public|static|class|String|auto|include|float|typedef|struct',
  rust: 'fn|let|mut|pub|struct|enum|impl|match|if|else|while|for|in|loop|return|use|mod|self|Self|move|async|await|const|static|type|as|ref|true|false|Some|None|Ok|Err',
  go: 'package|import|func|return|var|const|type|struct|interface|map|chan|go|defer|select|case|default|range|for|if|else|switch|break|continue|string|int|error|true|false|nil',
  sql: 'SELECT|FROM|WHERE|GROUP|BY|ORDER|AS|COUNT|JOIN|ON|INSERT|INTO|VALUES',
  sh: 'git|node|add|commit|push'
};
function hl(code, lang) {
  const cm = lang === 'py' || lang === 'sh' ? '#[^\\n]*' : lang === 'sql' ? '--[^\\n]*' : '\\/\\/[^\\n]*';
  const many = lang === 'rust' ? '' : '*'; // Rust 의 'a 는 문자열이 아니라 라이프타임이라 '한 글자' 만 문자로 봄
  const re = new RegExp(`(${cm})|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)${many}')|(?<![\\w가-힣])(\\d+)(?![\\w가-힣])|(?<![\\w가-힣])(${KW[lang]})(?![\\w가-힣])|([A-Za-z_]\\w*)(?=\\()`, 'g');
  let out = '', i = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(i, m.index)) + `<span class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : 'f'}">${esc(m[0])}</span>`;
    i = m.index + m[0].length;
  }
  return out + esc(code.slice(i));
}
assert.equal(hl('x = "a" # c', 'py'), 'x = <span class="s">&quot;a&quot;</span> <span class="c"># c</span>');
assert.equal(hl('if (n2 < 10) go();', 'c'), '<span class="k">if</span> (n2 &lt; <span class="n">10</span>) <span class="f">go</span>();');
assert.equal(hl("fn f<'a>(x: &'a str)", 'rust'), "<span class=\"k\">fn</span> f&lt;'a&gt;(x: &amp;'a str)");

assert.equal(hl('SELECT n -- c', 'sql'), '<span class="k">SELECT</span> n <span class="c">-- c</span>');

// ───── 스킬 (github.com/LeeYeJunZero 공개 저장소·프로필 기준) ─────
// projects: [이름, 설명, 저장소] · courses: 다룬 것 · road: [시기, 한 일, 내용]
const TRACKS = [
  { slug: 'unreal', c: '#f87171', n: 'C++ · Unreal', sub: 'Unreal Engine 5 게임', file: 'Tyranno.cpp', lang: 'c',
    about: 'Unreal Engine 5로 3인칭 액션 게임을 만들었습니다. 캐릭터 모델링과 컨트롤 릭, 애니메이션 블렌딩, 공격·파괴·AI까지 직접 구현하고, 블루프린트로 만든 캐릭터를 C++로 옮겼습니다.',
    code: 'void ATyranno::Attack() {\n    PlayAnimMontage(AttackMontage);\n    for (AActor* Hit : OverlapActors())\n        if (Hit->ActorHasTag("Breakable"))\n            Hit->Destroy();\n    Score += 1;\n}',
    projects: [['Old Boxer Tyranno', 'Unreal 5 3인칭 액션 게임. 티라노 캐릭터 모델링·컨트롤 릭·공격 모션', 'Old-boxer-Tyranno-Where-is-his-daughter'], ['capstone', '팀 캡스톤 게임. 이동·점프·활공·상호작용·AIController', 'capstone'], ['Unreal-c-', 'Unreal C++ 작업 스냅샷', 'Unreal-c-']],
    courses: ['Enhanced Input (키보드·게임패드)', '컨트롤 릭·스켈레탈 메시 애니메이션', '블렌드 스페이스·애님 몽타주', '소켓에 아이템(액터) 붙이기', 'AIController', '블루프린트 → C++'],
    road: [['2024.04', '개발 시작', '이동·점프, 향상된 입력으로 게임패드 지원'], ['2024.05', '전투·모델링', '공격으로 오브젝트 파괴, 티라노 모델링·컨트롤 릭'], ['2024.05', '애니메이션', '12프레임으로 재작업, 블렌딩, 소켓에 Fire 아티팩트'], ['2024.06', 'C++ 확장', '블루프린트 캐릭터를 C++로, 이펙트 수정']] },
  { slug: 'unity', c: '#fb923c', n: 'C# · Unity', sub: 'Unity · WinForms', file: 'Player.cs', lang: 'c',
    about: 'Unity로 게임을 만들며 C# 스크립트를 익혔고, .NET WinForms로 데이터베이스와 연결된 윈도우 프로그램을 만들었습니다.',
    code: 'public class Player : MonoBehaviour {\n    public float speed = 5;\n    void Update() {\n        float h = Input.GetAxis("Horizontal");\n        transform.Translate(h * speed * Time.deltaTime, 0, 0);\n    }\n}',
    projects: [['Unity 개발 기록', 'Unity로 게임을 만들며 구현한 C# 소스', 'Details-of-completion-of-development'], ['.NET WinForms', '윈도우 폼 화면 구성, 버튼에 DB 기능 연결', '.NET_FramWork_WindowForm'], ['2019-2021', '2019~2021 Unity·Unreal 게임 제작', '2019-2021']],
    courses: ['MonoBehaviour·Update 루프', '입력·이동·충돌', 'WinForms 폼 설계', 'DB 연결'],
    road: [['2019~2021', 'Unity 입문', '처음 만든 게임'], ['대학', 'Unity C#', '게임 스크립트 정리'], ['2024.08', 'WinForms', '메인 폼 구성과 버튼 기능'], ['2024.08', 'DB 연결', '폼 버튼에서 DB 읽고 쓰기']] },
  { slug: 'c-language', c: '#facc15', n: 'C', sub: '텍스트 RPG · HTTP 서버', file: 'rpg.c', lang: 'c',
    about: 'C로 텍스트 RPG를 만들고 계속 고쳐 왔습니다. 구조체로 몬스터·무기·마을을 나누고, 메모리 할당·해제 실수를 직접 찾아 고쳤습니다. 캡스톤에서는 C로 HTTP 서버를 만들었습니다.',
    code: 'typedef struct { char name[20]; int hp, atk; } Monster;\nvoid attack(Monster *m, int atk) {\n    m->hp -= atk;\n    if (m->hp < 0) m->hp = 0;\n    printf("%s HP: %d\\n", m->name, m->hp);\n}',
    projects: [['TextRpgWorld', 'C 텍스트 RPG. 전투·회복 제한·경험치·몬스터 추가', 'TextRpgWorld'], ['capstone', 'C로 만든 HTTP 서버', 'capstone'], ['C-study', 'C 스터디 기록', 'C-study']],
    courses: ['구조체로 게임 데이터 나누기', '동적 메모리 할당·해제', '소켓으로 HTTP 서버', '버그 추적 (음수 피해·경험치)'],
    road: [['2024.04', 'TextRpgWorld', '메인 화면 UI'], ['2024.05', '버그 수정', '최대 체력 초과 회복, 공격력 비례 피해, 경험치 음수'], ['2024.05', 'HTTP 서버', '캡스톤에서 C로 웹 서버'], ['2024.07~08', '구조 확장', '마을·무기 구조체, 메모리 해제 정리']] },
  { slug: 'java', c: '#4ade80', n: 'Java', sub: '객체지향 · Android', file: 'Find.java', lang: 'c',
    about: '자바 스터디에서 문법과 객체지향을 익히고 작은 게임을 만들었습니다. 안드로이드 앱 화면도 공부했습니다.',
    code: 'public int find(int[] nums, int target) {\n    for (int i = 0; i < nums.length; i++)\n        if (nums[i] == target)\n            return i;\n    return -1;\n}',
    projects: [['LOYstudy', '2024 자바 스터디, 미니 게임(PlusGame)', 'LOYstudy'], ['Android', '안드로이드 개발 공부', 'Android']],
    courses: ['클래스·객체·상속', '배열과 탐색', 'Android 화면 구성', 'Eclipse'],
    road: [['2024', '자바 스터디', '문법·객체지향 정리'], ['2024', '미니 게임', 'PlusGame'], ['2024', 'Android', '앱 화면 만들기 공부']] },
  { slug: 'python', c: '#60a5fa', n: 'Python', sub: 'Django · 스크립트', file: 'average.py', lang: 'py',
    about: '2019~2021년에 Python·Django·MySQL로 게임 게시판을 만들었고, 대학에서 파이썬 스터디를 했습니다.',
    code: '# 점수 평균 구하기\nscores = [88, 92, 75, 100]\navg = sum(scores) / len(scores)\nfor s in scores:\n    if s >= avg:\n        print(f"{s}점: 평균 이상")',
    projects: [['2019-2021', 'Python·Django·MySQL 게임 게시판', '2019-2021'], ['PythonStury', '파이썬 스터디 정리', 'PythonStury']],
    courses: ['기초 문법·자료구조', 'Django 웹', 'MySQL 연동'],
    road: [['2019~2021', 'Django 게시판', '게임 게시판 + MySQL'], ['대학', '파이썬 스터디', '문법·자료구조 정리']] },
  { slug: 'web', c: '#818cf8', n: 'Web', sub: 'HTML · CSS · JavaScript', file: 'site.js', lang: 'c',
    about: '프레임워크 없이 Node 스크립트로 정적 사이트를 만들어 GitHub Pages에 올립니다. RSS·AI 번역 연결, SVG·CSS 애니메이션, 검색엔진 최적화까지 직접 합니다.',
    code: '// 버튼을 누르면 할 일 추가\nconst list = document.querySelector("#todo");\nbutton.addEventListener("click", () => {\n  const li = document.createElement("li");\n  li.textContent = input.value;\n  list.append(li);\n});',
    projects: [['이 사이트', '포트폴리오 · 뉴스 자동 수집 · AI 번역 · 블로그', 'CodeTutor'], ['soheejae', '수제 원목 가구 공방 사이트', 'soheejae'], ['LeeYeJunZero.github.io', '첫 웹 페이지', 'LeeYeJunZero.github.io']],
    courses: ['Node로 정적 사이트 생성', '반응형·CSS 애니메이션·SVG', 'RSS 수집·AI 번역 연결', 'SEO (sitemap·JSON-LD)', 'GitHub Pages·Actions 배포'],
    road: [['시작', 'github.io', 'HTML·CSS·JS 첫 페이지'], ['soheejae', '소개 사이트', '공방 소개 페이지'], ['이 사이트', '정적 사이트 생성', 'Node 빌드 · SVG 애니메이션'], ['이 사이트', '자동화', '매일 뉴스 수집 · AI 번역 · 배포']] },
  { slug: 'rust', c: '#c084fc', n: 'Rust · Go', sub: '서버 공부 · 블로그', file: 'main.rs', lang: 'rust',
    about: 'Rust와 Go로 작은 서버를 만들며 공부한 내용을 블로그에 씁니다. 소유권·라이프타임·오류 처리처럼 막혔던 부분을 직접 겪은 예제로 정리합니다.',
    code: 'fn main() {\n    let jobs = vec!["build", "test", "deploy"];\n    for (i, job) in jobs.iter().enumerate() {\n        println!("job {} {} ok", i + 1, job);\n    }\n}',
    projects: [['Rust', 'Rust로 서버·게임을 만들어 호스팅하는 것이 목표', 'Rust'], ['개발 블로그', 'Rust 7편·Go 2편', null]],
    courses: ['소유권·빌림·슬라이스', '라이프타임', 'struct·enum으로 상태 지키기', 'Result와 ? 오류 처리', 'Axum 작업 큐·정상 종료', 'Go JSON API·고루틴'],
    road: [['2026.11', 'Rust 작업 큐', '202를 받았는데 왜 404?'], ['2026.12', 'Rust 기초', '소유권·슬라이스·라이프타임·enum'], ['2026.12', 'Go', 'JSON API와 고루틴, 할 일 API'], ['2026.12', '오류 처리', 'Result와 ?']] },
  { slug: 'database', c: '#f1f5f9', fill: '#e2e8f0', on: '#0b1222', n: 'DB', sub: 'MySQL · Oracle · PHP', file: 'board.sql', lang: 'sql',
    about: '게임 게시판과 윈도우 프로그램에서 데이터베이스를 연결해 썼습니다. MySQL·Oracle을 다루고 PHP도 써 봤습니다.',
    code: '-- 달마다 올라온 글 수\nSELECT month, COUNT(*) AS posts\nFROM board\nGROUP BY month\nORDER BY month;',
    projects: [['2019-2021', 'Django + MySQL 게임 게시판', '2019-2021'], ['.NET WinForms', '폼 버튼에 DB 기능', '.NET_FramWork_WindowForm']],
    courses: ['테이블 설계', 'SELECT·GROUP BY 집계', '프로그램에서 DB 연결'],
    road: [['2019~2021', 'MySQL', '게시판 데이터'], ['2024.08', 'DB 연결', 'WinForms에서 읽고 쓰기']] },
  { slug: 'deploy', c: '#f472b6', n: 'Git · 배포', sub: 'GitHub Actions · Pages', file: 'deploy.sh', lang: 'sh',
    about: '모든 작업을 Git으로 남기고, GitHub Actions로 빌드·테스트·배포를 자동으로 돌립니다. 사용자 도메인을 붙여 실제 서비스처럼 공개합니다.',
    code: '# 사이트 빌드하고 올리기\nnode build.mjs\ngit add .\ngit commit -m "새 페이지"\ngit push origin main\n# Actions가 Pages로 자동 배포',
    projects: [['이 사이트', '매일 아침 Actions로 뉴스 번역 · 배포', 'CodeTutor'], ['soheejae', 'GitHub Pages 배포', 'soheejae'], ['LeeYeJunZero.github.io', 'GitHub Pages 배포', 'LeeYeJunZero.github.io']],
    courses: ['Git 커밋·브랜치', 'GitHub Actions (cron·Secrets)', 'GitHub Pages·사용자 도메인', '배포 전 테스트'],
    road: [['push', '코드 올리기', 'main 에 push'], ['build', '빌드', 'Node 스크립트로 페이지 생성'], ['test', '확인', '빠진 값·중복을 assert 로'], ['deploy', '배포', 'GitHub Pages + 도메인']] }
];
// 메인 '프로젝트' 카드 (공개 저장소만)
const PROJECTS = [
  ['이 사이트', '매일 과학·기술 뉴스 수집 → Gemini 번역 → 자동 배포, 개발 블로그', ['Web', 'Actions', 'AI'], 'CodeTutor', SITE],
  ['soheejae', '수제 원목 가구 공방 소개 사이트', ['Web'], 'soheejae', 'https://leeyejunzero.github.io/soheejae/'],
  ['Old Boxer Tyranno', 'Unreal 5 3인칭 액션 게임. 티라노 모델링·컨트롤 릭·애니메이션', ['Unreal', 'C++'], 'Old-boxer-Tyranno-Where-is-his-daughter'],
  ['capstone', '팀 캡스톤: Unreal 게임, C로 만든 HTTP 서버, 소개 홈페이지', ['Unreal', 'C', 'Team'], 'capstone'],
  ['TextRpgWorld', 'C 텍스트 RPG. 전투·회복·경험치·마을·무기', ['C'], 'TextRpgWorld'],
  ['.NET WinForms', 'C# 윈도우 폼, 버튼에 DB 기능 연결', ['C#', 'DB'], '.NET_FramWork_WindowForm'],
  ['Unity 개발 기록', 'Unity로 게임을 만들며 구현한 C# 소스', ['Unity', 'C#'], 'Details-of-completion-of-development'],
  ['2019-2021', '2019~2021 작업물: Django·MySQL 게임 게시판, 3ds Max 모델링', ['Python', 'Django'], '2019-2021']
];
const STUDY = [['LOYstudy', 'Java'], ['Android', 'Android'], ['PythonStury', 'Python'], ['C-study', 'C'], ['Rust', 'Rust'], ['Network', 'Network']];
const TOOLS = ['MySQL', 'Oracle', 'PHP', 'Linux', 'Git·GitHub', 'Eclipse', '3ds Max', 'Node.js', 'GitHub Actions'];
// 색 변수: --c 강조(글자·테두리), --fill 버튼 바탕, --on 버튼 글자, --tile 스킬 버튼 바탕
const vars = (t) => `--c:${t.c};--fill:${t.fill || t.c};--on:${t.on || "#0b1222"}${t.tile ? ";--tile:" + t.tile : ""}`;

// ───── 공통 조각 ─────
const tpl = fs.readFileSync('template.html', 'utf8');
// CSS·JS 주소에 내용 해시를 붙여 바뀌면 브라우저가 새로 받게 함 (Pages 캐시 10분)
const V = (await import('node:crypto')).createHash('md5').update(['style.css', 'app.js'].map((f) => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 8);
const pages = [];
const foot = `<div class="cols"><div><a class="logo" href="./"><span class="mark" aria-hidden="true">&gt;_</span><span>${NAME_HTML}</span></a><a href="${GITHUB}" target="_blank" rel="noopener">GitHub →</a><p style="margin:0">게임·웹·자동화 — 직접 만들고 배포한 것들</p></div>
<div><h4>// 스킬</h4><ul>${TRACKS.map((t) => `<li><a href="${t.slug}/">${t.n}</a></li>`).join('')}</ul></div>
<div><h4>// 진행 중</h4><ul><li><a href="./#how">SECRET SOCIAL</a></li></ul></div></div>
<p class="copy">© ${new Date().getFullYear()} LeeYeJunZero</p>`;
const orgLd = (extra = []) => JSON.stringify({ '@context': 'https://schema.org', '@graph': [{
  '@type': 'Person', name: 'LeeYeJunZero', url: SITE, sameAs: [GITHUB],
  description: '게임(Unreal·Unity)·웹·자동화를 직접 만들고 배포하는 개발자 포트폴리오',
  knowsAbout: TRACKS.map((t) => t.n)
}, ...extra] }).replace(/</g, '\\u003c');
function page(path, v) {
  const depth = path.split('/').filter(Boolean).length;
  const all = { BASE: depth ? `<base href="${'../'.repeat(depth)}">\n` : '', PRESET: '', EXTRA: '', FOOT: foot,
    URL: SITE + encodeURI(path), JSONLD: orgLd(), V, NAME, NAME_HTML, GITHUB, ...v };
  all.OG_TITLE ??= all.TITLE.split(' | ')[0];
  const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => { assert.ok(k in all, `빠진 값: ${k} (${path})`); return all[k]; });
  if (path) fs.mkdirSync(path, { recursive: true });
  fs.writeFileSync(path + 'index.html', html);
  pages.push(path);
}

const term = (title, body, cls = '') => `<div class="term ${cls}"><div class="term-bar"><i></i><i></i><i></i><span>${title}</span></div><div class="term-body">${body}</div></div>`;
const tiles = TRACKS.map((t) => `<a class="subj" style="${vars(t)}" href="${t.slug}/"><span>${t.n}</span><i>${t.sub}</i></a>`).join('');
const picker = `<div class="picker">${term('~/leeyejunzero — skills', `<p class="prompt">leeyejunzero skills --list <span class="cursor"></span></p><h2>제가 가진 스킬이에요</h2><p>누르면 그 스킬로 만든 프로젝트를 볼 수 있어요</p><div class="subjects">${tiles}</div>`)}</div>`;
const ghBtn = (label = 'GitHub 보기') => `<a class="btn btn-pri" href="${GITHUB}" target="_blank" rel="noopener">${label}</a>`;
const hero = (h1, desc, top = '<span class="tag">PORTFOLIO · LeeYeJunZero</span>') => `<section class="hero" aria-labelledby="heroTitle"><div class="wrap">
  <div>
    ${top}
    <h1 id="heroTitle">${h1}</h1>
    <p class="desc">${desc}</p>
    <ul class="facts"><li>C · C++ · C# · Java · Python · JavaScript · Rust</li><li>Unreal · Unity 게임 개발</li><li>웹 사이트를 직접 만들고 도메인까지 배포</li></ul>
    <div class="hero-cta">${ghBtn()}<a class="btn btn-ghost" href="./#projects">프로젝트 보기</a></div>
  </div>
  ${picker}
</div></section>`;
const crumb = (items) => `<nav class="crumbs" aria-label="현재 위치">${items.map(([t, h]) => (h ? `<a href="${h}">${esc(t)}</a>` : esc(t))).join(' / ')}</nav>`;
const sec = (cls, h2, lead, body, id = '') => `<section class="doc ${cls}"${id ? ` id="${id}"` : ''}><div class="wrap"><h2>${h2}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${body}</div></section>`;
const head = (eyebrow, h2, p) => `<div class="sec-head"><span class="eyebrow">${eyebrow}</span><h2>${h2}</h2><p>${p}</p></div>`;
const final = (t = '더 많은 작업은 GitHub에 있어요') => `<section class="final"><div class="wrap"><div class="grid-bg"><h2>${t}</h2><p>코드와 커밋 기록을 모두 볼 수 있습니다</p>${ghBtn()}</div></div></section>`;
// 스킬 카드 아래 '실행 결과' 애니메이션. --d 는 등장 순번(코드 줄 다음 번호부터), 9초 반복
const D = (d, cls = '') => `class="${cls}" style="--d:${d}"`;
const bars = (rows, labelOf) => `<div class="bars">${rows.map(([v, h, up, sub], i) => `<div class="bx grow${up ? ' up' : ''}" style="--d:${7 + i};--h:${h}%"><b>${labelOf(v)}</b>${sub ? `<s>${sub}</s>` : ''}</div>`).join('')}`;
const DEMOS = {
  unreal: `<div class="stage"><div class="sprite"><i></i><i></i></div></div><div class="o">Score ${[8, 10.5, 13].map((d) => `<span ${D(d, 'bp hi')}>★</span>`).join('')}</div>`,
  unity: `<div class="uml"><div ${D(7, 'cls bp')}><b>Player</b><span>+ speed: float</span><span>+ Update()</span></div><span ${D(8, 'arrow bp')}>Play →</span><div ${D(9, 'cls obj bp')}><b>player : Player</b><span>speed = 5</span><span>x += h × 5 × Δt</span></div></div><div ${D(11, 'o ln')}>&gt; 오른쪽 키 → 초당 5칸 이동</div>`,
  'c-language': `<div class="o">$ ./rpg</div><div ${D(7, 'o ln')}>슬라임 HP: 30 → 18</div><div ${D(8.5, 'o ln')}>슬라임 HP: 18 → 6</div><div ${D(10, 'o ln')}>슬라임 HP: <b class="hi">0</b> · 경험치 +12</div>`,
  python: `${bars([[88, 70], [92, 80, 1], [75, 38], [100, 100, 1]], (v) => v)}<i class="avg" style="--h:72%"><em>평균 88.75</em></i></div><div ${D(12, 'o ln')}>92점: 평균 이상</div><div ${D(13, 'o ln')}>100점: 평균 이상</div>`,
  java: `<div class="arr">${[5, 3, 8, 1, 9].map((v, i) => `<span>${v}${i <= 2 ? `<em ${D(7 + i * 1.2, i === 2 ? 'bp ok' : 'bp')}>${i === 2 ? '✓' : '✗'}</em>` : ''}<small>${i}</small></span>`).join('')}</div><div ${D(11, 'o ln')}>find(nums, 8) → <b class="hi">2</b></div>`,
  web: `<div class="browser mini"><div class="b-bar"><i></i><i></i><i></i><span>todo.html</span></div><div class="todo"><div class="t-in"><span>배포</span><b>추가</b></div><ul>${['기획', '빌드', '배포'].map((x, i) => `<li ${D(8 + i * 1.5, 'bp')}>☐ ${x}</li>`).join('')}</ul></div></div>`,
  rust: `<div class="o">$ cargo run</div>${['build', 'test', 'deploy'].map((x, i) => `<div ${D(7 + i * 1.5, 'o ln')}>job ${i + 1} ${x} <b class="hi">ok</b></div>`).join('')}`,
  database: `${bars([[12, 60, 0, '6월'], [9, 45, 0, '7월'], [20, 100, 1, '8월'], [5, 25, 0, '9월']], (v) => v + '건')}</div><div ${D(11, 'o ln')}>▲ 글이 가장 많은 달: <b class="hi">8월</b></div>`
};
assert.ok(TRACKS.every((t) => t.slug === 'deploy' || DEMOS[t.slug]), '스킬 결과 애니메이션 누락');
const codeLines = (t) => t.code.split('\n').map((l, i) => `<span class="ln" style="--d:${i}">${hl(l, t.lang)}</span>`).join('');
const codeCard = (t) => t.slug === 'deploy' ? buildCard(t) : `<a class="term code-card" style="${vars(t)}" href="${t.slug}/"><div class="term-bar"><i></i><i></i><i></i><span>${t.file}</span></div><div class="term-body"><pre>${codeLines(t)}</pre></div><div class="demo" aria-hidden="true">${DEMOS[t.slug]}</div><div class="code-foot"><span><b>${t.n}</b> <small>${t.sub}</small></span></div></a>`;
const buildCard = (t) => {
  const out = '<span class="ln ok" style="--d:6">✓ build 완료 · 페이지 생성</span><span class="ln ok" style="--d:7">✓ 배포 완료 → https://codeduo.kr</span>';
  const site = `<div class="browser" aria-hidden="true"><div class="b-bar"><i></i><i></i><i></i><span>github.com/LeeYeJunZero</span></div><div class="b-page">
<div class="b-nav bp" style="--d:1"><b></b><span></span><span></span><span></span></div>
<div class="b-hero bp" style="--d:2"><em></em><div><b>LeeYeJunZero · 배포한 사이트</b><span></span><span class="short"></span></div></div>
<div class="b-cards">${['Portfolio', 'soheejae', 'github.io'].map((x, i) => `<div class="bp" style="--d:${3 + i}"><i style="--k:${['#60a5fa', '#4ade80', '#f472b6'][i]}"></i><b>${x}</b><span></span></div>`).join('')}</div>
<div class="b-live bp" style="--d:7">● LIVE · 배포 완료</div></div></div>`;
  return `<a class="term code-card wide" style="${vars(t)}" href="${t.slug}/"><div class="term-bar"><i></i><i></i><i></i><span>${t.file} — 만들고 직접 배포하기</span></div><div class="wide-body"><div class="term-body"><pre>${codeLines(t)}${out}</pre></div>${site}</div><div class="code-foot"><span><b>${t.n}</b> <small>${t.sub}</small></span></div></a>`;
};
const trackLinks = (list) => `<div class="chips-list links">${list.map((t) => `<a href="${t.slug}/">${t.n}</a>`).join('')}</div>`;
const projCard = ([n, d, tags, r, site]) => `<div class="card proj"><h3><a href="${repo(r)}" target="_blank" rel="noopener">${esc(n)}</a></h3><p>${esc(d)}</p><div class="tags">${tags.map((x) => `<span>${esc(x)}</span>`).join('')}</div><div class="plinks"><a href="${repo(r)}" target="_blank" rel="noopener">GitHub →</a>${site ? `<a href="${site}" target="_blank" rel="noopener">사이트 →</a>` : ''}</div></div>`;

// ───── 진행 중 프로젝트: SECRET SOCIAL (보안 중심 소셜 메신저, 기획·설계 단계 — PRD v1.0) ─────
// 아키텍처 연결도 — 내 폰(암호화) ⇄ 메인 서버(암호문만) ⇄ 상대 폰(복호화), 위로 킬스위치, 아래로 보관 서버 이전
const CH = [['e2ee', '암호문 전달 · WebSocket', '#38bdf8', 160], ['keys', '공개키 · Prekey', '#4ade80', 205], ['media', '암호화 첨부파일', '#a78bfa', 250]];
const node = (x, who, label, code, extra = '') => `<g transform="translate(${x} 110)"><rect width="230" height="170" rx="14" fill="#0b1222" stroke="#2a3a60"/><text x="16" y="28" fill="#7383a8" font-size="12">${who}</text>
<rect x="16" y="40" width="198" height="96" rx="6" fill="#070b16" stroke="#1e2a46"/>${code}<text x="16" y="158" fill="#e6ebf7" font-size="14" font-weight="700">${label}</text>${extra}</g>`;
// 코드 줄이 한 줄씩 타이핑되고 사이클 끝에 지워짐 (모두 같은 dur 안에서 keyTimes 로 순서를 줘서 어긋나지 않음)
const lines = (rows, dur) => rows.map(([y, w, c], i) => {
  const s = (i * 0.13).toFixed(2), e = (i * 0.13 + 0.1).toFixed(2);
  return `<rect x="${28 + (i % 3 === 2 ? 14 : 0)}" y="${y}" width="${w}" height="6" rx="3" fill="${c}" opacity=".85"><animate attributeName="width" values="0;0;${w};${w};0" keyTimes="0;${s};${e};.92;1" dur="${dur}s" repeatCount="indefinite"/></rect>`;
}).join('');
const blink = (cx, cy, c, label) => `<circle cx="${cx}" cy="${cy}" r="4" fill="${c}"><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite"/></circle><text x="${cx + 9}" y="${cy + 4}" fill="${c}" font-size="10">${label}</text>`;
// 자물쇠: 닫혔다(암호화) 열렸다(복호화) 반복
const lock = (x, y, c, open) => `<g transform="translate(${x} ${y})"><rect x="0" y="8" width="16" height="12" rx="2" fill="${c}"/><path d="M3 8 V5 a5 5 0 0 1 10 0 V8" fill="none" stroke="${c}" stroke-width="2"><animateTransform attributeName="transform" type="translate" values="${open ? '0 -4;0 0;0 0;0 -4' : '0 0;0 -4;0 -4;0 0'}" keyTimes="0;.3;.7;1" dur="3s" repeatCount="indefinite"/></path></g>`;
const userA = blink(160, 24, '#4ade80', 'E2EE') + lock(196, 142, '#4ade80', false);
const userB = blink(150, 24, '#38bdf8', 'DECRYPT') + lock(196, 142, '#38bdf8', true);
const packet = (id, c, dur, rev, begin) => `<circle r="5" fill="${c}"><animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"${rev ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}><mpath href="#${id}"/></animateMotion></circle>`;
// 통로를 따라 흘러가는 암호문 글자 (서버가 보는 것은 이것뿐)
const cipher = (id, dur, begin, t) => `<text font-size="10" fill="#fbbf24" font-family="monospace" text-anchor="middle" dy="-9">${t}<animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"><mpath href="#${id}"/></animateMotion></text>`;
// 보관 서버 이전 상태: 5단계가 2초씩 차례로
const MIG = ['PENDING · 옮길 암호문 고르기', 'COPIED · 보관 서버로 복사', 'VERIFIED · 무결성 확인', 'COMMITTED · 저장 위치 갱신', 'SOURCE_CLEANED · 원본 삭제'];
const subBox = `<g transform="translate(300 348)"><rect width="360" height="56" rx="12" fill="#0b1222" stroke="#fbbf24" stroke-opacity=".6"/>${blink(20, 20, '#fbbf24', 'SUB')}<text x="180" y="22" fill="#fbbf24" font-size="12" text-anchor="middle">SECONDARY SERVER · 보관</text>
${MIG.map((t, i) => { const n = MIG.length, a = (i / n).toFixed(3), b = (i / n + 0.02).toFixed(3), c = ((i + 1) / n - 0.02).toFixed(3), d = ((i + 1) / n).toFixed(3); return `<text x="180" y="42" fill="#e6ebf7" font-size="12" text-anchor="middle" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;${a};${b};${c};${d};1" dur="10s" repeatCount="indefinite"/>${t}</text>`; }).join('')}
<rect x="16" y="50" height="2" rx="1" fill="#fbbf24" opacity=".7"><animate attributeName="width" values="0;328" dur="2s" repeatCount="indefinite"/></rect></g>`;
// 킬스위치: 보조 폰 → 메인 서버로 서명된 명령, 서버 상자가 잠깐 빨갛게, Room B 키 폐기 표시
const kill = `<g transform="translate(640 26)"><rect width="250" height="38" rx="19" fill="#1a0b12" stroke="#f87171" stroke-opacity=".7"/><circle cx="22" cy="19" r="6" fill="#f87171"><animate attributeName="r" values="6;9;6" dur="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.4;1" dur="1.2s" repeatCount="indefinite"/></circle><text x="38" y="24" fill="#fecaca" font-size="12" font-weight="700">SUB PHONE · KILL SWITCH</text></g>
<path id="ch-kill" d="M700 64 C690 90 640 84 590 100" stroke="#f87171" stroke-width="2" fill="none" class="dash"/>
<circle r="5" fill="#f87171"><animateMotion dur="6s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.25;1" calcMode="linear"><mpath href="#ch-kill"/></animateMotion><animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.25;.26;1" dur="6s" repeatCount="indefinite"/></circle>`;
const diagram = `<div class="diagram ss-diagram"><svg viewBox="0 0 960 420" role="img" aria-labelledby="dgT dgD"><title id="dgT">SECRET SOCIAL 아키텍처</title><desc id="dgD">사용자 A의 폰에서 암호화한 메시지가 메인 서버를 암호문으로만 지나 사용자 B의 폰에서 복호화됩니다. 보조 폰의 킬스위치는 서명된 명령으로 대화방 키를 폐기하고, 암호문은 보관 서버로 단계별로 옮겨집니다.</desc>
${CH.map(([id, , c, y]) => `<path id="ch-${id}" d="M260 ${y} H700" stroke="${c}" stroke-width="2" fill="none" class="dash"/>`).join('')}
${packet('ch-e2ee', '#38bdf8', 2.6, false, 0)}${packet('ch-e2ee', '#38bdf8', 2.6, true, 1.3)}${packet('ch-keys', '#4ade80', 2.2, true, .4)}${packet('ch-media', '#a78bfa', 2.8, false, .2)}${packet('ch-media', '#a78bfa', 2.8, true, 1.6)}
${cipher('ch-e2ee', 2.6, 0, '8fA92x…Kp71')}${cipher('ch-media', 2.8, .2, 'Zq0c…aE3b')}
${node(30, 'PHONE A@client', '사용자 A · 암호화', lines([[54, 80, '#f472b6'], [68, 120, '#38bdf8'], [82, 96, '#fbbf24'], [96, 60, '#f472b6'], [110, 130, '#a3b0cf']], 6), userA)}
${node(700, 'PHONE B@client', '사용자 B · 복호화', lines([[54, 110, '#4ade80'], [68, 70, '#38bdf8'], [82, 120, '#fbbf24'], [96, 90, '#a78bfa'], [110, 50, '#4ade80']], 7), userB)}
<g transform="translate(370 90)"><rect width="220" height="210" rx="16" fill="#0f172a" stroke="#4ade80" stroke-opacity=".5"><animate attributeName="stroke" values="#4ade80;#4ade80;#f87171;#4ade80;#4ade80" keyTimes="0;.24;.3;.45;1" dur="6s" repeatCount="indefinite"/></rect>
<circle cx="24" cy="30" r="5" fill="#4ade80"><animate attributeName="r" values="5;8;5" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.4;1" dur="1.6s" repeatCount="indefinite"/></circle>
<text x="38" y="35" fill="#4ade80" font-size="13" font-weight="700">MAIN SERVER · 암호문만</text>
${CH.map(([id, label, c, y]) => `<g transform="translate(14 ${y - 90 - 16})"><rect width="192" height="32" rx="8" fill="#070b16" stroke="${c}" stroke-opacity=".6"/><text x="12" y="21" fill="${c}" font-size="12">${id}</text><text x="62" y="21" fill="#e6ebf7" font-size="11">${label}</text></g>`).join('')}
<text x="110" y="198" fill="#f87171" font-size="11" text-anchor="middle" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.28;.32;.6;.66" dur="6s" repeatCount="indefinite"/>✕ Room B 키 폐기</text>
</g>
${kill}
<path d="M480 300 V346" stroke="#fbbf24" stroke-width="2" class="dash"/>
<circle r="4" fill="#fbbf24"><animateMotion dur="2s" repeatCount="indefinite" path="M480 300 V346"/></circle>
${subBox}
</svg></div><ul class="dg-legend">${CH.map(([id, label, c]) => `<li style="--c:${c}"><b>${id}</b> ${label}</li>`).join('')}<li style="--c:#f87171"><b>kill</b> 보조 폰의 서명된 폐기 명령</li><li style="--c:#fbbf24"><b>sub</b> 보관 서버로 단계별 이전</li></ul>`;

// 메시지 한 통이 지나가는 길: 화면에서만 평문, 나머지는 전부 암호문
const FLOW = [['A 채팅 화면', '안녕하세요', 1], ['A 로컬 DB', 'SQLCipher', 0], ['보내는 데이터', 'TLS 1.3 + E2EE', 0], ['메인 서버 DB', '서버는 못 읽음', 0], ['서브 서버', '보존 기간 관리', 0], ['B 로컬 DB', 'SQLCipher', 0], ['B 채팅 화면', '안녕하세요', 1]];
const flow = `<ol class="ss-flow">${FLOW.map(([w, d, plain], i) => `<li style="--d:${i}" class="${plain ? 'plain' : 'enc'}"><small>${w}</small><b class="${plain ? '' : 'ss-cipher'}">${plain ? d : ''}</b><span>${plain ? '평문' : `암호문 · ${d}`}</span></li>`).join('')}</ol>`;
const KILL_STEPS = [['서브 폰에서 명령', '대상 대화방을 고르고 킬스위치 요청'], ['명령 인증', '등록된 서브 기기의 전용 서명 키로 검증 (일회성 ID · 만료로 재전송 공격 차단)'], ['폐기 이벤트 생성', '대화방 ID · 키 버전 · 요청 ID 기록'], ['기기에 전달', '온라인인 참여 기기에 폐기 이벤트, 오프라인 기기는 재접속할 때'], ['로컬 데이터 폐기', '그 대화방의 키 · 암호화 DB · 첨부파일 캐시 삭제'], ['서버 데이터 정리', '메인 · 서브 서버의 그 대화방 암호문 삭제 예약'], ['폐기 상태 확인', '기기 · 저장 영역마다 결과 기록 (완료와 부분 실패를 구분)']];
const killSteps = `<ol class="ss-steps">${KILL_STEPS.map(([b, s], i) => `<li style="--d:${i}"><b>${b}</b><span>${s}</span></li>`).join('')}</ol>`;
const keyTree = `<div class="ss-keys"><div class="k root"><i aria-hidden="true">🔑</i><b>Account Identity Key</b><small>계정 · 기기 신원 검증</small></div><div class="k-branch" aria-hidden="true"><span></span><span></span></div>
<div class="k-row"><div class="k on"><b>Room Key A</b><small>대화방 A · 활성</small></div><div class="k off"><b>Room Key B</b><small>대화방 B · 폐기</small></div></div>
<p>대화방마다 키를 나눠, 한 방을 폐기해도 다른 방과 계정은 그대로입니다. Room Key도 고정 키가 아니라 Double Ratchet으로 메시지마다 새 키를 파생합니다. 서버 DB의 <code>key_epochs</code>에는 키가 아니라 키 버전·폐기 상태만 둡니다.</p></div>`;
const MIG_STATES = [['PENDING', '옮길 암호문 고르기'], ['COPIED', '보관 서버에 복사'], ['VERIFIED', '무결성 · 크기 확인'], ['COMMITTED', '저장 위치 메타데이터 갱신'], ['SOURCE_CLEANED', '메인 서버 원본 · 임시본 삭제']];
const migration = `<ol class="ss-states">${MIG_STATES.map(([k, d], i) => `<li style="--d:${i}"><code>${k}</code><span>${d}</span></li>`).join('')}</ol><p class="ss-note">복사가 끝나기 전에 원본을 지우면 유실되고, 지우기 전에 장애가 나면 중복이 남습니다. 그래서 단계를 나눠 기록하고, 검증에 실패하면 원본을 그대로 둡니다.</p>`;
const gauge = `<div class="ss-gauge" aria-hidden="true"><div class="fill"></div><i style="--at:80%"><em>80% 새 저장장치</em></i><i style="--at:90%"><em>90% 오래된 것 정리</em></i><i style="--at:95%"><em>95% 긴급</em></i></div>
<ol class="ss-life">${[['Active Storage', '암호화 객체 저장'], ['Retention Expired', '보존 기간 · 교체 조건'], ['Cryptographic Erase', '키 폐기 · 위생화 검증'], ['Physical Disposal', '승인된 절차로 매체 폐기']].map(([b, s], i) => `<li style="--d:${i}"><b>${b}</b><span>${s}</span></li>`).join('')}</ol>`;
const PRINCIPLES = [['Zero-Knowledge', '서버 운영자도 비공개 메시지의 평문·복호화 키를 갖지 않습니다'], ['E2EE by Default', '비공개 대화는 처음부터 종단간 암호화'], ['User-Controlled', '내가 지정한 대화방의 복호화 권한을 내가 폐기'], ['Data Minimization', '누가·언제·얼마나 같은 메타데이터도 최소로'], ['Secure Lifecycle', '저장부터 보존 기간 · 폐기까지 정책으로'], ['Privacy First', '알림에도 본문을 싣지 않고, 화면 밖에서는 가림']];
const STACK = [['Mobile', '#f472b6', ['Kotlin (Android)', 'Swift (iOS)', 'SQLCipher', 'Android Keystore', 'Keychain · Secure Enclave', 'BiometricPrompt']],
  ['Crypto', '#fbbf24', ['Signal Protocol', 'PQXDH', 'Double Ratchet', 'MLS (RFC 9420)', 'AES-256-GCM', 'HKDF-SHA-256', 'Ed25519', 'Argon2id']],
  ['Main Server', '#4ade80', ['NestJS', 'PostgreSQL', 'Redis', 'NATS', 'WebSocket', 'Nginx', 'Docker', 'Prometheus · Grafana']],
  ['Secondary', '#38bdf8', ['S3 호환 Object Storage', 'Transfer Worker', 'Retention Manager', 'Storage Monitor', 'Disposal Controller']]];
const ROAD = [['0', '기획 · 설계', 'PRD v1.0 · 아키텍처', 'fin'], ['1', '모바일 · 인증', 'P0', 'next'], ['2', 'E2EE · 키 관리', 'P0'], ['3', '1:1 채팅', 'P0'], ['4', '그룹 채팅 · 파일', 'P1'], ['5', '킬스위치', 'P0'], ['6', '하이브리드 서버 이전', 'P1'], ['7', '보존 · 폐기 관리', 'P1'], ['8', '공개 소셜', 'P2'], ['9', '비공개 커뮤니티', 'P2'], ['10', '보안 감사 · 출시', 'P0']];
const LIMITS = ['비밀번호 N회 오류는 데이터 폐기가 아니라 계정 잠금 · 추가 인증으로 — 남이 일부러 틀려서 내 데이터를 지우지 못하게', '상대 기기가 꺼져 있으면 다시 접속할 때 폐기 이벤트를 받고 그 대화를 막습니다', '이미 밖으로 복사된 평문 · 스크린샷은 회수할 수 없습니다', '루팅 · 변조된 기기에서는 폐기 실행을 보장할 수 없습니다'];
const building = `<section id="how" class="grid-bg building"><div class="wrap">${head('NOW BUILDING', '현재 만들고 있는 프로젝트예요', 'SECRET SOCIAL — 서버 운영자도 내 메시지를 읽을 수 없는 보안 중심 소셜 메신저')}
<div class="ss-top"><span class="ss-badge"><i></i>기획 · 설계 단계 · PRD v1.0</span><h3 class="ss-title" aria-label="Privacy is the Architecture.">${[...'Privacy is the Architecture.'].map((c, i) => `<span style="--i:${i}" aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h3>
<p class="ss-lead">평소처럼 채팅하지만, 메시지는 <b>내 폰에서 암호화</b>되고 <b>상대 폰에서만 풀립니다.</b> 서버에는 암호문만 남습니다. 내가 고른 대화방은 <b>보조 폰의 킬스위치</b>로 복호화 권한 자체를 없앨 수 있고, 보관 서버로 옮긴 암호문에도 <b>보존 기간과 저장장치 폐기 정책</b>을 적용합니다. 공개 피드 · 채널과 초대제 비공개 커뮤니티를 한 앱에서 씁니다.</p>
<ul class="ss-pills">${['Android · iOS', 'E2EE 기본', '대화방별 킬스위치', '메인 · 보관 서버 분리', '공개 + 비공개 소셜'].map((x, i) => `<li style="--d:${i}">${x}</li>`).join('')}</ul></div>
${diagram}
<h3 class="ss-h"><span>01</span>메시지 한 통이 지나가는 길</h3><p class="ss-sub">화면에 보일 때만 평문이고, 저장되거나 오가는 곳은 전부 암호문입니다.</p>${flow}
<div class="ss-grid2"><div class="ss-card"><h3><span>02</span>킬스위치 — 대화방 하나만 끊기</h3>${killSteps}</div><div class="ss-card"><h3><span>03</span>키 구조 — 대화방마다 따로</h3>${keyTree}</div></div>
<div class="ss-grid2"><div class="ss-card"><h3><span>04</span>보관 서버로 옮기기</h3>${migration}</div><div class="ss-card"><h3><span>05</span>저장장치 수명주기</h3>${gauge}</div></div>
<h3 class="ss-h"><span>06</span>설계 원칙</h3><div class="ss-principles">${PRINCIPLES.map(([b, s], i) => `<div style="--d:${i}"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
<h3 class="ss-h"><span>07</span>기술 스택</h3><div class="ss-stack">${STACK.map(([g, c, xs], gi) => `<div style="--c:${c}"><h4>${g}</h4><ul>${xs.map((x, i) => `<li style="--d:${gi * 2 + i * 0.5}">${x}</li>`).join('')}</ul></div>`).join('')}</div>
<h3 class="ss-h"><span>08</span>개발 로드맵</h3><p class="ss-sub">지금은 설계를 마쳤고, NestJS 서버와 Android MVP부터 만듭니다. P0는 출시에 꼭 필요한 것입니다.</p><ol class="ss-road">${ROAD.map(([n, b, s, st]) => `<li class="${st || ''}"><code>Phase ${n}</code><b>${b}</b><span>${st === 'next' ? '다음 · ' : ''}${s}</span></li>`).join('')}</ol>
<h3 class="ss-h"><span>09</span>설계에서 정한 한계</h3><ul class="ss-limits">${LIMITS.map((x) => `<li>${x}</li>`).join('')}</ul>
</div></section>`;

// 블로그: posts/글주소.md (앞에 _ 붙은 파일은 초안·템플릿이라 건너뜀). 머리말 title·date·summary·tags
// ```rust src/main.rs 처럼 언어 뒤에 파일 이름을 적으면 창 제목이 됨
const codeBlock = (c, info) => { const [lang, ...name] = info.split(' '); return term(esc(name.join(' ') || lang || 'code'), `<pre>${hl(c, { rust: 'rust', go: 'go', py: 'py', python: 'py', toml: 'py', powershell: 'py' }[lang] || 'c')}</pre>`, 'post-code'); };
const POSTS = (fs.existsSync('posts') ? fs.readdirSync('posts') : []).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => {
  const { meta, body } = frontMatter(fs.readFileSync('posts/' + f, 'utf8'));
  const slug = f.slice(0, -3);
  assert.ok(meta.title && /^\d{4}-\d{2}-\d{2}$/.test(meta.date || ''), `posts/${f}: title·date(YYYY-MM-DD) 필요`);
  assert.ok(/^[a-z0-9-]+$/.test(slug), `posts/${f}: 파일 이름은 영문 소문자·숫자·- 만`);
  return { ...meta, slug, tags: (meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean), html: md(body, codeBlock) };
}).sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));

const stats = `<div class="stats"><div class="wrap"><a href="#tracks"><b>${TRACKS.length}<em>개</em></b><span>스킬</span></a><a href="#projects"><b>${PROJECTS.length}<em>개</em></b><span>공개 프로젝트</span></a><a href="#how"><b>1<em>개</em></b><span>진행 중 프로젝트</span></a><a href="news/#blog"><b>${POSTS.length}<em>편</em></b><span>개발 블로그</span></a></div></div>`;
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const what = `<section><div class="wrap">${head('WHAT I DO', '이런 걸 만들어요', '게임부터 웹 사이트, 데이터 자동화까지 직접 만들고 끝까지 올립니다')}<div class="cards">
  <div class="card"><span class="ico" aria-hidden="true">${svg('<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>')}</span><h3>게임 개발</h3><p>Unreal 5와 Unity로 캐릭터 모델링·애니메이션·전투·AI를 구현합니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>')}</span><h3>웹 사이트</h3><p>프레임워크 없이 수천 쪽짜리 사이트를 만들고 도메인까지 붙여 배포합니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<path d="M4 4h16v16H4z"/><path d="M4 9h16M9 9v11"/>')}</span><h3>보안 설계</h3><p>E2EE · 키 관리 · 데이터 폐기까지, 서버도 못 읽는 메신저를 설계하고 있습니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>')}</span><h3>공부 기록</h3><p>Rust·Go를 공부하며 막혔던 부분을 예제와 함께 블로그에 씁니다.</p></div>
</div></div></section>`;
const projects = `<section id="projects" class="white"><div class="wrap">${head('PROJECTS', '프로젝트', '공개 저장소에 있는 작업입니다. 사이트는 실제로 열어 볼 수 있어요')}<div class="cards">${PROJECTS.map(projCard).join('')}</div>
<h3 class="study-h">스터디 저장소</h3><div class="chips-list links">${STUDY.map(([r, n]) => `<a href="${repo(r)}" target="_blank" rel="noopener">${n} · ${r}</a>`).join('')}</div>
<h3 class="study-h">그 밖에 쓰는 도구</h3><div class="chips-list">${TOOLS.map((x) => `<span>${x}</span>`).join('')}</div></div></section>`;

// ───── 메인 ─────
// 네이버 서치어드바이저 기준: 제목 40자, 설명 80자 이내
const HOME_TITLE = `${NAME} | 게임·웹 개발 포트폴리오`;
const HOME_DESC = 'LeeYeJunZero 포트폴리오. Unreal·Unity 게임, 직접 배포한 웹 사이트, C·C++·C#·Java·Rust 프로젝트.';
assert.ok(HOME_TITLE.length <= 40 && HOME_DESC.length <= 80, `메인 제목 ${HOME_TITLE.length}자, 설명 ${HOME_DESC.length}자`);
page('', {
  TITLE: HOME_TITLE,
  DESC: HOME_DESC,
  KEYWORDS: ['LeeYeJunZero', '포트폴리오', '개발자 포트폴리오', '게임 개발', '웹 개발', ...TRACKS.map((t) => t.n)].join(','),
  MAIN: [hero('LeeYeJunZero<br><span>Portfolio</span>', '게임, 웹 사이트, 데이터 자동화까지 직접 만들고 배포해 온 것들을 모았습니다. 스킬을 누르면 그 스킬로 만든 프로젝트를 볼 수 있어요.'), stats, building,
    `<section id="tracks"><div class="wrap">${head('SKILLS', '스킬', '카드를 누르면 프로젝트, 다룬 것, 타임라인을 볼 수 있습니다')}<div class="code-grid">${TRACKS.map(codeCard).join('')}</div></div></section>`,
    projects, what,
    final()].join('\n')
});

// ───── 스킬 ─────
for (const t of TRACKS) {
  page(`${t.slug}/`, {
    TITLE: `${t.n} 프로젝트 · ${t.sub} | ${NAME}`,
    DESC: `${t.n}(${t.sub}). ${t.about.split('. ')[0]}.`,
    KEYWORDS: [t.n, t.sub, 'LeeYeJunZero', '포트폴리오'].join(','),
    MAIN: [hero(`${t.n}<br><span>${t.sub}</span>`, t.about, crumb([[NAME, './'], [t.n]])),
      sec('', `${t.n} 프로젝트`, '이 스킬로 만든 것', `<div class="grid3">${t.projects.map(([n, d, r], i) => `<article class="box level-card"><span class="k">PROJECT ${i + 1}</span><h3>${esc(n)}</h3><p>${esc(d)}</p>${r ? `<a href="${repo(r)}" target="_blank" rel="noopener">GitHub →</a>` : '<a href="news/#blog">블로그 →</a>'}</article>`).join('')}</div>`),
      sec('white', '이런 코드를 짜요', '예시 코드', `<div class="grid2">${term(t.file, `<pre>${hl(t.code, t.lang)}</pre>`)}<div class="box"><h3>다룬 것</h3><ul>${t.courses.map((c) => `<li>${c}</li>`).join('')}</ul></div></div>`),
      sec('', `${t.n} 타임라인`, '저장소 기록 기준', `<ol class="roadmap">${t.road.map(([w, b, d]) => `<li><code>${w}</code><b>${b}</b><span>${d}</span></li>`).join('')}</ol>`),
      sec('white', '다른 스킬', '', trackLinks(TRACKS.filter((x) => x !== t))), final()].join('\n')
  });
}

// ───── 뉴스 (data/news.json 에 한 줄씩 추가, 최신이 위) ─────
const NEWS = JSON.parse(fs.readFileSync('data/news.json', 'utf8')).sort((a, b) => b.date.localeCompare(a.date));
const newsItem = (n, i) => {
  const href = n.link, ext = /^https?:/.test(n.link || '');
  const id = (NEWS.length - i).toString(16).padStart(3, '0') + n.date.replace(/-/g, '').slice(2);
  return `<article class="news-item"><div class="news-meta"><code>commit ${id}</code><time datetime="${n.date}">${n.date.replace(/-/g, '.')}</time><span class="news-tag" data-tag="${esc(n.tag)}">${esc(n.tag)}</span></div><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p>${href ? `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>자세히 보기 →</a>` : ''}</article>`;
};
// IT 뉴스: fetch-news.mjs 가 모은 data/it-news.json (없으면 빈 목록)
const IT = fs.existsSync('data/it-news.json') ? JSON.parse(fs.readFileSync('data/it-news.json', 'utf8')) : { updated: '', items: [] };
const kst = (iso, opt) => (iso ? new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', ...opt }) : '');
// summarize.mjs 가 저장한 영어 요약·한국어 번역. 저장된 기사 + 아직 번역 전인 새 기사, 과학·기술이 아닌 글(it:false)은 숨김
const SUM = fs.existsSync('data/it-summaries.json') ? JSON.parse(fs.readFileSync('data/it-summaries.json', 'utf8')) : {};
const IT_ITEMS = [...Object.values(SUM).filter((x) => x.it), ...IT.items.filter((x) => !SUM[x.id]).map((x) => ({ source: x.source, date: x.date, orig: x.title }))].sort((a, b) => b.date.localeCompare(a.date));
const PER_OUTLET = 10;
// 매체별 색·이니셜 배지·소개 (로고는 상표라 쓰지 않음)
const OUTLET_STYLE = {
  'Quanta Magazine': ['#a78bfa', 'QM', '수학·물리·컴퓨터과학 난제'],
  'New Scientist': ['#f87171', 'NS', '과학·기술 새 발견'],
  'MIT Technology Review': ['#fb923c', 'TR', '기술 발전 심층 분석'],
  ScienceDaily: ['#38bdf8', 'SD', '컴퓨터·수학 연구 결과'],
  // 블로그 하위 탭
  Rust: ['#fb923c', 'RS', 'Rust 공부·개발 글'],
  Go: ['#38bdf8', 'GO', 'Go 공부·개발 글']
};
const oc = (o) => OUTLET_STYLE[o] || ['#4ade80', o.slice(0, 2).toUpperCase(), ''];
const rank = (o) => { const i = Object.keys(OUTLET_STYLE).indexOf(o); return i < 0 ? 99 : i; };
const OUTLETS = [...new Set(IT_ITEMS.map((x) => x.source))].sort((p, q) => rank(p) - rank(q)); // OUTLET_STYLE 순서(Quanta 먼저)
const badge = (o) => `<i class="ob" aria-hidden="true">${oc(o)[1]}</i>`;
const itCard = (x) => {
  const t = kst(x.date, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const lines = (a) => `<ul class="it-sum">${a.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  return `<article class="news-item it-card"><div class="news-meta"><code>${esc(x.source)}</code><time datetime="${x.date}">${t}</time>${x.ko ? `<span class="news-tag" data-tag="${esc(x.tag)}">${esc(x.tag)}</span><button type="button" class="tr-btn" data-tr>번역</button>` : ''}</div>
<div lang="en"><h3>${esc(x.orig)}</h3>${x.ko ? lines(x.en) : ''}</div>${x.ko ? `<div lang="ko" hidden><h3>${esc(x.title)}</h3>${lines(x.ko)}</div>` : ''}
<p class="it-credit">출처: ${esc(x.source)}${x.ko ? '' : ' · 번역 준비 중'}</p></article>`;
};
const outletBtn = (k, label, n) => `<button type="button" data-outlet-filter="${esc(k)}"${k === 'all' ? ' aria-selected="true"' : ` style="--oc:${oc(k)[0]}"`}>${k === 'all' ? '<i class="ob" aria-hidden="true">*</i>' : badge(k)}<span>${esc(label)}</span>${n != null ? `<em>${n}</em>` : ''}</button>`;
const itBody = IT_ITEMS.length
  ? `<div class="outlet-tabs">${outletBtn('all', '전체 매체')}${OUTLETS.map((o) => outletBtn(o, o, Math.min(PER_OUTLET, IT_ITEMS.filter((x) => x.source === o).length))).join('')}</div>
${OUTLETS.map((o) => { const list = IT_ITEMS.filter((x) => x.source === o).slice(0, PER_OUTLET); return `<div class="outlet" data-outlet="${esc(o)}" style="--oc:${oc(o)[0]}"><div class="outlet-h">${badge(o)}<div><b>${esc(o)}</b><small>${esc(oc(o)[2])}</small></div><em>${list.length}건</em></div><div class="news-list">${list.map(itCard).join('')}</div></div>`; }).join('')}
<p class="it-note">매체의 실제 기사를 AI가 짧게 요약·번역했습니다. 기사 원문의 저작권은 각 매체에 있습니다.</p>`
  : '<p class="out">뉴스를 불러오는 중입니다. 잠시 후 다시 확인해 주세요.</p>';

// 제목을 누르면 다른 페이지로 가지 않고 그 자리에서 글이 펼쳐짐
const postCard = (p) => `<details class="post-card"><summary><div class="news-meta"><time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time></div><h3>${esc(p.title)}</h3>${p.summary ? `<p>${esc(p.summary)}</p>` : ''}</summary><article class="post">${p.html}</article></details>`;
for (const p of POSTS) {
  page(`blog/${p.slug}/`, {
    TITLE: `${p.title} | ${NAME} 블로그`,
    DESC: p.summary || p.title,
    KEYWORDS: [...p.tags, '개발 블로그', NAME].map(esc).join(','),
    OG_TITLE: esc(p.title),
    JSONLD: orgLd([{ '@type': 'BlogPosting', headline: p.title, datePublished: p.date, description: p.summary || '', author: { '@type': 'Person', name: 'LeeYeJunZero' } }]),
    MAIN: [`<section class="doc post-head grid-bg"><div class="wrap">${crumb([[NAME, './'], ['뉴스', 'news/'], ['블로그']])}<h1>${esc(p.title)}</h1><div class="news-meta"><time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time>${p.tags.map((t) => `<span class="news-tag">#${esc(t)}</span>`).join('')}</div></div></section>`,
      `<section class="doc"><div class="wrap"><article class="post">${p.html}</article><p class="post-back"><a href="news/#blog">← 블로그 목록</a></p></div></section>`, final()].join('\n')
  });
}

// 블로그 하위 탭: 글 머리말 tags 에 Rust·Go 가 있으면 그 탭으로, 없으면 '기타'
const blogOf = (p) => ['Rust', 'Go'].find((b) => p.tags.some((t) => t.toLowerCase() === b.toLowerCase())) || '기타';
const BLOGS = ['Rust', 'Go', ...(POSTS.some((p) => blogOf(p) === '기타') ? ['기타'] : [])].map((b) => [b, POSTS.filter((p) => blogOf(p) === b)]);
const blogBody = `<div class="outlet-tabs">${outletBtn('all', '전체 글')}${BLOGS.map(([b, l]) => outletBtn(b, b, l.length)).join('')}</div>
${BLOGS.map(([b, l]) => `<div class="outlet" data-outlet="${b}" style="--oc:${oc(b)[0]}"><div class="outlet-h">${badge(b)}<div><b>${b}</b><small>${oc(b)[2]}</small></div><em>${l.length}건</em></div>${l.length ? `<div class="post-grid">${l.map(postCard).join('')}</div>` : '<p class="out">// 첫 글을 준비하고 있습니다.</p>'}</div>`).join('')}`;

const tabBtn = (k, label, n) => `<button type="button" role="tab" data-filter="${k}"${k === 'all' ? ' aria-selected="true"' : ''}>${label}${n != null ? ` <em>${n}</em>` : ''}</button>`;
page('news/', {
  TITLE: `과학·기술 뉴스 · 블로그 · 공지 | ${NAME}`,
  DESC: `수학 난제·과학 발견·기술 발전 뉴스 요약과 ${NAME} 블로그, 공지를 한곳에서. ${IT.items[0]?.title || NEWS[0].title}`,
  KEYWORDS: '과학 뉴스,기술 뉴스,수학 난제,AI 연구,IT 뉴스,개발 블로그,Rust,Go,LeeYeJunZero',
  MAIN: [hero('LeeYeJunZero<br><span>과학·기술 뉴스</span>', '수학 난제 해결, 과학 발견, 기술의 발전 소식을 매체별로 모아 쉬운 말로 요약합니다. 매일 갱신되고, 블로그 글과 공지도 함께 볼 수 있습니다.', crumb([[NAME, './'], ['뉴스']])),
    `<section class="doc"><div class="wrap"><div class="news-tabs" role="tablist" aria-label="뉴스 분류">${tabBtn('all', '전체')}${tabBtn('it', '과학·기술', OUTLETS.reduce((n, o) => n + Math.min(PER_OUTLET, IT_ITEMS.filter((x) => x.source === o).length), 0))}${tabBtn('blog', '블로그', POSTS.length)}${tabBtn('notice', '공지', NEWS.length)}</div>
<div class="news-group" data-group="it" id="it">${term('~/leeyejunzero — news --by-outlet', `<p class="prompt">leeyejunzero news --summarize${IT.updated ? ` <span class="out"># 업데이트 ${kst(IT.updated, { dateStyle: 'medium', timeStyle: 'short' })}</span>` : ''}</p>${itBody}`, 'news-term')}</div>
<div class="news-group" data-group="blog" id="blog">${term('~/leeyejunzero/blog — ls -t', `<p class="prompt">ls -t blog/</p>${blogBody}`, 'news-term')}</div>
<div class="news-group" data-group="notice" id="notice">${term('~/leeyejunzero — git log --news', `<p class="prompt">git log --news --oneline</p><div class="news-list">${NEWS.map(newsItem).join('')}</div>`, 'news-term')}</div>
</div></section>`,
    final()].join('\n')
});

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${encodeURI(p)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`built ${pages.length} pages`);
