// ═══ 운영 허브 설정 ═══
window.Views = {}; // 뷰 레지스트리 (views/*.js가 등록, app.js가 호출)
window.CONFIG = {
  // Apps Script 웹앱 URL. 비어 있으면 데모 모드(localStorage)로 동작.
  SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbzNg79BjvaVqXZF6LFKIGsH1sOqIjQETgGbB62L6xn6WR5AfcJ0D_xxZ2HO-g5JzSbKBg/exec',

  // 웹 푸시(VAPID) 공개키. 비밀키는 발송 PC의 C:\Users\Public\.secrets\vapid_private.pem 에만 존재(저장소엔 없음).
  VAPID_PUBLIC_KEY: 'BCOOt91f2tjHYcXb0hbFPCPlojXPbOexjQ0kVr9E_mVKOezO0mfKp_1i0L_7qWx070VHGcw1sVpemr9qP1Sm-3M',

  // 학습 성향 진단(fassessment) 연동 — 라이브 모드에선 백엔드가 릴레이(키 불필요)
  FASSESSMENT_URL: 'https://script.google.com/macros/s/AKfycby9qU_19oS8xDijJJttVEf5MChRvNW4oLpMlGejsGaSOUp55mJkeQG_sdBmhczitR_B/exec',
  FASSESSMENT_KEY: '',  // ⚠️ 공개 저장소이므로 키를 여기 두지 말 것 (백엔드 릴레이 사용)
  FASSESSMENT_SITE: 'https://oreum1222.github.io/oreum-fassessment/',

  // 과제 검사 시스템(가경T) — 조교/선생 대시보드 + 학생 제출 페이지
  HOMEWORK_DASHBOARD: 'https://oreum1222.github.io/homework/dashboard.html',
  HOMEWORK_SITE: 'https://oreum1222.github.io/homework/',


  // 과제 탭에서 '진행 중'으로 볼 hwsys courseId (없으면 종강 토글). 오름 수능정규반(go3-regular) 포함.
  HW_ACTIVE: ['hanti-dan-h2-hwaeon2', 'hanti-dan-h2-suneung', 'go3-regular', 'y27-mexx-hwaeon', 'y27-mexx-h2-suneung', 'y27-mexx-winter-hwaeon', 'y27-oreum-h2-suneung', 'y27-oreum-grammar', 'y27-oreum-litterm', 'y27-oreum-go3'],

  // 데모 모드 전용 비밀번호 (라이브 모드에서는 서버에서 검증 — 실제 비밀번호를 여기 두지 말 것)
  DEMO_PIN_MASTER: '0000',
  DEMO_PIN_STAFF: '1111',

  // 담당자 선택지 (조교 확인·출결 기록자·강좌 담당 등) — 한티 메가 조교진
  STAFF: ['가경T', '예담', '재희', '규민', '채현', '세은', '신현', '경은', '주은'],

  // 2027 겨울 반별 시간과 담당 조교(조교 근무표 2026-12-29 기준). 날짜에 따라 바뀌면 from을 적은 줄을 더한다
  CLASS_INFO: {
    'y27-mexx-hwaeon': { name: '화법과 언어', time: '일 10:00~13:30', start: '10:00', end: '13:30', staff: [{ from: '', who: ['예담', '경은'] }] },
    'y27-mexx-h2-suneung': { name: '고2 수능', time: '일 14:00~17:30', start: '14:00', end: '17:30', staff: [{ from: '', who: ['예담', '재희', '규민', '채현'] }] },
    'y27-mexx-winter-hwaeon': { name: '윈터스쿨 화법과 언어', time: '월 09:00~12:30', start: '09:00', end: '12:30', staff: [
      { from: '', who: ['예담', '재희', '규민', '세은', '신현', '채현'] },
      { from: '2027-01-18', who: ['예담', '재희', '규민', '세은', '경은', '채현'] },
    ] },
    // [오름] 가경T 반. 담당은 2027 겨울방학 조교 근무표(1~2월) 기준이라 3월부터는 비워 둔다. later = 그 날짜부터 바뀌는 시간
    'y27-oreum-h2-suneung': { name: '[오름] 예비 고2 수능반', time: '목 14:00~17:00', start: '14:00', end: '17:00', staff: [{ from: '', who: ['채현'] }] },
    'y27-oreum-go3-fri': { name: '[오름] 고3 수능 정규반 금요일', time: '금 18:00~21:00', start: '18:00', end: '21:00',
      later: { from: '2027-03-01', time: '금 19:00~22:00', start: '19:00', end: '22:00' }, staff: [{ from: '', who: ['예담', '경은'] }, { from: '2027-03-01', who: [] }] },
    'y27-oreum-go3-sat': { name: '[오름] 고3 수능 정규반 토요일', time: '토 09:00~12:00', start: '09:00', end: '12:00', staff: [{ from: '', who: ['채현', '주은'] }, { from: '2027-03-01', who: [] }] },
  },

  // 공지 발송 주체 (연구소 내부 + 학원 측 발송 구분)
  NOTICE_SENDERS: ['가경T', '학원(MEXX)', '예담', '재희', '규민', '채현', '세은', '신현', '경은'],

  // 출결 상태(2027-01-01 기준 통일): 회차마다 '이 수업을 어떻게 들었나' 하나만 남긴다. 사유는 메모에 적는다.
  ATT_STATUSES: ['출석', '지각', '온라인', '결석'],
  ATT_HELP: [
    ['출석', '수업을 들음'], ['지각', '늦게 와서 들음'],
    ['온라인', '빠졌고 영상으로 보강함'], ['결석', '빠졌고 보강을 아직 못 정함. 이유는 메모에'],
  ],
  ATT_STATUSES_2026: ['출석', '지각', '결석', '보강', '사유', '온라인'], // 2026 보관 화면 전용

  // 보강 진행 단계. 저장하는 값은 2026과 같고 화면 이름만 MAKEUP_LABEL을 쓴다.
  MAKEUP_FLOW: ['필요', '신청됨', '영상전달', '완료'],
  // 보강을 받지 않기로 한 결석(동영상 신청 안 함, 환불 등) — 처리 끝난 것으로 보되 출석 인정은 하지 않음
  MAKEUP_SKIP: '신청 안 함',
  MAKEUP_CLOSED: ['완료', '신청 안 함'],
  MAKEUP_LABEL: { '필요': '보강 정하기', '신청됨': '영상 보내기', '영상전달': '수강 확인', '완료': '보강 들음', '신청 안 함': '보강 안 함' },

  // 종강(종료)된 강좌 id — 진행/종강 구분 토글에 사용. 강좌가 종강하면 여기에 id를 추가하세요.
  ENDED_COURSES: ['h1', 'h2', 'sm3', 'sh1'],

  // ── 문자 발송 (Solapi 릴레이: hwsys 백엔드 재사용, API 키는 그쪽 GAS Script Properties에만) ──
  SEND_URL: 'https://script.google.com/macros/s/AKfycbwQ30abPMwhN8OPS9FfaSIPwd3FtH6VLljuELWifzBwY_gr20Vh4kursrj8VNY_kgb9EA/exec',
  // 발신번호 라우팅: MEXX 강좌는 한티 번호, 그 외(고3 오름 정규)는 오름 번호
  SENDER_HANTI: '010-9279-9349',
  SENDER_OREUM: '010-2452-7452',
  MEXX_COURSES: ['h1', 'h2', 'sh1', 'sm3', 'g2cs', 'g2he', 'g2chuseok', 'y27-mexx-hwaeon', 'y27-mexx-h2-suneung', 'y27-mexx-winter-hwaeon'],

  // 과제(숙제) 자동 연동: 대시보드 강좌 → 과제 검사 시스템(hwsys) courseId. 주차별 과제 범위를 라이브로 표시.
  HW_COURSE_MAP: {
    h1: 'hanti-dan-h1-gojeon', h2: 'hanti-dan-h2-hwaeon',
    sh1: 'hanti-jong-h1-gojeonbeop', sm3: 'hanti-jong-m3-hyeonbeop',
    g3f: 'go3-regular', g3s: 'go3-regular',
    g2cs: 'hanti-dan-h2-suneung',
    g2he: 'hanti-dan-h2-hwaeon2', // 화법과 언어 연합반(가을). 여름 단과는 h2 → hanti-dan-h2-hwaeon
    // 2027 MEXX: 허브와 과제 검사가 같은 id를 쓴다
    'y27-mexx-hwaeon': 'y27-mexx-hwaeon', 'y27-mexx-h2-suneung': 'y27-mexx-h2-suneung', 'y27-mexx-winter-hwaeon': 'y27-mexx-winter-hwaeon',
    // 2027 [오름] 가경T 반. 고3 정규반은 과제 검사에서 금, 토가 한 반이다
    'y27-oreum-h2-suneung': 'y27-oreum-h2-suneung', 'y27-oreum-grammar': 'y27-oreum-grammar', 'y27-oreum-litterm': 'y27-oreum-litterm',
    'y27-oreum-go3-fri': 'y27-oreum-go3', 'y27-oreum-go3-sat': 'y27-oreum-go3',
  },
  // 백엔드 senderFor_가 courseId 'hanti-' 접두로 한티 9279-9349 라우팅함(이미 반영됨). false면 한티 실발송 차단.
  SEND_SENDER_ROUTING: true,

  // 신규 문의 진행 상태
  LEAD_STATUS: ['신규', '상담중', '등록', '미등록'],

  // 신규 문의 유입 경로
  LEAD_VIA: ['카톡 채널', '전화', '문자', '유튜브', '기타'],
};
