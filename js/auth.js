// ═══ 로그인 ═══ 사람별 아이디와 비밀번호(2026-12-29). 옛 PIN은 없앴다.
// 비밀번호 원문은 서버에도 보내지 않는다. 이 화면에서 PBKDF2로 바꾼 값만 보낸다(허브 서버 Auth.js와 같은 규칙).
window.Auth = (function () {
  const KEY = 'hub-session', DEV = 'hub-device', APPROVE_ID = '원장승인번호';
  const IDLE_MS = 60 * 60 * 1000, WARN_MS = 5 * 60 * 1000, PING_MS = 5 * 60 * 1000;
  let me = null, ui = null, lastUse = Date.now(), lastPing = Date.now(), warned = false, oldKey = '';
  const $ = id => document.getElementById(id);
  const normId = v => String(v || '').normalize('NFC').replace(/\s/g, '').slice(0, 20);
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

  async function derive(id, pw) {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', enc.encode(String(pw).normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('mexx-hub|' + normId(id)), iterations: 210000 }, k, 256));
  }
  function device() {
    let d = localStorage.getItem(DEV);
    if (!/^[0-9a-f]{64}$/.test(d || '')) { d = hex(crypto.getRandomValues(new Uint8Array(32))); localStorage.setItem(DEV, d); }
    return d;
  }
  function deviceLabel() {
    const u = navigator.userAgent;
    const os = /iPhone|iPad/.test(u) ? '아이폰' : /Android/.test(u) ? '안드로이드' : /Windows/.test(u) ? '윈도우' : /Mac/.test(u) ? '맥' : '기타';
    const br = /Edg\//.test(u) ? '엣지' : /Whale/.test(u) ? '웨일' : /SamsungBrowser/.test(u) ? '삼성 인터넷' : /Chrome|CriOS/.test(u) ? '크롬' : /Safari/.test(u) ? '사파리' : '브라우저';
    return os + ' ' + br;
  }
  // 헷갈리는 글자(0, o, 1, l, i)를 뺀 임시 비밀번호
  function tempPw() {
    const set = 'abcdefghjkmnpqrstuvwxyz23456789', out = [];
    while (out.length < 12) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) out.push(set[b % 31]); }
    return out.join('').replace(/(.{4})(?=.)/g, '$1-');
  }

  // ── 서버 호출 ── 구글 서버가 가끔 안내 화면을 돌려주므로 조회(read)만 다시 시도한다. 저장과 문자는 두 번 가지 않게 다시 보내지 않는다.
  async function post(body) {
    const res = await fetch(CONFIG.SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    const txt = await res.text();
    try { return JSON.parse(txt); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다.'); }
  }
  function check(j) {
    if (j && j.ok === false && (j.code === 'AUTH' || j.code === 'MUST')) {
      expired(j.error);
      const e = new Error(j.error); e.code = 'AUTH'; throw e;
    }
    lastPing = Date.now();
    return j;
  }
  async function call(action, payload, extra) {
    if (!me) { const e = new Error('로그인해 주세요.'); e.code = 'AUTH'; throw e; }
    return check(await post(Object.assign({ token: me.token, action, payload: payload || {} }, extra)));
  }
  async function read(action) {
    let last;
    for (let i = 0; i < 4; i++) {
      try { return await call(action, {}, HubYear.cur ? { year: HubYear.cur } : null); }
      catch (e) { if (e.code === 'AUTH') throw e; last = e; await new Promise(r => setTimeout(r, 500 * (i + 1))); }
    }
    throw last;
  }

  // ── 화면 ──
  function show(form, msg, err) {
    ui.gate.classList.remove('hidden');
    $('login-form').classList.toggle('hidden', form !== 'login');
    $('newpw-form').classList.toggle('hidden', form !== 'newpw');
    $('gate-msg').textContent = msg;
    ui.errEl.textContent = err || '';
    const f = form === 'newpw' ? $('newpw-1') : ($('login-id').value ? $('login-pw') : $('login-id'));
    f.focus();
  }
  function keep(o) { me = o; sessionStorage.setItem(KEY, JSON.stringify(o)); lastUse = lastPing = Date.now(); warned = false; }
  function forget() { me = null; sessionStorage.removeItem(KEY); }
  function expired(msg) {
    if ($('pv-list')) App.closeModal();
    const id = me && me.id; forget();
    if (id) $('login-id').value = id;
    $('login-pw').value = '';
    show('login', App.db ? '로그인 시간이 지났습니다. 다시 로그인하면 쓰던 화면이 그대로 이어집니다.' : (msg || '아이디로 로그인하세요.'));
  }
  function pwProblem(id, a, b) {
    if (a.length < 10) return '10자 이상으로 정해 주세요.';
    if (a !== b) return '두 번 적은 비밀번호가 서로 다릅니다.';
    if (/01[016789]\D?\d{3,4}\D?\d{4}/.test(a)) return '전화번호는 넣지 마세요.';
    if (normId(a).includes(normId(id))) return '아이디는 넣지 마세요.';
    if (new Set(a).size < 5) return '같은 글자를 너무 많이 되풀이했습니다.';
    return '';
  }
  async function busy(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.style.opacity = '.6'; btn.textContent = '확인하는 중';
    try { await fn(); } finally { btn.disabled = false; btn.style.opacity = ''; btn.textContent = t; }
  }
  async function submitLogin() {
    const id = normId($('login-id').value), pw = $('login-pw').value;
    ui.errEl.textContent = '';
    if (Api.isDemo()) {
      const role = pw === CONFIG.DEMO_PIN_MASTER ? 'master' : pw === CONFIG.DEMO_PIN_STAFF ? 'staff' : '';
      if (!role) { ui.errEl.textContent = '아이디나 비밀번호가 맞지 않습니다.'; return; }
      keep({ token: 'demo', id, name: id, role }); return ui.enter(me);
    }
    try {
      const key = await derive(id, pw);
      const j = await post({ action: 'login', payload: { id, key, device: device(), label: deviceLabel() } });
      $('login-pw').value = '';
      if (!j.ok) { ui.errEl.textContent = j.error; $('login-pw').focus(); return; }
      keep({ token: j.token, id: j.id, name: j.name, role: j.role, must: j.must });
      if (j.must) { oldKey = key; $('newpw-id').value = j.id; show('newpw', j.name + ' 님, 앞으로 쓸 비밀번호를 정해 주세요.'); return; }
      await ui.enter(me);
    } catch (e) { ui.errEl.textContent = '접속하지 못했습니다. 인터넷을 확인하고 다시 해 주세요.'; }
  }
  async function setPw(id, pw, old) {
    const j = await call('setPassword', { key: await derive(id, pw), old });
    if (!j.ok) return j.error;
    keep(Object.assign({}, me, { token: j.token, must: false }));
    return '';
  }
  async function submitNew() {
    const a = $('newpw-1').value, bad = pwProblem(me.id, a, $('newpw-2').value);
    if (bad) { ui.errEl.textContent = bad; return; }
    try {
      const err = await setPw(me.id, a, oldKey);
      if (err) { ui.errEl.textContent = err; return; }
      oldKey = ''; $('newpw-1').value = $('newpw-2').value = '';
      await ui.enter(me);
    } catch (e) { if (e.code !== 'AUTH') ui.errEl.textContent = '저장하지 못했습니다. 다시 해 주세요.'; }
  }
  function changePasswordModal() {
    App.modal(`<h3 class="text-lg font-extrabold mb-4">비밀번호 바꾸기</h3>
      <form id="cp-form" class="space-y-3">
        <input name="username" autocomplete="username" class="hidden" tabindex="-1" aria-hidden="true" value="${U.esc(me.id)}"/>
        <div><label class="lbl" for="cp-0">지금 비밀번호</label><input id="cp-0" type="password" class="fld" autocomplete="current-password" required/></div>
        <div><label class="lbl" for="cp-1">새 비밀번호(10자 이상)</label><input id="cp-1" type="password" class="fld" autocomplete="new-password" required/></div>
        <div><label class="lbl" for="cp-2">새 비밀번호 다시</label><input id="cp-2" type="password" class="fld" autocomplete="new-password" required/></div>
        <p id="cp-err" role="alert" class="text-red-400 text-[13px] min-h-[1.25rem]"></p>
        <div class="flex gap-2 justify-end"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">취소</button><button id="cp-go" class="btn btn-primary">바꾸기</button></div>
      </form>`);
    $('cp-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const a = $('cp-1').value, bad = pwProblem(me.id, a, $('cp-2').value);
      if (bad) { $('cp-err').textContent = bad; return; }
      busy($('cp-go'), async () => {
        try {
          const err = await setPw(me.id, a, await derive(me.id, $('cp-0').value));
          if (err) { $('cp-err').textContent = err; return; }
          App.closeModal(); App.toast('비밀번호를 바꿨습니다. 다른 기기에서는 로그아웃됩니다.', 'ok');
        } catch (e) { if (e.code === 'AUTH') App.closeModal(); else $('cp-err').textContent = '바꾸지 못했습니다. 다시 해 주세요.'; }
      });
    });
  }

  // ── 번호 보기 ── 원장 승인 번호를 넣으면 한 반의 번호를 10분 동안 보여 준다. 번호는 이 창에만 두고 다른 곳에 저장하지 않는다.
  function phoneView(course) {
    App.modal(`<h3 class="text-lg font-extrabold mb-1">번호 보기</h3>
      <p class="text-[14px] text-on-surface-variant mb-4">${U.esc(course.name)} 학생과 학부모 번호를 10분 동안 봅니다. 누가 언제 봤는지 원장님께 메일이 갑니다.</p>
      <form id="pv-form"><label class="lbl" for="pv-code">원장 승인 번호</label>
        <input id="pv-code" type="password" inputmode="numeric" autocomplete="off" maxlength="12" class="fld !text-[18px]" required/>
        <p id="pv-err" role="alert" class="text-red-400 text-[13px] min-h-[1.25rem] mt-2"></p>
        <div class="flex gap-2 justify-end"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">취소</button><button id="pv-go" class="btn btn-primary">번호 보기</button></div></form>`);
    $('pv-code').focus();
    $('pv-form').addEventListener('submit', ev => {
      ev.preventDefault();
      busy($('pv-go'), async () => {
        let j;
        try { j = await call('phoneView', { courseId: course.id, key: await derive(APPROVE_ID, $('pv-code').value.trim()), label: deviceLabel() }); }
        catch (e) { if (e.code === 'AUTH') App.closeModal(); else if ($('pv-err')) $('pv-err').textContent = '확인하지 못했습니다. 다시 해 주세요.'; return; }
        if (!$('pv-form')) return;
        if (!j.ok) { $('pv-err').textContent = j.error; $('pv-code').value = ''; $('pv-code').focus(); return; }
        App.modal(`<div id="pv-list"><h3 class="text-lg font-extrabold mb-1">${U.esc(j.course)} ${j.list.length}명</h3>
          <p class="text-[13px] text-on-surface-variant mb-3">10분 뒤 자동으로 닫힙니다.</p>
          <div class="max-h-[60vh] overflow-auto border border-outline-variant rounded-xl"><table class="tbl w-full"><thead><tr><th>이름</th><th>학생</th><th>학부모</th></tr></thead>
          <tbody>${j.list.map(s => `<tr><td><b>${U.esc(s.name)}</b><div class="text-on-surface-variant text-[12px]">${U.esc(s.school)}${s.status && s.status !== '재원' ? ' ' + U.esc(s.status) : ''}</div></td><td class="whitespace-nowrap">${U.esc(s.phone || '없음')}</td><td class="whitespace-nowrap">${U.esc(s.parentPhone || '없음')}</td></tr>`).join('')}</tbody></table></div>
          <div class="flex justify-end mt-4"><button class="btn btn-primary" onclick="App.closeModal()">다 봤어요</button></div></div>`);
        const box = $('pv-list'), until = Date.now() + 10 * 60 * 1000;
        const timer = setInterval(() => {
          if (!box.isConnected) return clearInterval(timer);
          if (Date.now() >= until) { clearInterval(timer); App.closeModal(); App.toast('10분이 지나 번호를 닫았습니다.', 'ok'); }
        }, 5000);
      });
    });
  }

  // ── 자동 로그아웃 ── 한 시간 동안 만지지 않으면 화면까지 비운다. 쓰는 동안에는 5분마다 서버에 알려 접속을 잇는다.
  function tick() {
    if (!me || Api.isDemo()) return;
    const idle = Date.now() - lastUse;
    if (idle >= IDLE_MS) { logout().finally(() => location.reload()); return; }
    if (idle >= IDLE_MS - WARN_MS) { if (!warned) { warned = true; App.toast('5분 뒤 자동으로 로그아웃됩니다. 계속 쓰려면 화면을 눌러 주세요.', 'err'); } return; }
    if (lastUse > lastPing && Date.now() - lastPing >= PING_MS) { lastPing = Date.now(); call('ping').catch(() => {}); }
  }
  async function logout() {
    const t = me && me.token; forget();
    if (t && !Api.isDemo()) await Promise.race([post({ token: t, action: 'logout' }).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  }
  function start(o) {
    ui = o;
    sessionStorage.removeItem('hanti-admin-auth'); // 옛 PIN 흔적 지우기
    $('login-form').addEventListener('submit', ev => { ev.preventDefault(); busy($('login-submit'), submitLogin); });
    $('newpw-form').addEventListener('submit', ev => { ev.preventDefault(); busy($('newpw-submit'), submitNew); });
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(t => document.addEventListener(t, () => {
      if (Date.now() - lastUse < IDLE_MS) { lastUse = Date.now(); warned = false; }
    }, { passive: true, capture: true }));
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    try { me = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { me = null; }
    if (me && me.token && !me.must) { ui.enter(me); return; }
    forget(); show('login', '관리자 전용 페이지입니다. 아이디로 로그인하세요.');
  }
  return { start, call, read, logout, derive, tempPw, normId, changePasswordModal, phoneView, APPROVE_ID, get me() { return me; } };
})();
