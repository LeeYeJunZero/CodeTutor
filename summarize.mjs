// node summarize.mjs → data/it-summaries.json
// data/it-news.json 중 아직 요약 안 된 기사만 Claude 로 재가공 요약(3줄 + 학생 포인트 + 분야 태그, 비IT 기사 걸러냄).
// 원문 문장을 옮기지 않고 자기 말로 다시 씀. ANTHROPIC_API_KEY 가 없으면 아무것도 안 하고 끝남(빌드는 제목만으로 진행)
import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const NEWS = 'data/it-news.json', OUT = 'data/it-summaries.json', BATCH = 20, KEEP = 300;
const TAGS = ['AI', '반도체', '보안', '통신', '모바일', '클라우드', '게임', '플랫폼', '정책', '기업', '기타'];

const news = fs.existsSync(NEWS) ? JSON.parse(fs.readFileSync(NEWS, 'utf8')).items : [];
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const todo = news.filter((x) => !done[x.id] && x.desc);
if (!todo.length) { console.log('새 기사 없음'); process.exit(0); }
if (!process.env.ANTHROPIC_API_KEY) { console.warn(`ANTHROPIC_API_KEY 없음 → 요약 건너뜀 (대기 ${todo.length}건)`); process.exit(0); }

const client = new Anthropic();
const SYSTEM = `너는 코딩 교육 사이트 '코드듀오'의 IT 뉴스 에디터다. 중·고등학생과 학부모가 읽는다.
기사마다 주어진 제목과 도입부만 근거로 아래를 만든다.
- it: 기술·IT 업계 기사면 true. 주식 시세, 기부·사회공헌, 인사, 정치처럼 기술 내용이 없으면 false.
- title: 기사 내용을 자기 말로 다시 쓴 짧은 제목(30자 이내).
- summary: 핵심을 자기 말로 다시 쓴 문장 3개(각 60자 이내). 원문 문장을 그대로 옮기지 말 것. 주어진 내용에 없는 사실·숫자는 만들지 말 것.
- point: 코딩을 배우는 학생에게 이 소식이 어떤 의미인지 한 문장(50자 이내). 억지로 연결하지 말고 담백하게.
- tag: 분야 하나.
it 가 false 면 title·summary·point 는 빈 값으로 둔다.`;
const schema = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['id', 'it', 'title', 'summary', 'point', 'tag'],
    properties: { id: { type: 'string' }, it: { type: 'boolean' }, title: { type: 'string' }, summary: { type: 'array', items: { type: 'string' } }, point: { type: 'string' }, tag: { type: 'string', enum: TAGS } }
  } } }
};

for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  const input = batch.map((x) => `<article id="${x.id}">\n제목: ${x.title}\n도입부: ${x.desc}\n</article>`).join('\n');
  let res;
  try {
    res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system: SYSTEM,
      messages: [{ role: 'user', content: `다음 기사 ${batch.length}개를 처리해 줘. id 는 그대로 돌려줘.\n${input}` }]
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) { console.error('API 키가 올바르지 않음'); process.exit(1); }
    if (e instanceof Anthropic.RateLimitError) { console.warn('요청 한도 초과 → 다음 실행 때 이어서'); break; }
    if (e instanceof Anthropic.APIError) { console.warn(`API 오류 ${e.status} → 이번 묶음 건너뜀`, e.message); continue; }
    throw e;
  }
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') { console.warn('요약 실패:', res.stop_reason); continue; }
  const text = res.content.find((b) => b.type === 'text')?.text;
  let parsed;
  try { parsed = JSON.parse(text).items; } catch { console.warn('JSON 해석 실패 → 건너뜀'); continue; }
  const ids = new Set(batch.map((x) => x.id));
  for (const r of parsed) if (ids.has(r.id)) done[r.id] = { it: r.it, title: r.title, summary: r.summary.slice(0, 3), point: r.point, tag: r.tag, at: new Date().toISOString() };
  console.log(`요약 ${parsed.length}건 (입력 ${res.usage.input_tokens} / 출력 ${res.usage.output_tokens} 토큰)`);
}

// 오래된 요약 정리: 최신 KEEP 개만
const kept = Object.entries(done).sort((a, b) => (b[1].at || '').localeCompare(a[1].at || '')).slice(0, KEEP);
fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(kept), null, 1));
