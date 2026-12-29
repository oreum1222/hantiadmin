// ═══ 운영 허브 코어: 상태 · 라우터 · PIN 게이트 · 공용 UI ═══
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
  mkChip(status) {
    const map = { '필요': 'text-red-400 bg-red-400/10 border-red-400/30', '신청됨': 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30', '영상전달': 'text-blue-400 bg-blue-400/10 border-blue-400/30', '완료': 'text-secondary bg-secondary-fixed/60 border-secondary/25', '신청 안 함': 'text-on-surface-variant bg-surface-container-low border-outline-variant' };
    return `<span class="chip border ${map[status] || ''}">${U.esc(status)}</span>`;
  },
};

// ── 앱 상태 ──
window.App = {
  db: null, pin: '', role: '', view: 'home',

  // DB 조회 헬퍼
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
  // 회차 출결 요약: 출석(보강 처리=출석 인정 포함) / 총원(기록된 인원). issue = 미연락(보강 미처리) 결석만.
  attSummary(sessionId) {
    const recs = App.attOf(sessionId);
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

  // 강좌 출석률 (기록이 있는 회차 기준, 출석+지각+온라인 = 출석 인정)
  attRate(courseId) {
    const sids = App.sessionsOf(courseId).map(s => s.id);
    const recs = App.db.attendance.filter(a => sids.includes(a.sessionId));
    if (!recs.length) return null;
    const ok = recs.filter(r => ['출석', '지각', '온라인', '보강'].includes(r.status)).length;
    return Math.round(ok / recs.length * 100);
  },

  // ── 진행/종강 강좌 구분 ──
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
  senderKeyOf(courseId) { return (CONFIG.MEXX_COURSES || []).includes(courseId) ? 'hanti' : 'oreum'; },
  senderNumberOf(key) { return key === 'oreum' ? CONFIG.SENDER_OREUM : CONFIG.SENDER_HANTI; },
  // 과제 검사(hwsys) 호출은 허브 서버 중계로만 한다(PIN 확인 후 서버가 API 키로 호출, 2026-09-18 보안 수정)
  async hwCall(hwAction, params) {
    const res = await fetch(CONFIG.SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ pin: App.pin, action: 'hwRelay', payload: { hwAction, params: params || {} } }),
    });
    return res.json();
  },
  // Solapi 릴레이(hwsys)로 발송. dryRun=true면 실발송 없이 형식·대상만 확인.
  async sendSMS(messages, dryRun) {
    return App.hwCall('sendMessages', { dryRun: dryRun ? '1' : '0', messages: JSON.stringify(messages) });
  },
  // 문자 바이트 수(한글 2, 그 외 1) 및 SMS/LMS 판별
  smsBytes(text) { let b = 0; for (const ch of String(text || '')) b += ch.charCodeAt(0) > 127 ? 2 : 1; return b; },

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
      await Api.action(App.db, App.pin, action, payload);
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
  ].filter(m => !HubYear.cur || m.id !== 'tasks'), // 조교 확인란은 보관하지 않고 현재 학년도에서만 쓴다
  navigate(view) { location.hash = '#' + view; },
  render() {
    const hash = (location.hash || '#home').slice(1).split('/')[0];
    App.view = App.MENUS.some(m => m.id === hash && !m.url) ? hash : 'home';
    // 네비 활성 표시
    document.querySelectorAll('#side-nav .nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === App.view));
    document.querySelectorAll('#bottom-nav .bottom-nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === App.view));
    const main = document.getElementById('view');
    main.innerHTML = '';
    main.className = main.className.replace(' view-fade', '');
    void main.offsetWidth; // 리플로우로 애니메이션 재시작
    main.className += ' view-fade';
    Views[App.view](main);
  },

  // 뷰 새로고침 (저장 후 화면 갱신)
  refresh() { App.render(); },
};

// ── 부팅 ──
(function boot() {
  const gate = document.getElementById('pin-gate');
  const shell = document.getElementById('app-shell');
  const input = document.getElementById('pin-input');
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
    localStorage.setItem('mexx-theme', toLight ? 'light' : 'dark');
  }
  ['theme-toggle', 'theme-toggle-m'].forEach(id => document.getElementById(id)?.addEventListener('click', toggleTheme));
  // 잠금
  function lock() { sessionStorage.removeItem('hanti-admin-auth'); location.reload(); }
  ['logout-btn', 'logout-btn-m'].forEach(id => document.getElementById(id)?.addEventListener('click', lock));

  // 학생 데이터 스냅샷은 공개 파일로 두지 않고 PIN 인증 후 서버(action=snapshots)에서만 받는다(2026-09-27).
  // 실패해도 대시보드는 열리고 해당 칸만 빈다.
  async function loadSnapshots(pin) {
    if (Api.isDemo()) return;
    try {
      const res = await fetch(CONFIG.SCRIPT_URL + '?pin=' + encodeURIComponent(pin) + '&action=snapshots' + HubYear.param + '&t=' + Date.now(), { cache: 'no-store' });
      const s = ((await res.json()) || {}).snapshots || {};
      window.ADMISSIONS = s.admissions || {};
      window.ADMISSIONS_FINAL = s.admissionsFinal || {};
      window.SUNEUNG = s.suneung || {};
      window.REVIEW = s.review || {};
      window.ENROLL_START = s.enrollStart || {};
      window.FA_SNAPSHOT = s.fa || [];
    } catch (e) { console.warn('스냅샷 로드 실패', e); }
  }

  async function enter(role, pin) {
    App.role = role; App.pin = pin;
    sessionStorage.setItem('hanti-admin-auth', JSON.stringify({ role, pin }));
    document.getElementById('role-badge').innerHTML =
      `<span class="material-symbols-outlined text-[14px]">${role === 'master' ? 'workspace_premium' : 'badge'}</span>${role === 'master' ? '가경T (마스터)' : '스태프'}`;
    document.getElementById('mode-badge').textContent = Api.isDemo() ? '데모 모드 · 이 기기에만 저장됩니다' : '라이브 · Google Sheets 연동';
    try {
      [App.db] = await Promise.all([Api.load(pin), loadSnapshots(pin)]);
    } catch (e) {
      gate.classList.remove('hidden'); shell.classList.add('hidden');
      errEl.textContent = '데이터 로드 실패: ' + e.message;
      return;
    }
    gate.classList.add('hidden'); shell.classList.remove('hidden');
    App.render();
  }

  async function tryPin() {
    const pin = input.value.trim();
    if (!pin) return;
    errEl.textContent = '';
    const r = await Api.auth(pin);
    if (r) enter(r.role, pin);
    else { errEl.textContent = 'PIN이 올바르지 않습니다.'; input.value = ''; input.focus(); }
  }
  document.getElementById('pin-submit').addEventListener('click', tryPin);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') tryPin(); });

  window.addEventListener('hashchange', () => { if (App.db) App.render(); });

  // 세션 유지 확인
  const saved = sessionStorage.getItem('hanti-admin-auth');
  if (saved) {
    try { const { role, pin } = JSON.parse(saved); enter(role, pin); return; } catch (e) { /* fallthrough */ }
  }
  gate.classList.remove('hidden');
  input.focus();
})();
