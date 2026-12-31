// ── 캘린더 콘텐츠 탭 (무이 자체 마케팅 제작 일정) — crm-calendar.js에서 분리 (2026-12-01, 동작 그대로) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).content = function (C) {
  const { CH, DOW, S, dayNum, dowRow, addDays, dayDiff, draw, gridDays, loadMarks, markCell, md, monthBar, monthOf, popup, toggle } = C;
  // ── 무이 콘텐츠 (자체 마케팅 제작 일정): 구글 캘린더처럼 날짜를 끌어 등록 · 막대를 끌어 옮기기 · 눌러서 수정 ──
  const CH_C = Object.fromEntries(CH);
  // 막대 색 (2026-12-23~): 등록 창에서 고른 색(crm_settings 'content_color' { 콘텐츠 id: 색 }) → 없으면 예전 채널 색 → 회색
  const COLORS = [['#E11D48', '빨강'], ['#EA580C', '주황'], ['#D97706', '노랑'], ['#16A34A', '초록'], ['#0891B2', '청록'], ['#2563EB', '파랑'], ['#7C3AED', '보라'], ['#C026D3', '분홍'], ['#71717A', '회색']], GRAY = '#71717A', SHARED_DEF = '#FFFFFF'; // SHARED_DEF = 공유받은 일정의 처음 색(흰 바탕+테두리, 색 고르기 9가지에 없는 색)
  const COL_NAMES = { 기림: { '#E11D48': '공식 일정', '#D97706': 'MUDI', '#16A34A': '외부일정', '#2563EB': 'MUYI', '#7C3AED': 'MILIK', '#C026D3': '인스타그램' } }; // 캘린더별 색 이름 — 위쪽 색 줄에만 보임
  let colors = {}, priv = {}, calOf = {}, shr = {}, times = {};
  // 담당자별 캘린더 (2026-12-24~): crm_settings 'content_cal' { 콘텐츠 id: 캘린더 이름 } — 적힌 게 없으면 기림(예전 '무이 콘텐츠' 일정 전부)
  const CALS = ['채원', '동환', '기림', '지호'], BASE_CAL = '기림', CAL_KEY = 'content_cal', CAL_LS = 'crm-content-cal';
  // [모두에게] (채원 캘린더에서, 대표(마스터) 계정만 고름): 저장값 '모두' = 채원 일정이면서 네 캘린더 모두에 보임
  const ALL = '모두', ALL_CAL = '채원';
  const isAll = (x) => !!(x && x.id && calOf[x.id] === ALL);
  // 새 일정은 내 캘린더에서만 (2026-12-30~): 대표 = 채원, 직원 = 계정 이름 끝 (알림과 같은 규칙). 다른 캘린더에 보여 줄 때는 공유로만
  const myCal = () => (isMaster ? ALL_CAL : CALS.find((k) => String(admins[me] || '').trim().endsWith(k))) || '';
  // 지호 캘린더는 달력이 두 개 (2026-12-28~): 저장값 '지호1' = 체크리스트 · '지호2'와 예전 '지호' = 캘린더(2026-12-29~). 일정·메모가 따로. 공유받은 것·모두에게는 캘린더에만
  const TWO_CAL = '지호', TWO_KEYS = ['지호1', '지호2'], TWO = ['체크리스트', '캘린더'], SUB_LS = 'crm-content-sub';
  const rawCal = (x) => { const v = calOf[x.id] || BASE_CAL; return v === TWO_CAL ? TWO_KEYS[1] : v; }, keyOf = (k, sub) => (k === TWO_CAL ? TWO_KEYS[sub ? 1 : 0] : k);
  const calName = (x) => (isAll(x) ? ALL_CAL : TWO_KEYS.includes(rawCal(x)) ? TWO_CAL : rawCal(x));
  const curSub = () => { if (S.csub == null) { let v = null; try { v = localStorage.getItem(SUB_LS); } catch {} S.csub = v === '0' ? 0 : 1; } return S.csub; };
  // [전체] (2026-12-29~): 사람 탭 맨 왼쪽 — 네 캘린더 일정을 한 달력에 같이 봄(보기 전용: 새 일정은 사람 탭에서). 이 브라우저에 기억
  const ALL_LS = 'crm-content-all';
  const viewAll = () => { if (S.all == null) { try { S.all = localStorage.getItem(ALL_LS) === '1'; } catch { S.all = false; } } return S.all; };
  const setAll = (v) => { S.all = v; S.ccol = ''; try { localStorage.setItem(ALL_LS, v ? '1' : '0'); } catch {} };
  const curKey = () => keyOf(curCal(), curSub()); // 지금 보는 달력의 저장값
  const ADD_TO = { 동환: ['지호1'] }; // 내 캘린더 말고도 등록할 수 있는 달력 (2026-12-31~): 동환 → 지호 [체크리스트]
  const canAdd = () => !viewAll() && !!myCal() && (curCal() === myCal() || (ADD_TO[myCal()] || []).includes(curKey()));
  const curCal = () => { if (!S.ccal) { let v = null; try { v = localStorage.getItem(CAL_LS); } catch {} S.ccal = CALS.includes(v) ? v : BASE_CAL; } return S.ccal; };
  // 공유하기 (2026-12-24~): crm_settings 'content_share' { 콘텐츠 id: [캘린더 이름…] } — 일정은 하나이고 여러 캘린더에 같이 보임 → 제목·날짜·담당·상태·완료·링크·메모가 저절로 동기화
  //  색만 캘린더마다 따로: 공유받은 캘린더의 색 = content_color['id@이름'] (공유하는 순간의 색을 적어 두고 그 뒤로는 서로 안 바뀜)
  const SHARE_KEY = 'content_share';
  const sharedTo = (x) => { const v = x && x.id && shr[x.id]; return Array.isArray(v) && !isAll(x) ? CALS.filter((k) => v.includes(k) && k !== calName(x)) : []; };
  const colKey = (x, k = curCal()) => (sharedTo(x).includes(k) ? `${x.id}@${k}` : x.id);
  const inCal = (x, k) => calName(x) === k || sharedTo(x).includes(k);
  const icon = (x) => (isMine(x) ? '🔒' : isAll(x) ? '📢' : sharedTo(x).length ? '👥' : '');
  // 시간 (2026-12-28~, 안 넣어도 됨): crm_settings 'content_time' { 콘텐츠 id: { s: '14:00', e: '15:30' | '' } } — 없으면 시간 없는 일정. 일정에 붙는 값이라 공유한 캘린더에도 같이 바뀜
  const TIME_KEY = 'content_time';
  const timeOf = (x) => { const v = x && x.id && times[x.id]; return v && v.s ? v : null; };
  const tmTxt = (x) => { const v = timeOf(x); return v ? v.s + (v.e ? '~' + v.e : '') : ''; };
  const shortT = (t) => (/:00$/.test(t) ? +t.slice(0, 2) + '시' : t); // 좁은 막대에서 제목이 덜 가리게: 14:00 → 14시
  const isoWk = (d) => { const t = new Date(d + 'T00:00:00Z'), n = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - n + 3); const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((t - j) / 864e5 - 3 + ((j.getUTCDay() + 6) % 7)) / 7); }; // 월요일 기준 주차 (폰 앱 달력 왼쪽에 작게)
  const IS_PHONE = () => document.documentElement.dataset.app === '1' && matchMedia('(max-width:720px)').matches; // 설치 앱(폰)에서만
  const bySt = (x) => timeOf(x)?.s || ''; // 같은 날은 시간 없는 일정 먼저, 그다음 이른 시간부터
  const markCat = () => (curCal() === BASE_CAL ? '' : (curKey() === TWO_KEYS[1] ? TWO_CAL : curKey()) + '/') + '전체'; // 칸 색·메모도 캘린더마다 따로 (기림 = 예전 그대로)
  const barColor = (x) => { if (!x.id) return CH_C[x.channel] || GRAY; const k = colKey(x); return k !== x.id ? colors[k] || SHARED_DEF : colors[x.id] || CH_C[x.channel] || GRAY; }; // 공유받은 일정(내 캘린더에서 본 것)은 처음엔 흰색 — 받은 사람이 자기 캘린더에서만 색을 골라 바꿈, 보낸 사람 색을 따라가지 않음
  // 나만 보기 (2026-12-23~): crm_settings 'content_private' { 콘텐츠 id: 만든 사람 id } — 화면에서만 숨김(DB 권한으로 막는 것은 아님)
  const COLOR_KEY = 'content_color', PRIV_KEY = 'content_private', NAME_KEY = 'content_color_names';
  // 색 이름 (2026-12-29~, 구글 캘린더처럼): crm_settings 'content_color_names' { 캘린더 이름: { '#색': 이름 } } — 달력 위 [✎ 색 이름]에서 직접 붙임. 적은 게 없으면 예전 이름(COL_NAMES) → 기본 색 이름
  const cname = (cl, c) => { const m = (S.cn || {})[cl]; return m && Object.prototype.hasOwnProperty.call(m, c) ? m[c] : (COL_NAMES[cl] || {})[c] || ''; };
  const isMine = (x) => !!(x && x.id && priv[x.id] === me);
  const canSee = (x) => !priv[x.id] || priv[x.id] === me;
  // 위 탭 = 색 (2026-12-28~, 예전 진행 상태 탭): 누르면 그 색 일정만 타임라인으로. 진행 상태(기획~보류)는 화면에서 없앰 — content_items.status·content_nostatus에 저장된 값은 그대로 둠
  const inTab = (x, c) => !c || barColor(x) === c;
  // (2026-12-15) 진행 단계와 따로 '완료' 체크 — crm_settings 'content_done' = { 콘텐츠 id: 완료한 날 } (표에 칸 추가 없이)
  //   (2026-12-28~) 날짜 칸을 눌러 색칠·완료하던 것은 없앰 → 오른쪽 체크리스트에서 일정마다 체크. 예전에 칠한 칸(cal_marks)은 그대로 보이기만 함
  const DONE_KEY = 'content_done';
  let done = {};
  const isDone = (x) => !!(x && x.id && done[x.id]);
  const loadDone = async () => { const { data } = await sb.from('crm_settings').select('value').eq('key', DONE_KEY).maybeSingle(); const v = data && data.value; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  // 오늘 체크리스트를 다 끝내면 축하 (2026-12-31~): 방금 완료한 것(just)이 오늘 일정이고 남은 오늘 일정이 없을 때 한 번 — 다시 그릴 때 확인하므로 새로고침·탭 이동으로는 안 뜸
  let just = null;
  function cheer() {
    if (document.querySelector('.ck-cheer')) return;
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; // 움직임 줄이기를 켠 컴퓨터엔 글만
    const box = el('div', { className: 'ck-cheer' }, [el('b', { text: '🎉 오늘 할 일 끝!' })]); box.setAttribute('role', 'status');
    if (!still) for (let i = 0; i < 70; i++) {
      const p = el('i'), a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 260;
      Object.entries({ '--x': Math.cos(a) * r + 'px', '--y': Math.sin(a) * r * .7 - 90 + 'px', '--r': Math.random() * 900 - 450 + 'deg', '--d': Math.random() * .15 + 's' }).forEach(([k, v]) => p.style.setProperty(k, v));
      p.style.background = COLORS[i % (COLORS.length - 1)][0]; box.append(p);
    }
    document.body.append(box); setTimeout(() => box.remove(), 2400);
  }
  let doneQ = Promise.resolve(true); // 빠르게 여러 개 체크해도 하나씩 차례로 저장
  function setDone(ids, on, day) {
    const run = async () => {
      let last; // 저장 직전에 다시 읽고, 그사이 다른 사람이 바꿨으면 다시 시도 (남이 체크한 것을 지우지 않음)
      const ok = await editMap(DONE_KEY, (c) => { ids.forEach((id) => { if (on) c[id] = day || todayKst(); else delete c[id]; }); last = c; });
      if (!ok) { toast('완료를 저장하지 못했습니다. 다시 눌러 주세요'); return false; }
      done = last; just = on ? { ids, at: Date.now() } : null; return true;
    };
    return (doneQ = doneQ.then(run, run));
  }
  // 날짜 없는 일정 (2026-12-28~): starts_on = ends_on = NO_DAY 로 저장(표의 날짜 칸을 비우지 않음 — DB 변경 없이). 달력·체크리스트·상태 탭엔 안 나오고 오른쪽 [메모] 박스에만
  const NO_DAY = '2000-01-01';
  const noDay = (x) => !!x && x.starts_on === NO_DAY;
  // 메모 아이콘 (2026-12-28~): 제목 맨 앞에 이모지로 붙음(따로 저장하는 값 없음) → 직접 친 이모지(윈도우+.)와 같음
  const ICONS = [['🚨', '급한 일'], ['⚠️', '급한 일'], ['⭐', '별'], ['📞', '전화'], ['⌛', '모래시계'], ['💸', '비용'], ['💡', '아이디어'], ['🏛️', '관공서'], ['⚜️', 'AI 작업'], ['📖', '스터디']];
  const HEARTS = [['🤍', '하양'], ['❤️', '빨강'], ['🧡', '주황'], ['💛', '노랑'], ['💚', '초록'], ['🩵', '하늘'], ['💙', '파랑'], ['💜', '보라'], ['🩷', '분홍'], ['🤎', '갈색'], ['🖤', '검정'], ['🩶', '회색']].map(([e, n]) => [e, n + ' 하트']);
  const PHONE = '📞', phone = () => el('span', { className: 'em-ph', text: PHONE }); // 전화기는 화면에서만 파란색으로 칠함
  const rich = (t) => (t.includes(PHONE) ? t.split(PHONE).flatMap((s, i) => (i ? [phone(), s] : [s])).filter(Boolean) : [t]);
  const dayTxt = (x) => (noDay(x) ? '날짜 없음' : md(x.starts_on));
  // 반복 일정 (2026-12-22~): 등록할 때 반복 날짜마다 일정을 하나씩 만듦(각각 옮기기·완료 가능). 묶음 = crm_settings 'content_repeat' { 묶음 id: [콘텐츠 id…] } — '이후 반복 모두 삭제'용
  const REP_KEY = 'content_repeat', REP_MAX = 200;
  const loadRep = async () => { const { data, error } = await sb.from('crm_settings').select('value').eq('key', REP_KEY).maybeSingle(); if (error) throw error; const v = data && data.value; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  async function editRep(fn) { // 저장 직전에 다시 읽음 (읽기 실패면 저장 안 함 — 다른 묶음을 지우지 않게)
    try { const cur = await loadRep(); fn(cur); const { error } = await sb.from('crm_settings').upsert({ key: REP_KEY, value: cur, updated_at: new Date().toISOString() }); return !error; } catch { return false; }
  }
  const dowOf = (d) => new Date(d + 'T00:00:00Z').getUTCDay(); // 0 = 일 (DOW와 같은 순서)
  // 시작일 ~ 종료일 사이 반복 시작 날짜들. 매달 29~31일은 그 날이 없는 달이면 말일
  function repDates(kind, set, from, to) {
    const out = []; if (!from || !to || !set.size) return out;
    for (let d = from; d <= to && out.length <= REP_MAX; d = addDays(d, 1)) {
      const n = +d.slice(8), last = monthOf(addDays(d, 1)) !== monthOf(d);
      if (kind === '매주' ? set.has(dowOf(d)) : set.has(n) || (last && [...set].some((x) => x > n))) out.push(d);
    }
    return out;
  }
  // 종료일 없는 반복 (2026-12-23~): 6개월 앞까지 먼저 만들고, 콘텐츠 달력을 열 때 모자라면 이어서 만듦
  //  규칙 = crm_settings 'content_repeat_open' { 묶음 id: { kind, set, until(여기까지 만듦), span, row } } · '이후 반복 모두' 삭제하면 규칙도 지움
  const OPEN_KEY = 'content_repeat_open', AHEAD = 180;
  const loadMap = async (key) => { const { data, error } = await sb.from('crm_settings').select('value,updated_at').eq('key', key).maybeSingle(); if (error) throw error; const v = data && data.value; return { v: v && typeof v === 'object' && !Array.isArray(v) ? v : {}, at: data ? data.updated_at : null, has: !!data }; };
  const loadOpen = () => loadMap(OPEN_KEY), editOpen = (fn) => editMap(OPEN_KEY, fn);
  // 읽은 뒤 다른 사람이 먼저 바꿨으면 다시 읽고 시도 → 두 명이 동시에 열어도 같은 날짜가 두 번 안 생김. fn이 false면 바꿀 것 없음
  async function editMap(key, fn) {
    try {
      for (let i = 0; i < 3; i++) {
        const cur = await loadMap(key); if (fn(cur.v) === false) return false;
        const row = { value: cur.v, updated_at: new Date().toISOString() };
        if (!cur.has) { const { error } = await sb.from('crm_settings').insert({ key, ...row }); if (!error) return true; continue; }
        const { data, error } = await sb.from('crm_settings').update(row).eq('key', key).eq('updated_at', cur.at).select('key');
        if (error) return false; if ((data || []).length) return true;
      }
    } catch { /* 아래에서 실패로 */ }
    return false;
  }
  // 새로 만든 일정에 캘린더·색·나만 보기 붙이기. 나만 보기·캘린더 저장이 안 되면 엉뚱한 곳에 보이지 않게 방금 만든 일정을 지움 → false
  async function tagNew(ids, color, who, cal, sh, tm) { // sh = 공유 { to: [캘린더…], col: 공유하는 순간의 색 }
    const put = (key, v) => editMap(key, (c) => { ids.forEach((id) => { c[id] = v; }); });
    const share = async () => !(sh && sh.to && sh.to.length) || put(SHARE_KEY, sh.to); // 받는 캘린더 색은 적지 않음 = 받은 사람에겐 기본 흰색
    if ((who && !(await put(PRIV_KEY, who))) || (cal && cal !== BASE_CAL && !(await put(CAL_KEY, cal))) || !(await share()) || (tm && !(await put(TIME_KEY, tm)))) { for (const part of chunk(ids)) await sb.from('content_items').delete().in('id', part); return false; }
    if (color && !(await put(COLOR_KEY, color))) toast('색은 저장하지 못했습니다. 일정을 눌러 다시 골라 주세요');
    return true;
  }
  // 반복 묶음 일정 수정 (2026-12-28~): [이 일정만 | 이후 반복 모두]를 물어봄. 같이 바꾸는 것 = 이 날짜 이후이면서 오늘 이후·완료 안 한 일정(지난 기록은 그대로)
  async function repLater(x) { // → { gid, open, rows } | null(반복 아님). 읽기 실패는 throw
    if (noDay(x)) return null;
    const g = Object.entries(await loadRep()).find(([, v]) => Array.isArray(v) && v.includes(x.id)); if (!g) return null;
    const [op, dn] = await Promise.all([loadOpen(), loadMap(DONE_KEY)]), from = x.starts_on > todayKst() ? x.starts_on : todayKst(), rows = [];
    for (const part of chunk(g[1])) { const { data, error } = await sb.from('content_items').select('id,starts_on,ends_on').in('id', part); if (error) throw error; rows.push(...(data || []).filter((r) => g[1].includes(r.id) && r.id !== x.id && r.starts_on >= from && !dn.v[r.id])); }
    const open = !!op.v[g[0]]; return rows.length || open ? { gid: g[0], open, rows } : null;
  }
  const askAll = (x, g) => new Promise((ok) => { // 'one' | 'all' | null(닫음 = 저장 안 함)
    const pick = (v) => { ok(v); A.close(); };
    const A = popup('반복 일정 수정', [el('div', { text: `${x.title} · ${md(x.starts_on)}` }), el('div', { className: 'ct-rep-n', text: '이후 반복 일정도 똑같이 바꿀까요? 지난 일정과 완료한 일정은 그대로 둡니다.' })], [
      el('button', { className: 'btn ghost ct-one', type: 'button', text: '이 일정만', onclick: () => pick('one') }), el('span', { className: 'sp' }),
      el('button', { className: 'btn primary ct-every', type: 'button', text: `이후 반복 모두 (${g.rows.length + 1}개)`, onclick: () => pick('all') })]);
    A.layer.firstChild.classList.add('ct-pm');
    const mo = new MutationObserver(() => { if (!A.layer.isConnected) { mo.disconnect(); ok(null); } }); mo.observe(document.body, { childList: true });
  });
  // 반복 끄기 (2026-12-30~): 이 일정·지난 일정·완료한 일정은 남기고, 이후 반복(repLater와 같은 범위)만 지움 → 이 일정은 묶음에서 빠져 다시 반복을 정할 수 있음
  const askStop = (x, g) => new Promise((ok) => {
    const pick = (v) => { ok(v); A.close(); };
    const A = popup('반복 끄기', [el('div', { text: `${x.title} · ${dayTxt(x)}` }), el('div', { className: 'ct-rep-n', text: `이 일정은 남기고, 이후 반복 일정 ${g.rows.length}개를 지웁니다. 지난 일정과 완료한 일정은 그대로 둡니다.${sharedTo(x).length || isAll(x) ? ' 공유한 캘린더에서도 지워집니다.' : ''}` })], [
      el('button', { className: 'btn ghost', type: 'button', text: '취소', onclick: () => pick(false) }), el('span', { className: 'sp' }),
      el('button', { className: 'btn primary ct-stop', type: 'button', text: g.rows.length ? `반복 끄기 (${g.rows.length}개 삭제)` : '반복 끄기', onclick: () => pick(true) })]);
    A.layer.firstChild.classList.add('ct-pm');
    const mo = new MutationObserver(() => { if (!A.layer.isConnected) { mo.disconnect(); ok(false); } }); mo.observe(document.body, { childList: true });
  });
  async function stopRep(x, g) { // → 실패 문구 | ''
    if (g.open && !(await editOpen((c) => { delete c[g.gid]; }))) return '이 일정은 저장됨 · 반복을 멈추지 못했습니다. 다시 눌러 주세요';
    const ids = g.rows.map((r) => r.id);
    for (const part of chunk(ids)) { const { error } = await sb.from('content_items').delete().in('id', part); if (error) return '이 일정은 저장됨 · 이후 반복을 지우지 못했습니다: ' + error.message; }
    return (await editRep((c) => { const v = (c[g.gid] || []).filter((id) => id !== x.id && !ids.includes(id)); delete c[g.gid]; if (v.length > 1) c[v[0]] = v; })) ? '' : '이후 반복은 지웠지만 반복 표시를 끄지 못했습니다. 다시 눌러 주세요';
  }
  // 이후 일정에 바뀐 칸만 적용(날짜는 같은 날수만큼 밀기) + 종료일 없는 반복이면 앞으로 만들 규칙도. rule(r) = 규칙에서 따로 바꿀 것 → 실패한 개수
  async function applyLater(g, { patch = {}, delta = 0, span = null, rule } = {}) {
    let bad = 0;
    if (delta || span !== null || Object.keys(patch).length) for (const part of chunk(g.rows, 10)) {
      const rs = await Promise.all(part.map((r) => { const s = addDays(r.starts_on, delta); return sb.from('content_items').update({ ...patch, ...(delta || span !== null ? { starts_on: s, ends_on: span !== null ? addDays(s, span) : addDays(r.ends_on, delta) } : {}) }).eq('id', r.id); }));
      bad += rs.filter((r) => r.error).length;
    }
    if (g.open && !(await editOpen((c) => { const r = c[g.gid]; if (!r) return;
      r.row = { ...r.row, ...patch }; if (span !== null) r.span = span; if (rule) rule(r);
      if (delta) { const m = r.kind === '매주' ? 7 : 31, b = r.kind === '매주' ? 0 : 1; r.set = [...new Set(r.set.map((n) => ((((n - b + delta) % m) + m) % m) + b))]; r.until = addDays(r.until, delta); } }))) bad++;
    return bad;
  }
  const tried = new Set(); // 이 화면에서 이미 이어 만든 구간
  async function growOpen(open, gridEnd) {
    const today = todayKst(), cap = addDays(today, 730), min = (a, b) => (a < b ? a : b), max = (a, b) => (a > b ? a : b);
    let made = 0;
    for (const [gid, o] of Object.entries(open)) {
      if (!o || !o.until || o.until >= min(max(addDays(today, 120), gridEnd), cap) || tried.has(gid + o.until)) continue;
      tried.add(gid + o.until);
      let to = min(max(addDays(today, AHEAD), addDays(gridEnd, 30)), cap), ds = repDates(o.kind, new Set(o.set), addDays(o.until, 1), to);
      if (ds.length > REP_MAX) { ds = ds.slice(0, REP_MAX); to = ds[REP_MAX - 1]; }
      if (!(await editOpen((c) => { if (!c[gid] || c[gid].until !== o.until) return false; c[gid].until = to; }))) continue; // 구간을 먼저 차지한 사람만 만듦
      if (!ds.length) continue;
      const { data, error } = await sb.from('content_items').insert(ds.map((d) => ({ ...o.row, status: '기획', starts_on: d, ends_on: addDays(d, o.span || 0) }))).select('id');
      if (error || !(await tagNew((data || []).map((x) => x.id), o.color, o.who, o.cal, o.share, o.time))) { await editOpen((c) => { if (!c[gid] || c[gid].until !== to) return false; c[gid].until = o.until; }); toast('반복 일정을 이어 만들지 못했습니다' + (error ? ': ' + error.message : '')); continue; }
      made += ds.length; await editRep((c) => { c[gid] = [...(c[gid] || [gid]), ...(data || []).map((x) => x.id)]; });
    }
    return made;
  }
  const chunk = (a, n = 150) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  async function contentView() {
    const days = gridDays(), today = todayKst();
    const items0 = async () => { // 이 달 일정 + 날짜 없는 일정
      const [a, b] = await Promise.all([sb.from('content_items').select('*').lte('starts_on', days[41]).gte('ends_on', days[0]).order('starts_on').limit(1000), sb.from('content_items').select('*').eq('starts_on', NO_DAY).limit(1000)]);
      return { data: [...(b.data || []), ...(a.data || []).filter((x) => !noDay(x))], error: a.error || b.error };
    };
    let [{ data, error }, marks, dn, open, cm, pm, km, sm, tm, cnm] = await Promise.all([items0(), loadMarks('content', days[0], days[41]), loadDone(), loadOpen().catch(() => null), loadMap(COLOR_KEY).catch(() => ({ v: {} })), loadMap(PRIV_KEY), loadMap(CAL_KEY), loadMap(SHARE_KEY), loadMap(TIME_KEY).catch(() => ({ v: {} })), loadMap(NAME_KEY).catch(() => ({ v: {} }))]); // 나만 보기·캘린더 목록을 못 읽으면 달력을 안 그림(남의 일정이 보이지 않게)
    if (!error && open && (await growOpen(open.v, days[41]))) { ({ data, error } = await items0()); [cm, pm, km, sm, tm] = await Promise.all([loadMap(COLOR_KEY).catch(() => cm), loadMap(PRIV_KEY), loadMap(CAL_KEY), loadMap(SHARE_KEY), loadMap(TIME_KEY).catch(() => tm)]); }
    if (error) throw error;
    done = dn; colors = cm.v; priv = pm.v; calOf = km.v; shr = sm.v; times = tm.v;
    S.cn = cnm.v; const cal = curCal(), key = curKey();
    const calSeg = el('div', { className: 'cal-seg ct-cals' }, [el('button', { type: 'button', className: 'cal-all' + (viewAll() ? ' on' : ''), text: '전체', onclick: () => { setAll(true); draw(); } }), ...CALS.map((k) => el('button', { type: 'button', className: !viewAll() && k === cal ? 'on' : '', text: k, onclick: () => { setAll(false); S.ccal = k; try { localStorage.setItem(CAL_LS, k); } catch {} draw(); } }))]);
    const rawData = (data || []).filter(canSee); // 메모는 어느 사람 탭에서든 '내 것'만 (2026-12-29~)
    data = (data || []).filter((x) => canSee(x) && (viewAll() || isAll(x) || inCal(x, cal)) && (viewAll() || cal !== TWO_CAL || (calName(x) === cal ? rawCal(x) === key : curSub() === 1)));
    const items = data.filter((x) => inTab(x, S.ccol) && !noDay(x));
    const inMonth = data.filter((x) => !noDay(x) && x.starts_on <= `${S.month}-31` && x.ends_on >= `${S.month}-01`)
      .sort((p, q) => p.starts_on.localeCompare(q.starts_on) || bySt(p).localeCompare(bySt(q)));
    // 메모 = 날짜 없는 일정: 완료 전에는 늘 보이고, 완료하면 완료한 달에만. 적은 순서대로
    const memos = rawData.filter((x) => noDay(x) && (x.owner === me || (!x.owner && calName(x) === cal)) && (!isDone(x) || monthOf(done[x.id]) === S.month)).sort((p, q) => isDone(p) - isDone(q) || String(p.created_at || '').localeCompare(String(q.created_at || ''))); // 완료한 메모는 아래로
    const groups = (list, by = (x) => x.starts_on) => { const g = new Map(); list.forEach((x) => { const k = by(x); if (!g.has(k)) g.set(k, []); g.get(k).push(x); }); return [...g]; };
    const isLate = (x) => !noDay(x) && x.ends_on < today && !isDone(x);
    const liTxt = (x) => { const v = isList(x) && listOf(x); return v ? `${v.filter((i) => i.ok).length}/${v.length}` : ''; };
    const info = (x, full, noIcon, noRange) => [noIcon ? '' : icon(x), liTxt(x), tmTxt(x), x.channel, isLate(x) ? '마감 지남' : '', !noRange && x.ends_on !== x.starts_on ? (full ? md(x.starts_on) : '') + '~' + md(x.ends_on) : ''].filter(Boolean).join(' · ');
    const used = [...new Set([...COLORS.map(([c]) => c), ...inMonth.map(barColor)])].filter((c) => c === S.ccol || inMonth.some((x) => barColor(x) === c)); // 이 달에 쓴 색만, 색 고르기와 같은 순서
    const chSeg = el('div', { className: 'cal-seg cg-seg ct-seg', title: '색상별로 모아 보기 (숫자 = 이번 달 일정 수)' }, [...used.map((c) => {
      const nm = cname(cal, c), n = nm || COLORS.find(([v]) => v === c)?.[1] || (c ? '색' : '전체'), b = el('button', { type: 'button', className: (S.ccol || '') === c ? 'on' : '', title: n, onclick: () => { S.ccol = (S.ccol || '') === c ? '' : c; draw(); } }, [c ? el('i') : '전체', nm || '', el('span', { className: 'n', text: inMonth.filter((x) => inTab(x, c)).length })]);
      if (c) { b.style.setProperty('--c', c); b.dataset.c = c; b.setAttribute('aria-label', n); } return b;
    })]);
    const nameBtn = el('button', { type: 'button', className: 'cg-edit', text: '✎', title: '색마다 이름 붙이기 (예: 빨강 = 공식 일정)', onclick: () => {
      const rows = COLORS.map(([c, n]) => { const i = el('input', { type: 'text', className: 'fi cn-in', maxLength: 12, placeholder: n, value: cname(cal, c) }); i.dataset.c = c; const r = el('label', { className: 'cn-row' }, [el('i'), i]); r.firstChild.style.setProperty('--c', c); return r; });
      const err = el('div', { className: 'err' });
      const P = popup(`색 이름 · ${cal}`, [...rows, err], [el('button', { className: 'btn ghost', type: 'button', text: '취소', onclick: () => P.close() }), el('span', { className: 'sp' }), el('button', { className: 'btn primary cn-save', type: 'button', text: '저장', onclick: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        const vals = rows.map((r) => [r.querySelector('input').dataset.c, r.querySelector('input').value.trim()]);
        if (!(await editMap(NAME_KEY, (m) => { const o = (m[cal] = m[cal] || {}); vals.forEach(([c, t]) => { if (t) o[c] = t; else if (COL_NAMES[cal]?.[c]) o[c] = ''; else delete o[c]; }); }))) { err.textContent = '이름을 저장하지 못했습니다. 다시 눌러 주세요'; b.disabled = false; return; }
        P.close(); draw({ quiet: true });
      } })]);
      P.layer.firstChild.classList.add('ct-pm', 'cn-pm'); rows[0].querySelector('input').focus();
    } });
    nameBtn.setAttribute('aria-label', '색 이름 붙이기');
    const chWrap = el('div', { className: 'ct-chw' }, used.length ? [chSeg, nameBtn] : [nameBtn]);
    // 주 단위 줄: 막대가 여러 날에 걸쳐 이어짐 (겹치면 아래 줄로)
    let sel = null; // 끌어서 고르는 중인 범위 {a, b}
    const weeks = [];
    for (let w = 0; w < (S.ccol ? 0 : 6); w++) { // 색을 고르면 달력 대신 타임라인
      const wd = days.slice(w * 7, w * 7 + 7);
      const segs = items.filter((x) => x.starts_on <= wd[6] && x.ends_on >= wd[0]).map((x) => ({ x, a: Math.max(0, wd.indexOf(x.starts_on < wd[0] ? wd[0] : x.starts_on)), b: wd.indexOf(x.ends_on > wd[6] ? wd[6] : x.ends_on) }))
        .sort((p, q) => p.a - q.a || (q.b - q.a) - (p.b - p.a) || bySt(p.x).localeCompare(bySt(q.x)));
      const lanes = []; segs.forEach((g) => { let l = lanes.findIndex((end) => end < g.a); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = g.b; g.l = l; });
      const row = el('div', { className: 'ct-week' }); row.dataset.wk = isoWk(wd[1]); row.style.setProperty('--n', Math.max(2, lanes.length)); // 숨기지 않고 모두 펼침: 많은 주는 칸이 늘어남 (2026-12-28~)
      wd.forEach((d, i) => {
        const c = el('div', { className: 'ct-day' + (monthOf(d) !== S.month ? ' out' : '') + (d === today ? ' today now' : '') }, [dayNum(d)]);
        c.style.gridColumn = `${i + 1}`; c.dataset.d = d;
        markCell(c, { cal: 'content', cat: markCat(), day: d, color: 'var(--accent)', marks, noFill: true, onDbl: () => itemModal({ starts_on: d, ends_on: d }) });
        c.addEventListener('pointerdown', (e) => { if (e.button !== 0 || e.target.closest('.ct-bar, .mk-note, .mk-in')) return; e.preventDefault(); sel = { a: d, b: d }; grid.classList.add('dragging'); paintSel(); });
        c.addEventListener('pointerenter', () => { if (sel) { sel.b = d; paintSel(); } if (mv) { mv.to = d; paintMove(); } });
        c.addEventListener('click', (e) => { if (IS_PHONE() && !S.ctSkip && !e.target.closest('.ct-bar, .mk-note, .mk-in')) daySheet(d); }); // 폰: 날짜를 누르면 그날 일정이 아래에서 올라옴 (PC는 그대로)
        row.append(c);
      });
      segs.forEach((g) => {
        const x = g.x, ok = isDone(x);
        const bar = el('button', { type: 'button', className: 'ct-bar' + (ok ? ' done' : '') + (x.starts_on < wd[0] ? ' cont-l' : '') + (x.ends_on > wd[6] ? ' cont-r' : ''), title: `${x.title}${x.channel ? ' · ' + x.channel : ''}${ok ? ' · 완료' : ''}${isMine(x) ? ' · 나만 보기' : isAll(x) ? ' · 모두에게' : sharedTo(x).length ? ` · 공유 ${[calName(x), ...sharedTo(x)].join('·')}` : ''}\n${x.starts_on}${x.ends_on !== x.starts_on ? ' ~ ' + x.ends_on : ''}${tmTxt(x) ? ' ' + tmTxt(x) : ''}${x.owner_name ? ' · ' + x.owner_name : ''}\n${barColor(x) === SHARED_DEF ? '공유받은 일정 · 눌러서 색을 골라 주세요' : '끌어서 옮기기 · 눌러서 수정'}` },
          [el('span', { className: 'st', text: icon(x) + (ok ? '✓' : '') }), el('span', { className: 'tt' }, rich((timeOf(x) ? shortT(timeOf(x).s) + ' ' : '') + x.title))]);
        bar.style.gridColumn = `${g.a + 1} / ${g.b + 2}`; bar.style.gridRow = `${g.l + 2}`; bar.style.setProperty('--c', barColor(x)); if (barColor(x) === SHARED_DEF) bar.dataset.sh = '1';
        bar.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); mv = { bar, x0: e.clientX, y0: e.clientY, x, from: wd[Math.max(g.a, 0)], grab: null, to: null, moved: false }; mv.grab = (() => { const r = bar.getBoundingClientRect(); const i = Math.min(6, Math.max(0, g.a + Math.floor((e.clientX - r.left) / (r.width / (g.b - g.a + 1))))); return wd[i]; })(); mv.to = mv.grab; });
        bar.addEventListener('click', (e) => { e.stopPropagation(); if (!mvJustMoved) itemModal(x); });
        row.append(bar);
      });
      weeks.push(row);
    }
    // 끌어서 범위 고르기 → 손 떼면 등록 창
    const allCells = () => [...grid.querySelectorAll('.ct-day')];
    function paintSel() { const [a, b] = sel ? [sel.a, sel.b].sort() : ['', '']; allCells().forEach((c) => c.classList.toggle('pick', !!sel && c.dataset.d >= a && c.dataset.d <= b)); }
    // 막대 옮기기
    let mv = null, mvJustMoved = false;
    function dropGhost() { S.ctGhost?.remove(); S.ctGhost = null; document.querySelectorAll('.ct-bar.lift').forEach((b) => b.classList.remove('lift')); }
    function paintMove() { if (!mv) return; const delta = dayDiff(mv.to, mv.grab), a = addDays(mv.x.starts_on, delta), b = addDays(mv.x.ends_on, delta); if (delta) mv.moved = true; allCells().forEach((c) => c.classList.toggle('pick', mv.moved && c.dataset.d >= a && c.dataset.d <= b)); }
    const up = async () => {
      grid.classList.remove('dragging'); dropGhost();
      // 한 칸만 누름 = 아무 일 없음(두 번 클릭 = 등록), 여러 날을 끌면 = 등록 창
      if (sel) { const [a, b] = [sel.a, sel.b].sort(); sel = null; paintSel(); if (a !== b) { S.ctSkip = true; setTimeout(() => { S.ctSkip = false; }, 0); itemModal({ starts_on: a, ends_on: b }); } return; }
      if (mv) {
        const m = mv; mv = null; allCells().forEach((c) => c.classList.remove('pick'));
        const delta = m.to ? dayDiff(m.to, m.grab) : 0;
        if (!m.moved || !delta) return;
        mvJustMoved = true; setTimeout(() => { mvJustMoved = false; }, 0);
        const patch = { starts_on: addDays(m.x.starts_on, delta), ends_on: addDays(m.x.ends_on, delta) };
        let g = null, how = 'one';
        try { g = await repLater(m.x); } catch { toast('반복 일정을 확인하지 못했습니다. 다시 옮겨 주세요'); return; }
        if (g && !(how = await askAll(m.x, g))) return;
        const { error } = await sb.from('content_items').update(patch).eq('id', m.x.id);
        if (error) { toast('저장 실패: ' + error.message); return; }
        if (how === 'all') { const bad = await applyLater(g, { delta }); toast(bad ? `이후 반복 중 ${bad}개는 옮기지 못했습니다` : `${m.x.title} 반복 ${g.rows.length + 1}개 옮김`); draw(); return; }
        toast(`${m.x.title} → ${md(patch.starts_on)}${patch.ends_on !== patch.starts_on ? ' ~ ' + md(patch.ends_on) : ''}`); draw();
      }
    };
    document.removeEventListener('pointerup', S.ctUp || (() => {})); S.ctUp = up; document.addEventListener('pointerup', up);
    // 막대를 4px 넘게 움직이면 그때부터 끌기 (그냥 누르면 수정 창)
    // 끄는 동안 막대 복사본이 마우스를 따라오고 원래 막대는 흐려짐
    dropGhost();
    const moveStart = (e) => {
      if (!mv) return;
      if (!grid.classList.contains('dragging')) { if (Math.hypot(e.clientX - mv.x0, e.clientY - mv.y0) <= 4) return; grid.classList.add('dragging'); }
      if (!S.ctGhost) {
        const r = mv.bar.getBoundingClientRect(), g = S.ctGhost = mv.bar.cloneNode(true); mv.bar.classList.add('lift');
        g.classList.add('ghost'); g.removeAttribute('title'); g.setAttribute('aria-hidden', 'true'); g.style.gridColumn = g.style.gridRow = ''; g.style.left = g.style.top = '100px'; g.style.width = '100px'; document.body.append(g);
        const t = g.getBoundingClientRect(), k = t.width / 100 || 1; // 화면 확대(html zoom)만큼 나눠서 놓음
        Object.assign(mv, { k, ox: mv.x0 - r.left, oy: mv.y0 - r.top }); g.style.width = r.width / k + 'px'; g.style.height = r.height / k + 'px';
      }
      S.ctGhost.style.left = (e.clientX - mv.ox) / mv.k + 'px'; S.ctGhost.style.top = (e.clientY - mv.oy) / mv.k + 'px';
    };
    document.removeEventListener('pointercancel', S.ctCancel || (() => {})); S.ctCancel = () => { dropGhost(); mv = null; sel = null; grid.classList.remove('dragging'); allCells().forEach((c) => c.classList.remove('pick')); }; document.addEventListener('pointercancel', S.ctCancel);
    document.removeEventListener('pointermove', S.ctMove || (() => {})); S.ctMove = moveStart; document.addEventListener('pointermove', moveStart);
    const grid = el('div', { className: 'ct-grid' }, [el('div', { className: 'ct-dows' }, dowRow()), ...weeks]);
    // 폰 전용 (2026-12-31~): 날짜 탭 → 그날 일정 목록 시트 · 달력을 좌우로 쓸어 달 이동. 일정 계산·저장 코드는 그대로 (보기만 추가)
    const daySheet = (d) => {
      const list = data.filter((x) => !noDay(x) && x.starts_on <= d && x.ends_on >= d).sort((p, q) => bySt(p).localeCompare(bySt(q)));
      const rows = list.length ? list.map((x) => { const b = el('button', { type: 'button', className: 'tl-c' + (isDone(x) ? ' done' : ''), onclick: () => { P.close(); itemModal(x); } }, [el('b', {}, rich(x.title)), el('small', { className: isLate(x) ? 'late' : '', text: [info(x, true, true), x.owner_name].filter(Boolean).join(' · ') })]); b.style.setProperty('--c', barColor(x)); return b; }) : [el('div', { className: 'cs-empty', text: '일정이 없습니다' })];
      const add = canAdd() ? el('button', { className: 'btn primary', type: 'button', text: '+ 일정 추가', onclick: () => { P.close(); itemModal({ starts_on: d, ends_on: d }); } }) : null;
      const P = popup(`${md(d)} (${DOW[dowOf(d)]})${d === today ? ' · 오늘' : ''}`, rows, [add, el('span', { className: 'sp' }), el('button', { className: 'btn ghost', type: 'button', text: '닫기', onclick: () => P.close() })].filter(Boolean));
      P.layer.classList.add('ct-sheet-l'); P.layer.addEventListener('click', (e) => { if (e.target === P.layer) P.close(); });
    };
    let sx = 0, sy = 0;
    grid.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (!IS_PHONE() || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return; S.ctSkip = true; setTimeout(() => { S.ctSkip = false; }, 350); mbar.querySelectorAll('.icon-btn')[dx < 0 ? 1 : 0]?.click(); }, { passive: true });
    // 색 탭 = 타임라인: 날짜 순서로 위에서 아래로
    const dayName = (d) => `${md(d)} (${DOW[dowOf(d)]})`;
    const timeline = () => {
      const g = groups(inMonth.filter((x) => inTab(x, S.ccol)));
      return el('div', { className: 'ct-tl' }, !g.length ? [el('div', { className: 'cs-empty', text: '일정이 없습니다' })] : g.map(([d, list]) => el('div', { className: 'tl-day' + (d === today ? ' today' : '') }, [
        el('div', { className: 'tl-d', text: dayName(d) }),
        el('div', { className: 'tl-i' }, list.map((x) => { const b = el('button', { type: 'button', className: 'tl-c' + (isDone(x) ? ' done' : ''), onclick: () => itemModal(x) }, [el('b', {}, rich(x.title)), el('small', { className: isLate(x) ? 'late' : '', text: [info(x), x.owner_name].filter(Boolean).join(' · ') })]); b.style.setProperty('--c', barColor(x)); return b; })),
      ])));
    };
    // 오른쪽: 이번 달 체크리스트 (할 일 = 날짜 → 시간 순, 완료한 것은 맨 아래 '완료' 묶음 · 색 탭과 상관없이 전부). 빈 곳 두 번 클릭 = 메모 적기
    const mine = inMonth.filter((x) => !isAll(x)); /* 모두에게(전체) 일정은 달력에만 */
    if (just && Date.now() - just.at > 5000) just = null;
    if (just && S.month === monthOf(today)) { // 전체 보기에서는 방금 완료한 일정의 캘린더만 따짐
      const day = mine.filter((x) => x.starts_on <= today && x.ends_on >= today), hit = day.find((x) => just.ids.includes(x.id));
      if (hit && day.every((x) => isDone(x) || (viewAll() && !inCal(x, calName(hit))))) { just = null; cheer(); }
    }
    const ckBtn = (x) => {
      const ok = isDone(x), ck = el('button', { type: 'button', className: 'ck', text: ok ? '✓' : '', onclick: async () => { ck.disabled = true; const row = ck.closest('.cs-row'); ck.textContent = ok ? '' : '✓'; row?.classList.toggle('done', !ok); row?.classList.add('flip'); // 먼저 체크 + 줄긋기를 보여 준 뒤 옮김
        if (await setDone([x.id], !ok, today)) setTimeout(() => draw({ quiet: true }), 550); else { ck.disabled = false; ck.textContent = ok ? '✓' : ''; row?.classList.toggle('done', ok); row?.classList.remove('flip'); } } });
      ck.setAttribute('role', 'checkbox'); ck.setAttribute('aria-checked', String(ok)); ck.setAttribute('aria-label', `${x.title} 완료`);
      return ck;
    };
    const line = (x) => {
      const sub = [isDone(x) && x.starts_on === x.ends_on ? md(x.starts_on) : '', info(x, true, true, !isDone(x))].filter(Boolean).join(' · '); // 날짜는 날짜 제목에만 (2026-12-31~), 완료 묶음엔 날짜 제목이 없어 줄에 적음
      const row = el('div', { className: 'cs-row ck-row' + (isDone(x) ? ' done' : '') }, [ckBtn(x), el('button', { type: 'button', className: 'ck-t', onclick: () => itemModal(x) }, [el('b', { className: 'nm' }, [el('span', { className: 'nt' }, rich(x.title)), icon(x) ? el('span', { className: 'ic', title: isMine(x) ? '나만 보기' : isAll(x) ? '모두에게' : '공유됨', text: icon(x) }) : null].filter(Boolean)), sub ? el('small', { className: isLate(x) ? 'late' : '', text: sub }) : null].filter(Boolean))]);
      row.style.setProperty('--c', barColor(x)); return row;
    };
    const list = el('div', { className: 'ck-list', onscroll: () => { S.ckTop = list.scrollTop; } }, [
      ...groups(mine.filter((x) => !isDone(x)), (x) => x.starts_on + '~' + x.ends_on).flatMap(([, xs]) => { const d = xs[0].starts_on, e = xs[0].ends_on; /* 여러 날 일정은 제목이 '시작일 ~ 마감일' */ const past = xs.every((x) => (x.ends_on || x.starts_on) < today); return [el('div', { className: 'cs-g ck-d' + (d === today ? ' today' : '') + (past ? ' past' : ''), text: dayName(d) + (e !== d ? ' ~ ' + dayName(e) : '') + (past ? ' · 지난 일정' : d === today ? ' · 오늘' : '') }), ...xs.map(line)]; }),
      ...(mine.some(isDone) ? [el('div', { className: 'cs-g ck-d ck-end', text: '완료' }), ...groups(mine.filter(isDone)).flatMap(([, xs]) => xs.map(line))] : [])]);
    const ckKey = key + S.month; if (S.ckKey !== ckKey) { S.ckKey = ckKey; S.ckTop = 0; }
    const top = S.ckTop || 0; if (top) requestAnimationFrame(() => { list.scrollTop = top; }); // 체크해서 다시 그려도 보던 자리 그대로
    // 메모 박스: 두 번 클릭 → 입력칸 → Enter = 추가(이어서 계속), 비운 채 벗어나거나 Esc = 닫힘(여러 줄 붙여넣기 = 줄마다 하나) · 글을 누르면 그 자리에서 고침 · › = 날짜·공유 등 자세히
    const lines = (v) => v.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
    const fit = (t) => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + 'px'; };
    const area = (value, onEnter) => { const t = el('textarea', { className: 'mm-in', rows: 1, value }); t.addEventListener('input', () => fit(t)); t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); onEnter(t); } }); return t; };
    // 아이콘 고르기: 누르면 글 맨 앞에 붙음 · 다른 것을 누르면 바뀜 · 같은 것을 누르면 빠짐
    const picker = (t) => {
      const btn = ([e, n]) => { const b = el('button', { type: 'button', className: 'mm-e', title: n, onclick: () => {
        const cur = [...ICONS, ...HEARTS].find(([k]) => t.value.startsWith(k))?.[0], body = cur ? t.value.slice(cur.length).trimStart() : t.value;
        t.value = cur === e ? body : `${e} ${body}`; t.focus(); t.setSelectionRange(t.value.length, t.value.length); t.dispatchEvent(new Event('input'));
      } }, rich(e)); b.setAttribute('aria-label', n); return b; };
      const grid = el('div', { className: 'mm-es', hidden: true, onpointerdown: (e) => e.preventDefault(), onmousedown: (e) => e.preventDefault() }, [...ICONS, ...HEARTS].map(btn)); // 눌러도 입력칸 초점이 안 빠지게
      const open = el('button', { type: 'button', className: 'mm-eb', text: '☺', title: '아이콘 넣기', onpointerdown: (e) => e.preventDefault(), onmousedown: (e) => e.preventDefault(), onclick: () => { grid.hidden = !grid.hidden; open.classList.toggle('on', !grid.hidden); t.focus(); } }); open.setAttribute('aria-label', '아이콘 넣기');
      return el('div', {}, [el('div', { className: 'mm-ir' }, [t, open]), grid]); // 입력칸 오른쪽 ☺ 버튼을 눌러야 아이콘 목록이 열림
    };
    const drafts = (S.memoDraft = S.memoDraft || {}); // 적다가 화면이 다시 그려져도 남게
    let adding = false;
    const memoIn = area(drafts[key] || '', async (t) => {
      const list = lines(t.value); if (!list.length || adding) return; adding = true; t.readOnly = true;
      const { data: nw, error } = await sb.from('content_items').insert(list.map((title) => ({ title, channel: null, status: '기획', starts_on: NO_DAY, ends_on: NO_DAY, owner: me, owner_name: admins[me] || null, link: null, memo: null }))).select('id');
      const ok = !error && (await tagNew((nw || []).map((r) => r.id), null, me, myCal() && myCal() !== cal ? keyOf(myCal(), 1) : key, null, null)); // 메모는 만든 사람만 봄
      adding = false; t.readOnly = false;
      if (!ok) { toast('메모를 저장하지 못했습니다. 다시 눌러 주세요'); return; }
      drafts[key] = ''; t.value = ''; S.memoFocus = true; draw({ quiet: true });
    });
    memoIn.placeholder = '메모 입력'; memoIn.setAttribute('aria-label', '메모 입력'); memoIn.addEventListener('input', () => { drafts[key] = memoIn.value; });
    // 맨 앞 이모지는 줄 오른쪽 끝에 보임 (2026-12-31~, 저장은 예전처럼 제목 맨 앞). 이모지만 적은 메모는 그대로
    const cutIcon = (t) => { const m = t.match(/^((?:\p{RI}{2}|\p{Extended_Pictographic}[\uFE0F\p{EMod}]?(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{EMod}]?)*))\s*(\S[^]*)$/u); return m ? [m[1], m[2]] : ['', t]; };
    const memoLine = (x) => {
      const ic = el('span', { className: 'mm-ic' });
      const show = () => { const [e, b] = cutIcon(x.title); ic.replaceChildren(...(e ? rich(e) : [])); ic.title = [...ICONS, ...HEARTS].find(([k]) => k === e)?.[1] || ''; ic.hidden = false; return rich(b); };
      const txt = el('button', { type: 'button', className: 'mm-t', onclick: () => {
        let fin = false;
        const end = async (save) => {
          if (fin) return; fin = true; const v = lines(t.value).join(' ');
          if (!save || !v || v === x.title) { ic.hidden = false; box.replaceWith(txt); return; }
          const { error } = await sb.from('content_items').update({ title: v }).eq('id', x.id);
          if (error) { toast('저장 실패: ' + error.message); fin = false; return; }
          x.title = v; txt.replaceChildren(...show()); box.replaceWith(txt); mmList.classList.toggle('has-ic', !!mmList.querySelector('.mm-ic:not(:empty)'));
        };
        const t = area(x.title, () => end(true)); t.setAttribute('aria-label', '메모 수정');
        t.addEventListener('blur', () => { if (document.hasFocus()) end(true); }); t.addEventListener('keydown', (e) => { if (e.key === 'Escape') end(false); });
        const box = picker(t); ic.hidden = true; txt.replaceWith(box); fit(t); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      } }, show());
      // 공유·모두에게 메모는 › 창의 [삭제]에서 (다른 캘린더에서도 지워지므로)
      const del = isAll(x) || sharedTo(x).length ? null : el('button', { type: 'button', className: 'mm-b mm-x', text: '✕', title: '삭제', onclick: () => { bs.classList.add('ask'); bs.replaceChildren(el('span', { className: 'mm-q', text: '삭제할까요?' }), el('button', { type: 'button', className: 'mm-yes', text: '삭제', onclick: async (e) => { e.currentTarget.disabled = true; const { error } = await sb.from('content_items').delete().in('id', [x.id]); if (error) { toast('삭제 실패: ' + error.message); bs.classList.remove('ask'); bs.replaceChildren(...[del, more].filter(Boolean)); return; } draw({ quiet: true }); } }), el('button', { type: 'button', className: 'mm-no', text: '취소', onclick: () => { bs.classList.remove('ask'); bs.replaceChildren(...[del, more].filter(Boolean)); } })); bs.querySelector('.mm-no').focus(); } });
      del?.setAttribute('aria-label', '메모 삭제');
      const more = el('button', { type: 'button', className: 'mm-b mm-go', text: '›', title: '날짜 설정 · 자세히', onclick: () => itemModal(x) }); more.setAttribute('aria-label', '날짜 설정 · 자세히');
      const bs = el('div', { className: 'mm-bs' }, [del, more].filter(Boolean));
      return el('div', { className: 'cs-row mm-row' + (isDone(x) ? ' done' : '') }, [ckBtn(x), txt, bs, ic]);
    };
    const focus = S.memoFocus; S.memoFocus = false;
    const newHide = !focus && !drafts[key];
    const newRow = el('div', { className: 'mm-new', hidden: newHide }, [picker(memoIn)]); // 적다 만 글이 있으면 열린 채로
    memoIn.addEventListener('blur', () => { if (!document.hasFocus()) return; /* 이모지 창(윈도우+.)·다른 창으로 갔을 때는 열어 둠 */ if (!memoIn.value.trim() && !adding) { newRow.hidden = true; } });
    memoIn.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) { memoIn.value = drafts[key] = ''; memoIn.blur(); newRow.hidden = true; } });
    const toMemo = (e) => { if (e.target.closest('button, textarea')) return; newRow.hidden = false; fit(memoIn); memoIn.focus(); };
    const nDone = memos.filter(isDone).length; if (!nDone) S.mmDone = false; // 완료만 보기: 완료한 메모가 없으면 꺼짐
    const mmShow = S.mmDone ? memos.filter(isDone) : memos;
    const mmList = el('div', { className: 'mm-list' + (mmShow.some((x) => cutIcon(x.title)[0]) ? ' has-ic' : ''), onscroll: () => { S.mmTop = mmList.scrollTop; } }, mmShow.length ? mmShow.map(memoLine) : [el('div', { className: 'cs-empty', text: '메모가 없습니다' })]);
    const doneBtn = !nDone ? null : el('button', { type: 'button', className: 'btn ghost sm mm-done' + (S.mmDone ? ' on' : ''), text: `완료 ${nDone}`, title: '완료한 메모만 보기 · 다시 누르면 전체', onclick: (e) => { e.stopPropagation(); S.mmDone = !S.mmDone; S.mmTop = 0; draw({ quiet: true }); } });
    doneBtn?.setAttribute('aria-pressed', String(!!S.mmDone));
    const memoCard = el('div', { className: 'card cs-card mm-card', title: '두 번 클릭 = 메모 입력', ondblclick: toMemo }, [el('div', { className: 'cs-h' }, [el('h3', { text: '메모', title: '나만 볼 수 있습니다' }), memos.length ? el('span', { className: 'n', text: memos.filter((x) => !isDone(x)).length }) : null, doneBtn].filter(Boolean)), mmList, newRow]);
    requestAnimationFrame(() => { fit(memoIn); if (focus) { memoIn.focus(); [...mmList.querySelectorAll('.mm-row:not(.done)')].pop()?.scrollIntoView({ block: 'nearest' }); } else if (S.mmTop) mmList.scrollTop = S.mmTop; });
    const folded = () => { try { return localStorage.getItem('crm-content-ck-fold') === '1'; } catch { return !!S.ckFold; } };
    const toggleFold = () => { const v = !folded(); S.ckFold = v; try { localStorage.setItem('crm-content-ck-fold', v ? '1' : '0'); } catch {} paintFold(); }; // 이 브라우저에 기억, 네 캘린더 공통
    const card = el('div', { className: 'card cs-card ck-card', ondblclick: toMemo }, [
      el('div', { className: 'cs-h ck-hd', role: 'button', tabIndex: 0, title: '눌러서 접기 · 펼치기', onclick: toggleFold, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFold(); } } }, [el('h3', { text: '체크리스트' }), el('span', { className: 'n', text: `${mine.filter(isDone).length}/${mine.length}` })]), list]); // 접기 버튼 없음: 제목 줄 전체를 누르면 접고 펼침
    const paintFold = () => { const v = folded(); card.classList.toggle('fold', v); list.hidden = v; card.firstChild.setAttribute('aria-expanded', String(!v)); if (!v && S.ckTop) list.scrollTop = S.ckTop; }; paintFold();
    const notMine = !!myCal() && !canAdd();
    const side = el('div', { className: 'cal-side ck-side' }, [card, memoCard,
      el('button', { className: 'btn primary', type: 'button', text: '+ 콘텐츠 추가', title: viewAll() ? '전체에서는 등록할 수 없습니다 (내 캘린더 탭에서)' : notMine ? `내 캘린더(${myCal()})에서만 등록할 수 있습니다` : '', disabled: viewAll() || notMine, onclick: () => itemModal({ starts_on: today, ends_on: today, color: S.ccol }) }),
    ]);
    // 윈도우 알림 켜기 (crm-alarm.js): 아직 허용 안 한 사람에게만 보임
    const alBtn = el('button', { type: 'button', className: 'btn ghost sm ct-al', hidden: true, onclick: async () => { await window.CRM_ALARM.ask(); paintAl(); } });
    const paintAl = () => { const s = window.CRM_ALARM ? window.CRM_ALARM.state() : 'none'; alBtn.hidden = !['default', 'denied'].includes(s); alBtn.textContent = '🔔 알림 켜기'; alBtn.title = s === 'denied' ? '브라우저에서 알림이 막혀 있습니다. 주소창 왼쪽 자물쇠 → 알림 허용 후 다시 눌러 주세요' : '윈도우 알림으로 마감·오늘 할 일을 받습니다'; };
    paintAl(); if (!window.CRM_ALARM) setTimeout(paintAl, 2500); // 첫 화면에선 알림 파일이 조금 늦게 옴
    // 지호: 월 이동 줄 오른쪽에 달력 전환
    const mbar = monthBar();
    if (cal === TWO_CAL && !viewAll()) {
      const seg = el('div', { className: 'cal-seg ct-two' }, TWO.map((n, i) => el('button', { type: 'button', className: i === curSub() ? 'on' : '', text: n, onclick: () => { S.csub = i; S.ccol = ''; S.mmTop = 0; try { localStorage.setItem(SUB_LS, String(i)); } catch {} draw(); } })));
      mbar.classList.add('two'); mbar.append(el('div', { className: 'ct-two-r' }, [mbar.querySelector('.btn'), seg].filter(Boolean)));
    }
    // 폰 앱 (2026-12-31~): 이름·색 탭이 자리를 많이 차지해 한 줄 버튼 + 아래 시트로 (원래 탭 버튼을 대신 눌러 주므로 동작은 그대로), 달은 위쪽 칩으로 고름
    let fbar = null, mchips = null;
    if (IS_PHONE()) {
      const sheet = (title, src, foot) => {
        const rows = [...src.children].filter((b) => b.tagName === 'BUTTON').map((b) => {
          const n = b.querySelector('.n'), dot = el('i', { className: 'fl-dot' }), c = b.style.getPropertyValue('--c');
          if (c) dot.style.background = c; else dot.classList.add('none');
          return el('button', { type: 'button', className: 'fl-row' + (b.classList.contains('on') ? ' on' : ''), onclick: () => { P.close(); b.click(); } }, [dot, el('span', { className: 'fl-t', text: b.title || b.textContent.replace(/\d+$/, '').trim() || '전체' }), n ? el('small', { text: n.textContent }) : null]);
        });
        if (src === chSeg && S.ccol) rows.unshift(el('button', { type: 'button', className: 'fl-row', onclick: () => { P.close(); src.querySelector('button.on')?.click(); } }, [el('i', { className: 'fl-dot none' }), el('span', { className: 'fl-t', text: '전체 보기 (색 모음 끄기)' })]));
        const P = popup(title, rows, [foot, el('span', { className: 'sp' }), el('button', { className: 'btn ghost', type: 'button', text: '닫기', onclick: () => P.close() })].filter(Boolean));
        P.layer.classList.add('ct-sheet-l'); P.layer.addEventListener('click', (e) => { if (e.target === P.layer) P.close(); });
      };
      const nameTxt = viewAll() ? '전체' : cal, colB = chSeg.querySelector('button.on'), colTxt = S.ccol ? (colB?.title || '색') : '색 전체';
      const fb = (cls, kids, fn) => el('button', { type: 'button', className: 'fl-btn' + cls, onclick: fn }, kids);
      fbar = el('div', { className: 'ct-fbar' }, [
        fb('', [el('span', { text: '👤 ' + nameTxt }), el('b', { text: '▾' })], () => sheet('누구 캘린더를 볼까요', calSeg)),
        used.length ? fb(S.ccol ? ' on' : '', [S.ccol ? Object.assign(el('i', { className: 'fl-dot' }), { style: `background:${S.ccol}` }) : null, el('span', { text: colTxt }), el('b', { text: '▾' })].filter(Boolean), () => sheet('색으로 모아 보기', chSeg, el('button', { className: 'btn ghost', type: 'button', text: '색 이름 붙이기', onclick: (e) => { e.currentTarget.closest('.pm-layer').remove(); nameBtn.click(); } }))) : null,
      ].filter(Boolean));
      const [cy, cm0] = S.month.split('-').map(Number), mo = (k) => new Date(Date.UTC(cy, cm0 - 1 + k, 1)).toISOString().slice(0, 7);
      mchips = el('div', { className: 'ct-mchips' }, [el('button', { type: 'button', className: 'mc' + (S.month === monthOf(today) ? ' now' : ''), text: '오늘', onclick: () => { S.month = monthOf(today); draw({ quiet: true }); } }),
        ...Array.from({ length: 14 }, (_, i) => mo(i - 4)).map((m) => el('button', { type: 'button', className: 'mc' + (m === S.month ? ' on' : ''), text: +m.slice(5) + '월' + (m.slice(0, 4) !== today.slice(0, 4) && m.slice(5) === '01' ? ' ' + m.slice(0, 4) : ''), onclick: () => { S.month = m; draw({ quiet: true }); } }))]);
      requestAnimationFrame(() => { const a = mchips.querySelector('.on'); if (a) mchips.scrollLeft = a.offsetLeft - mchips.clientWidth / 2 + a.offsetWidth / 2; });
    }
    return [el('div', { className: 'cal-top ct-top' }, [calSeg, alBtn, chWrap, fbar].filter(Boolean)), el('div', { className: 'cal-wrap' }, [el('div', { className: 'card cal-card' }, [mbar, mchips, S.ccol ? timeline() : grid].filter(Boolean)), side])];
  }
  // 지호 [체크리스트] 달력의 일정 = 색 + 체크리스트만 (2026-12-28~). 저장: 메모 칸에 줄마다 '[ ] 할 일' / '[x] 할 일', 제목 = 첫 줄(+ 외 N). 날짜는 누른 칸, 옮기기는 끌기
  //  이 형식이 아닌 예전 일정은 원래 창으로 열림(내용이 가려지거나 바뀌지 않게)
  const LI = /^\[( |x)\] (.+)$/;
  const listOf = (x) => { const ls = String(x.memo || '').split('\n').filter(Boolean); return ls.length && ls.every((l) => LI.test(l)) ? ls.map((l) => { const m = l.match(LI); return { ok: m[1] === 'x', t: m[2] }; }) : null; };
  const isList = (x) => !!(x.id && !noDay(x) && calName(x) === TWO_CAL && listOf(x));
  function listModal(x) {
    const isNew = !x.id, start = isNew ? [] : listOf(x), allOk = (v) => v.length > 0 && v.every((i) => i.ok);
    let col = x.color || barColor(x);
    const colBox = el('div', { className: 'ct-cols' });
    const paintCol = () => colBox.replaceChildren(...COLORS.map(([c, n]) => { const b = el('button', { type: 'button', className: 'ct-col' + (col === c ? ' on' : ''), title: n, onclick: () => { col = c; paintCol(); } }); b.setAttribute('aria-label', n); b.style.setProperty('--c', c); return b; }));
    paintCol();
    const box = el('div', { className: 'li-box' }), err = el('div', { className: 'pm-err' });
    const addRow = (it = { ok: false, t: '' }, after = null) => {
      const ck = el('button', { type: 'button', className: 'ck', onclick: () => { it.ok = !it.ok; paint(); } }), inp = el('input', { className: 'li-in', value: it.t, placeholder: '할 일' });
      const row = el('div', { className: 'li-row' }, [ck, inp, el('button', { type: 'button', className: 'mm-b li-x', text: '✕', title: '지우기', onclick: () => { row.remove(); if (!box.children.length) addRow().focus(); } })]);
      const paint = () => { ck.textContent = it.ok ? '✓' : ''; row.classList.toggle('done', it.ok); ck.setAttribute('aria-checked', String(it.ok)); };
      ck.setAttribute('role', 'checkbox'); ck.setAttribute('aria-label', '완료'); inp.setAttribute('aria-label', '할 일'); paint(); row.item = () => ({ ok: it.ok, t: inp.value.trim() });
      inp.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); addRow(undefined, row).focus(); }
        else if (e.key === 'Backspace' && !inp.value && box.children.length > 1) { e.preventDefault(); const p = row.previousElementSibling || row.nextElementSibling; row.remove(); p.querySelector('input').focus(); }
      });
      inp.addEventListener('paste', (e) => { // 여러 줄 붙여넣기 = 줄마다 하나
        const ls = (e.clipboardData?.getData('text') || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean); if (ls.length < 2) return;
        e.preventDefault(); inp.setRangeText(ls[0], inp.selectionStart, inp.selectionEnd, 'end'); let r = row; ls.slice(1).forEach((t) => { const i = addRow({ ok: false, t }, r); r = i.parentNode; }); r.querySelector('input').focus();
      });
      if (after) after.after(row); else box.append(row); return inp;
    };
    start.forEach((i) => addRow({ ...i })); if (isNew) addRow();
    let busy = false;
    const save = async () => {
      if (busy) return; const items = [...box.children].map((r) => r.item()).filter((i) => i.t);
      if (!items.length) { err.textContent = '할 일을 적어 주세요'; box.querySelector('input').focus(); return; }
      busy = true; err.textContent = '';
      try {
        const title = items[0].t + (items.length > 1 ? ` 외 ${items.length - 1}` : ''), memo = items.map((i) => `[${i.ok ? 'x' : ' '}] ${i.t}`).join('\n'), color = col === GRAY ? null : col;
        let id = x.id;
        if (isNew) {
          const { data, error } = await sb.from('content_items').insert({ title, channel: null, status: '기획', starts_on: x.starts_on, ends_on: x.ends_on, owner: me, owner_name: admins[me] || null, link: null, memo }).select('id');
          if (error) { err.textContent = '저장 실패: ' + error.message; return; }
          id = data?.[0]?.id; if (!(await tagNew([id], color, null, TWO_KEYS[0], null, null))) { err.textContent = '저장하지 못했습니다. 다시 눌러 주세요'; return; }
        } else {
          if (memo !== x.memo || title !== x.title) { const { error } = await sb.from('content_items').update({ title, memo }).eq('id', id); if (error) { err.textContent = '저장 실패: ' + error.message; return; } }
          if (col !== barColor(x) && !(await editMap(COLOR_KEY, (c) => { c[id] = col; }))) { err.textContent = '색을 저장하지 못했습니다. 다시 눌러 주세요'; return; }
        }
        if (allOk(items) !== allOk(start) && allOk(items) !== isDone({ id })) await setDone([id], allOk(items), todayKst()); // 다 체크 = 일정도 완료
        P.close(); toast(isNew ? '등록됨' : '저장됨'); draw();
      } finally { busy = false; }
    };
    const del = isNew ? null : el('button', { className: 'btn ghost', type: 'button', text: '삭제', onclick: async () => { if (!confirm(`${x.title} 삭제할까요?`)) return; const { error } = await sb.from('content_items').delete().in('id', [x.id]); if (error) { toast('삭제 실패: ' + error.message); return; } P.close(); toast('삭제됨'); draw(); } });
    const P = popup(`체크리스트 · ${md(x.starts_on)}${x.ends_on !== x.starts_on ? ' ~ ' + md(x.ends_on) : ''}`, [
      el('div', {}, [el('span', { className: 'lbl', text: '색' }), colBox]), el('div', {}, [el('span', { className: 'lbl', text: '체크리스트' }), box]), err,
    ], [del, el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: isNew ? '등록' : '저장', onclick: save })].filter(Boolean));
    P.layer.firstChild.classList.add('ct-pm', 'li-pm'); if (isNew) box.querySelector('input').focus();
  }
  // 스터디 메모 양식 (2026-12-31~): 📢 모두에게 + 제목이 딱 '스터디' + 분홍인 일정에만. 새 일정은 양식째 저장, 있던 일정은 오늘 이후·빈 메모만 창에 채워 보이고 적어야 저장됨(지난 기록은 그대로)
  const STUDY_N = CALS.map((n) => `[${n}]`).join('\n\n'), STUDY = [STUDY_N, '---------------------------------------------------------------------------------------', STUDY_N].join('\n\n'), STUDY_C = '#C026D3';
  // 콘텐츠 등록·수정 창
  // copy = 기존 일정 복사(2026-12-18~): 제목·색·나만 보기·담당·링크·메모·기간 길이 그대로 · 날짜만 고르면 새 일정
  function itemModal(x, copy) { if (!x.id) { const m = myCal(), no = !copy && viewAll() ? '[전체]에서는 보기만 됩니다. 내 캘린더 탭에서 등록해 주세요' : !m ? '내 캘린더가 없는 계정이라 일정을 만들 수 없습니다' : !copy && !canAdd() ? `일정은 내 캘린더(${m})에서만 만들 수 있습니다. 다른 캘린더에는 [공개 범위]에서 공유해 주세요` : ''; if (no) { toast(no); return; } }
    if (!copy && (x.id ? isList(x) : curKey() === TWO_KEYS[0])) { listModal(x); return; }
    const isNew = !x.id, len = copy ? Math.max(0, dayDiff(x.ends_on || x.starts_on, x.starts_on)) : 0;
    const f = (tag, props, kids) => el(tag, { className: 'fi', ...props }, kids || []);
    const F = { title: f('input', { value: x.title || '', placeholder: '예: 체험단 브이로그 2편 · 릴스 3개' }), s: f('input', { type: 'date', value: noDay(x) ? '' : x.starts_on }), e: f('input', { type: 'date', value: noDay(x) ? '' : x.ends_on || x.starts_on }),
      owner: f('select', {}, [el('option', { value: '', text: '담당 없음' }), ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === (isNew && !copy ? me : x.owner) }))]),
      memo: f('textarea', { rows: 8, value: x.memo || '', placeholder: '메모 (컨셉·촬영 장소·필요한 것)' }) };
    const cal = isNew ? myCal() : noDay(x) && x.owner === me && !isAll(x) && !sharedTo(x).length && myCal() ? myCal() : calName(x); // 새 일정·복사 = 내 캘린더 · 내 메모에 날짜를 넣으면 내 캘린더로
    const canAll = cal === ALL_CAL && isMaster; // 다른 직원은 모두에게 일정을 보기·수정만, 공개 범위는 못 바꿈
    let share = cal === ALL_CAL && (copy ? canAll && !!x.share : isAll(x));
    const view = isNew ? cal : curCal(), was = isNew ? [] : sharedTo(x);
    let sub = isNew ? (viewAll() ? 1 : curSub()) : rawCal(x) === TWO_KEYS[0] ? 0 : 1; // 지호: 두 달력 중 어디에 (고르면 옮겨짐)
    const calVal = () => (share ? ALL : keyOf(cal, sub));
    const twoBtns = cal !== TWO_CAL || view !== TWO_CAL ? [] : TWO.map((n, i) => el('button', { type: 'button', className: 'chip ct-sub', text: n, onclick: () => { sub = i; paintSub(); } }));
    const paintSub = () => twoBtns.forEach((b, i) => b.classList.toggle('on', i === sub)); paintSub();
    let hide = copy ? !!x.hide : isMine(x), col = (isNew && x.color !== SHARED_DEF && x.color) || barColor(x); // 색 탭에서 등록하면 그 색으로 시작
    let study = false, grow = () => {}; // 양식 조건이 맞는 순간 한 번 채우고, 어긋나면 손대지 않은 양식만 지움 (적은 메모는 안 건드림)
    const paintStudy = () => {
      const on = share && col === STUDY_C && F.title.value.trim() === '스터디' && (isNew || (!noDay(x) && x.ends_on >= todayKst())), v = F.memo.value.trim(); if (on === study) return; study = on;
      if (on && !v) F.memo.value = STUDY; else if (!on && v === STUDY && x.memo !== STUDY) F.memo.value = '';
      grow();
    };
    F.title.addEventListener('input', paintStudy);
    const ch = x.channel || ''; // 채널은 더 안 고름 (예전 일정의 값은 그대로 둠)
    const colBox = el('div', { className: 'ct-cols' });
    const paintCol = () => colBox.replaceChildren(...COLORS.map(([c, n]) => { const b = el('button', { type: 'button', className: 'ct-col' + (col === c ? ' on' : ''), title: n, onclick: () => { col = c; paintCol(); paintStudy(); } }); b.setAttribute('aria-label', n); b.style.setProperty('--c', c); return b; }));
    paintCol();
    // 나만 보기: 새 일정이거나 내가 담당(또는 담당 없음)인 일정만 — 다른 사람 일정을 숨기지 못하게
    const canHide = isNew || isMine(x) || (cal === view && (!x.owner || x.owner === me) && (!isAll(x) || isMaster));
    const hideBtn = el('button', { type: 'button', className: 'chip ct-priv', text: '🔒 나만 보기', disabled: !canHide, onclick: () => { hide = !hide; if (hide) { share = false; to.clear(); } paintHide(); } });
    const allBtn = canAll || isAll(x) ? el('button', { type: 'button', className: 'chip ct-all', text: '📢 모두에게', disabled: !canAll, title: canAll ? '네 캘린더에 모두 보이기' : '대표 계정만 바꿀 수 있습니다', onclick: () => { share = !share; if (share) { hide = false; to.clear(); } paintHide(); } }) : null;
    // 공유하기: 지금 보는 캘린더만 빼고 늘 나머지 세 명 (2026-12-28~, 내 이름도 나옴). 원래 캘린더(주인)는 켜진 채로 못 끔. 나만 보기·모두에게와는 하나만
    const to = new Set(was);
    const toBtns = isAll(x) && !canAll ? [] : CALS.filter((k) => k !== view).map((k) => el('button', { type: 'button', className: 'chip ct-to', text: k, disabled: k === cal, title: k === cal ? '처음 등록한 캘린더' : `${k} 캘린더에도 보이기`, onclick: () => { if (to.has(k)) to.delete(k); else { to.add(k); hide = share = false; } paintHide(); } }));
    const shOf = () => ({ to: CALS.filter((k) => to.has(k)), col });
    if (!canHide) hideBtn.title = '내가 담당인 일정만 숨길 수 있습니다';
    const paintHide = () => { toBtns.forEach((b) => b.classList.toggle('on', to.has(b.textContent) || b.textContent === cal)); hideBtn.classList.toggle('on', hide); allBtn?.classList.toggle('on', share); if (hide) F.owner.value = me; F.owner.disabled = hide; paintStudy(); };
    paintHide();
    // 링크 여러 개 (2026-12-30~): content_items.link 한 칸에 줄마다 하나, 제목이 있으면 `제목<탭>주소`. 화면엔 제목만(없으면 주소) 보이고 누르면 새 탭. 주소(http·www)가 아닌 글은 글로만 보임
    const lk0 = String(x.link || '').split(/\n|[^\S\t\n]+(?=https?:\/\/)/).map((v) => v.trim()).filter(Boolean), lks = [...lk0], lkCut = (v) => { const k = v.lastIndexOf('\t'); return k < 0 ? ['', v] : [v.slice(0, k).trim(), v.slice(k + 1).trim()]; };
    const urlOf = (v) => { const u = /^https?:\/\/\S+$/i.test(v) ? v : /^(www\.\S+|[\w-]+(\.[\w-]+)+\/\S*)$/i.test(v) ? 'https://' + v : ''; try { return u ? new URL(u).href : ''; } catch { return ''; } };
    const lkBox = el('div', { className: 'ct-lks' }), lkTt = f('input', { placeholder: '제목', className: 'fi ct-lk-t' }), lkIn = f('input', { placeholder: '링크' }); lkTt.setAttribute('aria-label', '링크 제목'); lkIn.setAttribute('aria-label', '링크 추가');
    let lkAt = -1; // 고치는 중인 링크가 있던 자리
    const lkNew = () => { const t = lkTt.value.replace(/\s+/g, ' ').trim(), vs = lkIn.value.trim().split(/\s+(?=https?:\/\/)/).filter(Boolean); return !vs.length ? (t ? [t] : []) : vs.map((v, i) => (t && !i ? t + '\t' + v : v)); };
    const lkPut = () => { lks.splice(lkAt < 0 ? lks.length : lkAt, 0, ...lkNew()); lkAt = -1; lkTt.value = lkIn.value = ''; };
    const addLk = () => { if (!lkIn.value.trim()) return lkIn.focus(); lkPut(); paintLk(); lkTt.focus(); };
    const paintLk = () => { lkBox.replaceChildren(...lks.map((v, i) => { const [n, a] = lkCut(v), u = urlOf(a), t = n || a.replace(/^https?:\/\/(www\.)?/i, '');
      const b = (text, title, onclick) => { const e = el('button', { type: 'button', className: 'mm-b', text, title, onclick }); e.setAttribute('aria-label', title); return e; };
      return el('div', { className: 'ct-lk' }, [u ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', title: a, text: t }) : el('span', { title: a, text: n ? `${n} · ${a}` : t }), b('✎', '링크 수정', () => { lkPut(); const k = lks.indexOf(v); lks.splice(k, 1); lkAt = k; [lkTt.value, lkIn.value] = [n, a]; paintLk(); lkTt.focus(); }), b('✕', '링크 지우기', () => { lks.splice(i, 1); if (i < lkAt) lkAt--; paintLk(); })]); }),
      el('div', { className: 'ct-lk-in' }, [lkTt, lkIn, el('button', { type: 'button', className: 'chip', text: '추가', onclick: addLk })])); };
    [lkTt, lkIn].forEach((e) => e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); addLk(); } }));
    lkIn.addEventListener('paste', (e) => { const ls = (e.clipboardData?.getData('text') || '').split(/\s+/).filter(Boolean); if (lkIn.value.trim() || ls.length < 2 || !ls.every(urlOf)) return; e.preventDefault(); lkIn.value = ls.join(' '); addLk(); });
    const lkVal = () => { const v = [...lks]; v.splice(lkAt < 0 ? v.length : lkAt, 0, ...lkNew()); return v.join('\n') === lk0.join('\n') ? x.link || null : v.join('\n') || null; };
    paintLk();
    let ok = isDone(x);
    const okBox = isNew ? null : el('button', { type: 'button', className: 'chip ct-ok' + (ok ? ' on' : ''), text: '✓', title: '완료', onclick: () => { ok = !ok; okBox.classList.toggle('on', ok); okBox.setAttribute('aria-pressed', ok); } }); if (okBox) { okBox.setAttribute('aria-label', '완료'); okBox.setAttribute('aria-pressed', ok); }
    // 시간: 기본 없음. [시간 설정]을 누르면 시작·끝 시간 (끝은 비워도 됨)
    const t0 = copy ? x.time : timeOf(x), T = { on: !!t0, s: f('input', { type: 'time', value: t0?.s || '10:00' }), e: f('input', { type: 'time', value: t0?.e || '' }) }, tmBox = el('div', { className: 'ct-tm' });
    T.s.setAttribute('aria-label', '시작 시간'); T.e.setAttribute('aria-label', '끝 시간');
    const paintTm = () => tmBox.replaceChildren(...[el('div', { className: 'fs-btns' }, [[false, '없음'], [true, '시간 설정']].map(([v, t]) => el('button', { type: 'button', className: 'chip' + (T.on === v ? ' on' : ''), text: t, onclick: () => { T.on = v; paintTm(); } }))),
      T.on ? el('div', { className: 'ct-tm-r' }, [T.s, el('span', { text: '~' }), T.e]) : null].filter(Boolean));
    paintTm();
    const tmVal = () => (T.on && !nd ? { s: T.s.value, e: T.e.value || '' } : null), tmSame = (a, b) => (a?.s || '') === (b?.s || '') && (a?.e || '') === (b?.e || '');
    // 날짜 없음: 시작·끝·시간·반복을 숨기고 저장
    let nd = noDay(x);
    const ndBox = el('div', { className: 'fs-btns ct-nd' });
    // 반복: 요일·날짜는 직접 고르기 전엔 시작일을 따라감
    //  기존 일정(2026-12-23~): 이 일정은 그대로 두고 이후 날짜(오늘 이후)만 새로 만들어 한 묶음으로. 이미 반복 묶음이면 안내만
    const from = () => (isNew ? F.s.value : F.s.value > todayKst() ? F.s.value : todayKst());
    const R = { kind: '없음', set: new Set(), own: false, end: f('input', { type: 'date', value: addDays(noDay(x) || (!isNew && x.starts_on < todayKst()) ? todayKst() : x.starts_on, 90) }), ownEnd: false, open: false };
    const repTop = el('div', { className: 'ct-rep' }), repBox = el('div', { className: 'ct-rep' }); // repTop = 날짜 옆 [없음|매주|매달] · repBox = 고르면 아래에 펼쳐지는 요일·종료일 (2026-12-28~)
    const endOf = () => (F.e.value && F.e.value >= F.s.value ? F.e.value : F.s.value);
    const dates = () => repDates(R.kind, R.set, from(), R.open ? addDays(from() > todayKst() ? from() : todayKst(), AHEAD) : R.end.value).filter((d) => isNew || d > F.s.value);
    const repInfo = el('div', { className: 'ct-rep-n' });
    const paintInfo = () => { const ds = dates(); repInfo.textContent = !ds.length ? '기간 안에 해당하는 날짜가 없습니다' : ds.length > REP_MAX ? `한 번에 ${REP_MAX}개까지 등록할 수 있습니다. 종료일을 줄여 주세요` : `${ds.slice(0, 4).map(md).join(', ')}${ds.length > 4 ? ` … ${R.open ? '' : md(ds[ds.length - 1])}` : ''} · ${R.open ? '종료일 없이 계속' : `${isNew ? '총' : '새로'} ${ds.length}개`}`; };
    const paintRep = () => {
      if (!R.own && F.s.value) R.set = new Set([R.kind === '매달' ? +F.s.value.slice(8) : dowOf(F.s.value)]);
      if (!R.ownEnd && F.s.value) R.end.value = addDays(from(), 90);
      const pick = (v, t) => el('button', { type: 'button', className: 'chip' + (R.set.has(v) ? ' on' : ''), text: t, onclick: () => { R.own = true; if (R.set.has(v)) R.set.delete(v); else R.set.add(v); paintRep(); } });
      repTop.replaceChildren(el('div', { className: 'fs-btns' }, ['없음', '매주', '매달'].map((k) => el('button', { type: 'button', className: 'chip' + (R.kind === k ? ' on' : ''), text: k, onclick: () => { if (R.kind === k) return; R.kind = k; R.own = false; paintRep(); } }))));
      repBox.replaceChildren(
        ...(R.kind === '없음' ? [] : [
          el('div', { className: R.kind === '매주' ? 'fs-btns ct-rep-w' : 'ct-rep-d' }, R.kind === '매주' ? DOW.map((w, i) => pick(i, w)) : Array.from({ length: 31 }, (_, i) => pick(i + 1, String(i + 1)))),
          el('div', { className: 'ct-rep-e' }, [el('span', { className: 'lbl', text: '반복 종료일' }), el('div', { className: 'ct-rep-er' }, [R.open ? null : R.end,
            el('button', { type: 'button', className: 'chip ct-rep-open' + (R.open ? ' on' : ''), text: '종료일 없음', onclick: () => { R.open = !R.open; paintRep(); } })].filter(Boolean))]), repInfo].filter(Boolean)));
      paintInfo();
    };
    R.end.oninput = () => { R.ownEnd = true; paintInfo(); };
    let canRep = isNew, repOff = false, repGid = null; // repOff = 이미 반복인 일정에서 [없음]을 고름
    const paintOn = (open) => repTop.replaceChildren(el('div', { className: 'fs-btns ct-rep-on' }, [[true, '없음'], [false, '반복 중']].map(([v, t]) => el('button', { type: 'button', className: 'chip' + (repOff === v ? ' on' : ''), text: t, onclick: () => { repOff = v; paintOn(open); } }))),
      ...(open && !repOff ? [el('div', { className: 'ct-rep-n', text: '종료일 없음' })] : []));
    if (isNew) paintRep();
    else Promise.all([loadRep(), loadOpen()]).then(([c, o]) => { const g = Object.entries(c).find(([, v]) => Array.isArray(v) && v.includes(x.id)); canRep = !g && cal === myCal(); if (canRep) paintRep(); else if (g) { repGid = g[0]; paintOn(!!o.v[g[0]]); } else repTop.replaceChildren(el('div', { className: 'ct-rep-n', text: '없음' })); })
      .catch(() => repTop.replaceChildren(el('div', { className: 'ct-rep-n', text: '반복 정보를 불러오지 못했습니다. 창을 다시 열어 주세요' })));
    F.s.oninput = () => { if (copy && F.s.value) F.e.value = addDays(F.s.value, len); else if (!F.e.value || F.e.value < F.s.value) F.e.value = F.s.value; if (canRep) paintRep(); };
    const L = (t, c) => el('label', {}, [el('span', { className: 'lbl', text: t }), c]);
    const dayRows = [L('시작', F.s), L('끝', F.e), el('div', {}, [el('span', { className: 'lbl', text: '시간' }), tmBox]), el('div', {}, [el('span', { className: 'lbl', text: '반복' }), repTop]), repBox];
    const paintNd = () => {
      dayRows.forEach((r) => { r.hidden = nd; });
      ndBox.replaceChildren(...[[false, '날짜 설정'], [true, '없음']].map(([v, t]) => el('button', { type: 'button', className: 'chip' + (nd === v ? ' on' : ''), text: t, onclick: () => {
        if (nd === v) return; nd = v;
        if (nd) R.kind = '없음'; else if (!F.s.value) F.s.value = F.e.value = todayKst();
        if (canRep) paintRep(); paintNd();
      } })));
    };
    paintNd();
    const err = el('div', { className: 'err' });
    let busy = false;
    // 종료일 없음: 만든 묶음을 이어 갈 규칙 저장
    const keepOpen = (gid, row, span) => { const base = from() > todayKst() ? from() : todayKst(), { title, channel, owner, owner_name, link, memo } = row;
      return editOpen((c) => { c[gid] = { kind: R.kind, set: [...R.set], until: addDays(base, AHEAD), span, color: newCol(), who: hide ? me : null, cal: calVal(), share: to.size ? shOf() : null, time: tmVal(), row: { title, channel, owner, owner_name, link, memo } }; }); };
    const newCol = () => (col === (CH_C[ch] || GRAY) ? null : col); // 기본색이면 따로 저장 안 함
    const privFail = '캘린더·나만 보기를 저장하지 못해 등록을 취소했습니다. 다시 눌러 주세요';
    const openFail = ' · 종료일 없음 저장 실패 (등록된 날짜까지만 반복)';
    const save = async () => { if (busy) return; busy = true; try { await doSave(); } finally { busy = false; } }; // 두 번 눌러 중복 등록 방지
    const doSave = async () => {
      const title = F.title.value.trim(); if (!title) { err.textContent = '제목을 입력하세요'; return; }
      if (!nd && !F.s.value) { err.textContent = '시작일을 고르세요'; return; }
      if (!nd && T.on && !T.s.value) { err.textContent = '시작 시간을 고르거나 [없음]을 누르세요'; return; }
      if (!nd && T.on && T.e.value && endOf() === F.s.value && T.e.value <= T.s.value) { err.textContent = '끝 시간이 시작 시간보다 늦어야 합니다'; return; }
      const row = { title, channel: ch || null, status: x.id ? x.status || '기획' : '기획', starts_on: nd ? NO_DAY : F.s.value, ends_on: nd ? NO_DAY : endOf(), owner: F.owner.value || null, owner_name: F.owner.value ? admins[F.owner.value] : null, link: lkVal(), memo: (!isNew && !x.memo && F.memo.value.trim() === STUDY ? '' : F.memo.value.trim()) || null };
      if (isNew && R.kind !== '없음') {
        const ds = dates(), span = dayDiff(row.ends_on, row.starts_on);
        if (!ds.length || ds.length > REP_MAX) { err.textContent = !ds.length ? '반복할 요일·날짜와 종료일을 확인하세요' : `한 번에 ${REP_MAX}개까지 등록할 수 있습니다`; return; }
        const { data, error } = await sb.from('content_items').insert(ds.map((d) => ({ ...row, starts_on: d, ends_on: addDays(d, span) }))).select('id');
        if (error) { err.textContent = '저장 실패: ' + error.message; return; }
        const ids = (data || []).map((r) => r.id);
        if (!(await tagNew(ids, newCol(), hide ? me : null, calVal(), shOf(), tmVal()))) { err.textContent = privFail; return; }
        const linked = ids.length < 2 || (await editRep((c) => { c[ids[0]] = ids; }));
        if (R.open && !(await keepOpen(ids[0], row, span))) { P.close(); toast(`${title} 반복 ${ds.length}개 등록${openFail}`); draw(); return; }
        P.close(); toast(linked ? `${title} 반복 ${ds.length}개 등록` : `${title} ${ds.length}개 등록 · 반복 묶음 저장 실패(삭제는 하나씩)`); draw(); return;
      }
      const more = !isNew && canRep && R.kind !== '없음' ? dates() : null; // 기존 일정에 반복 추가
      if (more && (!more.length || more.length > REP_MAX)) { err.textContent = !more.length ? '반복할 요일·날짜와 종료일을 확인하세요' : `한 번에 ${REP_MAX}개까지 등록할 수 있습니다`; return; }
      // 반복 묶음: 완료 말고 바뀐 것이 있으면 이후 일정도 같이 바꿀지 물어봄
      const add = CALS.filter((k) => to.has(k) && !was.includes(k)), off = was.filter((k) => !to.has(k));
      const patch = isNew ? {} : Object.fromEntries(['title', 'owner', 'owner_name', 'link', 'memo'].filter((k) => (row[k] || null) !== (x[k] || null)).map((k) => [k, row[k]]));
      const delta = isNew || nd || noDay(x) ? 0 : dayDiff(row.starts_on, x.starts_on), len0 = isNew ? 0 : dayDiff(x.ends_on, x.starts_on), len1 = dayDiff(row.ends_on, row.starts_on), span = len0 !== len1 ? len1 : null;
      const chg = { priv: hide !== isMine(x), all: calVal() !== rawCal(x), time: !tmSame(tmVal(), timeOf(x)), col: col !== barColor(x) };
      let g = null, stop = null;
      if (!isNew && repOff && repGid) {
        try { stop = (await repLater(x)) || { gid: repGid, open: false, rows: [] }; } catch { err.textContent = '반복 일정을 확인하지 못했습니다. 다시 눌러 주세요'; return; }
        if (!(await askStop(x, stop))) return;
      }
      if (!stop && !isNew && !nd && (Object.keys(patch).length || delta || span !== null || add.length || off.length || Object.values(chg).some(Boolean))) {
        try { g = await repLater(x); } catch { err.textContent = '반복 일정을 확인하지 못했습니다. 다시 눌러 주세요'; return; }
        if (g) { const how = await askAll(x, g); if (!how) return; if (how === 'one') g = null; }
      }
      const same = isNew ? [] : [x, ...(g ? g.rows : [])]; // 색·시간·공개 범위·공유를 같이 바꿀 일정들
      if (!isNew && chg.priv && !(await editMap(PRIV_KEY, (c) => { same.forEach(({ id }) => { if (hide) c[id] = me; else delete c[id]; }); }))) { err.textContent = '나만 보기를 바꾸지 못했습니다. 다시 눌러 주세요'; return; }
      if (!isNew && chg.all && !(await editMap(CAL_KEY, (c) => { same.forEach(({ id }) => { c[id] = calVal(); }); }))) { err.textContent = '공개 범위를 바꾸지 못했습니다. 다시 눌러 주세요'; return; }
      const colKeys = same.map((r) => colKey(r)); // 공유를 바꾸기 전 기준
      if (!isNew && (add.length || off.length)) { // 새로 공유한 캘린더의 색은 적지 않음(받은 사람이 직접 고름, 처음엔 흰색) · 다른 사람이 그사이 바꾼 공유는 그대로
        const okSh = (await editMap(SHARE_KEY, (c) => { same.forEach(({ id }) => { const v = (Array.isArray(c[id]) ? c[id] : []).filter((k) => !off.includes(k)), n = CALS.filter((k) => v.includes(k) || add.includes(k)); if (n.length) c[id] = n; else delete c[id]; }); }));
        if (!okSh) { err.textContent = '공유를 바꾸지 못했습니다. 다시 눌러 주세요'; return; }
      }
      const { data: nw, error } = await (isNew ? sb.from('content_items').insert(row).select('id') : sb.from('content_items').update(row).eq('id', x.id));
      if (error) { err.textContent = '저장 실패: ' + error.message; return; }
      if (isNew && !(await tagNew((nw || []).map((v) => v.id), newCol(), hide ? me : null, calVal(), shOf(), tmVal()))) { err.textContent = privFail; return; }
      if (!isNew && chg.time && !(await editMap(TIME_KEY, (c) => { const v = tmVal(); same.forEach(({ id }) => { if (v) c[id] = v; else delete c[id]; }); }))) { err.textContent = '시간을 저장하지 못했습니다. 다시 눌러 주세요'; return; }
      if (!isNew && chg.col && !(await editMap(COLOR_KEY, (c) => { colKeys.forEach((k) => { c[k] = col; }); }))) { err.textContent = '색을 저장하지 못했습니다. 다시 눌러 주세요'; return; }
      if (!isNew && ok !== isDone(x) && !(await setDone([x.id], ok, todayKst()))) return;
      if (stop) { const bad = await stopRep(x, stop); if (bad) { err.textContent = bad; return; } P.close(); toast(stop.rows.length ? `반복 끔 · 이후 일정 ${stop.rows.length}개 삭제` : '반복 끔'); draw(); return; }
      if (g) {
        const bad = await applyLater(g, { patch, delta, span, rule: (r) => {
          if (chg.time) r.time = tmVal(); if (chg.priv) r.who = hide ? me : null; if (chg.all) r.cal = calVal();
          if (add.length || off.length) r.share = to.size ? { to: CALS.filter((k) => to.has(k)), col: (r.share && r.share.col) || col } : null;
          if (chg.col) { if (colKey(x) === x.id) r.color = newCol(); else if (r.share) r.share.col = col; }
        } });
        P.close(); toast(bad ? `이 일정은 저장됨 · 이후 반복 중 ${bad}개는 바꾸지 못했습니다` : `${title} 반복 ${g.rows.length + 1}개 수정`); draw(); return;
      }
      if (more) {
        const span = dayDiff(row.ends_on, row.starts_on);
        const { data, error: e2 } = await sb.from('content_items').insert(more.map((d) => ({ ...row, status: '기획', starts_on: d, ends_on: addDays(d, span) }))).select('id');
        if (e2) { err.textContent = '이 일정은 저장됨 · 반복 등록 실패: ' + e2.message; return; }
        if (!(await tagNew((data || []).map((r) => r.id), newCol(), hide ? me : null, calVal(), shOf(), tmVal()))) { err.textContent = '이 일정은 저장됨 · 캘린더·나만 보기를 저장하지 못해 반복 등록은 취소했습니다'; return; }
        const ids = [x.id, ...(data || []).map((r) => r.id)], linked = await editRep((c) => { c[x.id] = ids; });
        if (R.open && !(await keepOpen(x.id, row, span))) { P.close(); toast(`${title} 반복 ${more.length}개 추가${openFail}`); draw(); return; }
        P.close(); toast(linked ? `${title} 반복 ${more.length}개 추가` : `${title} ${more.length}개 추가 · 반복 묶음 저장 실패(삭제는 하나씩)`); draw(); return;
      }
      P.close(); toast(copy ? `${title} 복사해 등록` : isNew ? `${title} 등록` : '저장됨'); draw();
    };
    const dup = isNew || !myCal() || !(viewAll() || view === myCal()) ? null : el('button', { className: 'btn ghost ct-copy', type: 'button', text: '복사', title: '같은 내용으로 새 일정 만들기 (날짜만 고르기)', onclick: () => { P.close(); itemModal({ title: x.title, channel: x.channel, color: barColor(x), hide: isMine(x), share: isAll(x), time: timeOf(x), owner: x.owner, link: x.link, memo: x.memo, starts_on: x.starts_on, ends_on: x.ends_on }, true); } });
    const remove = async (ids, msg) => {
      for (const part of chunk(ids)) { const { error } = await sb.from('content_items').delete().in('id', part); if (error) { toast('삭제 실패: ' + error.message); return; } }
      P.close(); toast(msg); draw();
    };
    const del = isNew ? null : el('button', { className: 'btn ghost', type: 'button', text: '삭제', onclick: async () => {
      if (was.includes(view)) { // 공유받은 일정: 내 캘린더에서만 빼거나 모두 지우기
        const D = popup('공유된 일정 삭제', [el('div', { text: `${x.title} · ${dayTxt(x)}` })], [
          el('button', { className: 'btn ghost ct-un', type: 'button', text: `${view} 캘린더에서만 빼기`, onclick: async () => { D.close(); if (!(await editMap(SHARE_KEY, (c) => { const n = (Array.isArray(c[x.id]) ? c[x.id] : []).filter((k) => k !== view); if (n.length) c[x.id] = n; else delete c[x.id]; }))) { toast('빼지 못했습니다. 다시 시도해 주세요'); return; } P.close(); toast(`${view} 캘린더에서 뺐습니다`); draw(); } }), el('span', { className: 'sp' }),
          el('button', { className: 'btn primary ct-un-all', type: 'button', text: '모든 캘린더에서 삭제', onclick: async () => { D.close(); await delAll(true); } })]);
        D.layer.firstChild.classList.add('ct-pm'); return;
      }
      await delAll();
    } });
    const delAll = async (asked) => {
      let later = [], gid = null;
      try {
        const g = noDay(x) ? null : Object.entries(await loadRep()).find(([, v]) => Array.isArray(v) && v.includes(x.id)); // 날짜를 없앤 일정은 그 일정만 (이후 반복까지 지우지 않게)
        if (g) {
          if ((await loadOpen()).v[g[0]]) gid = g[0];
          for (const part of chunk(g[1])) { const { data, error } = await sb.from('content_items').select('id,starts_on').in('id', part); if (error) throw error; later.push(...(data || []).filter((r) => r.id !== x.id && r.starts_on >= x.starts_on).map((r) => r.id)); }
        }
      } catch { toast('반복 일정을 확인하지 못했습니다. 다시 눌러 주세요'); return; }
      if (!later.length && !gid) { if (asked || confirm(`${x.title} 삭제할까요?${was.length ? ` 공유한 ${was.join('·')} 캘린더에서도 삭제됩니다` : ''}`)) await remove([x.id], '삭제됨'); return; }
      const D = popup('반복 일정 삭제', [el('div', { text: `${x.title} · ${dayTxt(x)}` }), el('div', { className: 'ct-rep-n', text: '이 날짜보다 앞선 일정은 그대로 남습니다.' + (gid ? ' [이후 반복 모두]를 누르면 종료일 없는 반복도 멈춥니다.' : '') })], [
        el('button', { className: 'btn ghost ct-del-1', type: 'button', text: '이 일정만', onclick: async () => { D.close(); await remove([x.id], '삭제됨'); } }), el('span', { className: 'sp' }),
        el('button', { className: 'btn primary ct-del-all', type: 'button', text: `이후 반복 모두 (${later.length + 1}개)`, onclick: async () => { D.close(); if (gid && !(await editOpen((c) => { delete c[gid]; }))) { toast('반복을 멈추지 못했습니다. 다시 시도해 주세요'); return; } await remove([x.id, ...later], `반복 ${later.length + 1}개 삭제됨`); } })]);
      D.layer.firstChild.classList.add('ct-pm');
    };
    const P = popup(copy ? (nd ? '콘텐츠 복사' : '콘텐츠 복사 — 날짜를 고르세요') : isNew ? `콘텐츠 추가 · ${cal}` : `콘텐츠 수정 · ${cal}`, [
      // 순서 (2026-12-28~): 제목 → 색 → 날짜(옆에 반복)·시간 → 메모 → 공개 범위(오른쪽에 완료). 담당은 화면에서만 뺌: 새 일정 = 만든 사람, 예전 일정의 값은 그대로 저장
      L('제목', F.title),
      el('div', {}, [el('span', { className: 'lbl', text: '색' }), colBox]),
      !twoBtns.length ? null : el('div', {}, [el('span', { className: 'lbl', text: '달력' }), el('div', { className: 'ct-priv-r ct-sub-r' }, twoBtns)]),
      el('div', { className: 'ct-day-r' }, [el('div', {}, [el('span', { className: 'lbl', text: '날짜' }), ndBox]), dayRows[3]]),
      el('div', { className: 'ct-form' }, [dayRows[0], dayRows[1], dayRows[2]]),
      dayRows[4],
      L('메모', F.memo),
      el('div', { className: 'ct-two-col' }, [el('div', {}, [el('span', { className: 'lbl', text: '공개 범위' }), el('div', { className: 'ct-priv-r ct-pub' }, [allBtn, hideBtn, ...toBtns].filter(Boolean))]),
        !okBox ? null : el('div', { className: 'ct-ok-c' }, [el('span', { className: 'lbl', text: '완료' }), okBox])].filter(Boolean)),
      el('div', {}, [el('span', { className: 'lbl', text: '링크' }), lkBox]), err,
    ].filter(Boolean), [del, dup, el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: isNew ? '등록' : '저장', onclick: save })].filter(Boolean));
    P.layer.firstChild.classList.add('ct-pm');
    // 메모칸: 기본 8줄, 길면 내용만큼 늘어나 다 보임 (2026-12-28~). 넘치면 창 안에서 스크롤
    const mm = F.memo, body = mm.closest('.pm-b'); mm.classList.add('ct-memo');
    grow = () => { const y = body.scrollTop; mm.style.height = 'auto'; mm.style.height = mm.scrollHeight + mm.offsetHeight - mm.clientHeight + 'px'; body.scrollTop = y; };
    mm.addEventListener('input', grow); grow();
    if (copy && !nd) F.s.focus(); else F.title.focus();
    F.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  }

  return { contentView };
};
