// 네이버 블로그 RSS → data/blog-naver.json. build.mjs 가 맨 먼저 부름 (Actions 는 매일 아침 6시·푸시할 때 빌드)
// 새 글(08편, 09편 …)은 그 빌드에 자동으로 붙음. 받은 글은 파일에 쌓이지만, Actions 에서 받은 것은 저장소에 커밋되지 않음
// shortcut: Actions 가 파일을 커밋하지 않아서, RSS 목록(최근 글 수십 편)에서 밀려난 글은 로컬에서 빌드·커밋해 둔 것만 남음 — 글이 많아지면 워크플로에 커밋 단계 추가
// shortcut: RSS 를 정규식으로 읽음, 네이버 RSS 형식이 바뀌면 XML 파서로. 네이버에서 지운 글은 이 파일에서 직접 빼야 함
import fs from 'node:fs';
import assert from 'node:assert';

const BLOG = 'https://blog.naver.com/tqtq2224', FILE = 'data/blog-naver.json';

// 분류: 네이버 카테고리가 Rust·Go 면 그대로, 아니면 제목 앞머리로. 둘 다 아니면 '' (개발 블로그 목록에 안 나옴)
const kindOf = (cat, title) => /^rust$/i.test(cat) || /^rust\b/i.test(title) ? 'Rust' : /^go(lang)?$/i.test(cat) || /^go(lang)?\b/i.test(title) ? 'Go' : '';
assert.equal(kindOf('Rust', 'Rust 구현·설계 08 | x'), 'Rust');
assert.equal(kindOf('정보', 'Go(Golang) 기초 | x'), 'Go');
assert.equal(kindOf('정보', 'Good 게임 10선'), '');

const tag = (x, n) => ((x.match(new RegExp(`<${n}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${n}>`)) || [])[1] || '').trim();

const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
let xml;
try {
  const r = await fetch('https://rss.blog.naver.com/tqtq2224.xml', { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('응답 ' + r.status);
  xml = await r.text();
} catch (e) {
  console.warn('블로그 RSS 를 못 받아 와서 전에 받아 둔 글로 만듭니다:', e.message);
  xml = '';
}

const items = xml.split('<item>').slice(1).map((x) => {
  const t = Date.parse(tag(x, 'pubDate')), title = tag(x, 'title'), cat = tag(x, 'category');
  return {
    id: tag(x, 'guid').replace(BLOG + '/', ''), title, cat, kind: kindOf(cat, title),
    date: new Date(t + 9 * 3600e3).toISOString().slice(0, 10), t, // date 는 한국 날짜
    excerpt: tag(x, 'description').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/\.{3,}\s*$/, '').trim().replace(title, '').trim().slice(0, 160), // 본문 첫 줄이 제목이면 뺌
  };
}).filter((p) => /^\d+$/.test(p.id) && p.title && p.t);
if (!items.length && xml.includes('<item>')) console.warn('RSS 에 글이 있는데 하나도 못 읽었습니다 — 네이버 RSS 형식이 바뀌었는지 확인해 주세요');

const byId = new Map(old.map((p) => [p.id, p]));
const added = items.filter((p) => !byId.has(p.id));
items.forEach((p) => byId.set(p.id, p));
const all = [...byId.values()].sort((a, b) => b.t - a.t);
fs.writeFileSync(FILE, '[\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`블로그 글 ${all.length}편 (새 글 ${added.length}편${added.length ? ': ' + added.map((p) => p.title).join(' / ') : ''})`);
