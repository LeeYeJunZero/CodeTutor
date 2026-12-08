// 상담 안내 팝업 (목업: 입력·전송 없음) (MuanTutor template.html 스크립트와 같은 흐름). 과목·연락처 설정은 build.mjs 가 window.SITE_CFG 로 넣음
(() => {
  const { tracks: TRACKS } = window.SITE_CFG;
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
  const preset = document.body.dataset.preset;
  const go = (step) => { dlg.dataset.at = step; };
  const pick = (s) => {
    dlg.setAttribute('style', TRACKS.find(([n]) => n === s)?.[2] || ''); // 팝업 강조색 = 고른 과목 색
    dlg.querySelectorAll('[data-picked]').forEach((el) => { el.textContent = s + ' 과외'; });
  };
  const open = (s) => {
    if (s) pick(s);
    go(s ? 2 : 1);
    if (!dlg.open) { dlg.showModal(); document.body.classList.add('lock'); }
  };
  dlg.addEventListener('close', () => { document.body.classList.remove('lock'); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelector('[data-back]').addEventListener('click', () => go(1));

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button[data-subject], [data-open]');
    if (!el) return;
    if (el.dataset.subject) open(el.dataset.subject);
    else if (el.hasAttribute('data-open')) open(preset || '');
  });

})();
