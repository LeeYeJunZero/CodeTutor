// node fetch-news.mjs → data/it-news.json (과학·기술 매체 RSS 의 실제 기사 제목·도입부, 본문은 안 가져옴)
// GitHub Actions 가 매일 실행 후 summarize.mjs 로 번역, build.mjs 로 뉴스 페이지를 다시 만듦. 피드 하나가 실패해도 나머지로 진행
import fs from 'node:fs';
import assert from 'node:assert';
import { createHash } from 'node:crypto';

const FEEDS = [
  // 수학 난제·과학 발견·기술 발전 위주 매체 (국내 IT 매체는 실적·인사·홍보 기사가 대부분이라 제외)
  ['Quanta Magazine', 'https://www.quantamagazine.org/feed/'],
  ['New Scientist', 'https://www.newscientist.com/subject/technology/feed/'],
  ['MIT Technology Review', 'https://www.technologyreview.com/feed/'],
  ['ScienceDaily', 'https://www.sciencedaily.com/rss/computers_math.xml']
];
const PER_FEED = 30, OUT = 'data/it-news.json'; // it-news.json 은 언론사 설명문이 들어 있어 저장소에 올리지 않음(.gitignore), 요약 재료로만 씀

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m))
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); // 인코딩된 태그(&lt;br&gt;)는 풀린 뒤에 한 번 더 지움
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')) || [])[1];
export function parse(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const d = new Date(text(tag(it, 'pubDate') || tag(it, 'dc:date')));
    const link = text(tag(it, 'link'));
    return { id: createHash('md5').update(link).digest('hex').slice(0, 10), source, title: text(tag(it, 'title')), link, date: isNaN(d) ? '' : d.toISOString(), desc: text(tag(it, 'description')).slice(0, 600) };
  }).filter((x) => x.title && /^https?:\/\//.test(x.link));
}
assert.deepEqual(parse('<item><title><![CDATA[AI &amp; 코딩]]></title><link>https://a.kr/1</link><pubDate>Wed, 02 Dec 2026 05:00:00 GMT</pubDate></item><item><title>링크없음</title></item>', 'X'),
  [{ id: createHash('md5').update('https://a.kr/1').digest('hex').slice(0, 10), source: 'X', title: 'AI & 코딩', link: 'https://a.kr/1', date: '2026-12-02T05:00:00.000Z', desc: '' }]);

if (import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const all = [];
  for (const [name, url] of FEEDS) {
    try {
      const items = new Map(); // 홍보 기사를 걸러도 10개가 남게 지난 쪽까지 봄
      for (let p = 1; p <= 3 && items.size < PER_FEED; p++) {
        const r = await fetch(url + (p > 1 ? '?paged=' + p : ''), { headers: { 'User-Agent': 'Mozilla/5.0 (news reader)' }, signal: AbortSignal.timeout(15000) });
        for (const x of parse(await r.text(), name)) items.set(x.id, x);
      }
      console.log(name, items.size);
      all.push(...[...items.values()].slice(0, PER_FEED));
    } catch (e) { console.warn(name, '실패:', e.message); }
  }
  if (!all.length) { console.warn('전부 실패 → 기존 목록 유지'); process.exit(0); }
  const list = all.sort((a, b) => b.date.localeCompare(a.date));
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), items: list }, null, 1));
  console.log(`${list.length}건 저장`);
}
