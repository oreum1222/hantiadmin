// ═══ 과제 검사 대시보드 (hwsys 네이티브 통합) ═══
// 원본(oreum1222.github.io/homework)은 그대로 가동. 여기서는 가벼운 소스만 사용:
//   과제 정의 = courses.js(≈10KB) · 등록명단 = roster(54KB) · 독려대상 = pending(28KB). (6MB list 미사용)
Views.homework = function (el) {
  const statCard = (icon, label, value, sub) => `<div class="card p-4">
    <div class="flex items-center gap-2 text-on-surface-variant text-[12px] font-bold mb-2"><span class="material-symbols-outlined text-[18px] text-secondary">${icon}</span>${label}</div>
    <div class="text-2xl font-extrabold tracking-tight">${value}</div>
    ${sub ? `<div class="text-on-surface-variant text-[12px] mt-1">${U.esc(sub)}</div>` : ''}</div>`;

  el.innerHTML = `
  <div class="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight">과제 검사</h1>
      <p class="text-on-surface-variant text-[14px] mt-1">주차별 과제 정의 · 등록 현황 · 미완료(독려 대상)를 강좌별로 정리</p>
    </div>
    <a href="${CONFIG.HOMEWORK_DASHBOARD}" target="_blank" rel="noopener" class="btn btn-ghost !no-underline"><span class="material-symbols-outlined text-[18px]">open_in_new</span>원본 대시보드</a>
  </div>
  <div id="hwdash"><div class="card p-8 text-center text-on-surface-variant text-[13px]">불러오는 중…</div></div>`;

  // hwsysCourseId -> 이 시스템(허브)에서 매핑된 강좌명들
  const hubNames = {};
  Object.entries(CONFIG.HW_COURSE_MAP || {}).forEach(([hubId, hwId]) => {
    const c = App.courseOf(hubId);
    (hubNames[hwId] = hubNames[hwId] || []).push(c ? c.name : hubId);
  });
  const studentByName = {};
  App.db.students.forEach(s => { (studentByName[s.name] = studentByName[s.name] || []).push(s); });

  Promise.all([App.hwAssignments(), App.hwRoster(), App.hwPending(), App.hwCourseList(), App.hwSubmissions()]).then(([assign, roster, pending, clist, subs]) => {
    const box = document.getElementById('hwdash');
    if (!box) return;
    const nameOf = {}; (clist || []).forEach(c => nameOf[c.id] = c.name);

    // 집계 — 진행 중 강좌만 기본 표시, 종강 강좌는 토글 안으로
    const hwIds = [...new Set([...Object.values(CONFIG.HW_COURSE_MAP || {}), ...(CONFIG.HW_ACTIVE || [])])];
    const hwHubs = {}; // hwsysCourseId -> [허브 courseId]
    Object.entries(CONFIG.HW_COURSE_MAP || {}).forEach(([hubId, hwId]) => { (hwHubs[hwId] = hwHubs[hwId] || []).push(hubId); });
    const isActive = id => (CONFIG.HW_ACTIVE || []).includes(id);
    const activeIds = hwIds.filter(isActive);
    const endedIds = hwIds.filter(id => !isActive(id));

    // 제출 결과 집계: courseId -> weekNo -> {n 제출, oath 각서, 완수율평균, 정답률평균} (학생별 최신 1건, 이름+학교로 동명이인 분리)
    const num = v => { const n = parseFloat(String(v ?? '').replace('%', '').trim()); return isNaN(n) ? null : (n <= 1 && n > 0 ? n * 100 : n); };
    const latest = {};
    (subs || []).forEach(r => {
      const cid = r.courseId; if (!hwIds.includes(cid)) return;
      const w = parseInt(r.week, 10) || 0; if (!w) return;
      const k = cid + '|' + w + '|' + App.hwBaseName(r.name) + '|' + App.hwSchoolNorm(r.school);
      if (!latest[k] || String(r.timestamp || '') > String(latest[k].timestamp || '')) latest[k] = r;
    });
    const subAgg = {};
    Object.values(latest).forEach(r => {
      const cid = r.courseId, w = parseInt(r.week, 10) || 0;
      const A = ((subAgg[cid] = subAgg[cid] || {})[w] = subAgg[cid][w] || { n: 0, oath: 0, sSum: 0, sN: 0, rSum: 0, rN: 0 });
      const oath = String(r.제출방식 || '').indexOf('각서') >= 0;
      const sv = num(r.과제해결정도), rv = oath ? null : num(r.정답률);
      A.n++; if (oath) A.oath++; if (sv != null) { A.sSum += sv; A.sN++; } if (rv != null) { A.rSum += rv; A.rN++; }
    });
    const aggOf = (cid, w) => { const a = (subAgg[cid] || {})[w]; if (!a) return null; return { n: a.n, oath: a.oath, solve: a.sN ? Math.round(a.sSum / a.sN) : null, rate: a.rN ? Math.round(a.rSum / a.rN) : null }; };
    const rosterCount = {}; roster.forEach(r => { rosterCount[r.courseId] = (rosterCount[r.courseId] || 0) + 1; });
    // [오름] 반은 과제 검사 명단에 학생을 넣지 않으므로 허브 수강생 수로 센다
    hwIds.filter(id => id.startsWith('y27-oreum-') && !rosterCount[id]).forEach(id => { rosterCount[id] = new Set((hwHubs[id] || []).flatMap(h => App.enrolledStudents(h).map(s => s.id))).size; });
    // 독려대상: courseId -> weekLabel -> [names]
    const pendMap = {};
    pending.forEach(p => {
      if (!hwIds.includes(p.courseId)) return;
      const wl = p.weekLabel || '(주차 미상)';
      ((pendMap[p.courseId] = pendMap[p.courseId] || {})[wl] = (pendMap[p.courseId][wl] || [])).push(p.name);
    });
    const totalReg = activeIds.reduce((s, id) => s + (rosterCount[id] || 0), 0);
    const totalPend = activeIds.reduce((s, id) => s + Object.values(pendMap[id] || {}).reduce((a, arr) => a + arr.length, 0), 0);
    const activeWeeks = activeIds.reduce((s, id) => s + (assign[id] || []).filter(w => w.status === 'active').length, 0);

    const nameChip = nm => {
      const st = (studentByName[nm] || [])[0];
      return st ? `<button class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10 hover:opacity-80" onclick="location.hash='#students/${st.id}'">${U.esc(nm)}</button>`
        : `<span class="chip border text-on-surface-variant border-outline-variant">${U.esc(nm)}</span>`;
    };

    box.innerHTML = `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      ${statCard('link', '진행 중 강좌', activeIds.length + '개', '과제 검사 시스템 매핑')}
      ${statCard('groups', '등록 학생', totalReg + '명', '진행 중 강좌 기준')}
      ${statCard('assignment_late', '독려 대상', totalPend + '명', '미완료(누적 큐)')}
      ${statCard('event_available', '진행 중 주차', activeWeeks + '개', 'active 과제')}
    </div>

    ${(() => { const renderCourse = id => {
      const weeks = (assign[id] || []).slice().reverse(); // 최근 회차가 맨 위(과제 검사 시스템 등록 순서의 역순)
      const reg = rosterCount[id] || 0;
      const pend = pendMap[id] || {};
      const _hubs = (hwHubs[id] || []).map(h => App.courseOf(h)).filter(Boolean);
      const _act = _hubs.filter(c => !App.courseEnded(c.id)).map(c => c.name);
      const names = (_act.length ? _act : (_hubs.length ? _hubs.map(c => c.name) : [nameOf[id] || id]));
      const pendTotal = Object.values(pend).reduce((a, arr) => a + arr.length, 0);
      return `
      <section class="card overflow-hidden mb-4">
        <div class="px-5 py-3.5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2 bg-surface-container-low/40">
          <div class="min-w-0">
            <div class="font-bold text-[15px]">${U.esc(names.join(' · '))}</div>
            <div class="text-on-surface-variant text-[12px] mt-0.5">${U.esc(nameOf[id] || id)} · 등록 ${reg}명</div>
          </div>
          ${pendTotal ? `<span class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10">독려 ${pendTotal}명</span>` : `<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">독려 없음</span>`}
        </div>
        <div class="p-5">
          <div class="text-[12px] font-bold text-on-surface-variant mb-2">주차별 과제</div>
          ${weeks.length ? `<div class="overflow-x-auto"><table class="tbl min-w-[620px]">
            <thead><tr><th class="w-14">주차</th><th>과제</th><th class="w-24">검사일</th><th class="w-14">제출</th><th class="w-16">완수율</th><th class="w-16">정답률</th><th class="w-14">상태</th></tr></thead>
            <tbody>${weeks.map(w => { const ag = aggOf(id, w.w); return `<tr>
              <td class="text-[13px] font-semibold">${w.month ? U.esc(w.month) + ' ' : ''}${w.w != null ? w.w + '주' : '—'}</td>
              <td class="text-[13px]">${U.esc(w.label.replace(/^\s*\d[\d\-]*\s*주차(에 한 숙제 검사)?\s*[·:\-—]\s*/, ''))}</td>
              <td class="text-[12px] text-on-surface-variant">${U.esc(w.date || '—')}</td>
              <td class="text-[13px]">${ag ? ag.n + '명' + (ag.oath ? ` <span class="text-[11px] text-amber-500">(각서 ${ag.oath})</span>` : '') : '—'}</td>
              <td class="text-[13px]">${ag && ag.solve != null ? ag.solve + '%' : '—'}</td>
              <td class="text-[13px] font-semibold">${ag && ag.rate != null ? ag.rate + '%' : '—'}</td>
              <td>${w.status === 'active' ? '<span class="chip border text-secondary border-secondary/30 bg-secondary-fixed/50">진행</span>' : w.status === 'tentative' ? '<span class="chip border text-on-surface-variant border-outline-variant">예정</span>' : '<span class="chip border text-on-surface-variant border-outline-variant">마감</span>'}</td>
            </tr>`; }).join('')}</tbody></table></div>` : '<p class="text-on-surface-variant text-[13px]">등록된 주차 과제가 없습니다.</p>'}

          ${pendTotal ? `<div class="mt-4">
            <div class="text-[12px] font-bold text-amber-500 mb-2">미완료 · 독려 대상</div>
            ${Object.keys(pend).map(wl => `<div class="mb-2">
              <div class="text-[12px] text-on-surface-variant mb-1">${U.esc(wl)} <span class="opacity-70">· ${pend[wl].length}명</span></div>
              <div class="flex flex-wrap gap-1.5">${pend[wl].map(nameChip).join(' ')}</div>
            </div>`).join('')}
          </div>` : ''}
        </div>
      </section>`;
    }; return activeIds.map(renderCourse).join('') + (endedIds.length ? App.endedBox(endedIds.length, endedIds.map(renderCourse).join(''), false) : ''); })()}

    <div class="card p-4 border-dashed !bg-transparent flex items-center gap-3 text-on-surface-variant text-[13px] mt-4">
      <span class="material-symbols-outlined text-[18px]">info</span>
      제출 원점수·정답률 등 상세는 학생 상세의 '복습시험 · 숙제 결과'와 원본 대시보드에서 확인하세요. (여기선 대용량 제출 데이터를 받지 않습니다.)
    </div>`;
  }).catch(() => { const b = document.getElementById('hwdash'); if (b) b.innerHTML = `<div class="card p-8 text-center text-red-400 text-[13px]">과제 데이터를 불러오지 못했습니다.</div>`; });
};
