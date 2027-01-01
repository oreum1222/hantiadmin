// ═══ 보강 관리 ═══
// 출결에서 결석이나 온라인을 누르면 여기로 넘어온다. 다음 할 일 하나만 크게 보여 준다.
//   결석   → 보강 정하기 → 온라인으로 / 직접 와서 들음 / 보강 안 함
//   온라인 → 영상 보내기 → 수강 확인 → 보강 들음
Views.makeup = function (el) {
  const SKIP = CONFIG.MAKEUP_SKIP, old = HubYear.cur;
  let filter = Views._mkFilter || '남은 보강'; // '남은 보강' | 각 상태 | '전체'

  const all = App.db.makeups
    .map(m => ({ m, st: App.studentOf(m.studentId), ss: App.sessionOf(m.sessionId), c: App.courseOf(m.courseId) }))
    .filter(x => x.st)
    .sort((a, b) => (b.ss?.date || '').localeCompare(a.ss?.date || '') || a.st.name.localeCompare(b.st.name, 'ko'));
  const open = x => !CONFIG.MAKEUP_CLOSED.includes(x.m.status);
  const pick = f => f === '전체' ? all : f === '남은 보강' ? all.filter(open) : all.filter(x => x.m.status === f);
  const TABS = ['남은 보강', ...CONFIG.MAKEUP_FLOW, SKIP, '전체'];

  // 상태마다 누를 수 있는 것: [단추 이름, 바꿀 값, 주 단추인지]
  const ONLINE = { status: '신청됨', method: '온라인' }, UNDO = { status: '필요', method: '' };
  const actions = m => ({
    '필요': [['온라인으로', ONLINE, 1], ['직접 와서 들음', { status: '완료', method: '대면' }], ['보강 안 함', { status: SKIP, method: '' }]],
    '신청됨': [['영상 보냄', { status: '영상전달' }, 1], ['다시 정하기', UNDO]],
    '영상전달': [['다 들음', { status: '완료' }, 1], ['아직 안 보냄', { status: '신청됨' }]],
    '완료': [['되돌리기', m.method === '온라인' ? { status: '영상전달' } : UNDO]],
    [SKIP]: [['다시 정하기', UNDO]],
  }[m.status] || []);

  el.innerHTML = `
  <div class="mb-6">
    <h1 class="text-2xl font-extrabold tracking-tight">보강 관리</h1>
    ${old ? '' : `<p class="text-on-surface-variant text-[14px] mt-1">출결에서 온라인이나 결석을 누른 학생이 자동으로 올라옵니다. 수업을 들은 것을 확인하면 남은 보강에서 빠집니다.</p>
    <dl class="at-help !mt-4 !mb-0">
      <div><dt>온라인</dt><dd>영상 보내기 → 수강 확인 → 보강 들음</dd></div>
      <div><dt>결석</dt><dd>보강 정하기 → 온라인으로, 직접 와서 들음, 보강 안 함</dd></div>
    </dl>`}
  </div>
  <div class="flex flex-wrap gap-2 mb-4">
    ${TABS.map(f => `<button class="btn btn-ghost !py-1.5 !px-3.5 text-[13px] mk-filter" data-f="${f}">${U.esc(U.mkLabel(f))} <span class="opacity-70">${pick(f).length}</span></button>`).join('')}
  </div>
  <div id="mk-list" class="space-y-3"></div>`;

  const card = ({ m, st, ss, c }) => `
    <div class="card p-4 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <button class="font-bold text-[15px] hover:text-secondary" onclick="location.hash='#students/${st.id}'">${U.esc(st.name)}</button>
          ${U.mkChip(m.status)}
          ${m.method ? `<span class="chip border border-outline-variant text-on-surface-variant">${m.method === '대면' ? '직접 와서' : U.esc(m.method)}</span>` : ''}
        </div>
        <div class="text-on-surface-variant text-[13px] mt-1">
          ${U.esc(c?.name || '')}, ${ss ? ss.no + '회차 ' + U.fmtD(ss.date) : '회차 정보 없음'}${m.doneAt ? `, <span class="text-secondary">${U.fmtD(m.doneAt)} 들음</span>` : ''}
          ${m.memo ? `<div class="mt-0.5">${U.esc(m.memo)}</div>` : ''}
        </div>
      </div>
      ${old ? '' : `<div class="flex gap-1.5 flex-wrap">
        ${actions(m).map(([label, , main], i) => `<button class="btn ${main ? 'btn-primary' : 'btn-ghost'} !py-1.5 !px-3 text-[13px] mk-step" data-id="${m.id}" data-i="${i}">${label}</button>`).join('')}
        <button class="btn btn-ghost !py-1.5 !px-3 text-[13px] mk-memo" data-id="${m.id}">메모</button>
      </div>`}
    </div>`;

  // 서버가 회차와 학생으로 항목을 찾도록 함께 보낸다(방금 저장한 항목은 화면과 서버의 번호가 다르다)
  const save = async (m, p, msg) => {
    if (await App.act('setMakeup', { id: m.id, sessionId: m.sessionId, studentId: m.studentId, ...p }, msg)) { App.closeModal(); App.refresh(); }
    else el.querySelectorAll('.mk-step').forEach(b => { b.disabled = false; });
  };
  const byId = id => App.db.makeups.find(x => x.id === id);

  function rows() {
    const list = pick(filter), act = list.filter(x => !App.courseEnded(x.c?.id)), end = list.filter(x => App.courseEnded(x.c?.id));
    el.querySelectorAll('.mk-filter').forEach(b => { const on = b.dataset.f === filter; b.classList.toggle('btn-primary', on); b.classList.toggle('btn-ghost', !on); b.setAttribute('aria-pressed', on); });
    document.getElementById('mk-list').innerHTML = (act.length ? act.map(card).join('')
      : `<div class="card p-8 text-center text-on-surface-variant text-[14px]">${filter === '남은 보강' ? '남은 보강이 없습니다.' : '해당하는 학생이 없습니다.'}</div>`)
      + (end.length ? App.endedBox(end.length, `<div class="space-y-3">${end.map(card).join('')}</div>`) : '');
    el.querySelectorAll('.mk-step').forEach(b => b.addEventListener('click', () => {
      const m = byId(b.dataset.id), [label, p] = actions(m)[b.dataset.i];
      el.querySelectorAll('.mk-step').forEach(x => { x.disabled = true; });
      save(m, { ...p, by: App.name || '스태프' }, `${App.studentOf(m.studentId)?.name || ''} 학생: ${label}`);
    }));
    el.querySelectorAll('.mk-memo').forEach(b => b.addEventListener('click', () => memo(byId(b.dataset.id))));
  }
  el.querySelectorAll('.mk-filter').forEach(b => b.addEventListener('click', () => { filter = Views._mkFilter = b.dataset.f; rows(); }));
  rows();

  function memo(m) {
    App.modal(`
      <h3 class="font-extrabold text-lg mb-1">보강 메모</h3>
      <p class="text-on-surface-variant text-[13px] mb-4">${U.esc(App.studentOf(m.studentId)?.name || '')}, ${U.esc(App.courseOf(m.courseId)?.name || '')}</p>
      <label class="lbl" for="mk-memo">빠진 이유, 보낸 영상, 언제 와서 들었는지</label>
      <textarea id="mk-memo" class="fld" rows="3">${U.esc(m.memo)}</textarea>
      <div class="flex justify-end gap-2 mt-5">
        <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
        <button class="btn btn-primary" id="mk-save">저장</button>
      </div>`);
    document.getElementById('mk-save').onclick = () => save(m, { memo: document.getElementById('mk-memo').value.trim() }, '메모를 저장했습니다.');
  }
};
