// ═══ 강의 관리 ═══
Views.courses = function (el) {
  // #courses/oreum, #courses/mexx → 학원별 목록 · #courses/h1 → 상세
  const sub = (location.hash.split('/')[1] || ''), isOrg = App.ORGS.some(o => o[0] === sub);
  if (sub && !isOrg) return renderDetail(el, sub);
  const inOrg = o => c => App.orgOf(c.id) === o;
  const org = isOrg ? sub : App.activeCourses().some(inOrg('mexx')) || !App.db.courses.some(inOrg('oreum')) ? 'mexx' : 'oreum';

  const card = c => {
    const n = App.enrolledStudents(c.id).length;
    const ss = App.sessionsOf(c.id);
    const done = ss.filter(s => s.date && s.date <= U.today() && !s.isVideo).length;
    const rate = App.attRate(c.id);
    const ended = App.courseEnded(c.id);
    return `<div class="card card-hover p-5 cursor-pointer ${ended ? 'opacity-80' : ''}" onclick="location.hash='#courses/${c.id}'">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="chip border ${c.kind === '단과' ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : 'text-blue-400 border-blue-400/30 bg-blue-400/10'}">${U.esc(c.kind)}</span>
            ${ended ? '<span class="chip border border-outline-variant text-on-surface-variant ml-1">종강</span>' : ''}
            ${window.Issues && Issues.openCount(c.id) ? `<span class="chip border text-amber-500 border-amber-500/30 bg-amber-500/10 ml-1">이슈 ${Issues.openCount(c.id)}</span>` : ''}
            <h3 class="font-bold text-[16px] mt-2">${U.esc(c.name)}</h3>
          </div>
          <span class="material-symbols-outlined text-on-surface-variant">chevron_right</span>
        </div>
        <div class="text-on-surface-variant text-[13px] mt-2 space-y-1">
          <div class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]">schedule</span>${U.esc(c.day)}요일 ${U.esc(c.time)}${c.room ? ' · ' + U.esc(c.room) : ''}</div>
          <div class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]">flag</span>진도 ${done}/${c.sessionsCount}회차 · 담당 ${U.esc(c.staff)}</div>
        </div>
        <div class="flex gap-4 mt-4 pt-3 border-t border-outline-variant text-[13px]">
          <span><b class="text-on-surface">${n}</b> <span class="text-on-surface-variant">수강생</span></span>
          <span><b class="${rate === null ? 'text-on-surface-variant' : rate >= 90 ? 'text-secondary' : 'text-yellow-500'}">${rate === null ? '—' : rate + '%'}</b> <span class="text-on-surface-variant">출석률</span></span>
        </div>
      </div>`;
  };
  const active = App.activeCourses().filter(inOrg(org)), ended = App.endedCourses().filter(inOrg(org));
  el.innerHTML = `
  <div class="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight">강의 관리</h1>
      <p class="text-on-surface-variant text-[14px] mt-1">진행 ${active.length}개 · 종강 ${ended.length}개</p>
    </div>
    <button class="btn btn-primary" onclick="Views._courseForm('', '${org}')"><span class="material-symbols-outlined text-[18px]">add</span>강좌 추가</button>
  </div>
  ${App.tabBar(App.ORGS.map(([id, label]) => ({ href: '#courses/' + id, on: id === org, label: `${label} ${App.activeCourses().filter(inOrg(id)).length}` })), '학원')}
  ${org === 'oreum' ? App.rosterSyncBox() : ''}
  <div class="grid md:grid-cols-2 gap-4 mb-6">${active.length ? active.map(card).join('') : `<p class="text-on-surface-variant text-[14px] py-6">${App.ORGS.find(o => o[0] === org)[1]}에 진행 중인 강좌가 없습니다.</p>`}</div>
  ${window.Issues && org === 'mexx' ? Issues.slot('common', '공통 운영 이슈', '조교 단톡에서 나온 강좌 공통 사항입니다. 강좌별 이슈는 각 강좌를 누르면 맨 위에 있습니다.') : ''}
  ${ended.length ? App.endedBox(ended.length, `<div class="grid md:grid-cols-2 gap-4">${ended.map(card).join('')}</div>`) : ''}`;
  if (window.Issues && org === 'mexx') Issues.draw('common');
};

