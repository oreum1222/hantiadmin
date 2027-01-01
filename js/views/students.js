// ═══ 학생 관리 ═══
Views.students = function (el) {
  const sub = (location.hash.split('/')[1] || '');
  if (sub) return renderStudent(el, sub);

  el.innerHTML = `
  <div class="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight">학생 관리</h1>
      <p class="text-on-surface-variant text-[14px] mt-1">재원 ${App.db.students.filter(s => s.status === '재원').length}명 · 전체 ${App.db.students.length}명</p>
    </div>
    <button class="btn btn-primary" onclick="Views._studentForm()"><span class="material-symbols-outlined text-[18px]">person_add</span>학생 추가</button>
  </div>

  <div class="card p-4 mb-4 flex flex-wrap gap-3 items-center">
    <div class="relative flex-1 min-w-[200px]">
      <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
      <input id="st-search" class="fld !pl-10" placeholder="이름·학교·번호로 검색 (학생/학부모)"/>
    </div>
    <select id="st-status" class="fld !w-auto">
      <option value="">전체 상태</option><option>재원</option><option>휴원</option><option>퇴원</option>
    </select>
  </div>

  <div id="st-groups" class="space-y-3"></div>`;

  // 반별 접기/펼치기 상태 (세션 내 유지)
  Views._stOpen = Views._stOpen || new Set();

  const rowHTML = s => {
    const abs = App.db.attendance.filter(a => a.studentId === s.id && a.status === '결석').length;
    const mk = App.db.makeups.filter(m => m.studentId === s.id && !CONFIG.MAKEUP_CLOSED.includes(m.status)).length;
    return `<tr class="row-click" onclick="location.hash='#students/${s.id}'">
      <td class="font-bold">${U.esc(s.name)}</td>
      <td class="text-on-surface-variant text-[13px]">${U.esc(s.school)} ${U.esc(s.grade)}</td>
      <td>${abs ? `<span class="text-red-400 font-bold">${abs}</span>` : '<span class="text-on-surface-variant">0</span>'}</td>
      <td>${mk ? `<span class="text-yellow-500 font-bold">${mk}</span>` : '<span class="text-on-surface-variant">0</span>'}</td>
      <td>${s.status === '재원' ? '<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">재원</span>' : s.status === '퇴원' ? '<span class="chip border text-red-400 border-red-400/30 bg-red-400/10">퇴원</span>' : '<span class="chip border text-on-surface-variant border-outline-variant">휴원</span>'}</td>
    </tr>`;
  };
  const groupHTML = (id, title, sub, list, open) => `
    <div class="card overflow-hidden">
      <button class="st-grp w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-surface-container-low/60 transition-colors" data-cid="${id}">
        <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
          <span class="material-symbols-outlined text-secondary text-[20px]">groups</span>
          <span class="font-bold text-[15px]">${U.esc(title)}</span>
          ${sub ? `<span class="text-on-surface-variant text-[12px]">${U.esc(sub)}</span>` : ''}
          <span class="chip border ${list.length ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : 'text-on-surface-variant border-outline-variant'}">${list.length}명</span>
        </div>
        <span class="material-symbols-outlined text-on-surface-variant transition-transform duration-200 ${open ? 'rotate-180' : ''}">expand_more</span>
      </button>
      ${open ? `<div class="border-t border-outline-variant overflow-x-auto">
        ${list.length ? `<table class="tbl min-w-[560px]">
          <thead><tr><th>이름</th><th>학교 · 학년</th><th class="w-16">결석</th><th class="w-20">남은 보강</th><th class="w-16">상태</th></tr></thead>
          <tbody>${list.map(rowHTML).join('')}</tbody>
        </table>` : '<p class="text-on-surface-variant text-[13px] px-5 py-4">이 반에 해당하는 학생이 없습니다.</p>'}
      </div>` : ''}
    </div>`;

  function draw() {
    const q = document.getElementById('st-search').value.trim();
    const fs = document.getElementById('st-status').value;
    let base = [...App.db.students].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    if (q) {
      const qd = q.replace(/\D/g, '');
      base = base.filter(s => s.name.includes(q) || (s.school || '').includes(q)
        || (qd.length >= 2 && ((s.phone || '').replace(/\D/g, '').includes(qd) || (s.parentPhone || '').replace(/\D/g, '').includes(qd))));
    }
    if (fs) base = base.filter(s => s.status === fs);
    const okIds = new Set(base.map(s => s.id));
    const searching = !!(q || fs);

    const grp = c => {
      const list = App.enrolledStudents(c.id).filter(s => okIds.has(s.id));
      if (searching && !list.length) return ''; // 검색·필터 중엔 매칭 없는 반 숨김
      const open = searching ? true : Views._stOpen.has(c.id);
      return groupHTML(c.id, c.name, `${U.esc(c.day)}요일 ${c.time}`, list, open);
    };
    let html = App.activeCourses().map(grp).join('');

    // 어느 강좌에도 등록되지 않은 학생
    const enrolledIds = new Set(App.db.enrollments.map(e => e.studentId));
    // 강좌 미배정: 기본 화면에선 재원만 표시(휴원·퇴원은 숨김). 검색·상태필터 중엔 그대로 노출.
    const unassigned = base.filter(s => !enrolledIds.has(s.id) && (searching || s.status === '재원'));
    if (unassigned.length) html += groupHTML('__none', '강좌 미배정', '', unassigned, searching ? true : Views._stOpen.has('__none'));

    // 종강 반은 토글 안으로
    const endedHtml = App.endedCourses().map(grp).join('');
    if (endedHtml) html += App.endedBox(App.endedCourses().length, `<div class="space-y-3">${endedHtml}</div>`, searching);

    document.getElementById('st-groups').innerHTML = html ||
      '<div class="card p-8 text-center text-on-surface-variant text-[13px]">조건에 맞는 학생이 없습니다.</div>';

    document.querySelectorAll('.st-grp').forEach(b => b.addEventListener('click', () => {
      const cid = b.dataset.cid;
      if (Views._stOpen.has(cid)) Views._stOpen.delete(cid); else Views._stOpen.add(cid);
      draw();
    }));
  }
  ['st-search', 'st-status'].forEach(id => document.getElementById(id).addEventListener('input', draw));
  draw();
};

