// 블로그 글(posts/*.md)용 작은 마크다운 변환기. 쓰는 문법만: # 제목, 문단, - / 1. 목록, > 인용, ``` 코드, **굵게**, `코드`, [링크](), ![이미지]()
// shortcut: 표·중첩 목록·각주는 미지원, 필요해지면 marked 같은 라이브러리로 교체
import assert from 'node:assert';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/!\[([^\]]*)\]\(([^)\s]+\.mp4)\)/g, '<video src="$2" aria-label="$1" autoplay loop muted playsinline></video>') // GIF 대신 쓰는 짧은 반복 영상
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, h) => `<a href="${h}"${/^https?:/.test(h.replace(/&amp;/g, '&')) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

// '---\ntitle: 제목\n---\n본문' → { meta: { title }, body }
export function frontMatter(src) {
  const m = src.replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: src };
  const meta = Object.fromEntries(m[1].split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(([, k, v]) => [k, v.trim()]));
  return { meta, body: m[2] };
}

export function md(src, code = (c) => `<pre><code>${esc(c)}</code></pre>`) {
  const L = src.replace(/\r/g, '').split('\n'), out = [];
  for (let i = 0; i < L.length;) {
    const l = L[i];
    if (/^```/.test(l)) {
      const lang = l.slice(3).trim(), buf = [];
      for (i++; i < L.length && !/^```/.test(L[i]); i++) buf.push(L[i]);
      out.push(code(buf.join('\n'), lang)); i++;
    } else if (/^#{1,3}\s/.test(l)) {
      const n = l.match(/^#+/)[0].length;
      out.push(`<h${n + 1}>${inline(l.replace(/^#+\s+/, ''))}</h${n + 1}>`); i++;
    } else if (/^([-*]|\d+\.)\s/.test(l)) {
      const ol = /^\d/.test(l), re = ol ? /^\d+\.\s+/ : /^[-*]\s+/, items = [];
      for (; i < L.length && re.test(L[i]); i++) items.push(`<li>${inline(L[i].replace(re, ''))}</li>`);
      out.push(`<${ol ? 'ol' : 'ul'}>${items.join('')}</${ol ? 'ol' : 'ul'}>`);
    } else if (/^>\s?/.test(l)) {
      const buf = [];
      for (; i < L.length && /^>\s?/.test(L[i]); i++) buf.push(inline(L[i].replace(/^>\s?/, '')));
      out.push(`<blockquote><p>${buf.join('<br>')}</p></blockquote>`);
    } else if (!l.trim()) i++;
    else {
      const buf = [];
      for (; i < L.length && L[i].trim() && !/^(```|#{1,3}\s|[-*]\s|\d+\.\s|>)/.test(L[i]); i++) buf.push(inline(L[i]));
      out.push(`<p>${buf.join('<br>')}</p>`);
    }
  }
  return out.join('\n');
}

assert.equal(md('# 제목\n\n문단 **굵게** `x<1`\n둘째 줄\n\n- 가\n- 나\n\n1. 하나\n\n> 인용\n\n```py\nprint(1)\n```\n[링크](https://a.kr)'),
  '<h2>제목</h2>\n<p>문단 <strong>굵게</strong> <code>x&lt;1</code><br>둘째 줄</p>\n<ul><li>가</li><li>나</li></ul>\n<ol><li>하나</li></ol>\n<blockquote><p>인용</p></blockquote>\n<pre><code>print(1)</code></pre>\n<p><a href="https://a.kr" target="_blank" rel="noopener">링크</a></p>');
assert.deepEqual(frontMatter('---\ntitle: 안녕\ndate: 2026-12-02\n---\n본문'), { meta: { title: '안녕', date: '2026-12-02' }, body: '본문' });
