// node fetch-news.mjs → data/it-news.json (국내 IT 뉴스 RSS 최신 기사: 제목·출처·시간·링크만, 본문은 저장 안 함)
// GitHub Actions 가 3시간마다 실행 후 build.mjs 로 뉴스 페이지를 다시 만듦. 피드 하나가 실패해도 나머지로 진행
import fs from 'node:fs';
import assert from 'node:assert';

const FEEDS = [
  ['AI타임스', 'https://www.aitimes.com/rss/allArticle.xml'], // 블로터는 전체 기사 피드뿐이라 건설·인사 기사가 섞여 제외
  ['ZDNet Korea', 'https://feeds.feedburner.com/zdkorea'],
  ['IT조선', 'https://it.chosun.com/rss/allArticle.xml']
];
const KEEP = 40, PER_FEED = 20, OUT = 'data/it-news.json';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m)).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')) || [])[1];
export function parse(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const d = new Date(text(tag(it, 'pubDate') || tag(it, 'dc:date')));
    return { source, title: text(tag(it, 'title')), link: text(tag(it, 'link')), date: isNaN(d) ? '' : d.toISOString() };
  }).filter((x) => x.title && /^https?:\/\//.test(x.link));
}
assert.deepEqual(parse('<item><title><![CDATA[AI &amp; 코딩]]></title><link>https://a.kr/1</link><pubDate>Wed, 02 Dec 2026 05:00:00 GMT</pubDate></item><item><title>링크없음</title></item>', 'X'),
  [{ source: 'X', title: 'AI & 코딩', link: 'https://a.kr/1', date: '2026-12-02T05:00:00.000Z' }]);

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