// ── 강좌 상세 ──
// 회차 메모: 맨 앞 자유 메모는 그대로 보이고, `── 제목 ──` 줄로 시작하는 구간(숙제 검사·카톡 이슈)은 접힌 토글로 보인다
function memoBox(cid, sid, memo) {
  const parts = String(memo).split(/^── (.+?) ──$/m);   // [앞 메모, 제목1, 본문1, 제목2, 본문2, ...]
  const head = parts[0].trim();
  const chip = `<span class="chip border border-secondary/30 text-secondary bg-secondary-fixed/40 mr-1.5 !text-[10.5px] !py-0 !px-1.5 align-middle">숙제·메모</span>`;
  const secs = [];
  for (let i = 1; i < parts.length; i += 2) {
    const title = parts[i], body = (parts[i + 1] || '').trim();
    const stu = (body.match(/^• /gm) || []).length;
    const open = (body.match(/^\[미해결 (\d+)\]/m) || [])[1];
    const info = stu ? `학생 ${stu}명` : open ? `미해결 ${open}` : '';
    secs.push(`<details class="group mt-1.5 border-t border-outline-variant/60 pt-1.5" onclick="event.stopPropagation()">
      <summary class="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none flex items-center gap-1.5 font-bold text-on-surface hover:text-secondary">
        <span class="material-symbols-outlined text-[18px] transition-transform duration-200 group-open:rotate-180">expand_more</span>${U.esc(title)}${info ? `<span class="font-normal text-on-surface-variant text-[11.5px]">${info}</span>` : ''}
      </summary>
      <div class="whitespace-pre-wrap mt-1.5">${U.esc(body)}</div>
    </details>`);
  }
  return `<div class="bg-surface-container-low border border-outline-variant rounded-lg px-3 py-2 text-[12.5px] text-on-surface-variant leading-relaxed row-click" onclick="Views._sessionMemo('${cid}','${sid}')">${chip}${head ? `<span class="whitespace-pre-wrap">${U.esc(head)}</span>` : ''}${secs.join('')}</div>`;
}

