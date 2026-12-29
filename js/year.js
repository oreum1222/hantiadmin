// ═══ 학년도 전환: 현재(2027) ↔ 2026 보관 ═══
// 2026 자료는 2026-12-29에 서버의 보관 탭으로 옮겼다. 보관 화면은 보기 전용이다. 자료는 PIN 인증 후 서버에서만 받는다.
window.HubYear = (function () {
  const KEY = 'hub-year', NOW = '2027', OLD = '2026';
  const cur = sessionStorage.getItem(KEY) === OLD ? OLD : ''; // '' = 현재 학년도
  // 2026에 끝난 반: 현재 화면의 과제 탭에서 뺀다(보관 화면에서는 그대로 보인다)
  const oldHubIds = ['h1', 'h2', 'sm3', 'sh1', 'g3f', 'g3s', 'g2cs', 'g2he', 'g2chuseok'];
  if (!cur) {
    const oldHw = oldHubIds.map(id => CONFIG.HW_COURSE_MAP[id]).filter(Boolean);
    oldHubIds.forEach(id => { delete CONFIG.HW_COURSE_MAP[id]; });
    CONFIG.HW_ACTIVE = CONFIG.HW_ACTIVE.filter(id => !oldHw.includes(id));
  } else {
    Object.keys(CONFIG.HW_COURSE_MAP).forEach(id => { if (!oldHubIds.includes(id)) delete CONFIG.HW_COURSE_MAP[id]; });
    const oldHw = Object.values(CONFIG.HW_COURSE_MAP);
    CONFIG.HW_ACTIVE = CONFIG.HW_ACTIVE.filter(id => oldHw.includes(id));
  }
  function go(y) {
    if (y === OLD) sessionStorage.setItem(KEY, OLD); else sessionStorage.removeItem(KEY);
    location.hash = '#home';
    location.reload();
  }
  function draw() {
    const btn = (y, label, on) => `<button type="button" data-year="${y}" aria-pressed="${on}" class="flex-1 rounded-lg px-2 py-2 text-[13px] font-bold ${on ? 'bg-secondary-fixed/60 text-secondary' : 'text-on-surface-variant hover:bg-surface-container'}">${label}</button>`;
    const box = document.createElement('div');
    box.id = 'year-switch';
    box.className = 'flex gap-1 rounded-xl border border-outline-variant p-1 mb-3';
    box.innerHTML = btn(NOW, NOW + ' 현재', !cur) + btn(OLD, OLD + ' 보관', !!cur);
    box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') go(b.dataset.year); }));
    const role = document.getElementById('role-badge');
    const foot = role && role.parentElement;
    if (foot) foot.parentElement.insertBefore(box, foot);
    if (cur) {
      const bar = document.createElement('div');
      bar.id = 'year-bar';
      bar.className = 'w-full max-w-[1200px] mx-auto px-3 md:px-8 pt-4';
      bar.innerHTML = `<div class="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <span class="flex items-center gap-2 text-[14px] font-bold"><span class="material-symbols-outlined text-[19px]">inventory_2</span>${OLD} 보관 기록입니다. 보기만 할 수 있습니다.</span>
        <button type="button" class="btn btn-ghost">${NOW} 현재로 돌아가기</button></div>`;
      bar.querySelector('button').addEventListener('click', () => go(NOW));
      const view = document.getElementById('view');
      view.parentElement.insertBefore(bar, view);
    }
  }
  return { cur, go, draw, param: cur ? '&year=' + cur : '' };
})();
