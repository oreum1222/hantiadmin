// ═══ 확인이 필요한 학생 ═══
// 허브 학생 자료에서 빈칸이나 맞지 않는 곳을 스스로 찾아 로그인할 때, 조교 확인에 들어올 때, 새로 잡힐 때 창을 띄운다.
// 자료를 채우면 저절로 사라진다. 사람이 판단할 일(동명이인, 직접 올린 것)은 '확인했어요'를 눌러야 사라진다.
// 직접 올린 것과 확인 기록은 숨김 태스크 sys-watch.detail(JSON {manual:[{id,sid,text,by,at}], done:{key:{by,at}}})에만 둔다. 학생 실명을 이 파일에 적지 말 것.
window.Watch = (function () {
  const REC = 'sys-watch';
  const seen = new Set();      // 이번 접속에서 이미 창으로 띄운 것
  let resume = false;          // 창에서 '채우기'로 갔으면 저장 뒤 남은 학생을 이어서 띄운다
  let opened = false;          // 조교 확인 화면의 명단을 펴 두었는지
  let last = '';               // 직전 화면(조교 확인에 새로 들어왔는지 본다)
  const today = () => U.today().slice(5);

  function state() {
    const rec = (App.db.tasks || []).find(t => t.id === REC);
    let s = {}; try { s = JSON.parse((rec && rec.detail) || '{}') || {}; } catch (_) { }
    return { manual: s.manual || [], done: s.done || {} };
  }
  const save = (s, msg) => App.act('upsertTask', { id: REC, title: '[시스템] 확인이 필요한 학생', status: '완료', assignee: '', detail: JSON.stringify(s) }, msg);

  // [{ s, items: [{ key, text, tap }] }] tap이 있으면 사람이 눌러야 사라지는 항목
  function find() {
    if (HubYear.cur || !App.db) return [];
    const st = state(), list = App.db.students.filter(s => s.status !== '퇴원'), same = {};
    list.forEach(s => { const n = App.hwBaseName(s.name); (same[n] = same[n] || []).push(s); });
    return list.map(s => {
      const g = String(s.grade || '').trim(), sc = String(s.school || '').trim(), items = [];
      const add = (k, text, tap) => { const key = s.id + '|' + k; if (!tap || !st.done[key]) items.push({ key, text, tap }); };
      if (!g) add('grade', '학년이 비어 있음'); else if (/확인/.test(g)) add('grade', g);
      if (!sc || sc === '기타') add('school', '학교가 비어 있음');
      else if (/중(학교)?$/.test(sc) && /고\s*[1-3]/.test(g) && !/예비\s*고\s*1/.test(g)) add('school', '고등학생인데 학교가 중학교로 적혀 있음');
      if (!App.hasPhone(s.parentPhone)) add('pphone', '학부모 번호가 없어 문자를 못 받음');
      if (!App.hasPhone(s.phone)) add('phone', '학생 번호가 없음');
      const twins = same[App.hwBaseName(s.name)].filter(x => x.id !== s.id);
      if (twins.length) add('same' + twins.length, '이름이 같은 학생이 또 있음: ' + twins.map(x => x.school || '학교 모름').join(', '), true);
      st.manual.filter(x => x.sid === s.id).forEach(x => add('m' + x.id, x.text, true));
      return { s, items };
    }).filter(x => x.items.length).sort((a, b) => b.items.length - a.items.length || a.s.name.localeCompare(b.s.name, 'ko'));
  }

  function rows(list) {
    return list.map(({ s, items }) => {
      const cs = App.db.enrollments.filter(e => e.studentId === s.id).map(e => (App.courseOf(e.courseId) || {}).name).filter(Boolean);
      return `<div class="py-3.5 border-b border-outline-variant last:border-0">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0"><b class="text-[16px]">${U.esc(s.name)}</b> <span class="text-on-surface-variant text-[12.5px]">${U.esc([s.school, ...cs].filter(Boolean).join(', '))}</span></div>
          ${items.some(i => !i.tap) ? `<button class="btn btn-primary !py-1.5 !px-3 text-[13px] shrink-0" data-w="fill" data-id="${U.esc(s.id)}">채우기</button>` : ''}
        </div>
        ${items.map(i => `<div class="flex items-center justify-between gap-3 mt-1.5">
          <span class="flex items-start gap-1.5 text-[14px] text-red-400 font-semibold"><span class="material-symbols-outlined text-[18px] shrink-0">error</span><span>${U.esc(i.text)}</span></span>
          ${i.tap ? `<button class="btn btn-ghost !py-1 !px-2.5 text-[12.5px] shrink-0" data-w="done" data-key="${U.esc(i.key)}">확인했어요</button>` : ''}
        </div>`).join('')}
      </div>`;
    }).join('');
  }
  // after: 확인을 저장한 뒤 다시 그리는 일
  function wire(root, after, inPopup) {
    root.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.w === 'fill') { resume = !!inPopup; return Views._studentForm(b.dataset.id); }
      b.disabled = true;
      const st = state(); st.done[b.dataset.key] = { by: App.name, at: today() };
      if (await save(st, '확인한 것으로 남겼습니다.')) { badge(); after(); } else b.disabled = false;
    }));
  }

  function popup() {
    const list = find();
    if (!list.length) { App.closeModal(); return; }
    list.forEach(x => x.items.forEach(i => seen.add(i.key)));
    const root = App.modal(`<div role="alertdialog" aria-labelledby="w-title">
      <div class="flex items-center gap-3 mb-1"><span class="material-symbols-outlined text-red-400 text-[34px]">error</span>
        <h3 id="w-title" class="text-xl font-extrabold">확인이 필요한 학생 ${list.length}명</h3></div>
      <p class="text-[14px] text-on-surface-variant mb-2">다 채우거나 확인할 때까지 들어올 때마다 다시 뜹니다.</p>
      <div class="max-h-[55vh] overflow-y-auto pr-1">${rows(list)}</div>
      <div class="flex justify-end gap-2 mt-4">
        <button class="btn btn-ghost" id="w-later">나중에</button>
        ${App.view === 'tasks' ? '' : '<button class="btn btn-primary" id="w-go">조교 확인으로 가기</button>'}</div></div>`);
    root.querySelector('#w-later').addEventListener('click', App.closeModal);
    root.querySelector('#w-go')?.addEventListener('click', () => { last = 'tasks'; App.closeModal(); App.navigate('tasks'); });
    wire(root, () => { if (App.view === 'tasks') App.render(); popup(); }, true);
  }

  function badge() {
    const n = find().length;
    document.querySelectorAll('[data-view="tasks"]').forEach(el => {
      el.querySelector('.w-badge')?.remove();
      if (n) el.insertAdjacentHTML('beforeend', `<span class="w-badge" aria-label="확인이 필요한 학생 ${n}명">${n}</span>`);
    });
  }

  // 화면을 그릴 때마다 부른다. 새로 잡힌 것이 있거나 조교 확인에 새로 들어왔으면 창을 띄운다. 다른 창이 열려 있으면 다음 기회로 미룬다.
  function check() {
    badge();
    const entered = App.view === 'tasks' && last !== 'tasks'; last = App.view;
    if (document.getElementById('modal-root').innerHTML) return;
    const keys = find().flatMap(x => x.items.map(i => i.key));
    const go = resume; resume = false;
    if (keys.length && (go || entered || keys.some(k => !seen.has(k)))) popup();
  }

  function board(el) {
    const list = find();
    el.innerHTML = `<section class="card p-5 mb-6 ${list.length ? 'border-2 border-red-400/60 bg-red-400/5' : ''}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-bold text-[17px] flex items-center gap-2 ${list.length ? 'text-red-400' : ''}"><span class="material-symbols-outlined text-[22px]">${list.length ? 'error' : 'check_circle'}</span>확인이 필요한 학생${list.length ? ` ${list.length}명` : ' 없음'}</h2>
        <button class="btn btn-ghost !py-1.5 !px-3 text-[13px]" id="w-add">직접 올리기</button></div>
      ${list.length ? `<details class="mt-2" ${opened ? 'open' : ''}><summary class="cursor-pointer text-[14px] font-semibold">명단 보기</summary>${rows(list)}</details>` : ''}</section>`;
    el.querySelector('details')?.addEventListener('toggle', e => { opened = e.target.open; });
    wire(el, () => App.render());
    el.querySelector('#w-add').addEventListener('click', form);
  }

  function form() {
    const ss = App.db.students.filter(s => s.status !== '퇴원').sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    App.modal(`<h3 class="text-lg font-extrabold mb-3">확인할 학생 올리기</h3>
      <form id="w-form"><label class="lbl" for="w-sid">학생</label>
      <select id="w-sid" class="fld mb-3" required><option value="">고르세요</option>${ss.map(s => `<option value="${U.esc(s.id)}">${U.esc(s.name)} ${U.esc(s.school || '')}</option>`).join('')}</select>
      <label class="lbl" for="w-text">확인할 내용</label><textarea id="w-text" class="fld" rows="3" maxlength="200" required></textarea>
      <div class="flex gap-2 justify-end mt-4"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">취소</button><button class="btn btn-primary">올리기</button></div></form>`);
    document.getElementById('w-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const st = state(), v = id => document.getElementById(id).value.trim(); if (!v('w-text')) return;
      st.manual.push({ id: Date.now().toString(36), sid: v('w-sid'), text: v('w-text'), by: App.name, at: today() });
      if (await save(st, '올렸습니다. 모두에게 뜹니다.')) { App.closeModal(); App.refresh(); }
    });
  }
  return { check, board, find };
})();