function renderDetail(el, courseId) {
  const c = App.courseOf(courseId);
  if (!c) { location.hash = '#courses'; return; }
  const students = App.enrolledStudents(c.id);
  const sessions = App.sessionsOf(c.id);

  el.innerHTML = `
  <button class="btn btn-ghost !px-3 mb-4" onclick="location.hash='#courses/${App.orgOf(c.id)}'"><span class="material-symbols-outlined text-[18px]">arrow_back</span>강좌 목록</button>
  <div class="flex flex-wrap items-start justify-between gap-3 mb-6">
    <div>
      <span class="chip border ${c.kind === '단과' ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : 'text-blue-400 border-blue-400/30 bg-blue-400/10'}">${U.esc(c.kind)}</span>
      <h1 class="text-2xl font-extrabold tracking-tight mt-2">${U.esc(c.name)}</h1>
      <p class="text-on-surface-variant text-[14px] mt-1">${U.esc(c.day)}요일 ${U.esc(c.time)}${c.room ? ' · ' + U.esc(c.room) : ''} · 개강 ${U.fmtD(c.openDate)} · 담당 ${U.esc(c.staff)}</p>
      ${c.material ? `<p class="text-on-surface-variant text-[13px] mt-1">교재: ${U.esc(c.material)}</p>` : ''}
    </div>
    <button class="btn btn-ghost" onclick="Views._courseForm('${c.id}')"><span class="material-symbols-outlined text-[18px]">edit</span>정보 수정</button>
  </div>

  ${window.Issues ? Issues.slot(c.id, '카톡 이슈 정리', '조교 단톡에서 나온 이 강좌의 문제, 대기 업무, 운영 규칙입니다. 해결되면 체크하세요.') : ''}

  <div class="grid lg:grid-cols-5 gap-4">
    <!-- 회차 -->
    <section class="card p-5 lg:col-span-3">
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-bold text-[16px]">회차 · 진도</h2>
        <button class="btn btn-ghost !py-1.5 !px-3 text-[12px]" onclick="Views._sessionForm('${c.id}')"><span class="material-symbols-outlined text-[16px]">add</span>회차 추가</button>
      </div>
      <div class="overflow-x-auto"><table class="tbl">
        <thead><tr><th class="w-12">회차</th><th class="w-24">날짜</th><th>진도</th><th class="w-20">출결</th><th class="w-16"></th></tr></thead>
        <tbody>${sessions.slice().reverse().map(s => { // 최근 회차가 맨 위
          const recs = App.attOf(s.id);
          const sum = App.attSummary(s.id);
          const isPast = s.date && s.date <= U.today();
          const hasMemo = !!(s.memo && String(s.memo).trim());
          return `<tr class="${hasMemo ? '!border-b-0' : ''}">
            <td class="font-bold">${s.isVideo ? '<span class="material-symbols-outlined text-[18px] text-purple-400">smart_display</span>' : s.no}</td>
            <td class="${isPast ? '' : 'text-on-surface-variant'}">${U.fmtD(s.date)}</td>
            <td class="text-[13px]">${U.esc(s.topic)}</td>
            <td>${s.isVideo ? '<span class="text-on-surface-variant text-[12px]">—</span>' : recs.length ? `<button class="${sum.issue ? 'text-yellow-500' : 'text-secondary'} text-[13px] font-bold hover:underline" onclick="location.hash='#attendance/${c.id}/${s.id}'" title="${sum.issue ? '미연락 결석 ' + sum.issue + '명 (보강 미처리)' : '전원 출석·보강 처리 완료'}">${sum.present}/${sum.total}${sum.issue ? ` · 미연락 ${sum.issue}` : ' ✓'}</button>` : isPast ? `<button class="text-yellow-500 text-[13px] font-bold hover:underline" onclick="location.hash='#attendance/${c.id}/${s.id}'">미체크</button>` : '<span class="text-on-surface-variant text-[12px]">예정</span>'}</td>
            <td class="whitespace-nowrap">
              <button class="${hasMemo ? 'text-secondary' : 'text-on-surface-variant'} hover:text-secondary align-middle" onclick="Views._sessionMemo('${c.id}','${s.id}')" title="${hasMemo ? '숙제·메모 보기·추가' : '숙제·메모 추가'}"><span class="material-symbols-outlined text-[18px]">assignment</span></button>
              <button class="text-on-surface-variant hover:text-on-surface align-middle ml-1" onclick="Views._sessionForm('${c.id}','${s.id}')" title="회차 수정"><span class="material-symbols-outlined text-[18px]">edit</span></button>
            </td>
          </tr>
          ${hasMemo ? `<tr><td colspan="5" class="!pt-0">
            ${memoBox(c.id, s.id, s.memo)}
          </td></tr>` : ''}`;
        }).join('')}</tbody>
      </table></div>
    </section>

    <!-- 수강생 -->
    <section class="card p-5 lg:col-span-2">
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-bold text-[16px]">수강생 <span class="text-on-surface-variant font-normal text-[13px]">${students.length}명</span></h2>
        <button class="btn btn-ghost !py-1.5 !px-3 text-[12px]" onclick="Views._enrollForm('${c.id}')"><span class="material-symbols-outlined text-[16px]">person_add</span>등록</button>
      </div>
      ${App.isSynced(c.id) ? '<p class="text-on-surface-variant text-[12.5px] leading-relaxed mb-2">수강 신청 시트에 맞춰 자동으로 바뀝니다. 반을 옮기거나 뺄 때는 시트에서 고쳐 주세요. 여기서 해제하면 다음 확인 때 다시 들어옵니다.</p>' : ''}
      ${students.length ? students.map(st => {
        const abs = App.db.attendance.filter(a => a.studentId === st.id && a.status === '결석' && App.sessionOf(a.sessionId)?.courseId === c.id).length;
        return `<div class="flex items-center justify-between gap-2 py-2.5 border-b border-outline-variant last:border-0">
          <div class="row-click min-w-0 flex-1" onclick="location.hash='#students/${st.id}'">
            <span class="font-bold text-[14px]">${U.esc(st.name)}</span>
            <span class="text-on-surface-variant text-[12px] ml-1.5">${U.esc(st.school)} ${U.esc(st.grade)}</span>
            ${abs ? `<span class="text-red-400 text-[12px] ml-1.5">결석 ${abs}</span>` : ''}
          </div>
          <button class="text-on-surface-variant hover:text-red-400" title="수강 해제" onclick="Views._unenroll('${st.id}','${c.id}','${U.esc(st.name)}')"><span class="material-symbols-outlined text-[18px]">person_remove</span></button>
        </div>`;
      }).join('') : '<p class="text-on-surface-variant text-[13px] py-4">아직 등록된 수강생이 없습니다.</p>'}
    </section>

    ${CONFIG.HW_COURSE_MAP[c.id] ? `
    <section class="card p-5 lg:col-span-5">
      <h2 class="font-bold text-[16px] mb-3 flex items-center gap-2"><span class="material-symbols-outlined text-secondary text-[20px]">assignment</span>주차별 과제(숙제) <span class="text-on-surface-variant font-normal text-[13px]">· 과제 검사 시스템 연동 (라이브)</span></h2>
      <div id="hw-assign-list"><p class="text-on-surface-variant text-[13px] py-1">불러오는 중…</p></div>
    </section>` : ''}
  </div>`;
  if (window.Issues) Issues.draw(c.id);

  // 과제(숙제) 라이브 연동 채우기 (과제 검사 시스템에서 주차별 과제 범위)
  if (CONFIG.HW_COURSE_MAP[c.id]) {
    App.hwAssignments().then(map => {
      const box = document.getElementById('hw-assign-list'); if (!box) return;
      const arr = (map[CONFIG.HW_COURSE_MAP[c.id]] || []).slice().reverse(); // 최근 회차가 맨 위
      box.innerHTML = arr.length
        ? `<ul class="space-y-1.5">${arr.map(a => {
            const wkM = a.label.match(/^\s*(\d[\d\-]*\s*주차)/);
            const wk = wkM ? wkM[1].replace(/\s+/g, '') : (a.w + '주차');
            const rng = a.label.replace(/^\s*\d[\d\-]*\s*주차(에 한 숙제 검사)?\s*[·:\-—]\s*/, '').trim() || a.label;
            return `<li class="flex items-start gap-2 text-[13px]"><span class="chip border border-secondary/30 text-secondary bg-secondary-fixed/40 !text-[11px] !py-0 whitespace-nowrap">${U.esc(wk)}</span><span class="text-on-surface-variant leading-relaxed">${U.esc(rng)}${a.date ? ` <span class="text-[12px] whitespace-nowrap">검사 ${U.esc(a.date)}</span>` : ''}${a.status === 'tentative' ? ' <span class="chip border border-outline-variant !text-[11px] !py-0 whitespace-nowrap">준비 중</span>' : ''}</span></li>`;
          }).join('')}</ul>`
        : '<p class="text-on-surface-variant text-[13px] py-1">과제 시스템에 등록된 과제가 없습니다.</p>';
    }).catch(() => { const box = document.getElementById('hw-assign-list'); if (box) box.innerHTML = '<p class="text-red-400 text-[13px]">과제를 불러오지 못했습니다.</p>'; });
  }
}

