// node fetch-news.mjs → data/it-news.json (국내 IT 뉴스 RSS 최신 기사: 제목·출처·시간·링크만, 본문은 저장 안 함)
// GitHub Actions 가 3시간마다 실행 후 build.mjs 로 뉴스 페이지를 다시 만듦. 피드 하나가 실패해도 나머지로 진행
import fs from 'node:fs';
import assert from 'node:assert';
import { createHash } from 'node:crypto';

const FEEDS = [
  // 수학 난제·과학 발견·기술 발전 위주 매체 (국내 IT 매체는 실적·인사·홍보 기사가 대부분이라 제외)
  ['Quanta Magazine', 'https://www.quantamagazine.org/feed/'],
  ['New Scientist', 'https://www.newscientist.com/subject/technology/feed/'],
  ['MIT Technology Review', 'https://www.technologyreview.com/feed/'],
  ['ScienceDaily', 'https://www.sciencedaily.com/rss/computers_math.xml'],
  ['대덕넷', 'https://www.hellodd.com/rss/allArticle.xml']
];
const KEEP = 75, PER_FEED = 15, OUT = 'data/it-news.json'; // it-news.json 은 언론사 설명문이 들어 있어 저장소에 올리지 않음(.gitignore), 요약 재료로만 씀

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m))
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); // 인코딩된 태그(&lt;br&gt;)는 풀린 뒤에 한 번 더 지움
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')) || [])[1];
export function parse(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const d = new Date(text(tag(it, 'pubDate') || tag(it, 'dc:date')));
    const link = text(tag(it, 'link'));
    return { id: createHash('md5').update(link).digest('hex').slice(0, 10), source, title: text(tag(it, 'title')), link, date: isNaN(d) ? '' : d.toISOString(), desc: text(tag(it, 'description')).replace(/^[[^]]+]s*/, '').slice(0, 600) };
  }).filter((x) => x.title && /^https?:\/\//.test(x.link));
}
assert.deepEqual(parse('<item><title><![CDATA[AI &amp; 코딩]]></title><link>https://a.kr/1</link><pubDate>Wed, 02 Dec 2026 05:00:00 GMT</pubDate></item><item><title>링크없음</title></item>', 'X'),
  [{ id: createHash('md5').update('https://a.kr/1').digest('hex').slice(0, 10), source: 'X', title: 'AI & 코딩', link: 'https://a.kr/1', date: '2026-12-02T05:00:00.000Z', desc: '' }]);

if (import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const all = [];
  for (const [name, url] of FEEDS) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (news reader)' }, signal: AbortSignal.timeout(15000) });
      const items = parse(await r.text(), name).slice(0, PER_FEED);
      console.log(name, items.length);
      all.push(...items);
    } catch (e) { console.warn(name, '실패:', e.message); }
  }
  if (!all.length) { console.warn('전부 실패 → 기존 목록 유지'); process.exit(0); }
  const seen = new Set();
  const list = all.filter((x) => !seen.has(x.link) && seen.add(x.link)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, KEEP);
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), items: list }, null, 1));
  console.log(`${list.length}건 저장`);
}
