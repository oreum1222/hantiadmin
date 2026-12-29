// ═══ 첫 수업 기초 상담 ═══
// 반의 첫 수업 날, 아직 기초 상담을 안 한 학생을 큰 창과 띠로 띄운다. 모두 끝날 때까지 수업 전후로 10분마다 다시 뜬다.
// 첫날 못 했거나 나중에 등록한 학생은 그다음 수업 날에 이어서 뜬다. 물어볼 것은 「현장 조교 교육 자료」 4쪽을 따른다.
// 완료 기록은 학생마다 숨김 태스크 하나(sys-counsel-학생id)에 둔다. 여러 조교가 동시에 눌러도 서로 덮어쓰지 않게 하려는 것이다.
window.Counsel = (function () {
  const PRE = 'sys-counsel-', AGAIN = 10 * 60 * 1000;
  let shownAt = 0, last = null, watching = false;
  const recOf = id => { const t = (App.db.tasks || []).find(x => x.id === PRE + id); try { return t && t.detail ? JSON.parse(t.detail) : null; } catch (_) { return null; } };
  const md = d => +d.slice(5, 7) + '월 ' + +d.slice(8, 10) + '일';

  // 그날 수업이 있는 반과 학생. first = 그날이 그 반의 첫 수업인가
  function groups(date) {
    if (HubYear.cur || !App.db) return [];
    return Object.entries(CONFIG.CLASS_INFO).map(([id, c]) => {
      const dates = App.sessionsOf(id).filter(s => !s.isVideo).map(s => String(s.date).slice(0, 10));
      if (!dates.includes(date)) return null;
      const all = App.enrolledStudents(id).filter(s => s.status !== '퇴원').map(s => ({ s, done: recOf(s.id) }));
      return { ...c, date, first: dates[0] === date, all, left: all.filter(x => !x.done) };
    }).filter(g => g && g.all.length && (g.first || g.left.length)).sort((a, b) => a.start.localeCompare(b.start));
  }
  const left = gs => new Set(gs.flatMap(g => g.left.map(x => x.s.id))).size;
  // 오늘이거나 7일 안에 다가온, 상담할 학생이 남은 가장 가까운 수업 날
  function nextDate() {
    for (let i = 0; i <= 7; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const s = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (left(groups(s))) return s;
    }
    return '';
  }
  const titleOf = gs => gs.some(g => g.first) ? '첫 수업! 학생마다 기초 상담' : '기초 상담을 아직 안 한 학생';

  // 다른 조교가 누른 것을 받아 온다. 사람이 화면을 쓸 때만 부른다(자동 로그아웃을 늦추지 않도록)
  async function sync(after) {
    try { const db = await Api.load(); App.db.tasks = db.tasks || App.db.tasks; after(); } catch (_) { }
  }

  function popup(date, fresh) {
    if (!left(groups(date))) return;
    shownAt = Date.now();
    const root = App.modal(`<div role="alertdialog" aria-labelledby="cs-title"><div id="cs-body"></div></div>`);
    const box = root.querySelector('.modal-box'); box.classList.add('cs-box');
    const draw = () => {
      const body = document.getElementById('cs-body'); if (!body) return;
      const gs = groups(date), n = left(gs), ids = new Set(gs.flatMap(g => g.all.map(x => x.s.id))), total = ids.size, top = box.scrollTop;
      if (!gs.length) { close(); return; }
      body.innerHTML = `
        <div class="cs-head"><div class="flex items-center gap-3"><span class="material-symbols-outlined text-[40px]">campaign</span>
          <div><div class="text-[14px] font-bold">${date === U.today() ? '오늘 ' : ''}${md(date)} (${U.dayName(date)})</div><h3 id="cs-title" class="text-[23px] leading-tight font-extrabold">${titleOf(gs)}</h3></div></div>
          <div class="mt-3 flex items-end justify-between gap-3"><span class="text-[30px] leading-none font-extrabold">${n ? n + '명 남음' : '모두 끝났습니다'}</span><span class="text-[14px] font-bold">${total - n}/${total} 완료</span></div>
          <div class="cs-bar"><div style="width:${total ? (total - n) / total * 100 : 0}%"></div></div></div>
        <div class="p-5">
          <details class="rounded-lg border border-outline-variant px-4 py-3 mb-4" ${asked ? '' : 'open'} id="cs-ask"><summary class="cursor-pointer font-bold text-[15px]">물어볼 것과 할 일</summary>
            <ol class="list-decimal pl-5 mt-2 space-y-1.5 text-[14px]">
              <li>이름, 학교, MBTI, 알게 된 경로</li>
              <li>다녔던 국어 학원, 내신 원점수와 등급, 모의고사 성적</li>
              <li>어려운 영역과 그 이유 (긴 글, 시간 부족, 긴장)</li>
              <li>상담지를 PDF로 만들어 바로 단톡에 올리기<br><span class="text-on-surface-variant text-[13px]">파일명: YYMMDD_강의명_학생명_상담담당자명</span></li>
              <li>솔라피 주소록에 학생과 학부모 모두 추가하기</li>
              <li>학습 진단 하게 하기, 신규 문자 나갔는지 확인하기</li>
            </ol>
            <p class="text-[13.5px] mt-2.5 text-on-surface-variant">쉬는 시간에만 하면 몰립니다. <b>일찍 온 학생부터 바로</b> 시작하세요.</p></details>
          ${gs.map(g => { const who = App.classStaff(g, date); const done = g.all.filter(x => x.done); return `<section class="mb-5">
            <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mb-1"><h4 class="font-extrabold text-[17px]">${g.name}</h4><span class="font-semibold text-[13.5px]">${g.time}</span><span class="ml-auto font-bold text-[14px] ${g.left.length ? 'text-red-400' : 'text-secondary'}">${g.left.length ? g.left.length + '명 남음' : '완료'}</span></div>
            <p class="text-[13.5px] text-on-surface-variant mb-1.5">담당 <b>${who.join(', ')}</b></p>
            ${g.left.map(({ s }) => `<div class="flex items-center justify-between gap-3 py-2.5 border-b border-outline-variant last:border-0">
              <div class="min-w-0"><b class="text-[16px]">${U.esc(s.name)}</b> <span class="text-on-surface-variant text-[13px]">${U.esc(s.school || '학교 확인 필요')}</span></div>
              <button class="btn btn-primary !py-1.5 !px-3.5 text-[13.5px] shrink-0" data-cs="on" data-id="${U.esc(s.id)}">상담 완료</button></div>`).join('')}
            ${done.length ? `<details class="mt-2" data-done="${g.start}" ${opened.has(g.start) ? 'open' : ''}><summary class="cursor-pointer text-[13.5px] text-on-surface-variant">끝난 학생 ${done.length}명</summary>
              ${done.map(({ s, done: r }) => `<div class="flex items-center justify-between gap-3 py-1.5 text-[13.5px]"><span>${U.esc(s.name)} <span class="text-on-surface-variant">✓ ${U.esc(r.by)} ${U.esc(r.at)}</span></span>
              <button class="btn btn-ghost !py-0.5 !px-2 text-[12.5px]" data-cs="off" data-id="${U.esc(s.id)}">취소</button></div>`).join('')}</details>` : ''}</section>`; }).join('')}
          <div class="flex flex-wrap items-center justify-between gap-3"><span class="text-[13px] text-on-surface-variant">${n ? '모두 끝날 때까지 수업 날 계속 다시 뜹니다.' : ''}</span><button class="btn btn-ghost ml-auto" id="cs-close">닫기</button></div></div>`;
      box.scrollTop = top;
      body.querySelector('#cs-close').addEventListener('click', close);
      body.querySelector('#cs-ask').addEventListener('toggle', e => { asked = !e.target.open; });
      body.querySelectorAll('[data-done]').forEach(d => d.addEventListener('toggle', () => { d.open ? opened.add(d.dataset.done) : opened.delete(d.dataset.done); }));
      body.querySelectorAll('[data-cs]').forEach(b => b.addEventListener('click', async () => {
        b.disabled = true;
        const on = b.dataset.cs === 'on', detail = on ? JSON.stringify({ by: App.name, at: U.today().slice(5) }) : '';
        const ok = await App.act('upsertTask', { id: PRE + b.dataset.id, title: '[시스템] 기초 상담', status: '완료', assignee: '', detail });
        if (!ok) { b.disabled = false; return; }
        redraw(); sync(redraw);
      }));
    };
    const redraw = () => { draw(); bar(); if (App.view === 'tasks') board(document.getElementById('counsel-board')); };
    const close = () => { App.closeModal(); Watch.check(); };
    draw(); if (fresh) sync(redraw);
  }
  let asked = false; const opened = new Set();   // 접고 편 상태를 다시 그려도 그대로 둔다

  // 수업 날에는 어느 화면에서나 맨 위에 붉은 띠를 둔다
  function bar() {
    document.getElementById('cs-strip')?.remove();
    const gs = groups(U.today()), n = left(gs); if (!n) return;
    const view = document.getElementById('view'), el = document.createElement('button');
    el.id = 'cs-strip'; el.type = 'button';
    el.innerHTML = `<span class="material-symbols-outlined text-[24px]">campaign</span><span class="flex-1 text-left">${titleOf(gs)} <b>${n}명 남음</b></span><span class="cs-open">명단 열기</span>`;
    el.addEventListener('click', () => popup(U.today(), true));
    view.parentElement.insertBefore(el, view);
  }

  function board(el) {
    const date = el && nextDate(); if (!el) return;
    if (!date) { el.innerHTML = ''; return; }
    const gs = groups(date), now = date === U.today();
    el.innerHTML = `<section class="cs-card mb-6"><div class="flex flex-wrap items-center gap-3"><span class="material-symbols-outlined text-[34px]">campaign</span>
      <div class="flex-1 min-w-[200px]"><h2 class="font-extrabold text-[19px] leading-tight">${titleOf(gs)}</h2>
        <p class="text-[14px] mt-1">${now ? '오늘' : md(date) + ' (' + U.dayName(date) + ')'} ${gs.filter(g => g.left.length).map(g => `${g.name} <b>${g.left.length}명</b>`).join(', ')}</p></div>
      <button class="cs-open" id="cs-list">명단 열기</button></div></section>`;
    el.querySelector('#cs-list').addEventListener('click', () => popup(date, true));
  }

  // 화면을 그릴 때마다: 로그인 직후, 홈이나 조교 확인에 새로 들어올 때 창을 띄운다
  function check() {
    bar();
    if (!watching) { watching = true; setInterval(tick, 30000); }
    const entered = last === null || (App.view !== last && ['home', 'tasks'].includes(App.view)); const start = last === null; last = App.view;
    if (entered && !busy()) popup(U.today(), !start);
  }
  const busy = () => !!document.getElementById('modal-root').innerHTML;
  // 수업 1시간 전부터 끝나고 30분 뒤까지 10분마다. 원장님 화면은 교실에 비칠 수 있어 저절로 다시 뜨지 않는다
  function tick() {
    if (App.role === 'master' || !App.db || busy() || Date.now() - shownAt < AGAIN) return;
    if (!document.getElementById('pin-gate').classList.contains('hidden')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName) && document.activeElement.type !== 'checkbox') return; // 쓰는 중이면 기다린다
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), min = t => +t.slice(0, 2) * 60 + +t.slice(3);
    if (groups(U.today()).some(g => g.left.length && m >= min(g.start) - 60 && m <= min(g.end) + 30)) popup(U.today());
  }
  return { check, board, groups, tick };
})();