// ── 학생 상세 ──
function renderStudent(el, studentId) {
  const s = App.studentOf(studentId);
  if (!s) { location.hash = '#students'; return; }
  const courses = App.coursesOf(s.id);
  const attHist = App.db.attendance.filter(a => a.studentId === s.id)
    .map(a => ({ a, ss: App.sessionOf(a.sessionId) })).filter(x => x.ss)
    .sort((x, y) => (y.ss.date || '').localeCompare(x.ss.date || ''));
  const mks = App.db.makeups.filter(m => m.studentId === s.id);

  el.innerHTML = `
  <button class="btn btn-ghost !px-3 mb-4" onclick="location.hash='#students'"><span class="material-symbols-outlined text-[18px]">arrow_back</span>학생 목록</button>
  <div class="flex flex-wrap items-start justify-between gap-3 mb-6">
    <div>
      <div class="flex items-center gap-2">
        <h1 class="text-2xl font-extrabold tracking-tight">${U.esc(s.name)}</h1>
        ${s.status === '재원' ? '<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">재원</span>' : s.status === '퇴원' ? '<span class="chip border text-red-400 border-red-400/30 bg-red-400/10">퇴원</span>' : '<span class="chip border text-on-surface-variant border-outline-variant">휴원</span>'}
      </div>
      <p class="text-on-surface-variant text-[14px] mt-1">${U.esc(s.school)} ${U.esc(s.grade)} · 학생 ${U.esc(s.phone || '—')} · 학부모 ${U.esc(s.parentPhone || '—')}</p>
      ${s.note ? `<p class="text-[13px] mt-2 bg-surface-container-low border border-outline-variant rounded-lg px-3 py-2 inline-block"><span class="material-symbols-outlined text-[14px] text-yellow-500 align-middle mr-1">sticky_note_2</span>${U.esc(s.note)}</p>` : ''}
    </div>
    <button class="btn btn-ghost" onclick="Views._studentForm('${s.id}')"><span class="material-symbols-outlined text-[18px]">edit</span>정보 수정</button>
  </div>

  <div class="grid lg:grid-cols-2 gap-4">
    <section class="card p-5">
      <h2 class="font-bold text-[16px] mb-3">수강 강좌</h2>
      ${courses.length ? courses.map(c => `
        <div class="flex items-center justify-between py-2.5 border-b border-outline-variant last:border-0">
          <div class="row-click min-w-0" onclick="location.hash='#courses/${c.id}'">
            <div class="font-bold text-[14px]">${U.esc(c.name)}</div>
            <div class="text-on-surface-variant text-[12px]">${U.esc(c.day)}요일 ${U.esc(c.time)}</div>
          </div>
          <span class="material-symbols-outlined text-on-surface-variant">chevron_right</span>
        </div>`).join('') : '<p class="text-on-surface-variant text-[13px] py-3">수강 중인 강좌가 없습니다. 강좌 상세에서 등록하세요.</p>'}
    </section>

    <section class="card p-5">
      <h2 class="font-bold text-[16px] mb-3">보강 이력</h2>
      ${mks.length ? mks.map(m => {
        const ss = App.sessionOf(m.sessionId), c = App.courseOf(m.courseId);
        return `<div class="flex items-center justify-between gap-2 py-2.5 border-b border-outline-variant last:border-0">
          <div class="text-[13px]"><b>${U.esc(c?.grade || '')} ${ss ? ss.no + '회차' : ''}</b> <span class="text-on-surface-variant">${ss ? U.fmtD(ss.date) : ''}${m.method ? ' · ' + U.esc(m.method) : ''}${m.doneAt ? ' · ' + U.fmtD(m.doneAt) + ' 들음' : ''}</span></div>
          ${U.mkChip(m.status)}
        </div>`;
      }).join('') : '<p class="text-on-surface-variant text-[13px] py-3">보강 이력이 없습니다.</p>'}
    </section>

    ${Views._reviewHTML(s)}

    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">assignment_turned_in</span>과제 검사 결과 <span class="text-on-surface-variant font-normal text-[13px]">(과제 검사 시스템 · 실시간 · 주차별 전체)</span></h2>
      <div id="hw-live-body"><p class="text-on-surface-variant text-[13px] py-2">불러오는 중…</p></div>
    </section>

    ${Views._admissionHTML(s)}

    ${s.consult ? `
    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">forum</span>대면 상담</h2>
      <p class="text-on-surface-variant text-[13px] leading-relaxed whitespace-pre-wrap">${U.esc(s.consult)}</p>
    </section>` : ''}

    ${s.qna ? `
    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">chat</span>카톡 문의 · 질답</h2>
      <p class="text-on-surface-variant text-[13px] leading-relaxed whitespace-pre-wrap">${U.esc(s.qna)}</p>
    </section>` : ''}

    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">insights</span>학습 성향 진단 <span class="text-on-surface-variant font-normal text-[13px]">(온라인 3종 + 대면)</span></h2>
      <div id="fa-diag"><p class="text-on-surface-variant text-[13px] py-2">불러오는 중…</p></div>
    </section>

    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3">출결 이력</h2>
      ${attHist.length ? `<div class="overflow-x-auto"><table class="tbl min-w-[480px]">
        <thead><tr><th>날짜</th><th>강좌 · 회차</th><th>상태</th><th>메모</th><th>기록자</th></tr></thead>
        <tbody>${attHist.map(({ a, ss }) => {
          const c = App.courseOf(ss.courseId);
          return `<tr>
            <td>${U.fmtD(ss.date)}</td>
            <td class="text-[13px]">${U.esc(c?.name || '')} ${ss.no}회차</td>
            <td>${U.attChip(a.status)}</td>
            <td class="text-on-surface-variant text-[13px]">${U.esc(a.memo || '—')}</td>
            <td class="text-on-surface-variant text-[13px]">${U.esc(a.by || '—')}</td>
          </tr>`;
        }).join('')}</tbody></table></div>`
      : '<p class="text-on-surface-variant text-[13px] py-3">출결 기록이 없습니다.</p>'}
    </section>
  </div>`;

  Views._fillDiag(s);
  Views._fillHomework(s);
}

