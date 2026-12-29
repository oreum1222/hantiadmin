// ═══ 계정 관리 (원장님만) ═══ 권한은 서버가 확인한다. 임시 비밀번호는 이 화면에 한 번만 보이고 서버에는 남지 않는다.
Views.accounts = async function (main) {
  main.innerHTML = `
    <h1 class="text-2xl font-extrabold tracking-tight mb-1">계정 관리</h1>
    <p class="text-on-surface-variant text-[14px] mb-5">허브에 들어올 수 있는 사람과 접속 기록입니다.</p>
    <div id="ac-body" class="text-on-surface-variant text-[14px]">불러오는 중입니다.</div>`;
  const body = document.getElementById('ac-body');
  let d;
  try { d = await Auth.call('accList'); if (!d.ok) throw new Error(d.error); }
  catch (e) { if (body.isConnected) body.textContent = '불러오지 못했습니다. ' + e.message; return; }
  if (!body.isConnected) return;
  const time = t => t ? `${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일 ${t.slice(11, 16)}` : '';
  const state = a => !a.on ? ['사용 멈춤', 'text-on-surface-variant border-outline-variant'] : a.locked ? ['잠김', 'text-red-400 border-red-400/30 bg-red-400/10']
    : a.must ? [a.until && a.until < Date.now() ? '임시 비밀번호 기한 지남' : '첫 로그인 전', 'text-yellow-500 border-yellow-500/30 bg-yellow-500/10'] : ['사용 중', 'text-secondary border-secondary/25 bg-secondary-fixed/60'];
  const list = d.list.sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name, 'ko') : a.role === 'master' ? -1 : 1));
  body.className = '';
  body.innerHTML = `
    <div class="card mb-6">
      <div class="flex items-center justify-between gap-3 p-4 border-b border-outline-variant"><h2 class="font-bold text-[16px]">사람 ${list.length}명</h2><button id="ac-add" class="btn btn-primary !py-1.5 !px-3 text-[13px]">조교 추가</button></div>
      ${list.map(a => { const [t, c] = state(a); return `
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 border-b border-outline-variant last:border-0">
          <div class="flex-1 min-w-[190px]">
            <div class="font-bold text-[15px] flex items-center gap-2">${U.esc(a.name)}<span class="chip border ${c}">${t}</span></div>
            <div class="text-on-surface-variant text-[12.5px] mt-0.5">${a.role === 'master' ? '번호 전체 보기' : '번호 가림'}${a.last ? `, 마지막 접속 ${time(a.last)}` : ''}${a.dev.length ? `, 기기 ${a.dev.length}대` : ''}</div>
          </div>
          <div class="flex flex-wrap gap-2">
            ${a.locked ? `<button class="btn btn-ghost !py-1.5 !px-3 text-[13px]" data-do="unlock" data-id="${U.esc(a.id)}">잠금 풀기</button>` : ''}
            ${a.id !== Auth.me.id ? `<button class="btn btn-ghost !py-1.5 !px-3 text-[13px]" data-do="reset" data-id="${U.esc(a.id)}">임시 비밀번호</button>` : ''}
            ${a.role !== 'master' ? `<button class="btn ${a.on ? 'btn-danger' : 'btn-ghost'} !py-1.5 !px-3 text-[13px]" data-do="${a.on ? 'off' : 'on'}" data-id="${U.esc(a.id)}">${a.on ? '사용 멈추기' : '다시 쓰기'}</button>` : ''}
          </div>
        </div>`; }).join('')}
    </div>
    <div class="card mb-6 p-4 flex flex-wrap items-center gap-3">
      <div class="flex-1 min-w-[220px]"><h2 class="font-bold text-[16px]">번호 보기 승인 번호</h2>
        <p class="text-on-surface-variant text-[13px] mt-0.5">${d.approve ? `${time(d.approve)}에 정했습니다. 조교가 이 번호로 반의 번호를 볼 때마다 메일이 옵니다.` : '아직 정하지 않아 조교가 번호를 볼 수 없습니다.'}</p></div>
      <button id="ac-approve" class="btn ${d.approve ? 'btn-ghost' : 'btn-primary'} !py-1.5 !px-3 text-[13px]">${d.approve ? '바꾸기' : '정하기'}</button>
    </div>
    <div class="card">
      <h2 class="font-bold text-[16px] p-4 border-b border-outline-variant">최근 접속 기록</h2>
      ${d.log.length ? `<div class="max-h-[420px] overflow-y-auto">${d.log.map(r => `
        <div class="flex flex-wrap gap-x-4 gap-y-0.5 px-4 py-2.5 border-b border-outline-variant last:border-0 text-[13.5px]">
          <span class="text-on-surface-variant w-[118px]">${time(r.ts)}</span><b class="w-[58px]">${U.esc(r.name)}</b>
          <span class="${/틀림|잠김|처음|번호 보기/.test(r.event) ? 'text-red-400 font-semibold' : ''}">${U.esc(r.event)}</span><span class="text-on-surface-variant">${U.esc(r.device)}</span>
        </div>`).join('')}</div>` : '<p class="p-4 text-on-surface-variant text-[14px]">아직 기록이 없습니다.</p>'}
    </div>`;

  const again = () => Views.accounts(main);
  const send = async (action, p, okMsg) => {
    try { const j = await Auth.call(action, p); if (!j.ok) throw new Error(j.error); if (okMsg) App.toast(okMsg, 'ok'); return j; }
    catch (e) { App.toast(e.message, 'err'); return null; }
  };
  const showTemp = (id, pw) => {
    const text = `허브 로그인 안내\n주소: ${location.origin + location.pathname}\n아이디: ${id}\n임시 비밀번호: ${pw}\n처음 들어가면 새 비밀번호를 정합니다. 7일 안에 써 주세요.`;
    App.modal(`<h3 class="text-lg font-extrabold mb-2">${U.esc(id)} 임시 비밀번호</h3>
      <p class="text-[14px] text-on-surface-variant mb-3">지금 한 번만 보입니다. 복사해서 본인에게만 보내 주세요.</p>
      <div class="fld !text-[20px] font-bold text-center tracking-wider mb-4 select-all">${pw}</div>
      <div class="flex gap-2 justify-end"><button class="btn btn-ghost" onclick="App.closeModal()">닫기</button><button id="ac-copy" class="btn btn-primary">안내문 복사</button></div>`);
    document.getElementById('ac-copy').addEventListener('click', () => navigator.clipboard.writeText(text).then(() => App.toast('복사했습니다.', 'ok'), () => App.toast('복사하지 못했습니다. 직접 적어 주세요.', 'err')));
  };
  const confirmBox = (title, desc, label, fn) => {
    App.modal(`<h3 class="text-lg font-extrabold mb-2">${title}</h3><p class="text-[14px] text-on-surface-variant mb-5">${desc}</p>
      <div class="flex gap-2 justify-end"><button class="btn btn-ghost" onclick="App.closeModal()">취소</button><button id="ac-ok" class="btn btn-primary">${label}</button></div>`);
    document.getElementById('ac-ok').addEventListener('click', async ev => { ev.target.disabled = true; App.closeModal(); await fn(); });
  };
  body.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.id, n = U.esc(id);
    if (b.dataset.do === 'unlock') return send('accUnlock', { id }, '잠금을 풀었습니다.').then(again);
    if (b.dataset.do === 'on') return send('accOn', { id, on: true }, '다시 쓸 수 있게 했습니다.').then(again);
    if (b.dataset.do === 'off') return confirmBox(`${n} 님의 사용을 멈출까요?`, '지금 들어와 있는 화면도 바로 끊깁니다. 나중에 다시 켤 수 있습니다.', '사용 멈추기', async () => { await send('accOn', { id, on: false }, '사용을 멈췄습니다.'); again(); });
    confirmBox(`${n} 님의 임시 비밀번호를 만들까요?`, '지금 비밀번호는 바로 쓸 수 없게 되고, 들어와 있는 화면도 끊깁니다.', '만들기', async () => {
      const pw = Auth.tempPw(); if (await send('accReset', { id, key: await Auth.derive(id, pw) })) { await again(); showTemp(id, pw); }
    });
  }));
  document.getElementById('ac-approve').addEventListener('click', () => {
    App.modal(`<h3 class="text-lg font-extrabold mb-2">승인 번호 정하기</h3>
      <p class="text-[14px] text-on-surface-variant mb-4">숫자 6자리 이상으로 정하세요. 조교에게 알려 준 뒤에도 언제든 바꿀 수 있습니다.</p>
      <form id="ap-form"><label class="lbl" for="ap-1">새 승인 번호</label><input id="ap-1" type="password" inputmode="numeric" autocomplete="off" maxlength="12" class="fld mb-3 !text-[18px]" required/>
      <label class="lbl" for="ap-2">한 번 더</label><input id="ap-2" type="password" inputmode="numeric" autocomplete="off" maxlength="12" class="fld !text-[18px]" required/>
      <p id="ap-err" role="alert" class="text-red-400 text-[13px] min-h-[1.25rem] mt-2"></p>
      <div class="flex gap-2 justify-end"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">취소</button><button class="btn btn-primary">저장</button></div></form>`);
    document.getElementById('ap-1').focus();
    document.getElementById('ap-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const a = document.getElementById('ap-1').value.trim(), b = document.getElementById('ap-2').value.trim();
      const pub = [CONFIG.SENDER_HANTI, CONFIG.SENDER_OREUM].map(x => String(x).slice(-4)); // 공개된 학원 번호 뒷자리
      const bad = !/^\d{6,12}$/.test(a) ? '숫자 6자리 이상으로 적어 주세요.' : a !== b ? '두 번 적은 번호가 서로 다릅니다.'
        : new Set(a).size < 3 || '01234567890'.includes(a) || '09876543210'.includes(a) || pub.some(x => a.includes(x)) ? '쉽게 맞힐 수 있는 번호입니다. 다른 번호로 정해 주세요.' : '';
      if (bad) { document.getElementById('ap-err').textContent = bad; return; }
      if (await send('accApprove', { key: await Auth.derive(Auth.APPROVE_ID, a) }, '승인 번호를 정했습니다.')) { App.closeModal(); again(); }
    });
  });
  document.getElementById('ac-add').addEventListener('click', () => {
    App.modal(`<h3 class="text-lg font-extrabold mb-4">조교 추가</h3><form id="ac-form">
      <label class="lbl" for="ac-id">이름(그대로 아이디가 됩니다)</label><input id="ac-id" class="fld mb-4" maxlength="20" required/>
      <div class="flex gap-2 justify-end"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">취소</button><button class="btn btn-primary">추가</button></div></form>`);
    document.getElementById('ac-id').focus();
    document.getElementById('ac-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const id = Auth.normId(document.getElementById('ac-id').value), pw = Auth.tempPw();
      if (await send('accAdd', { id, key: await Auth.derive(id, pw) })) { await again(); showTemp(id, pw); }
    });
  });
};
