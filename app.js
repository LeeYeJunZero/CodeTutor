// 화면 동작: 움직임 줄이기, 뉴스·블로그 탭, 번역 버튼 (스킬 버튼은 build.mjs 가 링크로 만듦)
(() => {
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

  // 메인 '구상하는 기능': 카드 게이지가 차례로 1→100%, 여섯 개가 다 차면 COMPLETE 3초 뒤 처음부터 (화면에 보일 때만)
  const ideas = document.querySelector('.ss-ideas');
  if (ideas) {
    const cards = [...ideas.querySelectorAll('.idea')], total = ideas.querySelector('.ss-total');
    const set = (c, p) => { c.style.setProperty('--p', p + '%'); c.querySelector('.pct').textContent = p + '%'; c.classList.toggle('full', p === 100); };
    const sum = (v) => { total.style.setProperty('--t', v + '%'); total.querySelector('b').textContent = v + '%'; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cards.forEach((c) => set(c, 100)); sum(100); }
    else {
      let seen = false, i = 0, p = 0, wait = 0;
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(ideas);
      setInterval(() => {
        if (!seen) return;
        if (wait) { if (--wait === 0) { cards.forEach((c) => set(c, 0)); sum(0); ideas.classList.remove('all-done'); i = 0; } return; }
        cards[i].classList.add('run'); set(cards[i], ++p);
        sum(Math.round((i * 100 + p) / cards.length));
        if (p === 100) { cards[i].classList.remove('run'); p = 0; if (++i === cards.length) { ideas.classList.add('all-done'); wait = 200; } } // 200 × 15ms = 3초
      }, 15);
    }
  }
})();
