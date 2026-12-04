// 상담 팝업·클릭 알림 (MuanTutor template.html 스크립트와 같은 흐름). 과목·연락처 설정은 build.mjs 가 window.SITE_CFG 로 넣음
(() => {
  const { api: API, tracks: TRACKS, tag: TAG, tel: TEL } = window.SITE_CFG;
  const tiles = TRACKS.map(([n, sub, v]) => `<button type="button" class="subj" style="${v}" data-subject="${n}"><span>${n}</span><i>${sub}</i></button>`).join('');
  document.querySelectorAll('[data-tiles]').forEach((el) => { el.innerHTML = tiles; });

  // 움직임 줄이기 설정이면 SVG(SMIL) 애니메이션 정지 — CSS 로는 못 멈춤
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('svg').forEach((s) => { s.setCurrentTime?.(4.5); s.pauseAnimations?.(); }); // 4.5초 = 코드 줄·LOG 문구가 다 보이는 시점

  // 뉴스 탭: 전체·IT 뉴스·블로그·공지 (주소 #it·#blog·#notice 로 바로 열기)
  const tabs = document.querySelectorAll('[data-filter]');
  const showTab = (k) => {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === k)));
    document.querySelectorAll('[data-group]').forEach((g) => { g.hidden = k !== 'all' && g.dataset.group !== k; });
  };
  tabs.forEach((b) => b.addEventListener('click', () => { showTab(b.dataset.filter); history.replaceState(null, '', b.dataset.filter === 'all' ? location.pathname : '#' + b.dataset.filter); }));
  if (tabs.length && /^#(it|blog|notice)$/.test(location.hash)) showTab(location.hash.slice(1));

  // 뉴스 매체·블로그 하위 탭 (같은 묶음 안에서만 전환)
  document.querySelectorAll('[data-outlet-filter]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.outletFilter, box = b.closest('[data-group]');
    box.querySelectorAll('[data-outlet-filter]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    box.querySelectorAll('[data-outlet]').forEach((g) => { g.hidden = k !== 'all' && g.dataset.outlet !== k; });
  }));
  // 긴 글을 읽다 접으면 그 글 제목 위치로 돌아감
  document.querySelectorAll('details.post-card').forEach((d) => d.addEventListener('toggle', () => { if (!d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView(); }));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('video').forEach((v) => { v.autoplay = false; v.controls = true; v.pause(); });
  // 번역 버튼: 페이지에 저장된 한국어 ↔ 영어 전환 (API 호출 없음)
  document.querySelectorAll('[data-tr]').forEach((b) => b.addEventListener('click', () => {
    const [en, ko] = ['en', 'ko'].map((l) => b.closest('article').querySelector(`[lang=${l}]`));
    ko.hidden = !ko.hidden; en.hidden = !ko.hidden;
    b.textContent = ko.hidden ? '번역' : '원문';
  }));

  const dlg = document.getElementById('lead');
  const form = document.getElementById('form');
  const msg = form.querySelector('.msg');
  const preset = document.body.dataset.preset;
  let subject = '';
  const go = (step) => { dlg.dataset.at = step; };
  let pickId = 0;
  const pick = (s) => {
    subject = s;
    dlg.setAttribute('style', TRACKS.find(([n]) => n === s)?.[2] || ''); // 팝업 강조색 = 고른 과목 색
    dlg.querySelectorAll('[data-picked]').forEach((el) => { el.textContent = s + ' 과외'; });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // 상담 신청 단계의 과목 칩은 한 번 타자로 써짐
    const el = dlg.querySelector('.picked [data-picked]'), f = frames(s + ' 과외'), id = ++pickId;
    f.forEach((x, i) => setTimeout(() => { if (id === pickId) el.textContent = x; }, i * 70));
  };
  const open = (s) => {
    if (dlg.dataset.at === '3') { form.reset(); msg.textContent = ''; }
    if (s) pick(s);
    go(s ? 2 : 1);
    if (!dlg.open) { dlg.showModal(); document.body.classList.add('lock'); startTyping(); }
    if (s) setTimeout(() => form.elements.name.focus(), 50);
  };
  // 입력칸 안내 문구 타자 애니메이션: '홍길동' → ㅎ,호,홍,홍ㄱ,홍기,홍길,홍길ㄷ,홍길도,홍길동 으로 써졌다 지워짐
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const frames = (text) => {
    const out = [];
    let done = '';
    for (const ch of text) {
      const c = ch.charCodeAt(0) - 0xac00;
      if (c >= 0 && c < 11172) {
        const base = String.fromCharCode(0xac00 + c - (c % 28)); // 받침 뺀 글자
        out.push(done + CHO[Math.floor(c / 588)], done + base);
        if (c % 28) out.push(done + ch);
      } else out.push(done + ch);
      done += ch;
    }
    return out;
  };
  let typing = 0; // 팝업을 다시 열면 이전 루프는 멈춤
  const typeLoop = (el, texts, id) => {
    let t = 0, f = [], i = 0, dir = 1;
    const tick = () => {
      if (id !== typing) return;
      if (!f.length) { f = frames(texts()[t % texts().length]); i = 0; dir = 1; }
      el.placeholder = (f[i - 1] || '') + '|';
      let wait = dir > 0 ? 120 : 45;
      if (dir > 0 && i === f.length) { dir = -1; wait = 1400; }
      else if (dir < 0 && i === 0) { f = []; t++; wait = 500; }
      else i += dir;
      setTimeout(tick, wait);
    };
    tick();
  };
  const startTyping = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = ++typing, f = form.elements;
    const order = () => { const names = TRACKS.map(([n]) => n), k = Math.max(0, names.indexOf(subject)); return [...names.slice(k), ...names.slice(0, k)].map((n) => `${n} 과외 받고 싶어요 · 주 2회 저녁`); };
    typeLoop(f.name, () => ['홍길동'], id);
    typeLoop(f.phone, () => ['010-1234-5678'], id);
    typeLoop(f.message, order, id);
  };
  const stopTyping = () => { typing++; const f = form.elements; f.name.placeholder = '학생 또는 학부모'; f.phone.placeholder = '010-0000-0000'; f.message.placeholder = '학교, 코딩 경험, 목표(내신·대회·프로젝트), 원하는 요일·시간'; };
  dlg.addEventListener('close', () => { document.body.classList.remove('lock'); stopTyping(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelector('[data-back]').addEventListener('click', () => go(1));

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button[data-subject], [data-open], a[href^="tel:"], a[data-kakao]');
    if (!el) return;
    const label = el.dataset.subject ? el.dataset.subject + ' 과외' : el.hasAttribute('data-open') ? '상담 버튼' : el.hasAttribute('data-kakao') ? '카카오톡' : '전화';
    fetch(API + '/api/event', { method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'click', label: TAG + ' · ' + label, href: el.getAttribute('href') || '' }) }).catch(() => {});
    if (el.dataset.subject) open(el.dataset.subject);
    else if (el.hasAttribute('data-open')) open(preset || '');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = form.elements;
    const fail = (t, el) => { msg.textContent = t; if (el) el.focus(); };
    if (!f.name.value.trim()) return fail('이름을 입력해 주세요.', f.name);
    if (!/^[0-9+\-() ]{8,20}$/.test(f.phone.value.trim())) return fail('연락처를 정확히 입력해 주세요. (예: 010-1234-5678)', f.phone);
    if (!f.agree.checked) return fail('개인정보 수집·이용에 동의해 주세요.', f.agree);
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '접수 중…'; msg.textContent = '';
    try {
      const res = await fetch(API + '/api/inquiry', {
        method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: f.name.value.trim(), phone: f.phone.value.trim(), grade: f.grade.value, subject: '코딩 · ' + subject,
          address: f.address.value, school: document.body.dataset.school,
          mode: '화상수업', agree: true, website: f.website.value,
          message: '유입: ' + TAG + ' ' + location.pathname + '\n' + f.message.value.trim()
        })
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || '전송에 실패했습니다.');
      go(3);
    } catch (err) {
      fail(err instanceof TypeError ? `접수 서버에 연결할 수 없습니다. ${TEL} 으로 전화 주세요.` : err.message);
    } finally { btn.disabled = false; btn.textContent = '무료 상담 신청하기'; }
  });
})();
