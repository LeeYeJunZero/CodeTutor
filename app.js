// 상담 팝업·클릭 알림 (MuanTutor template.html 스크립트와 같은 흐름). 과목·연락처 설정은 build.mjs 가 window.SITE_CFG 로 넣음
(() => {
  const { api: API, tracks: TRACKS, tag: TAG, tel: TEL } = window.SITE_CFG;
  const tiles = TRACKS.map(([n, sub]) => `<button type="button" class="subj" data-subject="${n}"><span>${n}</span><i>${sub}</i></button>`).join('');
  document.querySelectorAll('[data-tiles]').forEach((el) => { el.innerHTML = tiles; });

  // 움직임 줄이기 설정이면 SVG(SMIL) 애니메이션 정지 — CSS 로는 못 멈춤
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('svg').forEach((s) => s.pauseAnimations?.());

  const dlg = document.getElementById('lead');
  const form = document.getElementById('form');
  const msg = form.querySelector('.msg');
  const preset = document.body.dataset.preset;
  let subject = '';
  const go = (step) => { dlg.dataset.at = step; };
  const pick = (s) => { subject = s; dlg.querySelectorAll('[data-picked]').forEach((el) => { el.textContent = s + ' 과외'; }); };
  const open = (s) => {
    if (dlg.dataset.at === '3') { form.reset(); msg.textContent = ''; }
    if (s) pick(s);
    go(s ? 2 : 1);
    if (!dlg.open) { dlg.showModal(); document.body.classList.add('lock'); }
    if (s) setTimeout(() => form.elements.name.focus(), 50);
  };
  dlg.addEventListener('close', () => document.body.classList.remove('lock'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelector('[data-back]').addEventListener('click', () => go(1));

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button[data-subject], [data-open], a[href^="tel:"]');
    if (!el) return;
    const label = el.dataset.subject ? el.dataset.subject + ' 과외' : el.hasAttribute('data-open') ? '상담 버튼' : '전화';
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