// ── 강좌 추가/수정 모달 ──
// 새 강좌의 학원은 id 앞머리(y27-mexx-, y27-oreum-)로 남긴다. 문자 발신번호도 이 앞머리로 갈린다.
Views._courseForm = function (courseId, org) {
  const c = courseId ? App.courseOf(courseId) : { name: '', grade: '', kind: '단과', day: '일', time: '', room: '', sessionsCount: 5, openDate: '', staff: CONFIG.STAFF[0], material: '' };
  App.modal(`
    <h3 class="font-extrabold text-lg mb-4">${courseId ? '강좌 수정' : '강좌 추가'}</h3>
    <div class="space-y-3">
      ${courseId ? '' : `<div><label class="lbl" for="cf-org">학원</label><select id="cf-org" class="fld">${App.ORGS.map(([id, label]) => `<option value="${id}" ${id === org ? 'selected' : ''}>${label}</option>`).join('')}</select>
        <p class="text-on-surface-variant text-[12.5px] mt-1">문자 발신번호가 학원에 따라 정해집니다. 저장한 뒤에는 바꿀 수 없습니다.</p></div>`}
      <div><label class="lbl">강좌명</label><input id="cf-name" class="fld" value="${U.esc(c.name)}" placeholder="예: 고1 단과 · 고전 문법"/></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="lbl">대상</label><input id="cf-grade" class="fld" value="${U.esc(c.grade)}" placeholder="고1"/></div>
        <div><label class="lbl">유형</label><select id="cf-kind" class="fld">${[...new Set(['단과', '정규반', '종합반', '썸머스쿨', c.kind])].map(k => `<option ${c.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div><label class="lbl">요일</label><select id="cf-day" class="fld">${['월', '화', '수', '목', '금', '토', '일'].map(d => `<option ${c.day === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div><label class="lbl">시간</label><input id="cf-time" class="fld" value="${U.esc(c.time)}" placeholder="10:00–13:00"/></div>
        <div><label class="lbl">강의실</label><input id="cf-room" class="fld" value="${U.esc(c.room)}" placeholder="L관 101호"/></div>
        <div><label class="lbl">총 회차</label><input id="cf-cnt" type="number" class="fld" value="${c.sessionsCount}"/></div>
        <div><label class="lbl">개강일</label><input id="cf-open" type="date" class="fld" value="${c.openDate}"/></div>
        <div><label class="lbl">담당</label><select id="cf-staff" class="fld">${CONFIG.STAFF.map(s => `<option ${c.staff === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div><label class="lbl">교재</label><input id="cf-mat" class="fld" value="${U.esc(c.material)}"/></div>
    </div>
    <div class="flex justify-end gap-2 mt-5">
      <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
      <button class="btn btn-primary" id="cf-save">저장</button>
    </div>`);
  document.getElementById('cf-save').onclick = async () => {
    const v = id => document.getElementById(id).value.trim();
    if (!v('cf-name')) return App.toast('강좌명을 입력하세요.', 'err');
    const to = courseId ? '' : v('cf-org');
    const ok = await App.act('upsertCourse', { id: courseId || `y27-${to}-${Date.now().toString(36)}`, name: v('cf-name'), grade: v('cf-grade'), kind: v('cf-kind'), day: v('cf-day'), time: v('cf-time'), room: v('cf-room'), sessionsCount: +v('cf-cnt') || 0, openDate: v('cf-open'), staff: v('cf-staff'), material: v('cf-mat') }, '강좌를 저장했습니다.');
    if (!ok) return;
    App.closeModal();
    if (to && location.hash !== '#courses/' + to) location.hash = '#courses/' + to; else App.refresh();
  };
};

// ── 회차 메모 모달 (조교 공용 기록장 — 카톡 대신 회차별로 모아두기) ──
Views._sessionMemo = function (courseId, sessionId) {
  const s = App.sessionOf(sessionId);
  if (!s) return;
  const c = App.courseOf(courseId);
  const me = localStorage.getItem('hanti-admin-worker') || (App.role === 'master' ? '가경T' : CONFIG.STAFF[1] || '조교');
  App.modal(`
    <h3 class="font-extrabold text-lg mb-1">이번 회차 숙제 · 메모</h3>
    <p class="text-on-surface-variant text-[13px] mb-4">${U.esc(c ? c.name : '')} · <b>${s.no}회차</b> ${U.fmtD(s.date)}${s.topic ? ' · ' + U.esc(s.topic) : ''}</p>

    <div class="flex items-center gap-2 mb-2 flex-wrap">
      <span class="text-[12px] text-on-surface-variant">작성자</span>
      <select id="sm-who" class="fld !w-auto !py-1 text-[13px]">${CONFIG.STAFF.map(x => `<option ${x === me ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <button class="btn btn-ghost !py-1 !px-2.5 text-[12px]" id="sm-stamp"><span class="material-symbols-outlined text-[15px]">add</span>이름·날짜 줄 추가</button>
    </div>
    <textarea id="sm-memo" class="fld" rows="9" placeholder="이번 주 숙제를 적어 주세요. (예: 교재 p.00~00, 주간지 워크북, 실전 시험 대비)&#10;그 밖의 회차 메모(수업 특이사항·배부 자료·준비물)도 함께 기록할 수 있습니다.">${U.esc(s.memo || '')}</textarea>
    <p class="text-on-surface-variant text-[11.5px] mt-1.5">여러 조교가 함께 씁니다. 지우지 말고 아래에 이어서 적어 주세요.</p>

    <div class="flex justify-between gap-2 mt-5">
      <button class="btn btn-danger" id="sm-clear">전체 지우기</button>
      <div class="flex gap-2">
        <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
        <button class="btn btn-primary" id="sm-save">저장</button>
      </div>
    </div>`);

  const ta = document.getElementById('sm-memo');
  document.getElementById('sm-stamp').onclick = () => {
    const who = document.getElementById('sm-who').value;
    localStorage.setItem('hanti-admin-worker', who);
    const d = new Date();
    const head = `[${who} · ${d.getMonth() + 1}/${d.getDate()}] `;
    const cur = ta.value.replace(/\s+$/, '');
    ta.value = (cur ? cur + '\n' : '') + head;
    ta.focus();
    ta.selectionStart = ta.selectionEnd = ta.value.length;
  };
  document.getElementById('sm-clear').onclick = () => { ta.value = ''; ta.focus(); };
  document.getElementById('sm-save').onclick = async () => {
    const ok = await App.act('upsertSession', { id: sessionId, courseId, memo: ta.value.trim() }, '회차 메모를 저장했습니다.');
    if (ok) { App.closeModal(); App.refresh(); }
  };
};

// ── 회차 추가/수정 모달 ──
Views._sessionForm = function (courseId, sessionId) {
  const s = sessionId ? App.sessionOf(sessionId) : { no: App.sessionsOf(courseId).length + 1, date: '', topic: '', isVideo: false };
  App.modal(`
    <h3 class="font-extrabold text-lg mb-4">${sessionId ? '회차 수정' : '회차 추가'}</h3>
    <div class="grid grid-cols-2 gap-3">
      <div><label class="lbl">회차 번호</label><input id="sf-no" type="number" class="fld" value="${s.no}"/></div>
      <div><label class="lbl">날짜</label><input id="sf-date" type="date" class="fld" value="${s.date}"/></div>
      <div class="col-span-2"><label class="lbl">진도 내용</label><input id="sf-topic" class="fld" value="${U.esc(s.topic)}"/></div>
      <label class="col-span-2 flex items-center gap-2 text-[13px]"><input id="sf-video" type="checkbox" class="rounded text-secondary focus:ring-secondary" ${s.isVideo ? 'checked' : ''}/>영상 회차 (출결 미집계)</label>
    </div>
    <div class="flex justify-end gap-2 mt-5">
      <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
      <button class="btn btn-primary" id="sf-save">저장</button>
    </div>`);
  document.getElementById('sf-save').onclick = async () => {
    const ok = await App.act('upsertSession', { id: sessionId || '', courseId, no: +document.getElementById('sf-no').value || 0, date: document.getElementById('sf-date').value, topic: document.getElementById('sf-topic').value.trim(), isVideo: document.getElementById('sf-video').checked }, '회차를 저장했습니다.');
    if (ok) { App.closeModal(); App.refresh(); }
  };
};

// ── 수강 등록 모달 ──
Views._enrollForm = function (courseId) {
  const enrolled = new Set(App.db.enrollments.filter(e => e.courseId === courseId).map(e => e.studentId));
  const candidates = App.db.students.filter(s => !enrolled.has(s.id) && s.status === '재원');
  App.modal(`
    <h3 class="font-extrabold text-lg mb-1">수강생 등록</h3>
    <p class="text-on-surface-variant text-[13px] mb-4">${U.esc(App.courseOf(courseId).name)}</p>
    ${candidates.length ? `
      <div class="max-h-72 overflow-y-auto space-y-1">${candidates.map(s =>
        `<label class="flex items-center gap-3 p-2.5 rounded-lg hover:bg-surface-container-low cursor-pointer">
          <input type="checkbox" class="ef-chk rounded text-secondary focus:ring-secondary" value="${s.id}"/>
          <span class="font-bold text-[14px]">${U.esc(s.name)}</span>
          <span class="text-on-surface-variant text-[12px]">${U.esc(s.school)} ${U.esc(s.grade)}</span>
        </label>`).join('')}</div>
      <div class="flex justify-end gap-2 mt-5">
        <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
        <button class="btn btn-primary" id="ef-save">선택 등록</button>
      </div>`
    : `<p class="text-on-surface-variant text-[13px] py-3">등록 가능한 학생이 없습니다. 학생 메뉴에서 먼저 추가하세요.</p>
      <div class="flex justify-end mt-4"><button class="btn btn-ghost" onclick="App.closeModal()">닫기</button></div>`}`);
  const save = document.getElementById('ef-save');
  if (save) save.onclick = async () => {
    const ids = [...document.querySelectorAll('.ef-chk:checked')].map(x => x.value);
    if (!ids.length) return App.toast('학생을 선택하세요.', 'err');
    for (const studentId of ids) await App.act('enroll', { studentId, courseId });
    App.toast(ids.length + '명을 등록했습니다.', 'ok');
    App.closeModal(); App.refresh();
  };
};

// ── 수강 해제 ──
Views._unenroll = function (studentId, courseId, name) {
  App.modal(`
    <h3 class="font-extrabold text-lg mb-2">수강 해제</h3>
    <p class="text-[14px] text-on-surface-variant mb-5"><b class="text-on-surface">${U.esc(name)}</b> 학생을 이 강좌에서 해제할까요?<br/>출결 기록은 지워지지 않습니다.</p>
    <div class="flex justify-end gap-2">
      <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
      <button class="btn btn-danger" id="ue-ok">해제</button>
    </div>`);
  document.getElementById('ue-ok').onclick = async () => {
    const ok = await App.act('unenroll', { studentId, courseId }, '수강을 해제했습니다.');
    if (ok) { App.closeModal(); App.refresh(); }
  };
};
