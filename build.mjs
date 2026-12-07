// node build.mjs → template.html 틀로 메인·과목·지역·학교(전국 중·고) 페이지와 sitemap.xml 생성 (MuanTutor/build.mjs 와 같은 구조)
// 학교 데이터는 퍼스트티쳐(TestRepo/src/schools.json)에서 중·고만 추린 data/schools.json, 학교 설명은 school-guide.mjs (TestRepo 복사본)
import fs from 'node:fs';
import assert from 'node:assert';
import { describeSchool, studyGuide } from './school-guide.mjs';
import { md, frontMatter } from './md.mjs';

// 이름·도메인·전화는 여기만 바꾸고 다시 빌드
const NAME = '코드듀오', NAME_HTML = '코드<b>듀오</b>', SITE = 'https://codeduo.kr/';
const TEL = '010-2224-4713', TEL_RAW = TEL.replace(/\D/g, '');
const KAKAO = 'https://pf.kakao.com/_muWeX/chat'; // 카카오톡 채널 1:1 채팅
// shortcut: 상담 접수·텔레그램 알림은 퍼스트티쳐 Worker 를 같이 씀 → Worker ALLOWED_ORIGINS 에 새 도메인 추가해야 접수됨
const API = 'https://firstteacher-api.firstteacher-api.workers.dev';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ───── 코드 카드용 간단 구문 강조 ─────
const KW = {
  py: 'def|return|for|in|if|else|elif|while|import|as|from|print|True|False|None|and|or|not|class',
  c: 'int|void|return|for|if|else|while|char|bool|true|false|const|let|new|public|static|class|String|auto|include',
  rust: 'fn|let|mut|pub|struct|enum|impl|match|if|else|while|for|in|loop|return|use|mod|self|Self|move|async|await|const|static|type|as|ref|true|false|Some|None|Ok|Err',
  go: 'package|import|func|return|var|const|type|struct|interface|map|chan|go|defer|select|case|default|range|for|if|else|switch|break|continue|string|int|error|true|false|nil',
  block: '만약|라면|무한|반복하기|클릭했을'
};
function hl(code, lang) {
  const cm = lang === 'py' ? '#[^\\n]*' : '\\/\\/[^\\n]*';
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
assert.equal(hl('만약 <키> 라면', 'block'), '<span class="k">만약</span> &lt;키&gt; <span class="k">라면</span>');

// ───── 과목 (트랙). 고교 과목명은 2022 개정 교육과정 기준 ─────
const TRACKS = [
  { slug: 'scratch', c: '#f87171', n: '블록 코딩', sub: '스크래치·엔트리', lv: '초중', file: 'game.sb3', lang: 'block',
    about: '스크래치·엔트리로 순서·반복·조건을 직접 움직여 보며 익힙니다. 선생님과 같은 화면을 보며 작은 게임과 애니메이션을 끝까지 완성합니다.',
    code: '깃발을 클릭했을 때\n  점수 ▾ 을(를) 0 로 정하기\n  무한 반복하기\n    만약 <스페이스 키를 눌렀는가?> 라면\n      10 만큼 움직이기\n      점수 ▾ 을(를) 1 만큼 바꾸기',
    levels: [['초등 저학년', '마우스로 블록을 끌어 순서대로 움직이는 캐릭터를 만들며 코딩에 익숙해집니다.'], ['초등 고학년', '변수·조건·반복을 써서 점수가 있는 게임을 만들고, 학교 정보 수업을 대비합니다.'], ['중1', '블록으로 익힌 개념을 파이썬 문법으로 옮겨 텍스트 코딩으로 넘어갑니다.']],
    courses: ['순차·반복·조건', '변수와 리스트', '이벤트와 신호', '게임·애니메이션 프로젝트', '파이썬 넘어가기'],
    road: [['1~4주', '블록과 친해지기', '움직이기·반복으로 캐릭터 조종'], ['5~8주', '조건과 변수', '점수·생명이 있는 게임'], ['9~12주', '나만의 프로젝트', '기획부터 발표까지 한 작품 완성'], ['다음 단계', '파이썬 입문', '같은 게임을 텍스트 코드로']],
    faq: [['태블릿으로도 되나요?', '엔트리는 태블릿에서도 되지만, 이후 텍스트 코딩까지 생각하면 키보드가 있는 노트북·데스크톱을 권합니다.'], ['몇 살부터 가능한가요?', '한글을 읽고 마우스를 쓸 수 있으면 초등 1~2학년도 시작할 수 있습니다.']] },
  { slug: 'python', c: '#fb923c', n: '파이썬', sub: 'Python 기초~활용', lv: '초중고', file: 'average.py', lang: 'py',
    about: '가장 많이 쓰는 입문 언어인 파이썬을 1:1로 배웁니다. 문법을 외우는 대신, 작은 문제를 직접 코드로 풀며 생각을 코드로 옮기는 힘을 기릅니다.',
    code: '# 성적 평균 구하기\nscores = [88, 92, 75, 100]\navg = sum(scores) / len(scores)\nfor s in scores:\n    if s >= avg:\n        print(f"{s}점: 평균 이상")',
    levels: [['초등 고학년', '변수·입출력·조건문으로 계산기, 퀴즈 프로그램을 만듭니다.'], ['중등', '반복문·리스트·함수로 학교 정보 수업 내용을 앞서 익히고 작은 프로그램을 완성합니다.'], ['고등', '정보 내신과 수행평가, 파일·데이터 처리, 알고리즘 기초까지 이어갑니다.']],
    courses: ['변수·자료형·입출력', '조건문·반복문', '리스트·딕셔너리', '함수와 모듈', '파일·데이터 처리'],
    road: [['1~4주', '기본 문법', '변수·입출력·조건문'], ['5~8주', '반복과 자료구조', '반복문·리스트·딕셔너리'], ['9~12주', '함수로 나누기', '함수·모듈로 프로그램 구조 잡기'], ['13주~', '미니 프로젝트', '게임·자동화·데이터 처리 중 택1']],
    faq: [['코딩을 처음 해도 파이썬부터 할 수 있나요?', '중학생 이상이면 바로 시작해도 됩니다. 초등학생은 블록 코딩을 먼저 하거나 함께 진행합니다.'], ['설치가 어렵지 않나요?', '첫 수업에서 화면 공유로 함께 설치합니다. 설치 없이 브라우저에서 쓰는 환경으로 시작할 수도 있습니다.']] },
  { slug: 'c-language', c: '#facc15', n: 'C언어', sub: 'C · 포인터 · 구조체', lv: '중고', file: 'sum.c', lang: 'c',
    about: '컴퓨터가 실제로 어떻게 동작하는지 이해하는 C언어를 배웁니다. 메모리·포인터처럼 혼자 막히기 쉬운 부분을 그림과 디버거로 하나씩 보여줍니다.',
    code: '#include <stdio.h>\nint main(void) {\n    int n, sum = 0;\n    scanf("%d", &n);\n    for (int i = 1; i <= n; i++) sum += i;\n    printf("%d\\n", sum);\n    return 0;\n}',
    levels: [['중등', '자료형·조건·반복으로 기초 문법을 다지고 정보올림피아드 입문을 준비합니다.'], ['고등', '배열·함수·포인터·구조체로 정보 과목과 전공 기초를 준비합니다.'], ['대학·자격증', '전공 과제, 정보처리 자격증 C언어 문제를 대비합니다.']],
    courses: ['자료형·연산자', '조건문·반복문', '배열과 문자열', '함수·재귀', '포인터·구조체·동적 메모리'],
    road: [['1~4주', '기초 문법', '입출력·조건·반복'], ['5~8주', '배열과 함수', '문자열 처리·재귀'], ['9~12주', '포인터', '메모리 그림으로 이해하기'], ['13주~', '구조체와 응용', '파일 입출력·작은 프로젝트']],
    faq: [['파이썬을 먼저 해야 하나요?', '꼭 그렇진 않습니다. 목표가 정보올림피아드나 전공 준비라면 C언어로 바로 시작해도 됩니다.'], ['포인터가 너무 어려워요.', '메모리 주소를 그림으로 그리고 디버거로 값이 바뀌는 걸 직접 보면 대부분 풀립니다.']] },
  { slug: 'java', c: '#4ade80', n: '자바', sub: 'Java · 객체지향', lv: '고', file: 'Main.java', lang: 'c',
    about: '클래스와 객체로 프로그램을 설계하는 객체지향을 자바로 배웁니다. 작은 예제를 직접 설계하고 고치면서 구조를 잡는 법을 익힙니다.',
    code: 'public class Main {\n    public static void main(String[] args) {\n        Student s = new Student("민준", 2);\n        System.out.println(s.greet());\n    }\n}',
    levels: [['고1', '기본 문법과 클래스·객체 개념을 익힙니다.'], ['고2·고3', '상속·인터페이스·컬렉션으로 프로그램을 설계하고, 진로 탐구 프로젝트로 연결합니다.'], ['대학·취업', '전공 과제와 코딩 테스트, 자격증 자바 문제를 대비합니다.']],
    courses: ['기본 문법', '클래스와 객체', '상속·다형성', '인터페이스·예외 처리', '컬렉션·파일'],
    road: [['1~4주', '문법 익히기', '변수·조건·반복·배열'], ['5~8주', '객체지향', '클래스·생성자·캡슐화'], ['9~12주', '설계', '상속·인터페이스·예외'], ['13주~', '프로젝트', '도서 관리·게임 등 설계해 완성']],
    faq: [['자바와 파이썬 중 뭘 먼저 하나요?', '처음이면 파이썬이 부담이 적습니다. 학교·대학 과제가 자바라면 자바로 바로 시작합니다.'], ['코딩 테스트 준비도 되나요?', '자바로 자료구조·알고리즘 문제를 풀며 준비할 수 있습니다.']] },
  { slug: 'web', c: '#60a5fa', n: '웹 개발', sub: 'HTML·CSS·JS', lv: '중고', file: 'todo.js', lang: 'c',
    about: 'HTML·CSS·자바스크립트로 실제로 열어볼 수 있는 웹페이지를 만듭니다. 내가 만든 결과가 바로 화면에 보여서 동기 부여가 가장 잘 되는 과목입니다.',
    code: '// 버튼을 누르면 할 일 추가\nconst list = document.querySelector("#todo");\nbutton.addEventListener("click", () => {\n  const li = document.createElement("li");\n  li.textContent = input.value;\n  list.append(li);\n});',
    levels: [['중등', 'HTML·CSS로 자기소개 페이지를 만들고 웹의 구조를 이해합니다.'], ['고등', '자바스크립트로 동작하는 페이지를 만들고 포트폴리오·탐구 활동으로 연결합니다.'], ['심화', '데이터를 불러오는 웹앱을 만들고 인터넷에 직접 올려 봅니다.']],
    courses: ['HTML 구조', 'CSS 꾸미기·반응형', '자바스크립트 기초', 'DOM·이벤트', '배포하기'],
    road: [['1~4주', 'HTML·CSS', '자기소개 페이지'], ['5~8주', '자바스크립트', '계산기·할 일 목록'], ['9~12주', '데이터 다루기', 'API로 날씨·정보 불러오기'], ['13주~', '배포', '내 사이트를 인터넷에 공개']],
    faq: [['어떤 프로그램이 필요하나요?', '무료 코드 편집기와 웹 브라우저만 있으면 됩니다. 첫 수업에서 함께 설치합니다.'], ['만든 사이트를 포트폴리오로 쓸 수 있나요?', '네. 직접 배포한 사이트 주소를 탐구 보고서나 포트폴리오에 넣을 수 있습니다.']] },
  { slug: 'algorithm', c: '#818cf8', n: '알고리즘', sub: '정보올림피아드·코딩테스트', lv: '중고', file: 'dfs.cpp', lang: 'c',
    about: '정보올림피아드·코딩 테스트를 목표로 문제 해결력을 기릅니다. 학생이 짠 풀이를 같이 보며 왜 틀렸는지, 더 빠른 방법은 뭔지 그 자리에서 짚어줍니다.',
    code: '// 그래프 깊이 우선 탐색\nvoid dfs(int v) {\n    visited[v] = true;\n    cout << v << \' \';\n    for (int nx : graph[v])\n        if (!visited[nx]) dfs(nx);\n}',
    levels: [['입문', '구현·정렬·완전탐색으로 문제를 코드로 옮기는 연습을 합니다.'], ['중급', '그래프 탐색·DP·이분 탐색 등 자주 나오는 유형을 익힙니다.'], ['대회·테스트', '정보올림피아드 기출과 기업 코딩 테스트 유형을 시간 재고 풉니다.']],
    courses: ['구현·시뮬레이션', '정렬·이분 탐색', '그래프 탐색(DFS·BFS)', '동적 계획법', '그리디·자료구조'],
    road: [['1~4주', '구현', '문제를 그대로 코드로'], ['5~8주', '탐색', '완전탐색·DFS·BFS'], ['9~12주', 'DP·그리디', '점화식 세우기'], ['13주~', '실전', '기출 시간 재고 풀기·오답 정리']],
    faq: [['어떤 언어로 하나요?', 'C++이 대회에서 가장 많이 쓰이고, 파이썬으로도 가능합니다. 학생 목표에 맞춰 정합니다.'], ['온라인 저지 문제를 같이 풀 수 있나요?', '학생이 푼 코드를 화면 공유로 띄워 함께 보며 틀린 이유와 더 나은 풀이를 찾습니다.']] },
  { slug: 'info', c: '#c084fc', n: '정보 내신', sub: '정보 과목·수행평가', lv: '중고', file: 'search.py', lang: 'py',
    about: '중·고등학교 정보 과목의 지필 시험과 프로그래밍 수행평가를 학교 진도에 맞춰 대비합니다. 학사일정으로 시험 기간을 확인해 미리 준비합니다.',
    code: '# 정보 수행평가: 리스트에서 값 찾기\ndef find(nums, target):\n    for i, x in enumerate(nums):\n        if x == target:\n            return i\n    return -1',
    levels: [['중등', '정보 교과의 자료와 정보·알고리즘·프로그래밍 단원 시험과 수행평가를 준비합니다.'], ['고1·고2', '고교 정보(일반선택) 내신과 파이썬 수행평가를 대비합니다.'], ['진로선택', '인공지능 기초·데이터 과학 과목 내신과 탐구 과제를 함께 준비합니다.']],
    courses: ['정보 (고교 일반선택)', '인공지능 기초 (진로선택)', '데이터 과학 (진로선택)', '중학교 정보', '프로그래밍 수행평가'],
    road: [['시험 6주 전', '범위 확인', '학교 교과서·프린트 범위 정리'], ['4주 전', '개념 정리', '자료·알고리즘·네트워크 개념'], ['2주 전', '프로그래밍', '수행평가 과제·코드 설명 연습'], ['1주 전', '기출·서술형', '예상 문제 풀이와 오답 정리']],
    faq: [['학교마다 정보 시험이 다른데요?', '학교 교과서와 수업 프린트, 수행평가 안내문을 기준으로 수업합니다. 학교 페이지에서 학사일정을 확인할 수 있습니다.'], ['정보 시간이 늘었나요?', '2022 개정 교육과정으로 초등 정보 교육은 34시간, 중학교 정보 수업은 68시간으로 늘었습니다.']] },
  { slug: 'ai-data', c: '#f1f5f9', n: 'AI·데이터', sub: '데이터 분석·머신러닝', lv: '고', file: 'weather.py', lang: 'py',
    about: '파이썬으로 실제 데이터를 불러와 분석하고 그래프로 보여주는 법, 간단한 머신러닝 모델을 만들어 보는 법을 배웁니다. 탐구 보고서 주제로도 이어집니다.',
    code: 'import pandas as pd\ndf = pd.read_csv("weather.csv")\nhot = df[df["temp"] >= 30]\nprint(hot.groupby("month").size())',
    levels: [['고1', '파이썬 기초와 표 데이터 다루기, 그래프 그리기를 익힙니다.'], ['고2·고3', '공공데이터로 탐구 주제를 정해 분석하고 보고서로 정리합니다.'], ['심화', '분류·회귀 같은 기본 머신러닝 모델을 직접 학습시켜 봅니다.']],
    courses: ['pandas 데이터 처리', '시각화', '공공데이터 탐구', '머신러닝 기초', '인공지능 기초·데이터 과학 내신'],
    road: [['1~4주', '데이터 불러오기', 'CSV·표 다루기'], ['5~8주', '시각화', '그래프로 패턴 찾기'], ['9~12주', '탐구 주제', '공공데이터로 질문하고 답하기'], ['13주~', '모델 만들기', '간단한 예측 모델과 보고서']],
    faq: [['수학을 잘해야 하나요?', '처음에는 평균·비율 정도면 충분합니다. 필요한 수학은 수업에서 함께 짚습니다.'], ['탐구 보고서에 쓸 수 있나요?', '데이터 선택부터 분석, 결론 정리까지 학생이 직접 하도록 돕습니다. 대신 써 주지는 않습니다.']] },
  { slug: 'adult-portfolio', c: '#f472b6', n: '성인·포트폴리오', sub: '취업·이직·개인 프로젝트', lv: '성인', file: 'deploy.sh', lang: 'py',
    about: '대학생·직장인·취업 준비생을 위한 1:1 수업입니다. 목표에 맞는 언어를 골라 처음부터 배우거나, 이력서에 넣을 포트폴리오 프로젝트를 기획부터 배포까지 직접 완성합니다.',
    code: '# 포트폴리오 프로젝트 올리기\ngit init my-portfolio\ngit add .\ngit commit -m "첫 기능 완성"\ngit push origin main\n# 깃허브 주소를 이력서에 넣기',
    levels: [['코딩 입문', '비전공자도 파이썬·웹 기초부터 차근차근 시작해 업무 자동화나 작은 프로그램을 만듭니다.'], ['포트폴리오', '취업·이직용 프로젝트를 기획하고 구현해 깃허브와 배포 주소까지 정리합니다.'], ['대학생', '전공 과제, 졸업 작품, 코딩 테스트와 기술 면접 기초를 준비합니다.']],
    courses: ['목표에 맞는 언어 고르기', 'Git·GitHub 사용법', '프로젝트 기획·구현', '배포·README 정리', '코딩 테스트·기술 면접 기초'],
    road: [['1~4주', '기초 다지기', '목표 언어 문법과 개발 환경'], ['5~8주', '프로젝트 기획', '주제·기능 정하고 설계하기'], ['9~12주', '구현', '선생님과 코드 리뷰하며 기능 완성'], ['13주~', '배포·정리', '배포, README, 이력서용 설명 정리']],
    faq: [['직장인도 수업 시간을 맞출 수 있나요?', '상담 때 가능한 요일과 시간을 알려 주시면 그 시간에 맞는 선생님을 찾아 드립니다.'], ['포트폴리오를 대신 만들어 주나요?', '아니요. 학생이 직접 만들고, 선생님은 설계와 코드 리뷰, 막힌 부분 해결을 돕습니다. 그래야 면접에서 직접 설명할 수 있습니다.']] }
];
// 색 변수: --c 강조(글자·테두리), --fill 버튼 바탕, --on 버튼 글자, --tile 과목 버튼 바탕 (검은 과목은 바탕만 검정, 강조는 밝은 회색)
const vars = (t) => `--c:${t.c};--fill:${t.fill || t.c};--on:${t.on || "#0b1222"}${t.tile ? ";--tile:" + t.tile : ""}`;
const levelOk = (t, lv) => t.lv.includes(lv);

// ───── 학교 (전국 중·고, 개교 예정은 NEIS 코드가 없어 제외) ─────
const SCHOOLS = JSON.parse(fs.readFileSync('data/schools.json', 'utf8')).filter((x) => /^\d+$/.test(x[4])).map((x) => {
  const s = describeSchool(x);
  return { ...s, short: s.name.replace(/고등학교$/, '고').replace(/중학교$/, '중'), lv: s.kind[0] };
});
assert.ok(SCHOOLS.length > 5000, '학교 수');
assert.equal(new Set(SCHOOLS.map((s) => s.code)).size, SCHOOLS.length, '학교코드 중복');
const SIDO = [...new Set(SCHOOLS.map((s) => s.region))].sort((a, b) => a.localeCompare(b, 'ko'));
const citiesOf = (r) => [...new Set(SCHOOLS.filter((s) => s.region === r).map((s) => s.city))].sort((a, b) => a.localeCompare(b, 'ko'));
const KIND_ORDER = ['고등학교', '중학교'];
const count = (list) => `중 ${list.filter((s) => s.lv === '중').length} · 고 ${list.filter((s) => s.lv === '고').length}`;

// ───── 공통 조각 ─────
const tpl = fs.readFileSync('template.html', 'utf8');
// CSS·JS 주소에 내용 해시를 붙여 바뀌면 브라우저가 새로 받게 함 (Pages 캐시 10분)
const V = (await import('node:crypto')).createHash('md5').update(['style.css', 'app.js', 'school.js'].map((f) => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 8);
const CFG = JSON.stringify({ api: API, tracks: TRACKS.map((t) => [t.n, t.sub, vars(t)]), tag: NAME, tel: TEL }).replace(/</g, '\\u003c');
const areaOptions = [...SIDO, '해외'].map((a) => `<option>${esc(a)}</option>`).join('');
const pages = [];
const foot = `<div class="cols"><div><a class="logo" href="./"><span class="mark" aria-hidden="true">&gt;_</span><span>${NAME_HTML}</span></a><a class="tel" href="tel:${TEL_RAW}">${TEL}</a><a href="${KAKAO}" target="_blank" rel="noopener" data-kakao>카카오톡 채널 상담 →</a><p style="margin:0">녹화 강의가 아닌 1:1 실시간 화상 코딩 과외 · 상담 접수 후 순차 연락</p></div>
<div><h4>// 과목</h4><ul>${TRACKS.map((t) => `<li><a href="${t.slug}/">${t.n} 과외</a></li>`).join('')}</ul></div>
<div><h4>// 지역별 학교</h4><ul>${SIDO.map((r) => `<li><a href="region/${r}/">${esc(r)}</a></li>`).join('')}</ul></div></div>
<p class="copy">© ${new Date().getFullYear()} ${NAME} · 학교 정보 출처: 교육부 나이스(NEIS) 교육정보 개방 포털 · 각 학교와 제휴 관계가 없습니다</p>`;
const orgLd = (extra = []) => JSON.stringify({ '@context': 'https://schema.org', '@graph': [{
  '@type': 'EducationalOrganization', name: NAME, url: SITE, telephone: '+82-' + TEL.slice(1),
  description: '1:1 실시간 화상 코딩 과외. 블록 코딩·파이썬·C언어·자바·웹·알고리즘·정보 내신·AI 데이터. 30분 무료수업.',
  areaServed: 'KR', knowsAbout: TRACKS.map((t) => t.n)
}, ...extra] }).replace(/</g, '\\u003c');
const faqLd = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
function page(path, v) {
  const depth = path.split('/').filter(Boolean).length;
  const all = { BASE: depth ? `<base href="${'../'.repeat(depth)}">\n` : '', PRESET: '', SCHOOL: '', EXTRA: '', AREA_OPTIONS: areaOptions, FOOT: foot,
    URL: SITE + encodeURI(path), JSONLD: orgLd(), V, NAME, NAME_HTML, TEL, TEL_RAW, KAKAO, CFG, ...v };
  all.OG_TITLE ??= all.TITLE.split(' | ')[0];
  const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => { assert.ok(k in all, `빠진 값: ${k} (${path})`); return all[k]; });
  if (path) fs.mkdirSync(path, { recursive: true });
  fs.writeFileSync(path + 'index.html', html);
  pages.push(path);
}

const term = (title, body, cls = '') => `<div class="term ${cls}"><div class="term-bar"><i></i><i></i><i></i><span>${title}</span></div><div class="term-body">${body}</div></div>`;
const picker = `<div class="picker">${term('~/codeduo — match', `<p class="prompt">codeduo match --track <span class="cursor"></span></p><h2>어떤 수업이 필요하세요?</h2><p>과목만 고르시면 맞는 선생님을 찾아 연락드립니다</p><div class="subjects" data-tiles></div>`)}</div>`;
const hero = (h1, desc, top = '<span class="tag">LIVE · 1:1 화상 코딩 과외</span>') => `<section class="hero" aria-labelledby="heroTitle"><div class="wrap">
  <div>
    ${top}
    <h1 id="heroTitle">${h1}</h1>
    <p class="desc">${desc}</p>
    <ul class="facts"><li>녹화 강의 X — 선생님과 실시간 1:1</li><li>화면 공유 + 공동 코드 에디터로 같이 코딩</li><li>30분 무료수업 · 상담·매칭 무료</li></ul>
    <div class="hero-cta"><button class="btn btn-pri" type="button" data-open>30분 무료수업 신청</button><a class="btn btn-ghost" href="tel:${TEL_RAW}">${TEL}</a></div>
  </div>
  ${picker}
</div></section>`;
const crumb = (items) => `<nav class="crumbs" aria-label="현재 위치">${items.map(([t, h]) => (h ? `<a href="${h}">${esc(t)}</a>` : esc(t))).join(' / ')}</nav>`;
const sec = (cls, h2, lead, body, id = '') => `<section class="doc ${cls}"${id ? ` id="${id}"` : ''}><div class="wrap"><h2>${h2}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${body}</div></section>`;
const head = (eyebrow, h2, p) => `<div class="sec-head"><span class="eyebrow">${eyebrow}</span><h2>${h2}</h2><p>${p}</p></div>`;
const final = (t = '30분 무료수업 받아보세요') => `<section class="final"><div class="wrap"><div class="grid-bg"><h2>${t}</h2><p>과목과 연락처만 남기면 바로 연락드립니다</p><button class="btn btn-pri" type="button" data-open>무료 상담 신청</button> <a class="btn btn-ghost" href="tel:${TEL_RAW}">${TEL}</a></div></div></section>`;
const faqHtml = (faq) => `<div class="faq" style="max-width:none">${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
// 과목 카드 아래 '실행 결과' 애니메이션. --d 는 등장 순번(코드 줄 다음 번호부터), 9초 반복
const D = (d, cls = '') => `class="${cls}" style="--d:${d}"`;
const bars = (rows, labelOf) => `<div class="bars">${rows.map(([v, h, up, sub], i) => `<div class="bx grow${up ? ' up' : ''}" style="--d:${7 + i};--h:${h}%"><b>${labelOf(v)}</b>${sub ? `<s>${sub}</s>` : ''}</div>`).join('')}`;
const DEMOS = {
  scratch: `<div class="stage"><div class="sprite"><i></i><i></i></div></div><div class="o">점수 ${[8, 10.5, 13].map((d) => `<span ${D(d, 'bp hi')}>★</span>`).join('')}</div>`,
  python: `${bars([[88, 70], [92, 80, 1], [75, 38], [100, 100, 1]], (v) => v)}<i class="avg" style="--h:72%"><em>평균 88.75</em></i></div><div ${D(12, 'o ln')}>92점: 평균 이상</div><div ${D(13, 'o ln')}>100점: 평균 이상</div>`,
  'c-language': `<div class="o">$ ./sum <span class="hi">10</span></div><div class="cells">${Array.from({ length: 10 }, (_, i) => `<span ${D(8 + i * 0.5, 'bp')}>${i + 1}</span>`).join('')}</div><div ${D(14, 'o ln')}>sum = <b class="hi">55</b></div>`,
  java: `<div class="uml"><div ${D(6, 'cls bp')}><b>Student</b><span>- name: String</span><span>- grade: int</span><span>+ greet(): String</span></div><span ${D(7, 'arrow bp')}>new →</span><div ${D(8, 'cls obj bp')}><b>s : Student</b><span>name = "민준"</span><span>grade = 2</span></div></div><div ${D(10, 'o ln')}>&gt; 안녕하세요, 2학년 민준입니다</div>`,
  web: `<div class="browser mini"><div class="b-bar"><i></i><i></i><i></i><span>todo.html</span></div><div class="todo"><div class="t-in"><span>독서</span><b>추가</b></div><ul>${['수학 숙제', '코딩 과제', '독서'].map((x, i) => `<li ${D(8 + i * 1.5, 'bp')}>☐ ${x}</li>`).join('')}</ul></div></div>`,
  algorithm: `<svg class="graph" viewBox="0 0 260 104" aria-hidden="true">${[[1, 2], [1, 3], [2, 4], [3, 5]].map(([a, b]) => { const P = { 1: [130, 16], 2: [75, 52], 3: [185, 52], 4: [45, 88], 5: [215, 88] }; return `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}"/>`; }).join('')}${[[1, 130, 16, 8], [2, 75, 52, 9], [4, 45, 88, 10], [3, 185, 52, 11], [5, 215, 88, 12]].map(([n, x, y, d]) => `<circle class="gn" style="--d:${d}" cx="${x}" cy="${y}" r="12"/><text class="gt" style="--d:${d}" x="${x}" y="${y + 4}" text-anchor="middle">${n}</text>`).join('')}</svg><div ${D(13, 'o ln')}>방문: 1 → 2 → 4 → 3 → 5</div>`,
  info: `<div class="arr">${[5, 3, 8, 1, 9].map((v, i) => `<span>${v}${i <= 2 ? `<em ${D(8 + i * 1.2, i === 2 ? 'bp ok' : 'bp')}>${i === 2 ? '✓' : '✗'}</em>` : ''}<small>${i}</small></span>`).join('')}</div><div ${D(12, 'o ln')}>find(nums, 8) → <b class="hi">2</b></div>`,
  'ai-data': `${bars([[2, 17, 0, '6월'], [9, 75, 0, '7월'], [12, 100, 1, '8월'], [3, 25, 0, '9월']], (v) => v + '일')}</div><div ${D(11, 'o ln')}>▲ 30℃ 이상인 날이 가장 많은 달: <b class="hi">8월</b></div>`
};
assert.ok(TRACKS.every((t) => t.slug === 'adult-portfolio' || DEMOS[t.slug]), '과목 결과 애니메이션 누락');
const codeLines = (t) => t.code.split('\n').map((l, i) => `<span class="ln" style="--d:${i}">${hl(l, t.lang)}</span>`).join('');
const codeCard = (t) => t.slug === "adult-portfolio" ? buildCard(t) : `<a class="term code-card" style="${vars(t)}" href="${t.slug}/"><div class="term-bar"><i></i><i></i><i></i><span>${t.file}</span></div><div class="term-body"><pre>${codeLines(t)}</pre></div><div class="demo" aria-hidden="true">${DEMOS[t.slug]}</div><div class="code-foot"><span><b>${t.n} 과외</b> <small>${t.sub}</small></span></div></a>`;
const buildCard = (t) => {
  const cmd = t.code.split('\n').map((l, i) => `<span class="ln" style="--d:${i}">${hl(l, t.lang)}</span>`).join('');
  const out = '<span class="ln ok" style="--d:6">✓ build 완료 · 12 files</span><span class="ln ok" style="--d:7">✓ 배포 완료 → https://minji-portfolio.dev</span>';
  const site = `<div class="browser" aria-hidden="true"><div class="b-bar"><i></i><i></i><i></i><span>minji-portfolio.dev</span></div><div class="b-page">
<div class="b-nav bp" style="--d:1"><b></b><span></span><span></span><span></span></div>
<div class="b-hero bp" style="--d:2"><em></em><div><b>안녕하세요, 개발자 김민지입니다</b><span></span><span class="short"></span></div></div>
<div class="b-cards">${['날씨 앱', '할 일 관리', '쇼핑몰 클론'].map((x, i) => `<div class="bp" style="--d:${3 + i}"><i style="--k:${['#60a5fa', '#4ade80', '#f472b6'][i]}"></i><b>${x}</b><span></span></div>`).join('')}</div>
<div class="b-live bp" style="--d:7">● LIVE · 배포 완료</div></div></div>`;
  return `<a class="term code-card wide" style="${vars(t)}" href="${t.slug}/"><div class="term-bar"><i></i><i></i><i></i><span>${t.file} — 포트폴리오를 직접 만들고 배포하기</span></div><div class="wide-body"><div class="term-body"><pre>${cmd}${out}</pre></div>${site}</div><div class="code-foot"><span><b>${t.n} 과외</b> <small>${t.sub}</small></span></div></a>`;
};
const trackLinks = (list, pre = '') => `<div class="chips-list links">${list.map((t) => `<a href="${t.slug}/">${pre}${t.n} 과외</a>`).join('')}</div>`;
const schoolLinks = (list) => KIND_ORDER.map((k) => list.filter((s) => s.kind === k)).filter((g) => g.length).map((g) =>
  `<div class="group"><h3>${g[0].kind} (${g.length})</h3><div class="chips-list links">${g.map((s) => `<a href="school/${s.code}/">${esc(s.short)}</a>`).join('')}</div></div>`).join('');
const sidoCards = `<div class="areas-grid">${SIDO.map((r) => `<a class="area-card" href="region/${r}/"><h3>${esc(r)}</h3><p>${count(SCHOOLS.filter((s) => s.region === r))}</p></a>`).join('')}</div>`;

// 1:1 실시간 수업 연결도 — 학생 ⇄ 세션(화상·화면공유·공동 에디터) ⇄ 선생님, 아래로 수업 기록
const CH = [['video', '화상·음성', '#38bdf8', 160], ['screen', '화면 공유 판서', '#4ade80', 205], ['code', '공동 코드 에디터', '#a78bfa', 250]];
const node = (x, who, label, code, extra = '') => `<g transform="translate(${x} 110)"><rect width="230" height="170" rx="14" fill="#0b1222" stroke="#2a3a60"/><text x="16" y="28" fill="#7383a8" font-size="12">${who}</text>
<rect x="16" y="40" width="198" height="96" rx="6" fill="#070b16" stroke="#1e2a46"/>${code}<text x="16" y="158" fill="#e6ebf7" font-size="14" font-weight="700">${label}</text>${extra}</g>`;
// 코드 줄이 한 줄씩 타이핑되고 사이클 끝에 지워짐 (모두 같은 dur 안에서 keyTimes 로 순서를 줘서 어긋나지 않음)
const lines = (rows, dur) => rows.map(([y, w, c], i) => {
  const s = (i * 0.13).toFixed(2), e = (i * 0.13 + 0.1).toFixed(2);
  return `<rect x="${28 + (i % 3 === 2 ? 14 : 0)}" y="${y}" width="${w}" height="6" rx="3" fill="${c}" opacity=".85"><animate attributeName="width" values="0;0;${w};${w};0" keyTimes="0;${s};${e};.92;1" dur="${dur}s" repeatCount="indefinite"/></rect>`;
}).join('');
const blink = (cx, cy, c, label) => `<circle cx="${cx}" cy="${cy}" r="4" fill="${c}"><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite"/></circle><text x="${cx + 9}" y="${cy + 4}" fill="${c}" font-size="10">${label}</text>`;
// 학생: 카메라 켜짐 + 입력 중 점 세 개
const studentExtra = blink(166, 24, '#4ade80', 'CAM') + [0, 1, 2].map((i) => `<circle cx="${190 + i * 10}" cy="154" r="3" fill="#a3b0cf"><animate attributeName="opacity" values=".2;1;.2" dur="1.2s" begin="${i * 0.2}s" repeatCount="indefinite"/></circle>`).join('');
// 선생님: 마이크 + 음성 파형 + 줄을 짚는 빨간 포인터
const tutorExtra = blink(166, 24, '#f87171', 'MIC') + [[6, 14], [10, 4], [4, 12], [12, 6]].map(([a, b], i) => `<rect x="${182 + i * 7}" width="4" rx="2" fill="#38bdf8"><animate attributeName="height" values="${a};${b};${a}" dur="${0.6 + i * 0.15}s" repeatCount="indefinite"/><animate attributeName="y" values="${160 - a};${160 - b};${160 - a}" dur="${0.6 + i * 0.15}s" repeatCount="indefinite"/></rect>`).join('')
  + `<circle r="9" fill="#f87171" opacity=".2"><animateMotion dur="6s" repeatCount="indefinite" path="M40 58 L150 58 L60 72 L140 86 L80 100 L120 114 L40 58"/></circle><circle r="4" fill="#f87171"><animateMotion dur="6s" repeatCount="indefinite" path="M40 58 L150 58 L60 72 L140 86 L80 100 L120 114 L40 58"/></circle>`;
// LOG: REC 깜빡임 + 기록 문구가 진행 막대와 함께 3초씩 돌아감
const LOGS = ['✓ 수업 녹화본 저장됨 · 다시보기 가능', '✓ 오답(에러)노트 +1 · for문 범위 오류', '✓ Q&amp;A 답변 완료 · 질문 3건'];
const logBox = `<g transform="translate(300 348)"><rect width="360" height="56" rx="12" fill="#0b1222" stroke="#fbbf24" stroke-opacity=".6"/>${blink(20, 20, '#f87171', 'REC')}<text x="180" y="24" fill="#fbbf24" font-size="12" text-anchor="middle">LOG</text>
${LOGS.map((t, i) => { const a = (i / 3).toFixed(3), b = (i / 3 + 0.03).toFixed(3), c = ((i + 1) / 3 - 0.03).toFixed(3), d = ((i + 1) / 3).toFixed(3); return `<text x="180" y="43" fill="#e6ebf7" font-size="13" text-anchor="middle" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;${a};${b};${c};${d};1" dur="9s" repeatCount="indefinite"/>${t}</text>`; }).join('')}
<rect x="16" y="50" height="2" rx="1" fill="#fbbf24" opacity=".7"><animate attributeName="width" values="0;328" dur="3s" repeatCount="indefinite"/></rect></g>`;
const packet = (id, c, dur, rev, begin) => `<circle r="5" fill="${c}"><animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"${rev ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}><mpath href="#${id}"/></animateMotion></circle>`;
const diagram = `<div class="diagram"><svg viewBox="0 0 960 420" role="img" aria-labelledby="dgT dgD"><title id="dgT">1:1 실시간 화상 코딩 수업 연결도</title><desc id="dgD">학생과 선생님이 화상, 화면 공유, 공동 코드 에디터 세 채널로 실시간 연결되고, 수업 녹화본과 오답노트가 남습니다.</desc>
${CH.map(([id, , c, y]) => `<path id="ch-${id}" d="M260 ${y} H700" stroke="${c}" stroke-width="2" fill="none" class="dash"/>`).join('')}
${packet('ch-video', '#38bdf8', 2.6, false, 0)}${packet('ch-video', '#38bdf8', 2.6, true, 1.3)}${packet('ch-screen', '#4ade80', 2.2, true, .4)}${packet('ch-code', '#a78bfa', 2.8, false, .2)}${packet('ch-code', '#a78bfa', 2.8, true, 1.6)}
${node(30, 'STUDENT@home', '학생 · 집에서 노트북', lines([[54, 80, '#f472b6'], [68, 120, '#38bdf8'], [82, 96, '#fbbf24'], [96, 60, '#f472b6'], [110, 130, '#a3b0cf']], 6), studentExtra)}
${node(700, 'TUTOR@live', '선생님 · 실시간 설명', lines([[54, 110, '#4ade80'], [68, 70, '#38bdf8'], [82, 120, '#fbbf24'], [96, 90, '#a78bfa'], [110, 50, '#4ade80']], 7), tutorExtra)}
<g transform="translate(370 90)"><rect width="220" height="210" rx="16" fill="#0f172a" stroke="#4ade80" stroke-opacity=".5"/>
<circle cx="24" cy="30" r="5" fill="#4ade80"><animate attributeName="r" values="5;8;5" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.4;1" dur="1.6s" repeatCount="indefinite"/></circle>
<text x="38" y="35" fill="#4ade80" font-size="13" font-weight="700">LIVE SESSION</text>
${CH.map(([id, label, c, y]) => `<g transform="translate(14 ${y - 90 - 16})"><rect width="192" height="32" rx="8" fill="#070b16" stroke="${c}" stroke-opacity=".6"/><text x="12" y="21" fill="${c}" font-size="12">${id}</text><text x="70" y="21" fill="#e6ebf7" font-size="12">${label}</text></g>`).join('')}
</g>
<path d="M480 300 V346" stroke="#fbbf24" stroke-width="2" class="dash"/>
${logBox}
</svg></div><ul class="dg-legend">${CH.map(([id, label, c]) => `<li style="--c:${c}"><b>${id}</b> ${label}</li>`).join('')}<li style="--c:#fbbf24"><b>log</b> 수업 후 기록 공유</li></ul>`;

const stats = `<div class="stats"><div class="wrap"><a href="#how"><b>1<em>:</em>1</b><span>실시간 화상 수업</span></a><a href="#tracks"><b>${TRACKS.length}<em>개</em></b><span>코딩 과목</span></a><a href="schools/"><b>${SCHOOLS.length.toLocaleString()}<em>곳</em></b><span>전국 중·고 학사일정</span></a><button type="button" data-open><b>30<em>분</em></b><span>무료 체험 수업</span></button></div></div>`;
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const why = `<section><div class="wrap">${head('WHY LIVE', '왜 인강이 아니라 1:1 실시간인가요?', '코딩은 듣는 게 아니라 짜면서 막히고, 막힌 곳을 바로 풀어야 늡니다')}<div class="cards">
  <div class="card"><span class="ico" aria-hidden="true">${svg('<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-3v10l-6-3"/>')}</span><h3>실시간 1:1 소통</h3><p>녹화 영상이 아니라 선생님과 얼굴 보고 묻고 답하며 진행합니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>')}</span><h3>같은 코드를 같이</h3><p>화면 공유와 공동 코드 에디터로 선생님과 한 화면에서 함께 짭니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>')}</span><h3>에러는 그 자리에서</h3><p>막힌 줄을 바로 같이 보고, 혼자 디버깅하는 순서까지 익힙니다.</p></div>
  <div class="card"><span class="ico" aria-hidden="true">${svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>')}</span><h3>수업 기록 공유</h3><p>수업 녹화본과 오답(에러)노트를 남겨 학부모님도 확인할 수 있습니다.</p></div>
</div></div></section>`;
const steps = `<section class="white"><div class="wrap">${head('PROCESS', '상담부터 첫 수업까지', '신청만 하시면 나머지는 저희가 진행합니다')}<ol class="steps">
  <li><b>상담 신청</b><span>과목과 연락처만 남겨주세요</span></li><li><b>30분 무료수업</b><span>코딩 경험·수준을 같이 확인해요</span></li>
  <li><b>선생님 매칭</b><span>목표에 맞는 선생님을 추천해요</span></li><li><b>화상 수업 시작</b><span>노트북 + 웹캠·마이크면 OK</span></li>
</ol></div></section>`;
const LESSON = `<ol class="steps"><li><b>코드 리뷰</b><span>지난 과제 코드를 화면에 띄워 같이 봅니다</span></li><li><b>개념 설명</b><span>화면 공유 판서로 그림 그려 설명합니다</span></li><li><b>같이 코딩</b><span>공동 에디터에서 학생이 직접 짜고 선생님이 바로 짚어요</span></li><li><b>과제·기록</b><span>과제와 오답노트, 녹화본을 남깁니다</span></li></ol>`;
const MAIN_FAQ = [
  ['인강(녹화 강의)과 뭐가 다른가요?', '녹화된 영상을 보는 게 아니라 선생님과 1:1로 실시간 화상 수업을 합니다. 학생이 짠 코드를 화면 공유로 바로 보고, 막힌 곳은 그 자리에서 같이 고칩니다. 수업이 끝나면 녹화본과 오답노트를 남겨 드립니다.'],
  ['준비물이 있나요?', '키보드가 있는 노트북이나 데스크톱, 웹캠과 마이크(노트북 내장이면 충분)가 필요합니다. 프로그램 설치는 첫 수업에서 화면 공유로 함께 합니다.'],
  ['코딩을 한 번도 안 해봤어도 되나요?', '30분 무료수업에서 경험과 수준을 먼저 확인하고, 블록 코딩이나 파이썬 기초부터 시작합니다.'],
  ['학교 정보 시험·수행평가도 준비되나요?', '학교 교과서와 수행평가 안내에 맞춰 준비합니다. 학교 페이지에서 학사일정으로 시험 기간을 확인할 수 있습니다.'],
  ['과외비는 얼마인가요?', '학년·과목·주 수업 횟수에 따라 달라 상담 때 안내해 드립니다. 상담과 선생님 매칭, 30분 무료수업은 무료입니다.']
];

// ───── 메인 ─────
// 네이버 서치어드바이저 기준: 제목 40자, 설명 80자 이내
const HOME_TITLE = `${NAME} | 1:1 실시간 화상 코딩 과외, 30분 무료수업`;
const HOME_DESC = '녹화 강의가 아닌 1:1 실시간 화상 코딩 과외. 파이썬·C언어·자바·웹·알고리즘·정보 내신, 중·고생과 성인 모두. 30분 무료수업.';
assert.ok(HOME_TITLE.length <= 40 && HOME_DESC.length <= 80, `메인 제목 ${HOME_TITLE.length}자, 설명 ${HOME_DESC.length}자`);
page('', {
  TITLE: HOME_TITLE,
  DESC: HOME_DESC,
  KEYWORDS: ['코딩 과외', '화상 코딩 과외', '온라인 코딩 과외', '1:1 코딩 과외', ...TRACKS.map((t) => `${t.n} 과외`)].join(','),
  JSONLD: orgLd([faqLd(MAIN_FAQ)]),
  MAIN: [hero('1:1 실시간<br><span>화상 코딩 과외</span>', '인강처럼 보기만 하는 수업이 아닙니다. 선생님과 같은 코드를 보며 직접 짜고, 막히면 그 자리에서 같이 풉니다.'), stats,
    `<section id="how" class="grid-bg"><div class="wrap">${head('HOW IT WORKS', '1:1 실시간 수업은 이렇게 연결됩니다', '세 채널로 동시에 연결되고, 수업이 끝나면 기록이 남습니다')}${diagram}</div></section>`,
    why, steps,
    `<section id="tracks"><div class="wrap">${head('TRACKS', '코딩 과목', '카드를 누르면 학년별 수업, 로드맵, 수업 흐름을 볼 수 있습니다')}<div class="code-grid">${TRACKS.map(codeCard).join('')}</div></div></section>`,
    sec('white', '전국 중·고 학교 정보 · 학사일정', '시·도를 고르면 학교별 학사일정과 급식표, 학교 정보를 볼 수 있습니다', sidoCards, 'schools'),
    sec('', '자주 묻는 질문', '', faqHtml(MAIN_FAQ), 'faq'), final()].join('\n')
});

// ───── 과목 ─────
for (const t of TRACKS) {
  page(`${t.slug}/`, {
    PRESET: t.n,
    TITLE: `${t.n} 과외 · 화상 ${t.n} 1:1 실시간 수업 | ${NAME}`,
    DESC: `${t.n} 과외(${t.sub}). ${t.about.split('. ')[0]}. 학년별 수업·로드맵 안내, 1:1 실시간 화상 수업, 30분 무료수업 ☎ ${TEL}`,
    KEYWORDS: [`${t.n} 과외`, `화상 ${t.n} 과외`, `온라인 ${t.n} 과외`, `${t.sub} 과외`, '코딩 과외'].join(','),
    JSONLD: orgLd([faqLd(t.faq)]),
    MAIN: [hero(`${t.n} 과외<br><span>1:1 실시간 화상</span>`, t.about, crumb([[NAME, './'], [`${t.n} 과외`]])),
      sec('', `${t.n} 학년별 수업`, '학년과 목표에 맞춰 수업 내용을 정합니다', `<div class="grid3">${t.levels.map(([k, d], i) => `<article class="box level-card"><span class="k">LEVEL ${i + 1}</span><h3>${k}<span>${t.n}</span></h3><p>${d}</p></article>`).join('')}</div>`),
      sec('white', '이런 코드를 짜요', '첫 달 안에 직접 짜 보는 예제', `<div class="grid2">${term(t.file, `<pre>${hl(t.code, t.lang)}</pre>`)}<div class="box"><h3>배우는 내용</h3><ul>${t.courses.map((c) => `<li>${c}</li>`).join('')}</ul></div></div>`),
      sec('', `${t.n} 로드맵`, '주 1~2회 기준 예시이며, 학생 속도에 맞춰 조정합니다', `<ol class="roadmap">${t.road.map(([w, b, d]) => `<li><code>${w}</code><b>${b}</b><span>${d}</span></li>`).join('')}</ol>`),
      sec('white', '수업 한 번은 이렇게 진행돼요', '1:1 화상 수업 한 번의 흐름', LESSON),
      sec('', `${t.n} 과외 자주 묻는 질문`, '', faqHtml(t.faq)),
      sec('white', '다른 과목도 찾으세요?', '', trackLinks(TRACKS.filter((x) => x !== t))), final(`${t.n} 30분 무료수업 받아보세요`)].join('\n')
  });
}

// ───── 뉴스 (data/news.json 에 한 줄씩 추가, 최신이 위) ─────
const NEWS = JSON.parse(fs.readFileSync('data/news.json', 'utf8')).sort((a, b) => b.date.localeCompare(a.date));
const newsItem = (n, i) => {
  const href = n.link === 'kakao' ? KAKAO : n.link, ext = n.link === 'kakao';
  const id = (NEWS.length - i).toString(16).padStart(3, '0') + n.date.replace(/-/g, '').slice(2);
  return `<article class="news-item"><div class="news-meta"><code>commit ${id}</code><time datetime="${n.date}">${n.date.replace(/-/g, '.')}</time><span class="news-tag" data-tag="${esc(n.tag)}">${esc(n.tag)}</span></div><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p>${href ? `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener" data-kakao' : ''}>자세히 보기 →</a>` : ''}</article>`;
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
// 제목을 누르면 다른 페이지로 가지 않고 그 자리에서 글이 펼쳐짐
const postCard = (p) => `<details class="post-card"><summary><div class="news-meta"><time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time></div><h3>${esc(p.title)}</h3>${p.summary ? `<p>${esc(p.summary)}</p>` : ''}</summary><article class="post">${p.html}</article></details>`;
for (const p of POSTS) {
  page(`blog/${p.slug}/`, {
    TITLE: `${p.title} | ${NAME} 블로그`,
    DESC: p.summary || p.title,
    KEYWORDS: [...p.tags, '코딩 블로그', NAME].map(esc).join(','),
    OG_TITLE: esc(p.title),
    JSONLD: orgLd([{ '@type': 'BlogPosting', headline: p.title, datePublished: p.date, description: p.summary || '', author: { '@type': 'Organization', name: NAME } }]),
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
  KEYWORDS: '과학 뉴스,기술 뉴스,수학 난제,AI 연구,IT 뉴스,코딩 블로그,코딩 교육,코드듀오',
  MAIN: [hero('코드듀오<br><span>과학·기술 뉴스</span>', '수학 난제 해결, 과학 발견, 기술의 발전 소식을 매체별로 모아 쉬운 말로 요약합니다. 매일 갱신되고, 블로그 글과 공지도 함께 볼 수 있습니다.', crumb([[NAME, './'], ['뉴스']])),
    `<section class="doc"><div class="wrap"><div class="news-tabs" role="tablist" aria-label="뉴스 분류">${tabBtn('all', '전체')}${tabBtn('it', '과학·기술', OUTLETS.reduce((n, o) => n + Math.min(PER_OUTLET, IT_ITEMS.filter((x) => x.source === o).length), 0))}${tabBtn('blog', '블로그', POSTS.length)}${tabBtn('notice', '공지', NEWS.length)}</div>
<div class="news-group" data-group="it" id="it">${term('~/codeduo — news --by-outlet', `<p class="prompt">codeduo news --summarize${IT.updated ? ` <span class="out"># 업데이트 ${kst(IT.updated, { dateStyle: 'medium', timeStyle: 'short' })}</span>` : ''}</p>${itBody}`, 'news-term')}</div>
<div class="news-group" data-group="blog" id="blog">${term('~/codeduo/blog — ls -t', `<p class="prompt">ls -t blog/</p>${blogBody}`, 'news-term')}</div>
<div class="news-group" data-group="notice" id="notice">${term('~/codeduo — git log --news', `<p class="prompt">git log --news --oneline</p><div class="news-list">${NEWS.map(newsItem).join('')}</div>`, 'news-term')}</div>
</div></section>`,
    final()].join('\n')
});

// ───── 지역 ─────
page('schools/', {
  TITLE: `전국 중·고 학교 정보 · 학사일정 · 급식표 | ${NAME}`,
  DESC: `전국 중학교·고등학교 ${SCHOOLS.length.toLocaleString()}곳의 학교 정보와 학사일정, 급식표를 시·도별로 확인하세요.`,
  KEYWORDS: '학교 학사일정,학교 급식표,중학교 학사일정,고등학교 학사일정,코딩 과외',
  MAIN: [hero('전국 중·고<br><span>학사일정 · 급식표</span>', '시·도를 고르면 시·군·구별 학교 목록이 열립니다. 학교를 누르면 학사일정과 급식표를 실시간으로 볼 수 있습니다.', crumb([[NAME, './'], ['학교 정보']])),
    sec('', '시·도 선택', '', sidoCards), final()].join('\n')
});
for (const r of SIDO) {
  const cities = citiesOf(r);
  page(`region/${r}/`, {
    TITLE: `${r} 중·고 학사일정 · 코딩 과외 | ${NAME}`,
    DESC: `${r} 중학교·고등학교 학교 정보, 학사일정, 급식표. ${r} 어디서든 1:1 실시간 화상 코딩 과외, 30분 무료수업 ☎ ${TEL}`,
    KEYWORDS: [`${r} 코딩 과외`, `${r} 학사일정`, ...cities.slice(0, 15).map((c) => `${c} 코딩 과외`)].join(','),
    MAIN: [hero(`${esc(r)}<br><span>화상 코딩 과외</span>`, `${esc(r)} 어디서든 집에서 받는 1:1 실시간 코딩 수업. 학원 오가는 시간 없이 같은 수업을 받을 수 있습니다.`, crumb([[NAME, './'], ['학교 정보', 'schools/'], [r]])),
      sec('', `${esc(r)} 시·군·구`, '시·군·구를 누르면 학교 목록이 열립니다', `<div class="areas-grid">${cities.map((c) => `<a class="area-card" href="region/${r}/${c}/"><h3>${esc(c)}</h3><p>${count(SCHOOLS.filter((s) => s.region === r && s.city === c))}</p></a>`).join('')}</div>`),
      sec('white', '코딩 과목', '', trackLinks(TRACKS, `${esc(r)} `)), final(`${esc(r)} 30분 무료수업 받아보세요`)].join('\n')
  });
  for (const c of cities) {
    const local = SCHOOLS.filter((s) => s.region === r && s.city === c);
    page(`region/${r}/${c}/`, {
      TITLE: `${c} 코딩 과외 · 중·고 학사일정 | ${r} ${c} 1:1 화상 코딩`,
      DESC: `${r} ${c} 중·고 ${local.length}곳 학사일정·급식표. ${local.slice(0, 6).map((s) => s.short).join('·')} 학생 1:1 실시간 화상 코딩 과외, 30분 무료수업 ☎ ${TEL}`,
      KEYWORDS: [`${c} 코딩 과외`, `${c} 파이썬 과외`, `${c} 정보 과외`, ...local.slice(0, 12).map((s) => `${s.short} 학사일정`)].join(','),
      MAIN: [hero(`${esc(c)} 코딩 과외<br><span>학교별 학사일정</span>`, `${esc(r)} ${esc(c)} 중·고 ${local.length}곳. 학교를 누르면 학사일정·급식표와 학교 정보를 볼 수 있습니다.`, crumb([[NAME, './'], [r, `region/${r}/`], [c]])),
        sec('', `${esc(c)} 학교`, '', schoolLinks(local)),
        sec('white', `${esc(c)} 코딩 과목`, '', trackLinks(TRACKS, `${esc(c)} `)), final(`${esc(c)} 30분 무료수업 받아보세요`)].join('\n')
    });
  }
}

// ───── 학교 ─────
for (const s of SCHOOLS) {
  const tracks = TRACKS.filter((t) => levelOk(t, s.lv));
  const coding = studyGuide(s.level).find((g) => g.subject === '코딩')?.text || '';
  const rows = [...s.facts.map(([k, v]) => [k, esc(v)]), ...(s.majors.length ? [['학과·과정', esc(s.majors.join(', '))]] : []),
    ...(s.home ? [['홈페이지', `<a href="${esc(/^https?:/.test(s.home) ? s.home : 'http://' + s.home)}" target="_blank" rel="nofollow noopener">${esc(s.home)}</a>`]] : [])];
  const others = SCHOOLS.filter((x) => x !== s && x.region === s.region && x.city === s.city && x.kind === s.kind);
  page(`school/${s.code}/`, {
    SCHOOL: esc(s.name),
    TITLE: `${s.name} 학사일정 · 급식표 · 코딩 과외 | ${s.region} ${s.city}`,
    DESC: `${s.name}(${s.region} ${s.city}) 이번 달 학사일정, 이번 주 급식표, 학교 정보. ${s.short} 정보 내신·파이썬·알고리즘 1:1 실시간 화상 코딩 과외, 30분 무료수업 ☎ ${TEL}`,
    KEYWORDS: [`${s.name} 학사일정`, `${s.short} 학사일정`, `${s.short} 급식`, `${s.name} 급식표`, `${s.short} 코딩 과외`, `${s.short} 정보 내신`].map(esc).join(','),
    JSONLD: orgLd([{ '@type': s.lv === '고' ? 'HighSchool' : 'MiddleSchool', name: s.name, ...(s.year ? { foundingDate: String(s.year) } : {}), ...(s.home ? { sameAs: s.home } : {}),
      address: { '@type': 'PostalAddress', streetAddress: s.addr, addressLocality: s.city, addressRegion: s.region, addressCountry: 'KR' } }]),
    EXTRA: `<script src="school.js?v=${V}" defer></script>`,
    MAIN: [hero(`${esc(s.name)}<br><span>학사일정 · 급식표</span>`, esc(s.intro), crumb([[NAME, './'], [s.region, `region/${s.region}/`], [s.city, `region/${s.region}/${s.city}/`], [s.short]])),
      `<section class="doc white" data-neis data-code="${s.code}"><div class="wrap">
  <h2>${esc(s.short)} 학사일정</h2><p class="lead">시험·방학·행사 일정 (나이스 실시간 조회)</p>
  <div class="nav-row"><button type="button" data-month="-1">‹ 이전 달</button><b id="monthLabel"></b><button type="button" data-month="1">다음 달 ›</button></div>
  <ul class="events" id="events"></ul>
  <h2 style="margin-top:48px">${esc(s.short)} 급식표</h2><p class="lead">${esc(s.name)} 주간 급식 식단 (나이스 실시간 조회)</p>
  <div class="nav-row"><button type="button" data-week="-1">‹ 지난주</button><b id="weekLabel"></b><button type="button" data-week="1">다음 주 ›</button></div>
  <div class="meals" id="meals">불러오는 중…</div>
</div></section>`,
      sec('', `${esc(s.short)} 학교 정보`, '자료: 교육부 나이스(NEIS) 교육정보 개방 포털', `<table class="info"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`),
      sec('white', `${esc(s.short)} 학생 코딩 수업`, '학교 유형과 학년에 맞춘 일반 안내입니다', `<div class="grid2"><div class="box"><span class="k">SCHOOL</span><h3>학교 유형별 학습 방향</h3><p>${esc(s.note)}</p></div><div class="box"><span class="k">CODING</span><h3>코딩·정보 수업</h3><p>${esc(coding)}</p></div></div><div style="margin-top:20px">${trackLinks(tracks, `${esc(s.short)} `)}</div>`),
      others.length ? sec('', `${esc(s.city)} 다른 ${s.kind}`, '', `<div class="chips-list links">${others.map((x) => `<a href="school/${x.code}/">${esc(x.short)}</a>`).join('')}</div>`) : '',
      final(`${esc(s.short)} 30분 무료수업 받아보세요`)].join('\n')
  });
}

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${encodeURI(p)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`built ${pages.length} pages`);
