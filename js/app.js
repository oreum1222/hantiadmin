// ═══ 운영 허브 코어: 상태 · 라우터 · 로그인 · 공용 UI ═══
window.Views = window.Views || {};

// ── 유틸 ──
window.U = {
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  dayName(dateStr) { if (!dateStr) return ''; return ['일', '월', '화', '수', '목', '금', '토'][new Date(dateStr + 'T00:00:00').getDay()]; },
  fmtD(dateStr) { if (!dateStr) return '—'; const [y, m, d] = dateStr.split('-'); return `${+m}/${+d} (${U.dayName(dateStr)})`; },
  attChip(status) {
    const map = { '출석': 'text-secondary bg-secondary-fixed/60 border-secondary/25', '지각': 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30', '결석': 'text-red-400 bg-red-400/10 border-red-400/30', '보강': 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30', '사유': 'text-blue-400 bg-blue-400/10 border-blue-400/30', '온라인': 'text-purple-400 bg-purple-400/10 border-purple-400/30' };
    return `<span class="chip border ${map[status] || 'text-on-surface-variant border-outline-variant'}">${U.esc(status)}</span>`;
  },
  mkLabel(status) { return HubYear.cur ? status : CONFIG.MAKEUP_LABEL[status] || status; },
  mkChip(status) {
    const map = { '필요': 'text-red-400 bg-red-400/10 border-red-400/30', '신청됨': 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30', '영상전달': 'text-blue-400 bg-blue-400/10 border-blue-400/30', '완료': 'text-secondary bg-secondary-fixed/60 border-secondary/25', '신청 안 함': 'text-on-surface-variant bg-surface-container-low border-outline-variant' };
    return `<span class="chip border ${map[status] || ''}">${U.esc(U.mkLabel(status))}</span>`;
  },
};

// ── 앱 상태 ──
window.App = {
  db: null, role: '', name: '', view: 'home',

  // DB 조회 헬퍼
  // 그 날짜의 담당 조교
  classAt(info, date) { return info && info.later && date >= info.later.from ? { ...info, ...info.later } : info; }, // 그 날짜의 수업 시간
  classStaff(info, date) { return info.staff.filter(x => x.from <= date).pop().who; },
  courseOf(id) { return App.db.courses.find(c => c.id === id); },
  studentOf(id) { return App.db.students.find(s => s.id === id); },
  sessionOf(id) { return App.db.sessions.find(s => s.id === id); },
  sessionsOf(courseId) { return App.db.sessions.filter(s => s.courseId === courseId).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.no - b.no)); },
  enrolledStudents(courseId) {
    return App.db.enrollments.filter(e => e.courseId === courseId)
      .map(e => App.studentOf(e.studentId)).filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  },
  coursesOf(studentId) { return App.db.enrollments.filter(e => e.studentId === studentId).map(e => App.courseOf(e.courseId)).filter(Boolean); },
  attOf(sessionId) { return App.db.attendance.filter(a => a.sessionId === sessionId); },
  mkOf(sessionId, studentId) { return App.db.makeups.find(m => m.sessionId === sessionId && m.studentId === studentId); },
  // 이 회차를 실제로 들었나: 출석, 지각, 그리고 보강까지 마친 온라인과 결석
  heard(r) { return ['출석', '지각'].includes(r.status) || App.mkOf(r.sessionId, r.studentId)?.status === '완료'; },
  // 회차 출결 요약: present = 들은 학생 / total = 기록된 인원 / issue = 보강이 남은 학생('보강 안 함'으로 닫은 학생은 뺌)
  attSummary(sessionId) {
    const recs = App.attOf(sessionId);
    if (!HubYear.cur) {
      const left = recs.filter(r => !App.heard(r));
      return { present: recs.length - left.length, total: recs.length, issue: left.filter(r => App.mkOf(r.sessionId, r.studentId)?.status !== CONFIG.MAKEUP_SKIP).length };
    }
    // 2026 보관: 그때 기준 그대로
    const mk = {}; App.db.makeups.forEach(m => { if (m.sessionId === sessionId) mk[m.studentId] = m; });
    let present = 0;
    recs.forEach(r => {
      if (['출석', '지각', '온라인', '보강'].includes(r.status)) present++;
      else if (r.status === '결석') { const m = mk[r.studentId]; if (m && m.status && m.status !== '필요' && m.status !== CONFIG.MAKEUP_SKIP) present++; } // 보강 신청/전달/완료 → 출석 인정('신청 안 함'은 제외)
    });
    return { present, total: recs.length, issue: recs.length - present };
  },
  // 후발 등록 학생의 수강 시작일 (이 날짜 이전 회차는 '수강 전')
  enrollStart(studentId) { return (window.ENROLL_START || {})[studentId] || ''; },
  // 학생의 수강 시작 회차 번호(해당 강좌에서 시작일 이후 첫 비영상 회차)
  startSessionNo(courseId, studentId) {
    const st = App.enrollStart(studentId); if (!st) return null;
    const first = App.sessionsOf(courseId).filter(s => !s.isVideo).find(s => (s.date || '') >= st);
    return first ? first.no : null;
  },

  // 강좌 출석률 (기록이 있는 회차 기준, 실제로 들은 회차의 비율. 2026 보관은 그때 기준)
  attRate(courseId) {
    const sids = App.sessionsOf(courseId).map(s => s.id);
    const recs = App.db.attendance.filter(a => sids.includes(a.sessionId));
    if (!recs.length) return null;
    const ok = recs.filter(r => HubYear.cur ? ['출석', '지각', '온라인', '보강'].includes(r.status) : App.heard(r)).length;
    return Math.round(ok / recs.length * 100);
  },

  // ── 진행/종강 강좌 구분 ──
  ORGS: [['oreum', '[오름] 국어'], ['mexx', 'MEXX']],
  orgOf(courseId) { return App.senderKeyOf(courseId) === 'hanti' ? 'mexx' : 'oreum'; },
  // 화면 위쪽 탭. items = [{ href, on, label, icon, id }], id를 주면 이름 옆에 숫자 칸을 둔다
  tabBar(items, name) {
    return `<nav class="tabs mb-6" aria-label="${name}">${items.map(t => `<a href="${t.href}" class="tab ${t.on ? 'on' : ''}" ${t.on ? 'aria-current="page"' : ''}>
      ${t.icon ? `<span class="material-symbols-outlined text-[18px]">${t.icon}</span>` : ''}<span>${t.label}${t.id ? `<b id="${t.id}"></b>` : ''}</span></a>`).join('')}</nav>`;
  },
  courseEnded(id) { return (CONFIG.ENDED_COURSES || []).includes(id); },
  activeCourses() { return App.db.courses.filter(c => !App.courseEnded(c.id)); },
  endedCourses() { return App.db.courses.filter(c => App.courseEnded(c.id)); },
  // 종강 항목을 접어두는 공용 토글 (클릭하면 펼쳐짐). opened=true면 기본 펼침.
  endedBox(count, innerHTML, opened) {
    return `<details class="group mt-4"${opened ? ' open' : ''}>
      <summary class="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none rounded-xl border border-outline-variant bg-surface-container-low/40 hover:bg-surface-container-low transition-colors px-5 py-3.5 flex items-center justify-between gap-2">
        <span class="flex items-center gap-2 font-bold text-[14px] text-on-surface-variant"><span class="material-symbols-outlined text-[19px]">inventory_2</span>종강 강좌 <span class="chip border border-outline-variant text-on-surface-variant">${count}</span><span class="text-[12px] font-normal opacity-70">클릭하여 펼치기</span></span>
        <span class="material-symbols-outlined text-on-surface-variant transition-transform duration-200 group-open:rotate-180">expand_more</span>
      </summary>
      <div class="mt-3">${innerHTML}</div>
    </details>`;
  },

  // ── 문자 발송 ──
  // 강좌 → 발신 구분('hanti'|'oreum') 및 표시 번호
  senderKeyOf(courseId) { return /^y27-mexx-/.test(courseId || '') || (CONFIG.MEXX_COURSES || []).includes(courseId) ? 'hanti' : 'oreum'; },
  senderNumberOf(key) { return key === 'oreum' ? CONFIG.SENDER_OREUM : CONFIG.SENDER_HANTI; },
  // 과제 검사(hwsys) 호출은 허브 서버 중계로만 한다(로그인 확인 후 서버가 API 키로 호출, 2026-09-18 보안 수정)
  async hwCall(hwAction, params) {
    return Auth.call('hwRelay', { hwAction, params: params || {} });
  },
  // Solapi 릴레이(hwsys)로 발송. dryRun=true면 실발송 없이 형식·대상만 확인.
  async sendSMS(messages, dryRun) {
    return App.hwCall('sendMessages', { dryRun: dryRun ? '1' : '0', messages: JSON.stringify(messages) });
  },
  // 문자 바이트 수(한글 2, 그 외 1) 및 SMS/LMS 판별
  smsBytes(text) { let b = 0; for (const ch of String(text || '')) b += ch.charCodeAt(0) > 127 ? 2 : 1; return b; },

  // ── [오름] 수강 신청 시트 자동 연동: 허브를 열면 서버가 시트를 읽어 수강생을 맞춘다(10분에 한 번) ──
  isSynced: id => ['y27-oreum-h2-suneung', 'y27-oreum-grammar', 'y27-oreum-litterm', 'y27-oreum-go3-fri', 'y27-oreum-go3-sat'].includes(id),
  _sync: null, _syncing: false,
  async rosterSync(force) {
    if (Api.isDemo() || HubYear.cur || App._syncing || !App.db.courses.some(c => App.isSynced(c.id))) return;
    App._syncing = true; App._drawSync();
    try {
      const j = await Auth.call('oreumSync', force ? { force: 1 } : {});
      if (!j.ok) throw new Error(j.error);
      App._sync = j.result;
      if (j.result.changed) {
        // 창이 떠 있거나 출결처럼 적는 중이면 기다렸다가, 끝나면 새로 받아 그린다
        const free = () => ['home', 'courses', 'students'].includes(location.hash.split('/')[0].slice(1) || 'home') && !document.getElementById('modal-root').innerHTML && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
        const n = j.result.changed;
        const put = async () => {
          if (!free()) return setTimeout(put, 1000);
          const db = await Api.load();
          if (!free()) return setTimeout(put, 1000);
          App.db = db; App.render(); App.toast(`수강 신청 시트에서 바뀐 ${n}건을 반영했습니다.`, 'ok');
        };
        put().catch(() => App.toast('바뀐 수강생이 있습니다. 새로고침하면 보입니다.', 'ok'));
      } else if (force) App.toast(j.result.error ? '시트를 읽지 못했습니다.' : '바뀐 수강생이 없습니다.', j.result.error ? 'err' : 'ok');
    } catch (e) { App._sync = { error: e.message || '연결하지 못했습니다.', log: [], held: [] }; }
    App._syncing = false; App._drawSync();
  },
  _drawSync() { const b = document.getElementById('roster-sync'); if (b) b.outerHTML = App.rosterSyncBox(); },
  rosterSyncBox() {
    const s = App._sync, at = t => { const m = String(t || '').match(/^\d+-(\d+)-(\d+)T(\d+:\d+)/); return m ? `${+m[1]}/${+m[2]} ${m[3]}` : ''; };
    const bad = s ? [s.error, ...(s.held || [])].filter(Boolean) : [];
    return `<section id="roster-sync" class="card p-4 mb-4 text-[13px]" aria-live="polite">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span><b>수강 신청 시트와 자동 연동</b> <span class="text-on-surface-variant">${App._syncing ? '확인하는 중입니다' : s && s.at ? '마지막 확인 ' + at(s.at) : s ? '확인하지 못했습니다' : '아직 확인하지 않았습니다'}</span></span>
        <button class="btn btn-ghost !py-1.5 !px-3 text-[12.5px]" onclick="App.rosterSync(true)" ${App._syncing ? 'disabled' : ''}>지금 확인</button>
      </div>
      ${bad.map(x => `<p class="text-amber-500 mt-2">${U.esc(x)}</p>`).join('')}
      ${s && (s.log || []).length ? `<details class="mt-2"><summary class="cursor-pointer text-on-surface-variant">최근 바뀐 수강생 ${s.log.length}건</summary>
        <ul class="mt-2 space-y-1">${s.log.map(l => `<li>${at(l.at)} <b>${U.esc(l.n)}</b> ${U.esc(l.c)}${l.t === '뺌' ? '에서 뺌' : '에 새로 넣음'}</li>`).join('')}</ul></details>` : ''}
    </section>`;
  },

  // ── 과제(숙제) 라이브 연동: 과제 검사 시스템에서 주차별 과제 범위 조회(세션당 1회 캐시) ──
  // 과제 검사 시스템 강좌 레지스트리(정의)를 가볍게 로드 — 6MB list 대신 courses.js(≈10KB)
  hwCourseList() {
    if (!window.__HW_COURSES) {
      window.__HW_COURSES = new Promise(resolve => {
        if (Array.isArray(window.COURSE_LIST)) return resolve(window.COURSE_LIST);
        const s = document.createElement('script');
        s.src = (CONFIG.HOMEWORK_SITE || 'https://oreum1222.github.io/homework/') + 'data/courses.js?cb=' + Date.now();
        s.onload = () => resolve(window.COURSE_LIST || []);
        s.onerror = () => resolve([]);
        document.head.appendChild(s);
      });
    }
    return window.__HW_COURSES;
  },
  // hwsysCourseId -> [{ w, label, area, date, month, status }]  (courses.js 기반)
  hwAssignments() {
    if (!window.__HW_ASSIGN) {
      window.__HW_ASSIGN = App.hwCourseList().then(list => {
        const out = {};
        (list || []).forEach(c => {
          const weeks = [];
          if (Array.isArray(c.weeks)) weeks.push(...c.weeks.map(w => ({ ...w })));
          if (Array.isArray(c.months)) c.months.forEach(m => (m.weeks || []).forEach(w => weeks.push({ ...w, month: m.month })));
          out[c.id] = weeks.map(w => ({ w: w.week, label: String(w.label || ''), area: w.area || '', date: w.date || '', month: w.month || '', status: w.status || '' }))
            .sort((a, b) => (a.month || '').localeCompare(b.month || '') || (a.w - b.w));
        });
        return out;
      }).catch(() => ({}));
    }
    return window.__HW_ASSIGN;
  },
  // 과제 검사 시스템 등록 명단 (courseId 기준, 헤더행 제외) — 54KB
  hwRoster() {
    if (!window.__HW_ROSTER) {
      window.__HW_ROSTER = App.hwCall('roster')
        .then(rows => (Array.isArray(rows) ? rows : []).filter(x => x.courseId && x.courseId !== 'courseId')).catch(() => []);
    }
    return window.__HW_ROSTER;
  },
  // 미완료(독려 대상) 큐 — 28KB
  hwPending() {
    if (!window.__HW_PENDING) {
      window.__HW_PENDING = App.hwCall('pending')
        .then(rows => Array.isArray(rows) ? rows.filter(x => x && x.name && x.name !== '실험용' && x.name !== '[실험용]') : []).catch(() => []);
    }
    return window.__HW_PENDING;
  },
  // 과제 검사 제출 결과(완수율·정답률·틀린문항·오답상세·코멘트) — 대용량 list(≈6MB) 1회 로드·캐시
  hwSubmissions() {
    if (!window.__HW_LIST) {
      window.__HW_LIST = App.hwCall('list')
        .then(d => { const rows = Array.isArray(d) ? d : (d && d.rows) || []; return rows.filter(x => x && x.name && String(x.name).indexOf('실험용') < 0 && String(x.name).indexOf('테스트') < 0); })
        .catch(() => []);
    }
    return window.__HW_LIST;
  },
  // 학교명 정규화(표기차 흡수) · 전화 뒤 4자리 — 동명이인 구분용
  hwSchoolNorm(s) { return String(s || '').replace(/\s/g, '').replace(/고?등학교$/, '고').replace(/고고$/, '고').replace(/외국어고$/, '외고'); },
  // 조교에게는 번호가 '010-****-1234'로 가려져 온다. 가려진 번호도 있는 번호로 본다
  hasPhone(p) { return String(p || '').replace(/\D/g, '').length >= 9 || /\*{4}-\d{4}$/.test(String(p || '')); },
  phone4(p) { const d = String(p || '').replace(/\D/g, ''); return d.slice(-4); },
  hwBaseName(n) { return String(n || '').split('(')[0].replace(/\s/g, '').trim(); },
  // 한 학생(허브)의 hwsys 제출들 — 이름(괄호 제거)+학교로 매칭(학교 다르면 제외 → 동명이인 분리)
  hwForStudent(rows, stu) {
    const bn = App.hwBaseName(stu.name), sc = App.hwSchoolNorm(stu.school);
    return (rows || []).filter(r => {
      if (App.hwBaseName(r.name) !== bn) return false;
      const rsc = App.hwSchoolNorm(r.school);
      if (sc && rsc) return sc === rsc;   // 양쪽 학교 있으면 일치해야
      return true;                         // 한쪽 미상이면 이름만으로 허용
    });
  },

  // ── 액션 실행 (저장 중 토스트 → 성공/실패) ──
  async act(action, payload, okMsg) {
    if (HubYear.cur) { App.toast(HubYear.cur + ' 보관 기록은 보기 전용입니다. 고치려면 현재 학년도로 돌아가 주세요.', 'err'); return false; }
    try {
      await Api.action(App.db, action, payload);
      if (okMsg) App.toast(okMsg, 'ok');
      return true;
    } catch (e) {
      App.toast('저장 실패: ' + e.message + ' — 다시 시도해 주세요.', 'err');
      return false;
    }
  },

  // ── 토스트 ──
  toast(msg, kind = 'ok') {
    const wrap = document.getElementById('toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = `<span class="material-symbols-outlined text-[18px] ${kind === 'ok' ? 'text-secondary' : 'text-red-400'}">${kind === 'ok' ? 'check_circle' : 'error'}</span><span>${U.esc(msg)}</span>`;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, 2600);
  },

  // ── 모달 ──
  modal(html) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-back" id="modal-back"><div class="modal-box p-6">${html}</div></div>`;
    root.querySelector('#modal-back').addEventListener('click', e => { if (e.target.id === 'modal-back') App.closeModal(); });
    return root;
  },
  closeModal() { document.getElementById('modal-root').innerHTML = ''; },

  // ── 라우터 ──
  MENUS: [
    { id: 'home', label: '홈', icon: 'space_dashboard' },
    { id: 'tasks', label: '조교 확인', icon: 'checklist' },
    { id: 'courses', label: '강의', icon: 'menu_book' },
    { id: 'students', label: '학생', icon: 'groups' },
    { id: 'admissions', label: '입시', icon: 'account_balance' },
    { id: 'attendance', label: '출결', icon: 'fact_check' },
    { id: 'makeup', label: '보강', icon: 'event_repeat' },
    { id: 'notices', label: '공지', icon: 'campaign' },
    { id: 'message', label: '문자 발송', icon: 'sms' },
    { id: 'diagnosis', label: '성향 진단', icon: 'psychology' },
    { id: 'homework', label: '과제', icon: 'assignment_turned_in' },
    { id: 'review', label: '복습시험', icon: 'quiz', url: 'https://oreum1222.github.io/oreum-study/dashboard.html' },
    { id: 'accounts', label: '계정 관리', icon: 'lock', master: true },
  ].filter(m => !HubYear.cur || m.id !== 'tasks'), // 조교 확인란은 보관하지 않고 현재 학년도에서만 쓴다
  navigate(view) { location.hash = '#' + view; },
  render() {
    const hash = (location.hash || '#home').slice(1).split('/')[0];
    App.view = App.MENUS.some(m => m.id === hash && !m.url && (!m.master || App.role === 'master')) ? hash : 'home';
    // 네비 활성 표시
    document.querySelectorAll('#side-nav .nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === App.view));
    document.querySelectorAll('#bottom-nav .bottom-nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === App.view));
    const main = document.getElementById('view');
    main.innerHTML = '';
    main.className = main.className.replace(' view-fade', '');
    void main.offsetWidth; // 리플로우로 애니메이션 재시작
    main.className += ' view-fade';
    Views[App.view](main);
    Counsel.check();
    Watch.check();
  },

  // 뷰 새로고침 (저장 후 화면 갱신)
  refresh() { App.render(); },
};

// ── 부팅 ──
(function boot() {
  const gate = document.getElementById('pin-gate');
  const shell = document.getElementById('app-shell');
  const errEl = document.getElementById('pin-error');

  HubYear.draw();
  // 네비 구성
  const sideNav = document.getElementById('side-nav');
  sideNav.innerHTML = App.MENUS.map(m =>
    m.url
      ? `<a class="nav-item" href="${m.url}" target="_blank" rel="noopener"><span class="material-symbols-outlined text-[20px]">${m.icon}</span>${m.label}<span class="material-symbols-outlined text-[15px] ml-auto opacity-60">open_in_new</span></a>`
      : `<div class="nav-item" data-view="${m.id}"><span class="material-symbols-outlined text-[20px]">${m.icon}</span>${m.label}</div>`).join('');
  const bottomNav = document.getElementById('bottom-nav');
  bottomNav.innerHTML = App.MENUS.map(m =>
    m.url
      ? `<a class="bottom-nav-item" href="${m.url}" target="_blank" rel="noopener"><span class="material-symbols-outlined text-[22px]">${m.icon}</span>${m.label}</a>`
      : `<div class="bottom-nav-item" data-view="${m.id}"><span class="material-symbols-outlined text-[22px]">${m.icon}</span>${m.label}</div>`).join('');
  bottomNav.style.gridTemplateColumns = `repeat(${App.MENUS.length}, minmax(0, 1fr))`; // 메뉴 수에 맞춰 열 수 자동 조정
  // ── 모바일 사이드바 서랍 ──
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  function openDrawer() { sidebar.classList.add('open'); backdrop.classList.remove('hidden'); }
  function closeDrawer() { sidebar.classList.remove('open'); backdrop.classList.add('hidden'); }
  document.getElementById('nav-toggle')?.addEventListener('click', openDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  App.closeDrawer = closeDrawer;

  document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => { App.navigate(el.dataset.view); App.closeDrawer && App.closeDrawer(); }));
  // 서랍 안의 외부 링크(복습시험 등) 클릭 시에도 닫기
  document.querySelectorAll('#side-nav a').forEach(a => a.addEventListener('click', () => App.closeDrawer && App.closeDrawer()));

  // 테마 토글
  function toggleTheme() {
    const d = document.documentElement;
    const toLight = d.classList.contains('dark');
    d.classList.toggle('dark', !toLight); d.classList.toggle('light', toLight);
    localStorage.setItem('hub-theme', toLight ? 'light' : 'dark');
    document.querySelector('meta[name=theme-color]').content = toLight ? '#E9EEF5' : '#141E2F';
  }
  ['theme-toggle', 'theme-toggle-m'].forEach(id => document.getElementById(id)?.addEventListener('click', toggleTheme));
  // 잠금
  function lock() { Auth.logout().finally(() => location.reload()); }
  ['logout-btn', 'logout-btn-m'].forEach(id => document.getElementById(id)?.addEventListener('click', lock));

  document.getElementById('pw-btn').addEventListener('click', () => { App.closeDrawer(); Auth.changePasswordModal(); });

  // 학생 데이터 스냅샷은 공개 파일로 두지 않고 로그인 뒤 서버(action=snapshots)에서만 받는다(2026-09-27).
  // 실패해도 대시보드는 열리고 해당 칸만 빈다.
  async function loadSnapshots() {
    if (Api.isDemo()) return;
    try {
      const s = (await Auth.read('snapshots')).snapshots || {};
      window.ADMISSIONS = s.admissions || {};
      window.ADMISSIONS_FINAL = s.admissionsFinal || {};
      window.SUNEUNG = s.suneung || {};
      window.REVIEW = s.review || {};
      window.ENROLL_START = s.enrollStart || {};
      window.FA_SNAPSHOT = s.fa || [];
    } catch (e) { console.warn('스냅샷 로드 실패', e); }
  }

  // 로그인된 사람으로 화면을 연다. 쓰던 중 시간이 지나 같은 사람이 다시 로그인했으면 쓰던 화면을 그대로 이어 준다.
  async function enter(me) {
    if (App.db) {
      if (App.name !== me.name) { location.reload(); return; }
      gate.classList.add('hidden'); App.toast('다시 로그인했습니다. 저장하지 못한 내용은 다시 저장해 주세요.', 'ok');
      return;
    }
    App.role = me.role; App.name = me.name;
    if (CONFIG.STAFF.includes(me.name)) localStorage.setItem('hanti-admin-worker', me.name); // 확인자 기본값 = 로그인한 사람
    document.querySelectorAll('[data-view="accounts"]').forEach(el => el.classList.toggle('hidden', me.role !== 'master'));
    document.getElementById('role-badge').innerHTML =
      `<span class="material-symbols-outlined text-[14px]">${me.role === 'master' ? 'workspace_premium' : 'badge'}</span>${U.esc(me.name)}`;
    document.getElementById('mode-badge').textContent = Api.isDemo() ? '데모 모드 · 이 기기에만 저장됩니다' : '1시간 쓰지 않으면 자동으로 로그아웃됩니다';
    try {
      [App.db] = await Promise.all([Api.load(), loadSnapshots()]);
    } catch (e) {
      gate.classList.remove('hidden'); shell.classList.add('hidden');
      errEl.textContent = e.code === 'AUTH' ? e.message : '데이터 로드 실패: ' + e.message;
      return;
    }
    gate.classList.add('hidden'); shell.classList.remove('hidden');
    App.render();
    App.rosterSync();
  }

  window.addEventListener('hashchange', () => { if (App.db) App.render(); });
  Auth.start({ gate, errEl, enter });
})();