// ── 복습시험 · 숙제 결과 섹션 ──
Views._rvPill = function (k, v) {
  const cls = (v == null) ? 'text-on-surface-variant border-outline-variant'
    : (v >= 80) ? 'text-secondary border-secondary/30 bg-secondary-fixed/50'
      : (v >= 60) ? 'text-yellow-600 border-yellow-500/40 bg-yellow-500/10'
        : 'text-red-400 border-red-400/30 bg-red-400/10';
  return `<span class="chip border ${cls}">${U.esc(k)} ${v == null ? '미응시' : v + '%'}</span>`;
};
Views._reviewHTML = function (s) {
  const rv = (window.REVIEW || {})[s.id];
  if (!rv) return '';
  const isWork = rv.type === '본문 해석 복습';
  const pills = (rv.items || []).map(it => Views._rvPill(it.k, it.v)).join('');
  const hasAny = pills || rv.weak || (rv.hw && rv.hw.length) || rv.note;
  if (!hasAny) return '';
  return `
    <section class="card p-5 lg:col-span-2">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">fact_check</span>복습시험 · 숙제 결과 <span class="text-on-surface-variant font-normal text-[13px]">(${U.esc(rv.course)}${rv.type ? ' · ' + U.esc(rv.type) : ''})</span></h2>
      ${rv.note ? `<p class="text-on-surface-variant text-[13px] mb-2">${U.esc(rv.note)}</p>` : ''}
      ${isWork ? `<div class="flex flex-wrap items-center gap-2 mb-2.5 text-[13px]"><span class="font-bold text-[14px]">평균 ${rv.avg == null ? '—' : rv.avg + '%'}</span><span class="text-on-surface-variant">· 응시 ${rv.takeN || 0}작품</span></div>` : ''}
      ${pills ? `<div class="flex flex-wrap gap-1.5 mb-3">${pills}</div>` : ''}
      ${(!isWork && rv.take) ? `<div class="text-[13px] mb-1"><span class="text-on-surface-variant">응시</span> <b>${U.esc(rv.take)}</b></div>` : ''}
      ${rv.weak ? `<div class="text-[13px] mb-1"><span class="text-on-surface-variant">취약 · 특이</span> ${U.esc(rv.weak)}</div>` : ''}
      ${(rv.hw && rv.hw.length) ? `<div class="mt-2.5"><div class="text-[13px] font-bold mb-1">숙제 검사</div><ul class="text-[13px] text-on-surface-variant space-y-1">${rv.hw.map(h => `<li>– ${U.esc(h)}</li>`).join('')}</ul></div>` : ''}
    </section>`;
};

