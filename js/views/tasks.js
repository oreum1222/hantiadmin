// ═══ 조교 확인 (운영진 업무 체크리스트) ═══
// 위쪽 탭: 업무 체크 · MEXX 루틴 · 오름 루틴(그 안에서 수업을 고름) · 폰트 아카이브
// 업무 체크의 순서(2027-01-01): 먼저 챙길 학생 → 이번 주 자료 준비와 수시 업무 → 접어 둔 안내. 푸시 알림과 알림 루틴은 '알림 설정' 창에 있다.
Views.tasks = function (el) {
  const worker = localStorage.getItem('hanti-admin-worker') || CONFIG.STAFF[1] || '실장';
  App.db.tasks || (App.db.tasks = []);

  // ── 정기 루틴 ── 2027 겨울 「현장 조교 교육 자료」(4~5쪽)의 시간표. 시각이나 할 일이 바뀌면 여기만 고친다.
  // 학교별 유인물처럼 내신 기간에만 하는 일은 '학기 중'(term)에 둔다. 방학에는 접혀 있고 TERM_FROM부터 체크할 수 있다.
  const TERM_FROM = '2027-03-01', inTerm = U.today() >= TERM_FROM;
  const sunday = (id, t) => [
    { id: id + '-print', phase: 0, when: t.print, task: '워크북 부수, 시험용 B4 시험지 확인', note: t.printNote, done: '부족한 부수를 단톡에 알리고 인쇄까지 함' },
    { id: id + '-rec', phase: 0, when: t.rec, task: '미디어실 녹화 버튼 누르기', note: '휴대폰 알람 맞춰 두기. 누른 사람이 단톡에 “녹화 시작”', done: '화면이 돌아가고 소리가 들어감' },
    { id: id + '-give', phase: 0, when: t.give, task: '시험지와 자료 배부', done: '결석 자리까지 표시됨' },
    { id: id + '-collect', phase: 1, when: t.collect, task: '숙제 걷기', subs: ['숙제 제출 안내', '워크북 걷기', '숙제 프로그램 미제출 학생에게 OMR 나눠 주기'], done: '미제출자 이름과 이유가 단톡에 있음' },
    { id: id + '-class', phase: 1, when: '수업 중', task: '뒤편에서 할 일', subs: ['워크북 코멘트 쓰기 (워크북과 단톡에 모두)', '카메라 보기', '학생 집중도 관찰', '개념 수업 전에 워크북 돌려주기', '결석생 자료와 여분 자료를 실장님께 전달하기'] },
    { id: id + '-break', phase: 1, when: '쉬는 시간', task: '개별 학생 챙기기', subs: ['신규 학생 대면 상담', '학습 진단', '못 걷은 워크북과 OMR 걷기', '숙제 온라인 미제출자 제출하게 하기 (집에 가기 전까지)', '지난 결석생 자료 수령 여부 확인', '지난 결석생 온라인 보강 수강 여부 확인'], done: '단톡의 할 일 목록에 담당자와 완료가 표시됨' },
    { id: id + '-after', phase: 2, when: t.after, task: '마무리', subs: ['남겨서 질문 받기', '출석부 완결하고 사진을 단톡에 올리기 (날짜와 반 이름 함께)'], done: '출석부에 빈칸이 없고 사진을 단톡에 올림' },
  ];
  // [오름] 반. 「현장 조교 교육 자료」의 ‘오름 국어’ 부분과 첫 수업 안내서를 따른다. h(분) = 수업 시작에서 그만큼 지난 시각
  // exam이 붙은 항목은 모의고사를 보는 주에만 체크한다(안 보는 주에는 흐리게). 날짜는 고3 연간 계획의 실전 모의고사 날(노트 27)이고, 화면에서 그 주만 바꿀 수 있다.
  // 세 반이 같은 틀을 쓴다. o = { note 준비 안내, paper 부수를 셀 것, give 나눠 줄 숙제, check 검사할 숙제, other 바꿔 올 수 있는 반, promise 못 한 숙제 인증 약속을 받음(금, 토), late 늦게 끝나 남기지 못함(금요일), hand 토요반 자료 깔기(금요일), from 인수인계해 주는 반(토요일), print 금, 토 자료 인쇄(목요일), printed 목요일에 뽑아 둔 자료가 있음(금요일) }
  const oreum = (id, h, o) => [
    ...(o.from ? [{ id: id + '-take', phase: 0, when: h(-60) + ' 도착하면', task: `${o.from} 조교에게 인수인계 받기`, note: '금요일에 다 못 끝낸 일이 있는지부터 보기',
      subs: ['인쇄와 깔기가 어디까지 됐는지 확인', '못 한 인쇄와 못 깐 자리는 수업 전에 끝내기'], done: '수업 시작 전에 모든 자리에 자료가 깔려 있음' }] : []),
    { id: id + '-prep', phase: 0, when: h(-60) + '부터', task: '자료 준비', note: o.note,
      subs: [`수업 자료와 ${o.paper} 부수 확인`, '교재를 안 가져올 학생 몫 몇 부 더 뽑기'], done: '부족한 부수를 인쇄까지 함' },
    { id: id + '-seat', exam: true, phase: 0, when: h(-10) + ' 전', task: '시험지와 좌석별 OMR 깔기, 시계 확인', note: '옆 강의실에 수업이 있으면 시험 끝나는 시각을 미리 알리기', done: '자리마다 놓여 있고 시계가 맞음' },
    { id: id + '-exam', exam: true, phase: 1, when: h(0), task: '모의고사 감독', subs: ['정확한 시작 시각을 단톡에 적기', '남은 시간 알리기, 조는 학생 깨우기', '끝나기 5분 전에 가경쌤께 알려 드리기', 'OMR 걷기'], done: '걷은 OMR 장수와 시험 본 인원이 같음' },
    { id: id + '-break', phase: 1, when: '쉬는 시간', task: '숙제 검사와 챙기기', subs: [`숙제 검사 하기 (${o.check})`, ...(o.promise ? ['못 한 숙제는 인증 약속 받아서 단톡에 알리기'] : []), '지난 결석생 자료 수령 여부 확인', '지난 결석생 온라인 보강 수강 여부 확인'] },
    { id: id + '-online', phase: 1, when: '수업 중', task: '온라인 숙제 확인', subs: ['온라인 숙제 미제출자 명단 만들기', '미제출자가 집에 가기 전에 입력하게 하기'], done: '미제출자마다 이유와 처리 결과를 적음' },
    { id: id + '-out', phase: 2, when: h(180) + ' 수업 끝나고', task: `나가는 학생에게 ${o.give} 나눠 주기`, done: '빈손으로 나간 학생이 없음' },
    { id: id + '-after', phase: 2, when: h(180) + ' 이후', task: '마무리', subs: [...(o.late ? [] : ['못 한 숙제 검사는 남겨서 하기']), '결석생 자료에 이름 적어 데스크 책꽂이에 꽂기', '출결 기록하기' + (o.other ? ` (${o.other} 학생이 왔으면 출결에 메모 남기기)` : ''), '미제출자와 처리 결과를 단톡에 보고하기'], done: '출결에 빈칸이 없고 단톡 보고까지 마침' },
    { id: id + '-omr', exam: true, phase: 2, when: '퇴근 전', task: 'OMR 스캔해서 선생님께 보내기', done: '걷은 장수와 스캔 장수가 같음' },
    ...(o.print ? [{ id: id + '-print', phase: 2, when: '퇴근 전까지', task: '금, 토 고3반 자료 인쇄', note: '빈 시간이 나면 먼저 시작',
      subs: ['금요일과 토요일에 쓸 수업 자료와 숙제 시험지 인쇄하기 (고3 모의고사 보는 주에는 시험지와 OMR까지)', '금요일 것과 토요일 것을 나눠 묶어 두기', '뽑은 부수와 자료 위치를 단톡에 올리기'], done: '금요일 조교가 단톡만 보고 시작할 수 있음' }] : []),
    ...(o.hand ? [{ id: id + '-hand', phase: 2, when: '퇴근 전', task: '토요반 자료 깔기', subs: [(o.printed ? '토요일 자료 부수를 다시 세고 모자라면 더 뽑기' : '토요일에 쓸 인쇄 끝내기') + ' (선생님용 정답은 교실에 두지 않기)', '나눠 줄 자료를 순서대로 묶어 두기', '토요반 자리마다 자료 깔기', '다 못 깔았거나 인쇄를 못 했으면 토요반 조교에게 알리기'], done: '토요반 모든 자리에 자료가 깔려 있음' }] : []),
  ];
  const GO3 = { paper: '숙제 시험지', give: '평가원 기출 숙제', check: '평가원 기출, 교재 예습' };
  const BOARDS = [
    { id: 'hw', course: 'y27-mexx-hwaeon', items: sunday('hw', { print: '09:05', rec: '09:50', give: '09:55', collect: '10:00~10:10', after: '13:30 이후' }) },
    { id: 'su', course: 'y27-mexx-h2-suneung', items: sunday('su', { print: '13:05', rec: '13:50', give: '13:55', collect: '14:00~14:10', after: '17:30 이후',
      printNote: '오전 수업이 13:30에 끝나 사이가 30분뿐. 오전 수업이 끝나기 전에 세어 두기' }) },
    { id: 'wi', course: 'y27-mexx-winter-hwaeon', tab: '윈터스쿨', last: '마무리', items: [
      { id: 'wi-ready', phase: 0, when: '08:00 전후', task: '도착해서 준비', subs: ['시험지와 좌석표 준비', '입력용 기기 충전 확인', '오늘 할 일과 담당자를 단톡에 적기'] },
      { id: 'wi-test', phase: 1, when: '09:00~09:15', task: '복습 시험 감독', note: '늦어도 09:20에 마침. 돌아다니며 부정행위 방지' },
      { id: 'wi-mark', phase: 1, when: '시험 직후', task: '채점과 시험지 걷기', note: '조교가 앞에서 뒤로 자리 순서대로 직접 걷기', subs: ['자가 채점하고 점수 적게 하기', '시험지 걷기', '같은 시험지를 새것으로 다시 배부'] },
      { id: 'wi-break', phase: 1, when: '쉬는 시간마다', task: '시스템 입력', subs: ['1순위: 숙제 미응답자가 교재를 들고 와 입력', '2순위: 학습 진단'] },
      { id: 'wi-class', phase: 1, when: '수업 중', task: '뒤편에서 할 일', subs: ['좌석표에 이름과 특징 기록 (조는 학생은 조용히 깨우기)', '소견서와 과제 안내문 최종 확인 (틀리면 보내기 전에 선생님께 알리기)', '결석생 자료와 여분 자료를 실장님께 전달하기', '필기 스캔하기', '책에 도장 찍기'], done: '좌석표에 이름을 안 쓴 자리가 없음' },
      { id: 'wi-end', phase: 2, when: '12:30 전', task: '대봉투 작업하고 나눠 주기 (가정통신문, 진단 리포트 등)', done: '봉투 배부까지 마침' },
    ] },
    { id: 'ot', course: 'y27-oreum-h2-suneung', tab: '목 고2 수능', items: h => oreum('ot', h, { paper: '복습 워크북', give: '복습 워크북', check: '교재, 복습 워크북', print: true }), exams: [] },
    { id: 'of', course: 'y27-oreum-go3-fri', tab: '금 고3 정규반', items: h => { const winter = h(-60) === '17:00';   // 목요일 반은 2월까지. 3월부터는 금요일 시간도 바뀐다
      return oreum('of', h, { ...GO3, other: '토요반', promise: true, late: true, hand: true, printed: winter, note: winter ? '앞 수업이 17:00에 끝나면 바로 시작. 목요일 조교가 단톡에 남긴 부수와 자료 위치부터 보기' : '' }); }, exams: ['2027-01-01', '2027-03-12', '2027-03-19'] },
    { id: 'os', course: 'y27-oreum-go3-sat', tab: '토 고3 정규반', items: h => oreum('os', h, { ...GO3, other: '금요반', promise: true, from: '금요반' }), exams: ['2027-01-02', '2027-03-13', '2027-03-20'] },
    { id: 'term', term: true, name: '학기 중에만 하는 일', time: '내신 기간', items: [
      { id: 'term-handout', phase: 0, when: '수업 전', task: '학교별 유인물 있는지 확인' },
      { id: 'term-give', phase: 0, when: '수업 전', task: '학교별 자료 배부 확인' },
      { id: 'term-collect', phase: 1, when: '수업 중', task: '학교별 유인물 걷기' },
    ] },
  ];
  const PHASES = [['수업 전', 'inventory_2'], ['수업 중', 'edit_note'], ['수업 후', 'fact_check']];

  // ── 매주 나가는 자료 준비 점검 (가경T·조교 공용) ──
  // par: 순서 없이 함께 하는 단계(지금 할 단계를 표시하지 않는다) · act: 체크 이름(기본 '완료')
  const MATERIALS = [
    { group: '화법과 언어', icon: 'record_voice_over', items: [
      { id: 'mat-hy-6', label: '복습 워크북' },
      { id: 'mat-hy-2', label: '전주차 해설지' },
      { id: 'mat-hy-3', label: '전주차 오답률' },
      { id: 'mat-hy-5', label: '숙제 리포트 문자', act: '발송' },
    ] },
    { group: '수능 국어', icon: 'menu_book', items: [
      { id: 'mat-su-1', label: '교재', steps: [
        { id: 'a', label: '밑작업', by: '조교' },
        { id: 'b', label: '함께 읽기', by: '가경T' },
        { id: 'c', label: '최종 검수, 수정', by: '조교' },
      ] },
      { id: 'mat-su-2', label: '워크북', steps: [
        { id: 'a', label: '취합', by: '가경T' },
        { id: 'b', label: '검수, 수정', by: '조교' },
        { id: 'c', label: '돌아보기', by: '가경T' },
        { id: 'd', label: '돌아보기 검수', by: '조교' },
      ] },
      { id: 'mat-su-3', label: '해설지', par: true, steps: [
        { id: 'a', label: '교재 초안', by: '경은' },
        { id: 'b', label: '워크북 초안', by: '재희' },
        { id: 'c', label: '최종 전달', by: '' },
      ] },
      { id: 'mat-su-4', label: '숙제 리포트 문자', act: '발송' },
    ] },
    { group: '오름 고3 수능반', icon: 'print', items: [
      { id: 'mat-go3-1', label: '숙제 인쇄' },
      { id: 'mat-go3-2', label: '자료 인쇄' },
      { id: 'mat-go3-3', label: '금요반 깔기' },
      { id: 'mat-go3-4', label: '토요반 깔기' },
    ] },
    { group: '학기 중 내신 자료', icon: 'school', term: true, items: [
      { id: 'mat-hy-1', label: '내신형 문항 모음 워크북' },
      { id: 'mat-hy-4', label: '학교별 유인물 자료', steps: [
        { id: 'a', label: '제작 초안', by: '가경T' },
        { id: 'b', label: '최종 편집', by: '조교' },
        { id: 'c', label: '이번 주 없음', by: '' },
      ] },
    ] },
  ];
  const MATS = MATERIALS.filter(g => !g.term || inTerm), MATS_LATER = MATERIALS.filter(g => g.term && !inTerm);

  // 주(週) 식별: 가장 최근 지나간 '일요일 22:00'을 앵커로 (자료·정기 루틴 공통 기준)
  function weekKey() {
    const now = new Date();
    const a = new Date(now); a.setHours(22, 0, 0, 0); a.setDate(a.getDate() - a.getDay()); // 이번 주 일요일 22:00
    if (a > now) a.setDate(a.getDate() - 7); // 아직 도래 전이면 지난 일요일 22:00
    return a.getFullYear() + '-' + String(a.getMonth() + 1).padStart(2, '0') + '-' + String(a.getDate()).padStart(2, '0');
  }
  // 정기 루틴 체크: 조교 공용(서버 저장, 숨김 시스템 레코드). 주가 바뀌면 자동 리셋.
  const RT_ID = 'sys-routine';
  function loadRoutine() {
    const rec = (App.db.tasks || []).find(t => t.id === RT_ID);
    let st = {}; if (rec && rec.detail) { try { st = JSON.parse(rec.detail) || {}; } catch (e) { st = {}; } }
    const wk = weekKey();
    return (st.week === wk) ? { week: wk, checks: st.checks || {} } : { week: wk, checks: {} };
  }
  async function saveRoutine(state) {
    return App.act('upsertTask', { id: RT_ID, title: '[시스템] 정기 루틴 체크', status: '완료', assignee: '', detail: JSON.stringify(state) });
  }

  // ── 위쪽 탭 (#tasks · #tasks/hw · su · wi · ot · of · os · fonts) ──
  const leafIds = r => r.subs ? r.subs.map((_, i) => r.id + '-' + i) : [r.id];
  const clock = start => min => { const t = +start.slice(0, 2) * 60 + +start.slice(3) + min; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const boards = BOARDS.map(b => {
    const st = boardState(b), info = App.classAt(CONFIG.CLASS_INFO[b.course], st.date);
    return { ...info, ...b, st, items: typeof b.items === 'function' ? b.items(clock(info.start)) : b.items };
  });
  // 이번 주에 모의고사를 보는가: 계획의 날짜가 기본이고, 화면에서 바꾸면 그 주만 바뀐다
  const examOn = (b, chk) => { const c = chk[b.id + '-examweek']; return c ? c.on : b.exams.includes(b.st.date); };
  // 모의고사 항목은 안 보는 주에도 흐리게 보여 주되, 체크를 막고 끝낸 수에서 뺀다
  const skipped = (b, r, chk) => !!(r.exam && b.exams && !examOn(b, chk));
  const leavesOf = (b, chk) => b.items.filter(r => !skipped(b, r, chk)).flatMap(leafIds);
  const classes = boards.filter(b => !b.term), asked = location.hash.split('/')[1];
  const board = classes.find(b => b.id === asked), tab = board || asked === 'fonts' ? asked : 'work';
  // 위 탭은 학원으로 묶고, 그 안에서 수업을 고른다. 묶음을 누르면 오늘이거나 가장 가까운 수업이 열린다
  const groups = [['mexx', 'MEXX'], ['oreum', '오름']].map(([org, label]) => {
    const list = classes.filter(b => App.orgOf(b.course) === org), soon = list.filter(b => b.st.date >= U.today()).sort((a, b) => a.st.date.localeCompare(b.st.date));
    return { org, label, list, near: soon[0] || list[0] };
  });
  const tabBar = App.tabBar([
    { href: '#tasks', on: tab === 'work', label: '업무 체크' },
    ...groups.map(g => ({ href: '#tasks/' + g.near.id, on: g.list.includes(board), label: g.label + ' 루틴', id: 'rt-g-' + g.org })),
    { href: '#tasks/fonts', on: tab === 'fonts', label: '폰트 아카이브' },
  ], '조교 확인');
  if (tab === 'fonts') { Views._fontArchive(el, tabBar); drawTabs(); return; }

  el.innerHTML = `
  <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
    <h1 class="text-2xl font-extrabold tracking-tight">조교 확인</h1>
    <div class="flex items-center gap-2">
      ${window.Push ? '<button class="btn btn-ghost" id="tk-alarm">알림 설정</button>' : ''}
      <label class="flex items-center gap-2 text-[14px] text-on-surface-variant">나는
        <select id="tk-worker" class="fld !w-auto">${CONFIG.STAFF.map(s => `<option ${s === worker ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </label>
    </div>
  </div>
  ${tabBar}

  ${board ? `<nav class="flex flex-wrap gap-2 -mt-2 mb-4" aria-label="수업 고르기">${groups.find(g => g.list.includes(board)).list.map(b => `<a href="#tasks/${b.id}" class="btn ${b === board ? 'btn-primary' : 'btn-ghost'} !py-1.5 !px-3.5 text-[14px]" ${b === board ? 'aria-current="page"' : ''}>${b.tab || b.name}<b id="rt-n-${b.id}" class="tabular-nums ml-1.5"></b></a>`).join('')}</nav><div id="routine-board"></div>` : `<div id="care"></div>

  <div class="tk-two">
    <section class="card tk-card" id="mat-board"></section>
    <section class="card tk-card tk-jobs">
      <div class="flex items-center justify-between gap-3 mb-3"><h2>수시 업무</h2>
        <button class="btn btn-primary !py-1.5 !px-3.5 text-[14px]" onclick="Views._taskForm()" aria-label="수시 업무 추가">추가</button></div>
      <div id="tk-list"></div>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant">
        <select id="tk-assignee" class="fld !w-auto !py-1.5 !text-[13px]" aria-label="담당으로 골라 보기">
          <option value="">전체 담당</option><option>전체(모두)</option>
          ${CONFIG.STAFF.map(s => `<option>${s}</option>`).join('')}
        </select>
        <label class="flex items-center gap-2 text-[13px] text-on-surface-variant cursor-pointer"><input id="tk-showdone" type="checkbox" class="rounded text-secondary focus:ring-secondary"/>끝난 일도 보기</label>
      </div>
    </section>
  </div>
  ${inTerm ? '<div id="routine-board"></div>' : ''}
  <section class="card tk-fold">
    <details><summary><b>신규생이 오면 할 일</b><span>상담지, 주소록, 학습 진단, 안내 문자</span></summary>
      <ol class="list-decimal pl-5 space-y-1.5 text-[14px] pb-4">
        <li>대면 상담지를 쓰고 <b>바로 단톡에 공유</b>하기 <span class="text-on-surface-variant">(MEXX만. 오름은 첫 상담을 하지 않음)</span><br><span class="text-on-surface-variant">파일명: YYMMDD_강의명_학생명_상담담당자명</span></li>
        <li>솔라피 주소록에 학생과 학부모 모두 추가하기</li>
        <li>학습 진단 하게 하기</li>
        <li><a href="#message" class="underline underline-offset-2">문자 발송</a>에서 학생과 학부모에게 신규 문자 보내기 <span class="text-on-surface-variant">(템플릿 저장돼 있음)</span></li>
      </ol></details>
    ${inTerm ? '' : '<div id="routine-board"></div>'}
  </section>`}`;

  Views._care();
  document.getElementById('tk-alarm')?.addEventListener('click', () => Push.settings());
  document.getElementById('tk-worker').addEventListener('change', e => { localStorage.setItem('hanti-admin-worker', e.target.value); });

  // ── 정기 루틴 렌더 ── 탭에서 고른 반만. 이번 주(일요일 22시~다음 일요일 22시)에 수업이 없으면 보기만 하고 체크는 막는다.
  function boardState(b) {
    if (b.term) return { on: inTerm, text: inTerm ? '' : '방학에는 하지 않습니다' };
    const dates = (App.db.sessions || []).filter(x => x.courseId === b.course && !x.isVideo).map(x => String(x.date).slice(0, 10)).sort();
    if (!dates.length) return { on: true, text: '', date: U.today() };
    const from = weekKey(), e = new Date(from + 'T00:00:00'); e.setDate(e.getDate() + 7);
    const to = e.getFullYear() + '-' + String(e.getMonth() + 1).padStart(2, '0') + '-' + String(e.getDate()).padStart(2, '0');
    const md = d => +d.slice(5, 7) + '월 ' + +d.slice(8, 10) + '일';
    const now = dates.find(d => d > from && d <= to), next = dates.find(d => d > to);
    if (now) return { on: true, text: md(now) + ' 수업', date: now };
    return { on: false, date: next || dates[dates.length - 1], text: next ? '이번 주 수업 없음, 다음 수업 ' + md(next) : '수업이 모두 끝났습니다' };
  }
  function drawTabs() {   // 탭의 반 이름 옆에 끝낸 수를 적는다
    const chk = loadRoutine().checks;
    const put = (id, bs) => { const at = document.getElementById(id), ids = bs.filter(b => b.st.on).flatMap(b => leavesOf(b, chk)); if (at) at.textContent = ids.length ? `${ids.filter(x => chk[x]).length}/${ids.length}` : ''; };
    groups.forEach(g => put('rt-g-' + g.org, g.list)); classes.forEach(b => put('rt-n-' + b.id, [b]));
    const on = el.querySelector('.tab.on'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 40;   // 좁은 화면에서 고른 탭이 보이게
  }
  function drawRoutine() {
    drawTabs();
    const chk = loadRoutine().checks;
    const doneN = ids => ids.filter(id => chk[id]).length;
    const by = c => c ? `<div class="text-on-surface-variant text-[11.5px] mt-0.5">✓ ${U.esc(c.by)} ${U.esc(c.at)}</div>` : '';
    const box = (id, on) => `<input type="checkbox" class="rt-chk mt-0.5 w-5 h-5 shrink-0 rounded text-secondary focus:ring-secondary ${on ? 'cursor-pointer' : 'opacity-40'}" data-id="${id}" ${chk[id] ? 'checked' : ''} ${on ? '' : 'disabled'}/>`;
    const itemHTML = (r, on, skip) => {
      const ids = leafIds(r), n = doneN(ids), full = n === ids.length;
      const text = `
        <div class="text-secondary font-bold text-[12.5px] tabular-nums">${r.when}${r.exam ? ` <span class="chip border border-secondary/30 bg-secondary-fixed/60 text-secondary ml-1">${skip ? '이번 주는 안 봄' : '모의고사 보는 날만'}</span>` : ''}</div>
        <div class="font-semibold text-[14px] leading-snug ${full ? 'line-through opacity-55' : ''}">${U.esc(r.task)}</div>
        ${r.note ? `<div class="text-on-surface-variant text-[12.5px] leading-snug mt-0.5">${U.esc(r.note)}</div>` : ''}`;
      const goal = r.done ? `<div class="text-on-surface-variant text-[12.5px] leading-snug mt-1.5"><b>끝난 기준</b> ${U.esc(r.done)}</div>` : '';
      return `<div class="py-3 border-b border-outline-variant last:border-0 ${skip ? 'opacity-50' : ''}">${r.subs ? `${text}
        <div class="mt-1.5">${r.subs.map((x, i) => { const c = chk[ids[i]]; return `<label class="flex items-start gap-2.5 py-1.5 ${on ? 'cursor-pointer' : ''}">${box(ids[i], on)}
          <div class="min-w-0 flex-1 ${c ? 'opacity-55' : ''}"><div class="text-[13.5px] leading-snug ${c ? 'line-through' : ''}">${U.esc(x)}</div>${by(c)}</div></label>`; }).join('')}</div>${goal}`
        : `<label class="flex items-start gap-2.5 ${on ? 'cursor-pointer' : ''}">${box(r.id, on)}<div class="min-w-0 flex-1">${text}${goal}${by(chk[r.id])}</div></label>`}</div>`;
    };
    const boardHTML = b => {
      const used = PHASES.map(([ph, ic], i) => [i === 2 && b.last ? b.last : ph, ic, b.items.filter(r => r.phase === i)]).filter(x => x[2].length);
      return `<div class="grid md:grid-cols-3 gap-4">${used.map(([ph, ic, items]) => `<div>
          <div class="flex items-center gap-1.5 text-[13px] font-bold mb-2"><span class="material-symbols-outlined text-secondary text-[18px]">${ic}</span>${ph}</div>
          <div class="rounded-lg bg-surface-container-low/50 px-3.5">${items.map(r => { const skip = skipped(b, r, chk); return itemHTML(r, b.st.on && !skip, skip); }).join('')}</div>
        </div>`).join('')}</div>`;
    };
    const b = board || boards.find(x => x.term), leaves = leavesOf(b, chk), done = doneN(leaves), total = leaves.length, exam = b.exams && examOn(b, chk);
    // 학기 중에만 하는 일은 업무 체크 탭에 두고 방학에는 접어 둔다
    document.getElementById('routine-board').innerHTML = b.term && !b.st.on ? `
    <details><summary><b>${b.name}</b><span>${b.st.text}</span></summary>
      ${MATS_LATER.map(g => `<p class="text-[14px] mb-3"><b>자료:</b> ${g.items.map(it => U.esc(it.label)).join(', ')}</p>`).join('')}<div class="pb-4">${boardHTML(b)}</div></details>` : `
    <section class="card p-5 mb-6">
      <div class="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div><h2 class="font-bold text-[18px]">${b.name} <span class="font-semibold text-[14px] tabular-nums ml-1">${b.time}</span></h2>
          ${b.staff ? `<p class="text-[14px] mt-1"><span class="${b.st.on ? 'text-secondary font-semibold' : 'text-on-surface-variant'} mr-3">${b.st.text}</span><span class="text-on-surface-variant">담당</span> <b>${App.classStaff(b, b.st.date).join(', ') || '아직 안 정함'}</b></p>` : ''}
          ${b.exams ? `<div class="flex items-center gap-2 mt-2 text-[14px]" role="group" aria-label="이번 주 모의고사"><b class="mr-1">이번 주 모의고사</b>${[[true, '봄'], [false, '안 봄']].map(([v, t]) =>
            `<button type="button" class="rt-exam btn ${v === exam ? 'btn-primary' : 'btn-ghost'} !py-1 !px-3.5 text-[13.5px]" data-on="${v ? 1 : ''}" aria-pressed="${v === exam}" ${b.st.on ? '' : 'disabled'}>${t}</button>`).join('')}</div>` : ''}</div>
        <span class="chip border ${total && done === total ? 'text-secondary border-secondary/30 bg-secondary-fixed/50' : 'text-on-surface-variant border-outline-variant'}">${done}/${total} 완료</span>
      </div>
      <div class="h-1.5 rounded-full bg-surface-container-low overflow-hidden mb-4"><div class="h-full rounded-full bg-secondary transition-all" style="width:${total ? done / total * 100 : 0}%"></div></div>
      ${boardHTML(b)}
      <p class="text-on-surface-variant text-[12px] mt-3">일을 <b>끝낸 뒤에</b> 체크합니다. 체크는 모든 조교가 함께 쓰고, 매주 <b>일요일 22시</b>에 새로 시작됩니다.</p>
    </section>`;
    document.querySelectorAll('.rt-exam').forEach(x => x.addEventListener('click', async () => {
      const want = !!x.dataset.on; if (want === exam) return;
      const state = loadRoutine(); x.disabled = true;
      state.checks[b.id + '-examweek'] = { on: want, by: document.getElementById('tk-worker').value, at: U.today().slice(5) };
      if (await saveRoutine(state)) drawRoutine(); else x.disabled = false;
    }));
    document.querySelectorAll('.rt-chk').forEach(c => c.addEventListener('change', async () => {
      const state = loadRoutine(); const me = document.getElementById('tk-worker').value;
      if (c.checked) state.checks[c.dataset.id] = { by: me, at: U.today().slice(5) }; else delete state.checks[c.dataset.id];
      c.disabled = true;
      const ok = await saveRoutine(state);
      c.disabled = false;
      if (ok) drawRoutine(); else c.checked = !c.checked;
    }));
  }
  drawRoutine();
  if (board) return;   // 아래는 업무 체크 탭에만 있다

  // ── 자료 준비 체크리스트 (공용 저장 · 매주 일요일 22시 리셋) ──
  // 모든 조교가 함께 보도록 서버(시트)에 숨김 레코드로 저장. 주가 바뀌면 자동으로 빈 상태로 리셋.
  const MAT_ID = 'sys-matcheck';
  const matWeekKey = weekKey; // 자료 체크리스트도 동일 기준(일요일 22:00)
  function loadMat() {
    const rec = (App.db.tasks || []).find(t => t.id === MAT_ID);
    let st = {}; if (rec && rec.detail) { try { st = JSON.parse(rec.detail) || {}; } catch (e) { st = {}; } }
    const wk = matWeekKey();
    return (st.week === wk) ? { week: wk, checks: st.checks || {} } : { week: wk, checks: {} }; // 주 바뀌면 리셋
  }
  async function saveMat(state) {
    return App.act('upsertTask', { id: MAT_ID, title: '[시스템] 자료 준비 체크', status: '완료', assignee: '', detail: JSON.stringify(state) });
  }
  // 항목의 리프(체크 단위) id 목록: 하위 단계가 있으면 각 단계, 없으면 항목 자체
  function matLeaves(it) { return it.steps ? it.steps.map(s => it.id + '-' + s.id) : [it.id]; }
  function drawMaterials() {
    const chk = loadMat().checks;
    const allIds = MATS.flatMap(g => g.items.flatMap(matLeaves));
    const done = allIds.filter(id => chk[id]).length, total = allIds.length;
    const chkBox = id => `<input type="checkbox" class="mat-chk w-[18px] h-[18px] shrink-0 rounded text-secondary focus:ring-secondary cursor-pointer" data-id="${id}" ${chk[id] ? 'checked' : ''}/>`;
    // 끝난 단계에는 맡은 사람 대신 체크한 사람과 날짜를 적는다
    const who = (id, by) => { const c = chk[id], t = c ? c.by + ' ' + c.at : by; return t ? ` <small>${U.esc(t)}</small>` : ''; };
    const row = it => {
      if (!it.steps) return `<label class="tk-mat one"><b>${U.esc(it.label)}</b><span class="tk-step ${chk[it.id] ? 'done' : ''}">${chkBox(it.id)}<span><i>${it.act || '완료'}</i>${who(it.id)}</span></span></label>`;
      const now = it.par ? -1 : it.steps.findIndex(s => !chk[it.id + '-' + s.id]);
      return `<div class="tk-mat"><b>${U.esc(it.label)}</b><div class="tk-steps">${it.steps.map((s, i) => { const id = it.id + '-' + s.id;
        return `<label class="tk-step ${chk[id] ? 'done' : i === now ? 'now' : ''}">${chkBox(id)}<span><i>${U.esc(s.label)}</i>${who(id, s.by)}</span></label>`; }).join('')}</div></div>`;
    };
    document.getElementById('mat-board').innerHTML = `
      <div class="flex items-center justify-between gap-3"><h2>이번 주 자료 준비</h2><span class="font-extrabold tabular-nums" aria-label="${total}개 가운데 ${done}개 끝남">${done} / ${total}</span></div>
      <div class="h-1.5 rounded-full bg-surface-container overflow-hidden mt-2.5"><div class="h-full rounded-full bg-secondary transition-all" style="width:${total ? done / total * 100 : 0}%"></div></div>
      ${MATS.map(g => { const lv = g.items.flatMap(matLeaves); return `
      <div class="flex justify-between text-[14px] font-extrabold mt-4 mb-1"><span>${U.esc(g.group)}</span><span class="text-on-surface-variant font-semibold tabular-nums">${lv.filter(id => chk[id]).length} / ${lv.length}</span></div>
      ${g.items.map(row).join('')}`; }).join('')}
      <p class="text-on-surface-variant text-[12.5px] mt-3">모든 조교가 함께 쓰는 체크입니다. 매주 일요일 22시에 새로 시작합니다.</p>`;
    document.querySelectorAll('.mat-chk').forEach(c => c.addEventListener('change', async () => {
      const state = loadMat(); const me = document.getElementById('tk-worker').value;
      if (c.checked) state.checks[c.dataset.id] = { by: me, at: U.today().slice(5) }; else delete state.checks[c.dataset.id];
      c.disabled = true;
      const ok = await saveMat(state);
      c.disabled = false;
      if (ok) drawMaterials(); else c.checked = !c.checked;
    }));
  }
  drawMaterials();

  // ── 수시 업무 (DB 연동) ──
  function dday(due) {
    if (!due) return '';
    const diff = Math.round((new Date(due + 'T00:00:00') - new Date(U.today() + 'T00:00:00')) / 864e5);
    if (diff < 0) return `<b class="text-red-400">${-diff}일 지남</b>`;
    if (diff === 0) return '<b class="text-amber-500">오늘까지</b>';
    return `${+due.slice(5, 7)}월 ${+due.slice(8, 10)}일까지`;
  }
  function draw() {
    const fa = document.getElementById('tk-assignee').value;
    const showDone = document.getElementById('tk-showdone').checked;
    let list = [...(App.db.tasks || [])].filter(t => !String(t.id).startsWith('sys-')); // 숨김 시스템 레코드 제외
    if (fa) list = list.filter(t => (t.assignee || '') === fa);
    const pend = list.filter(t => t.status !== '완료').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const done = list.filter(t => t.status === '완료').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
    const rows = showDone ? [...pend, ...done] : pend;
    document.getElementById('tk-list').innerHTML = rows.length ? rows.map(t => { const end = t.status === '완료';
      const meta = [end ? '✓ ' + U.esc(t.doneBy || '') + ' ' + U.fmtD(t.doneAt) : dday(t.due), U.esc(t.assignee || ''), t.by ? U.esc(t.by) + ' 등록' : ''].filter(Boolean).join(', ');
      return `<div class="tk-job ${end ? 'done' : ''}">
        <input type="checkbox" class="tk-chk mt-0.5 w-5 h-5 shrink-0 rounded text-secondary focus:ring-secondary cursor-pointer" data-id="${t.id}" aria-label="${U.esc(t.title)} 끝냄" ${end ? 'checked' : ''}/>
        <button type="button" class="min-w-0 flex-1 text-left" onclick="Views._taskForm('${t.id}')">
          <b>${U.esc(t.title)}</b>
          ${t.detail ? `<span class="block text-[13.5px] whitespace-pre-wrap">${U.esc(t.detail)}</span>` : ''}
          <span class="block text-on-surface-variant text-[13px] mt-0.5">${meta}</span>
        </button>
      </div>`; }).join('')
      : `<p class="text-on-surface-variant text-[14px] py-4 border-t border-outline-variant">${fa ? '이 담당에게 남은 일이 없습니다.' : '남은 수시 업무가 없습니다.'}</p>`;

    document.querySelectorAll('.tk-chk').forEach(c => c.addEventListener('change', async () => {
      const t = (App.db.tasks || []).find(x => x.id === c.dataset.id);
      if (!t) return;
      const me = document.getElementById('tk-worker').value;
      const payload = c.checked ? { id: t.id, status: '완료', doneBy: me, doneAt: U.today() } : { id: t.id, status: '대기', doneBy: '', doneAt: '' };
      const ok = await App.act('upsertTask', payload, c.checked ? `완료 처리했습니다 (${me}).` : '대기로 되돌렸습니다.');
      if (ok) draw(); else { c.checked = !c.checked; }
    }));
  }
  ['tk-assignee', 'tk-showdone'].forEach(id => document.getElementById(id).addEventListener('input', draw));
  draw();
};

// ── 먼저 챙길 학생 ── 기초 상담과 학생 정보 확인을 한 칸에. 첫 수업 당일에만 상담을 붉은 띠로 크게 띄운다.
Views._care = function () {
  const el = document.getElementById('care'); if (!el) return;
  const md = d => +d.slice(5, 7) + '월 ' + +d.slice(8, 10) + '일 ' + U.dayName(d) + '요일', today = U.today();
  const next = Object.keys(CONFIG.CLASS_INFO).flatMap(id => App.sessionsOf(id)).filter(s => !s.isVideo).map(s => String(s.date).slice(0, 10)).filter(d => d >= today).sort()[0];
  const gap = next ? Math.round((new Date(next + 'T00:00:00') - new Date(today + 'T00:00:00')) / 864e5) : 0;
  const c = Counsel.next(), w = Watch.find(), band = c && c.first && c.date === today;
  const KIND = [[/^grade/, '학년'], [/^school/, '학교'], [/^pphone/, '학부모 번호'], [/^phone/, '학생 번호'], [/^same/, '같은 이름'], [/^m/, '직접 올린 것']];
  const kinds = KIND.map(([re, name]) => [name, w.filter(x => x.items.some(i => re.test(i.key.slice(x.s.id.length + 1)))).length]).filter(x => x[1]);
  const row = (n, title, text, id) => `<div class="tk-care"><div class="n">${n}<small>명</small></div><div><strong>${title}</strong><span>${text}</span></div><button class="btn btn-ghost !py-1.5 !px-3.5 text-[14px]" id="${id}" aria-label="${title} 명단">명단</button></div>`;
  el.innerHTML = `${band ? `<section class="cs-card mb-5 flex flex-wrap items-center gap-3"><div class="flex-1 min-w-[200px]"><h2 class="text-[21px] leading-tight">오늘 첫 수업, 기초 상담 ${c.n}명 남음</h2><p class="text-[15px] mt-1">${c.text}</p></div><button class="cs-open" id="care-cs">명단 열기</button></section>` : ''}
  <section class="card mb-5">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5"><h2>먼저 챙길 학생</h2>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-on-surface-variant"><span>${next ? (gap ? `다음 수업 ${md(next)}, ${gap}일 남음` : `오늘 ${md(next)} 수업`) : ''}</span>
        <button class="underline underline-offset-2 font-semibold py-1" id="care-add">직접 올리기</button></div></div>
    ${c && !band ? row(c.n, c.first ? '첫 수업 기초 상담' : '아직 안 한 기초 상담', (c.date === next ? '' : md(c.date) + ', ') + c.text, 'care-cs') : ''}
    ${w.length ? row(w.length, '학생 정보 확인', kinds.map(([k, n]) => `${k} ${n}명`).join(', '), 'care-w') : ''}
    ${(c && !band) || w.length ? '' : '<p class="px-5 py-4 border-t border-outline-variant text-[14px] text-on-surface-variant">더 확인할 학생이 없습니다.</p>'}
  </section>`;
  el.querySelector('#care-cs')?.addEventListener('click', () => Counsel.popup(c.date, true));
  el.querySelector('#care-w')?.addEventListener('click', () => Watch.popup());
  el.querySelector('#care-add').addEventListener('click', () => Watch.form());
};

// ── 폰트 아카이브 탭: 폰트 이름 누르면 그 폰트가 담긴 캡처를 모달로 ──
Views._fontArchive = function (el, tabBar) {
  const list = window.FONT_ARCHIVE || [];
  const fonts = [...new Set(list.flatMap(it => it.fonts))].sort((a, b) => a.localeCompare(b, 'ko'));
  el.innerHTML = `
  <div class="mb-6">
    <h1 class="text-2xl font-extrabold tracking-tight">조교 확인</h1>
    <p class="text-on-surface-variant text-[14px] mt-1">폰트 아카이브 · 캡처 ${list.length}장 · 폰트 ${fonts.length}종. 폰트 이름을 누르면 그 폰트가 담긴 캡처가 뜹니다.</p>
  </div>
  ${tabBar}
  <section class="card p-5 mb-6">
    <input id="fa-q" class="fld mb-4" type="search" placeholder="폰트 이름·계정으로 찾기 (예: 명조, 눈누, dotcom)"/>
    <div id="fa-chips" class="flex flex-wrap gap-2"></div>
  </section>
  <div id="fa-grid" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"></div>`;

  const chipHTML = f => `<button class="fa-chip chip border border-outline-variant text-on-surface hover:border-secondary hover:text-secondary !text-[13px] !py-1.5 !px-3 cursor-pointer" data-f="${U.esc(f)}">${U.esc(f)}</button>`;
  const cardHTML = (it, i) => `
    <div class="card overflow-hidden flex flex-col">
      <button class="fa-shot block bg-surface-container-high aspect-[9/14] overflow-hidden" data-i="${i}"><img loading="lazy" src="${it.img}" alt="${U.esc(it.fonts.join(', '))} 캡처" class="w-full h-full object-cover object-top"/></button>
      <div class="p-3">
        <div class="flex flex-wrap gap-1 mb-1">${it.fonts.map(chipHTML).join('')}</div>
        <p class="text-[12px] text-on-surface-variant leading-snug">${U.esc(it.note)}</p>
        <p class="text-[11px] text-on-surface-variant mt-0.5">${it.date}</p>
      </div>
    </div>`;
  function draw() {
    const q = document.getElementById('fa-q').value.trim().toLowerCase();
    const hit = it => !q || (it.fonts.join(' ') + ' ' + it.note).toLowerCase().includes(q);
    document.getElementById('fa-chips').innerHTML = fonts.filter(f => !q || f.toLowerCase().includes(q) || list.some(it => it.fonts.includes(f) && hit(it))).map(chipHTML).join('');
    const rows = list.map((it, i) => [it, i]).filter(([it]) => hit(it));
    document.getElementById('fa-grid').innerHTML = rows.length ? rows.map(([it, i]) => cardHTML(it, i)).join('')
      : '<div class="card p-10 text-center text-on-surface-variant text-[14px] col-span-full">찾는 폰트가 없습니다.</div>';
  }
  function show(title, items) {
    const root = App.modal(`
      <div class="flex items-center justify-between gap-3 mb-4">
        <h3 class="font-extrabold text-lg">${U.esc(title)} <span class="text-on-surface-variant font-normal text-[14px]">${items.length}장</span></h3>
        <button class="btn btn-ghost !px-2" onclick="App.closeModal()" aria-label="닫기"><span class="text-[22px] leading-none">×</span></button>
      </div>
      <div class="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2">
        ${items.map(it => `<figure class="m-0 shrink-0 snap-start w-[min(380px,78vw)]">
          <img src="${it.img}" alt="${U.esc(title)} 캡처" class="w-full rounded-lg"/>
          <figcaption class="text-[12px] text-on-surface-variant mt-1.5">${U.esc(it.fonts.join(' · '))}<br>${U.esc(it.note)} · ${it.date}</figcaption>
        </figure>`).join('')}
      </div>`);
    const box = root.querySelector('.modal-box');
    box.style.maxWidth = items.length > 1 ? '860px' : '440px';
  }
  el.addEventListener('click', e => {
    const c = e.target.closest('.fa-chip');
    if (c) return show(c.dataset.f, list.filter(it => it.fonts.includes(c.dataset.f)));
    const s = e.target.closest('.fa-shot');
    if (s) { const it = list[+s.dataset.i]; show(it.fonts.join(' · '), [it]); }
  });
  document.getElementById('fa-q').addEventListener('input', draw);
  draw();
};

// ── 업무 추가/수정 모달 ──
Views._taskForm = function (taskId) {
  const t = taskId ? (App.db.tasks || []).find(x => x.id === taskId)
    : { title: '', detail: '', assignee: '전체(모두)', due: '', by: App.role === 'master' ? '가경T' : (localStorage.getItem('hanti-admin-worker') || '실장') };
  if (!t) return;
  App.modal(`
    <h3 class="font-extrabold text-lg mb-4">${taskId ? '수시 업무 수정' : '수시 업무 추가'}</h3>
    <div class="space-y-3">
      <div><label class="lbl">업무 내용 *</label><input id="tf-title" class="fld" value="${U.esc(t.title)}" placeholder="예: 2회차 복사물 준비 확인"/></div>
      <div><label class="lbl">상세 (선택)</label><textarea id="tf-detail" class="fld" rows="3" placeholder="세부 지시·링크 등">${U.esc(t.detail || '')}</textarea></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="lbl">담당</label><select id="tf-assignee" class="fld">${['전체(모두)', ...CONFIG.STAFF].map(s => `<option ${t.assignee === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label class="lbl">마감일 (선택)</label><input id="tf-due" type="date" class="fld" value="${t.due || ''}"/></div>
      </div>
    </div>
    <div class="flex justify-between gap-2 mt-5">
      ${taskId ? '<button class="btn btn-danger" id="tf-del">삭제</button>' : '<span></span>'}
      <div class="flex gap-2">
        <button class="btn btn-ghost" onclick="App.closeModal()">취소</button>
        <button class="btn btn-primary" id="tf-save">저장</button>
      </div>
    </div>`);
  document.getElementById('tf-save').onclick = async () => {
    const v = id => document.getElementById(id).value.trim();
    if (!v('tf-title')) return App.toast('업무 내용을 입력하세요.', 'err');
    const ok = await App.act('upsertTask', { id: taskId || '', title: v('tf-title'), detail: v('tf-detail'), assignee: v('tf-assignee'), due: document.getElementById('tf-due').value, ...(taskId ? {} : { status: '대기', by: t.by }) }, '업무를 저장했습니다.');
    if (ok) { App.closeModal(); App.refresh(); }
  };
  const del = document.getElementById('tf-del');
  if (del) del.onclick = async () => {
    const ok = await App.act('deleteTask', { id: taskId }, '업무를 삭제했습니다.');
    if (ok) { App.closeModal(); App.refresh(); }
  };
};
