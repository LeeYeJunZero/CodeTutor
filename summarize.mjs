// node summarize.mjs → data/it-summaries.json (하루 한 번 GitHub Actions 가 실행)
// 새 기사만 Gemini 로 짧은 영어 요약 + 한국어 번역을 만들어 저장. 사이트의 '번역' 버튼은 저장된 글만 보여 주고 API 를 부르지 않음
// GEMINI_API_KEY 가 없으면 아무것도 안 하고 끝남
import fs from 'node:fs';
import assert from 'node:assert';

const OUT = 'data/it-summaries.json', BATCH = 15, KEEP = 400;
const URL_ = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const TAGS = ['수학', '물리', '우주', '생명과학', 'AI', '컴퓨터과학', '양자', '반도체', '로봇', '에너지', '소재', '보안', '기타'];
const SYSTEM = `너는 중·고등학생이 읽는 과학·기술 뉴스 에디터다. 기사마다 주어진 제목과 도입부만 근거로 쓴다. 없는 사실·숫자는 절대 만들지 않는다.
- it: 새로운 발견, 수학·과학 난제의 해결이나 진전, 연구 결과, 새 기술, 또는 과학·기술의 원리를 설명하는 글이면 true. 기업 실적·투자·인사·기부·홍보·협찬 글·정책·행사·소식 모음·의견 칼럼이면 false.
- en: 핵심을 원문 문장을 베끼지 않고 새로 쓴 쉬운 영어 문장 2~3개.
- title: 기사 제목의 자연스러운 한국어 번역.
- ko: en 의 한국어 번역. 문장 수와 순서를 en 과 같게, 모두 '~습니다' 체로.
- tag: 분야 하나.
it 가 false 면 en·ko 는 빈 배열, title 은 빈 문자열.`;
const list = { type: 'array', items: { type: 'string' } };
const props = { id: { type: 'string' }, it: { type: 'boolean' }, en: list, title: { type: 'string' }, ko: list, tag: { type: 'string', enum: TAGS } };
const schema = { type: 'array', items: { type: 'object', properties: props, required: Object.keys(props) } };

// AI 응답 중 요청한 기사이고 내용이 온전한 것만 저장 형식으로
const accept = (rows, batch) => Object.fromEntries(rows.flatMap((r) => {
  const x = batch.find((b) => b.id === r.id);
  if (!x || (r.it && !(r.title && r.en?.length && r.ko?.length))) return [];
  return [[x.id, { source: x.source, date: x.date, orig: x.title, it: r.it, en: r.en, title: r.title, ko: r.ko, tag: r.tag }]];
}));
assert.deepEqual(Object.keys(accept([{ id: 'a', it: true, title: '가', en: ['x'], ko: ['가'] }, { id: 'b', it: true, title: '나', en: [], ko: [] }, { id: '지어낸기사', it: true, title: '다', en: ['x'], ko: ['다'] }], [{ id: 'a' }, { id: 'b' }])), ['a']);

const key = process.env.GEMINI_API_KEY;
const news = fs.existsSync('data/it-news.json') ? JSON.parse(fs.readFileSync('data/it-news.json', 'utf8')).items : []; // 수집이 전부 실패한 날
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const todo = news.filter((x) => !done[x.id]);
if (!key) { console.warn(`GEMINI_API_KEY 없음 → 번역 건너뜀 (대기 ${todo.length}건)`); process.exit(0); }

for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(batch.map(({ id, title, desc }) => ({ id, title, desc }))) }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema }
  });
  // 무료 등급은 자주 붐벼서(429·503) 1분 쉬고 두 번까지 다시. 그래도 안 되면 다음 날 이어서 함
  for (let tries = 0; tries < 3; tries++) {
    try {
      const res = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(120000) });
      const j = await res.json();
      if (!res.ok) throw new Error(`${res.status} ${j.error?.message}`);
      const got = accept(JSON.parse(j.candidates[0].content.parts.map((p) => p.text || '').join('')), batch);
      Object.assign(done, got);
      console.log(`번역 ${Object.keys(got).length}/${batch.length}건`);
      break;
    } catch (e) {
      console.warn('::warning::Gemini 실패:', e.message);
      if (/^40[0134] /.test(e.message)) process.exit(0); // 키·모델·요청 문제는 다시 해도 같음
      if (tries < 2) await new Promise((r) => setTimeout(r, 60000));
    }
  }
  const kept = Object.entries(done).sort((a, b) => b[1].date.localeCompare(a[1].date)).slice(0, KEEP);
  fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(kept), null, 1));
}