// ── 과제 검사 결과 (hwsys 실시간, 주차별 전체) — 이름+학교로 동명이인 분리 ──
Views._fillHomework = function (s) {
  const box = document.getElementById('hw-live-body'); if (!box) return;
  Promise.all([App.hwSubmissions(), App.hwCourseList()]).then(([rows, clist]) => {
    if (!box.isConnected) return;
    const nameOf = {}; (clist || []).forEach(c => nameOf[c.id] = c.name);
    const LEGACY = { 'hanti-dan-h2-hwaeon': '고2 화법과 언어(여름)', 'hanti-jong-m3-hyeonbeop': '중3 현대문법', 'hanti-jong-h1-gojeonbeop': '고1 고전문법', 'hanti-dan-h1-gojeon': '고1 고전 영역', 'hanti-dan-h1-gojeonmunhak': '고1 고전(문학)', 'hanti-dan-h1-gojeonbeop': '고1 고전(문법)' };
    const cName = id => nameOf[id] || LEGACY[id] || id;
    const mine = App.hwForStudent(rows, s);
    if (!mine.length) { box.innerHTML = '<p class="text-on-surface-variant text-[13px] py-2">과제 검사 제출 기록이 없습니다.</p>'; return; }
    const latest = {};
    mine.forEach(r => { const k = r.courseId + '|' + (parseInt(r.week, 10) || 0); if (!latest[k] || String(r.timestamp || '') > String(latest[k].timestamp || '')) latest[k] = r; });
    const list = Object.values(latest).sort((a, b) => String(a.courseId).localeCompare(String(b.courseId)) || (parseInt(a.week, 10) || 0) - (parseInt(b.week, 10) || 0));
    const num = v => { const n = parseFloat(String(v ?? '').replace('%', '').trim()); return isNaN(n) ? null : (n <= 1 && n > 0 ? Math.round(n * 100) : Math.round(n)); };
    const pill = (label, v) => `<span class="chip border ${v == null ? 'text-on-surface-variant border-outline-variant' : (v >= 80 ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : v >= 60 ? 'text-yellow-600 border-yellow-500/40 bg-yellow-500/10' : 'text-red-400 border-red-400/30 bg-red-400/10')}">${label} ${v == null ? '—' : v + '%'}</span>`;
    box.innerHTML = list.map(r => {
      const oath = String(r.제출방식 || '').indexOf('각서') >= 0;
      const solve = num(r.과제해결정도), rate = oath ? null : num(r.정답률);
      const tot = r.총문항 || '', cor = r.맞은개수 || '', wr = r.틀린개수 || '';
      let wrongs = []; try { wrongs = JSON.parse(r.wrongDetailsJson || '[]') || []; } catch (e) { }
      const wrongNos = String(r.틀린문항 || '').trim();
      const diag = String(r.학습진단 || '').trim(), reason = String(r.미완사유 || '').trim();
      return `<div class="rounded-xl border border-outline-variant p-4 mb-3">
        <div class="flex flex-wrap items-center gap-2 mb-2">
          <span class="font-bold text-[14px]">${U.esc(cName(r.courseId))}</span>
          <span class="chip border text-on-surface-variant border-outline-variant">${U.esc(r.weekLabel || ((parseInt(r.week, 10) || '?') + '주차'))}</span>
          ${oath ? '<span class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10">각서(미제출)</span>' : ''}
          <span class="text-on-surface-variant text-[12px] ml-auto">${U.esc(String(r.timestamp || '').slice(0, 10))}</span>
        </div>
        ${oath ? `<p class="text-on-surface-variant text-[13px]">${U.esc(reason || '숙제 미제출 — 각서 제출')}</p>`
          : `<div class="flex flex-wrap gap-1.5 mb-2">${pill('완수율', solve)}${pill('정답률', rate)}${tot ? `<span class="chip border text-on-surface-variant border-outline-variant">${U.esc(cor)}/${U.esc(tot)} 정답${wr !== '' ? ` · 틀림 ${U.esc(wr)}` : ''}</span>` : ''}</div>
             ${wrongNos ? `<div class="text-[12px] text-on-surface-variant mb-1"><b>틀린 문항</b> ${U.esc(wrongNos)}</div>` : ''}
             ${wrongs.length ? `<details class="mt-1"><summary class="cursor-pointer text-[12px] text-secondary font-bold">오답 상세 ${wrongs.length}개 보기</summary>
               <ul class="mt-2 text-[12px] text-on-surface-variant space-y-1">${wrongs.map(w => `<li>– <b>${U.esc(w.label || ('no' + w.no))}</b>${w.area ? ` <span class="opacity-70">[${U.esc(w.area)}]</span>` : ''}${w.coreElement ? ' ' + U.esc(w.coreElement) : ''}${w.remediation ? `<br><span class="opacity-80">↳ ${U.esc(w.remediation)}</span>` : ''}</li>`).join('')}</ul></details>` : ''}`}
        ${diag ? `<div class="text-[12px] mt-2">${diag.split('|').map(t => `<span class="chip border border-outline-variant mr-1">${U.esc(t.trim())}</span>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
  }).catch(() => { if (box) box.innerHTML = '<p class="text-red-400 text-[13px] py-2">과제 결과를 불러오지 못했습니다.</p>'; });
};

// ── 입시 조사 섹션 (고3 수능 정규반) ──
Views._admChip = function (list) {
  return (list || []).map(t => {
    const cls = t.includes('논술') ? 'text-secondary border-secondary/30 bg-secondary-fixed/50'
      : t.includes('학종') ? 'text-sky-400 border-sky-400/30 bg-sky-400/10'
        : t.includes('교과') ? 'text-amber-500 border-amber-500/30 bg-amber-500/10'
          : 'text-on-surface-variant border-outline-variant';
    return `<span class="chip border ${cls}">${U.esc(t)}</span>`;
  }).join('');
};
Views._admissionHTML = function (s) {
  const a = (window.ADMISSIONS || {})[s.id];
  if (!a) return '';
  const F = (label, val) => `<div><div class="text-[11px] text-on-surface-variant mb-0.5">${label}</div><div class="text-[13.5px] font-semibold">${U.esc(val || '—')}</div></div>`;
  const wonseo = [['논술', a.non], ['학종', a.hak], ['교과', a.gyo]].filter(x => x[1]).map(x => `${x[0]} ${x[1]}장`).join(' · ');
  const w = parseInt(a.weight, 10);
  const changed = a.change && a.change !== '그대로';
  return `
    <section class="card p-5 lg:col-span-2">
      <div class="flex flex-wrap items-center gap-2 mb-4">
        <span class="material-symbols-outlined text-secondary text-[20px]">account_balance</span>
        <h2 class="font-bold text-[16px]">입시 조사</h2>
        <span class="chip border text-on-surface-variant border-outline-variant">${a.course === 'F' ? '금요 정규반' : '토요 정규반'}</span>
        <span class="text-on-surface-variant font-normal text-[12px]">2026-08 조사</span>
        <button class="btn btn-ghost !py-1 !px-2.5 text-[12px] ml-auto" onclick="App.navigate('admissions')"><span class="material-symbols-outlined text-[16px]">bar_chart</span>전체 대시보드</button>
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        ${F('선택 과목', a.subject + (changed ? '' : ''))}
        ${F('9평 목표 등급', a.grade + '등급')}
        <div><div class="text-[11px] text-on-surface-variant mb-0.5">수시 전형</div><div class="flex flex-wrap gap-1">${Views._admChip(a.susi) || '<span class="text-[13.5px] font-semibold">—</span>'}</div></div>
        <div><div class="text-[11px] text-on-surface-variant mb-0.5">정시 비중 <span class="opacity-70">(수시↔정시)</span></div>
          <div class="flex items-center gap-2">
            <div class="flex-1 h-2 rounded-full bg-surface-container-low overflow-hidden"><div class="h-full rounded-full bg-secondary" style="width:${isNaN(w) ? 0 : w * 10}%"></div></div>
            <span class="text-[13px] font-bold shrink-0">${isNaN(w) ? '—' : w + '/10'}</span>
          </div>
        </div>
      </div>

      ${wonseo ? `<div class="text-[13px] mb-3"><span class="text-on-surface-variant">원서 계획</span> <b>${U.esc(wonseo)}</b></div>` : ''}
      ${changed ? `<div class="text-[13px] mb-3"><span class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10">과목 변경 고려</span> <span class="text-on-surface-variant">${U.esc(a.change)}</span></div>` : ''}

      <div class="grid sm:grid-cols-2 gap-4 mb-4">
        <div class="bg-surface-container-low border border-outline-variant rounded-lg p-3.5">
          <div class="text-[12px] font-bold text-secondary mb-2">지원 라인 · 현재 성적 기준</div>
          <div class="space-y-1.5 text-[13px]">
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">최고</span><b>${U.esc(a.top || '—')}</b></div>
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">안정권</span><b>${U.esc(a.safe || '—')}</b></div>
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">최저</span><b>${U.esc(a.bot || '—')}</b></div>
          </div>
        </div>
        <div class="bg-surface-container-low border border-outline-variant rounded-lg p-3.5">
          <div class="text-[12px] font-bold text-on-surface-variant mb-2">지원 라인 · 6월 모평 기준</div>
          <div class="space-y-1.5 text-[13px]">
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">최고</span>${U.esc(a.s6top || '—')}</div>
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">안정권</span>${U.esc(a.s6safe || '—')}</div>
            <div class="flex gap-2"><span class="text-on-surface-variant w-14 shrink-0">최저</span>${U.esc(a.s6bot || '—')}</div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 items-center text-[13px]">
        ${a.paid === '네' ? '<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">유료 컨설팅 관심</span>' : ''}
        ${a.intro === '네' ? '<span class="chip border text-sky-400 border-sky-400/30 bg-sky-400/10">학원 컨설턴트 소개 희망</span>' : ''}
        ${a.schoolConsult === '네'
      ? '<span class="chip border text-on-surface-variant border-outline-variant">학교 수시상담 진행</span>'
      : `<span class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10">학교 수시상담 미진행</span>${a.reason ? ` <span class="text-on-surface-variant">${U.esc(a.reason)}</span>` : ''}`}
      </div>
    </section>`;
};

// ── 학생 추가/수정 모달 (수업 등록까지 한 번에) ──
Views._studentForm = function (studentId) {
  const had = new Set(App.db.enrollments.filter(e => e.studentId === studentId).map(e => e.courseId));
  const pick = App.ORGS.map(([org, label]) => {
    const cs = App.activeCourses().filter(c => App.orgOf(c.id) === org);
    return cs.length ? `<div class="text-[12px] font-bold text-on-surface-variant px-2.5 pt-2 pb-1">${label}</div>${cs.map(c => `
      <label class="flex items-center gap-3 px-2.5 py-2 rounded-lg ${had.has(c.id) ? 'opacity-60' : 'hover:bg-surface-container-low cursor-pointer'}">
        <input type="checkbox" class="stf-crs rounded text-secondary focus:ring-secondary" value="${U.esc(c.id)}" ${had.has(c.id) ? 'checked disabled' : ''}/>
        <span class="font-bold text-[14px] flex-1 min-w-0">${U.esc(c.name)}</span>
        <span class="text-on-surface-variant text-[12px] whitespace-nowrap">${had.has(c.id) ? '수강 중' : U.esc([c.day, c.time].filter(Boolean).join(' '))}</span>
      </label>`).join('')}` : '';
  }).join('');
  const s = studentId ? App.studentOf(studentId) : { name: '', school: '', grade: '', phone: '', parentPhone: '', note: '', status: '재원' };
  App.modal(`
    <h3 class="font-extrabold text-lg mb-4">${studentId ? '학생 정보 수정' : '학생 추가'}</h3>
    <div class="grid grid-cols-2 gap-3">
      <div><label class="lbl">이름 *</label><input id="stf-name" class="fld" value="${U.esc(s.name)}"/></div>
      <div><label class="lbl">상태</label><select id="stf-status" class="fld">${['재원', '휴원', '퇴원'].map(x => `<option ${s.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label class="lbl">학교</label><input id="stf-school" class="fld" value="${U.esc(s.school)}"/></div>
      <div><label class="lbl">학년</label><input id="stf-grade" class="fld" value="${U.esc(s.grade)}" placeholder="고1"/></div>
      <div><label class="lbl">학생 연락처</label><input id="stf-phone" class="fld" value="${U.esc(s.phone)}" placeholder="010-"/></div>
      <div><label class="lbl">학부모 연락처</label><input id="stf-pphone" class="fld" value="${U.esc(s.parentPhone)}" placeholder="010-"/></div>
      ${pick ? `<div class="col-span-2"><div class="lbl">들을 수업 (여러 개 선택 가능)</div><div class="border border-outline-variant rounded-lg px-1 pb-1">${pick}</div></div>` : ''}
      <div class="col-span-2"><label class="lbl">특이사항</label><textarea id="stf-note" class="fld" rows="2">${U.esc(s.note)}</textarea></div>
      <div class="col-span-2"><label class="lbl">상담 기록</label><textarea id="stf-consult" class="fld" rows="4">${U.esc(s.consult || '')}</textarea></div>
      <div class="col-span-2"><label class="lbl">카톡 문의 · 질답</label><textarea id="stf-qna" class="fld" rows="3" placeholder="카톡 채널로 받은 질문·응답을 날짜와 함께 누적">${U.esc(s.qna || '')}</textarea></div>
    </div>
    <div class="flex justify-end gap-2 mt-5">
      <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
      <button class="btn btn-primary" id="stf-save">저장</button>
    </div>`);
  let sid = studentId || ''; // 학생만 저장되고 수업 등록이 실패했을 때, 다시 저장해도 같은 학생이 두 번 생기지 않게 기억한다
  const btn = document.getElementById('stf-save');
  btn.onclick = async () => {
    const v = id => document.getElementById(id).value.trim();
    const name = v('stf-name');
    if (!name) return App.toast('이름을 입력하세요.', 'err');
    const courses = [...document.querySelectorAll('.stf-crs:checked:not(:disabled)')].map(x => x.value);
    const body = { id: sid, name, school: v('stf-school'), grade: v('stf-grade'), phone: v('stf-phone'), parentPhone: v('stf-pphone'), note: v('stf-note'), consult: document.getElementById('stf-consult').value.trim(), qna: document.getElementById('stf-qna').value.trim(), status: v('stf-status'), ...(sid ? { createdAt: App.studentOf(sid).createdAt } : {}) };
    btn.disabled = true; btn.textContent = '저장 중';
    const before = new Set(App.db.students.map(x => x.id));
    let ok = await App.act('upsertStudent', body);
    if (ok && !sid) sid = (App.db.students.find(x => !before.has(x.id)) || {}).id;
    for (const courseId of ok ? courses : []) if (!(ok = await App.act('enroll', { studentId: sid, courseId }))) break;
    if (!ok) { btn.disabled = false; btn.textContent = '다시 저장'; return; }
    App.toast(studentId ? '학생 정보를 저장했습니다.' + (courses.length ? ` 수업 ${courses.length}개에 넣었습니다.` : '')
      : courses.length ? `${name} 학생을 추가하고 수업 ${courses.length}개에 넣었습니다.` : `${name} 학생을 추가했습니다. 수업은 고르지 않았습니다.`, 'ok');
    App.closeModal(); App.refresh();
  };
};


// ── 학습 성향 진단(fassessment) 라이브 연동 ──
Views._faData = function () {
  if (!window.__FA_DIAG) {
    // 스냅샷은 '폴백'으로만 사용 — 라이브 릴레이가 비거나 실패할 때만 표시(자동 연동을 우선한다).
    const snap = Array.isArray(window.FA_SNAPSHOT) ? window.FA_SNAPSHOT : [];
    if (CONFIG.SCRIPT_URL) {
      // 라이브: 로그인된 운영허브 백엔드가 fassessment를 릴레이(키 노출 없음). 매주 새 응답이 자동 반영됨.
      window.__FA_DIAG = Auth.read('faList')
        .then(j => (j && Array.isArray(j.list) && j.list.length) ? j.list : snap)
        .catch(() => snap);
    } else if (CONFIG.FASSESSMENT_KEY) {
      // 데모/로컬: fassessment 직접 조회 (키가 로컬 설정에 있을 때만)
      const u = CONFIG.FASSESSMENT_URL + '?key=' + encodeURIComponent(CONFIG.FASSESSMENT_KEY) + '&action=v2List';
      window.__FA_DIAG = fetch(u).then(r => r.json()).then(l => (Array.isArray(l) && l.length) ? l : snap).catch(() => snap);
    } else {
      window.__FA_DIAG = Promise.resolve(snap);
    }
  }
  return window.__FA_DIAG;
};
Views._faRecords = function (name, data) {
  // 동명이인 학교병기 지원: "이서준(과천)" → 이름=이서준 매칭 + 학교에 '과천' 포함하는 행만(없으면 없음). 접미사 없으면 기존 이름 매칭.
  const base = String(name || '').replace(/\s*\([^)]*\)\s*$/, '');
  const tok = (String(name || '').match(/\(([^)]+)\)\s*$/) || [])[1] || '';
  let rs = (data || []).filter(r => r['이름'] === base || r['이름'] === base + 'A');
  if (tok) rs = rs.filter(r => String(r['학교'] || '').indexOf(tok) >= 0);
  const pick = v => rs.filter(r => r['버전'] === v).sort((a, b) => String(b['제출시각'] || '').localeCompare(String(a['제출시각'] || '')))[0] || null;
  return { first: pick('재원생 첫'), summer: pick('summer'), parent: pick('학부모관찰') };
};
Views._fillDiag = function (s) {
  const box = document.getElementById('fa-diag');
  if (!box) return;
  const daemyeon = !!s.consult;
  Views._faData().then(data => {
    if (!document.getElementById('fa-diag')) return;
    const rec = Views._faRecords(s.name, data);
    const done = [!!rec.first, !!rec.summer, !!rec.parent, daemyeon].filter(Boolean).length;
    const chip = (ok, label) => `<span class="chip border ${ok ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : 'text-on-surface-variant border-outline-variant'}">${ok ? '✓' : '○'} ${label}</span>`;
    let h = `<div class="flex flex-wrap gap-2 mb-4 items-center"><span class="text-[13px] font-bold mr-1">완료 ${done}/4</span>${chip(!!rec.first, '재원생 첫')}${chip(!!rec.summer, '여름방학')}${chip(!!rec.parent, '학부모')}${chip(daemyeon, '대면')}</div>`;
    if (rec.first) {
      const r = rec.first;
      const axes = [['자료 장악', '자료장악'], ['사고 적용', '사고적용'], ['조건 변별', '조건변별'], ['오답 메타', '오답메타인지'], ['시간 운영', '시간운영'], ['정서 회복', '정서회복']];
      h += `<div class="bg-surface-container-low border border-outline-variant rounded-lg p-4 mb-3">
        <div class="flex flex-wrap items-center gap-2 mb-3"><span class="font-bold text-[14px]">재원생 첫 진단</span>${r['페르소나'] ? `<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">${U.esc(r['페르소나'])}</span>` : ''}${(+r['고위험수'] > 0) ? `<span class="chip border text-red-400 border-red-400/30 bg-red-400/10">고위험 ${+r['고위험수']}</span>` : ''}${(+r['착각수'] > 0) ? `<span class="chip border text-yellow-500 border-yellow-500/30 bg-yellow-500/10">착각 ${+r['착각수']}</span>` : ''}</div>
        <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">${axes.map(([lab, key]) => { const v = r[key]; const n = (typeof v === 'number') ? v : null; return `<div class="text-center bg-surface rounded-md py-2"><div class="text-[10.5px] text-on-surface-variant">${lab}</div><div class="font-extrabold text-[15px] ${(n !== null && n < 40) ? 'text-red-400' : (n !== null && n >= 75 ? 'text-secondary' : '')}">${n === null ? '—' : n}</div></div>`; }).join('')}</div>
      </div>`;
    }
    const extra = [];
    if (rec.summer) extra.push('여름방학 학습 진단 응시 완료 · ' + String(rec.summer['제출시각'] || '').slice(0, 10));
    if (rec.parent) extra.push('학부모 진단 접수 완료 · ' + String(rec.parent['제출시각'] || '').slice(0, 10));
    if (extra.length) h += `<div class="text-[13px] text-on-surface-variant mb-3">${extra.map(x => '· ' + U.esc(x)).join('<br>')}</div>`;
    if (rec.first || rec.summer) {
      const url = CONFIG.FASSESSMENT_SITE + 'result-viewer.html?v2Name=' + encodeURIComponent(s.name) + '&report=teacher';
      h += `<a href="${url}" target="_blank" rel="noopener" class="btn btn-ghost !px-3"><span class="material-symbols-outlined text-[18px]">open_in_new</span>강사용 전체 결과지</a>`;
    }
    if (done === 0) h = `<p class="text-on-surface-variant text-[13px] py-2">아직 응답한 진단이 없습니다.</p>` + h;
    box.innerHTML = h;
  }).catch(() => { box.innerHTML = `<p class="text-red-400 text-[13px] py-2">진단 데이터를 불러오지 못했습니다.</p>`; });
};
