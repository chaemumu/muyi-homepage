// ── 캘린더 알림 (2026-12-28~): 윈도우 알림(브라우저 Notification) · X를 누를 때까지 안 사라짐 · CRM 탭이 열려 있을 때만 ──
// admin.html의 sb·me·admins·isMaster·toast·showPage 사용. window.CRM_ALARM = { start(), tick(force), state(), ask() }
// 받는 일정: 내 캘린더 + 공유받은 것 + [모두에게] (완료·메모·남의 '나만 보기' 제외). 읽기만 하고 아무 것도 저장하지 않음(보낸 기록은 이 브라우저 localStorage)
//  ① 오늘 처음 볼 때: 시간 없는 오늘 일정 모아서  ② 마감 1시간 전: 끝 시간(없으면 하루짜리 일정의 적어 둔 시간)  ③ 16시: 오늘 일정 중 완료 안 한 것
(function () {
  const CALS = ['채원', '동환', '기림', '지호'], BASE_CAL = '기림', ALL = '모두', ALL_CAL = '채원'; // crm-cal-content.js와 같은 규칙
  const KEYS = ['content_cal', 'content_share', 'content_time', 'content_done', 'content_private'], LS = 'crm-alarm', BEFORE = 60, EVENING = 16 * 60, RELOAD = 3 * 60e3;
  const open = new Set(); // 떠 있는 알림을 붙잡아 둠 (안 붙잡으면 눌러도 반응이 없을 수 있음)
  let items = null, at = 0, who = null, timer = 0, busy = false;
  const myCal = () => (isMaster ? ALL_CAL : CALS.find((k) => String(admins[me] || '').trim().endsWith(k)));
  const now = () => { const s = new Date(Date.now() + 9 * 36e5).toISOString(); return { day: s.slice(0, 10), min: +s.slice(11, 13) * 60 + +s.slice(14, 16) }; }; // 한국 시간
  const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const state = () => (!('Notification' in window) || /Android|iPhone|iPad/.test(navigator.userAgent) || !me || !myCal() ? 'none' : Notification.permission); // 휴대폰은 이 방식의 알림을 못 띄움
  const sent = (day) => { let v = null; try { v = JSON.parse(localStorage.getItem(LS)); } catch {} return v && v.day === day && v.me === me && Array.isArray(v.keys) ? v : { day, me, keys: [] }; };
  const mark = (day, key) => { const v = sent(day); v.keys.push(key); try { localStorage.setItem(LS, JSON.stringify(v)); } catch {} };
  function show(tag, title, body) {
    const n = new Notification(title, { body, tag: 'muyi-' + tag, requireInteraction: true, icon: '/assets/icons/crm-favicon-192.png?v=1' }); // 같은 tag = CRM 탭이 여러 개여도 하나만
    open.add(n); n.onclose = () => open.delete(n);
    n.onclick = () => { window.focus(); showPage('content'); };
  }
  const names = (xs) => xs.slice(0, 4).map((x) => '· ' + x.title).join('\n') + (xs.length > 4 ? `\n외 ${xs.length - 4}개` : '');
  async function load(day) {
    const user = me, cal = myCal();
    const [a, b] = await Promise.all([sb.from('content_items').select('id,title,starts_on,ends_on').lte('starts_on', day).gte('ends_on', day), sb.from('crm_settings').select('key,value').in('key', KEYS)]);
    if (a.error || b.error) throw a.error || b.error;
    const m = Object.fromEntries((b.data || []).map((r) => [r.key, r.value || {}])), g = (k, id) => (m[k] || {})[id];
    items = (a.data || []).filter((x) => {
      if (!(x.starts_on <= day && x.ends_on >= day) || g('content_done', x.id)) return false;
      const p = g('content_private', x.id), c = String(g('content_cal', x.id) || BASE_CAL).replace('지호2', '지호'), sh = g('content_share', x.id);
      return p ? p === user : c === ALL || c === cal || (Array.isArray(sh) && sh.includes(cal));
    }).map((x) => { const t = g('content_time', x.id), s = (t && t.s) || '', e = (t && t.e) || ''; return { ...x, timed: !!s, end: x.ends_on !== day ? '' : e || (x.starts_on === x.ends_on ? s : '') }; })
      .sort((p, q) => (p.end || '99').localeCompare(q.end || '99'));
    at = Date.now(); who = user + day;
  }
  function pending(day, min) { // 지금 띄울 것 [보낸 기록 키, 띄우기]
    const done = new Set(sent(day).keys), out = [];
    for (const x of items) {
      const left = x.end ? toMin(x.end) - min : -1;
      if (left > 0 && left <= BEFORE) out.push([`end:${x.id}:${x.end}`, () => show(`${day}-${x.id}`, `마감 ${left === 60 ? '1시간' : left + '분'} 전 · ${x.title}`, `오늘 ${x.end} 마감`)]);
    }
    if (min >= EVENING) out.push(['evening', () => { if (items.length) show(`${day}-evening`, `오늘 남은 일 ${items.length}개`, names(items)); }]);
    else if (document.visibilityState === 'visible') out.push(['morning', () => { const xs = items.filter((x) => !x.timed); if (xs.length) show(`${day}-morning`, `오늘 할 일 ${xs.length}개`, names(xs)); }]);
    return out.filter(([k]) => !done.has(k));
  }
  async function tick(force) {
    if (busy || state() !== 'granted') return;
    busy = true;
    try {
      const { day, min } = now();
      if (force || !items || who !== me + day || Math.abs(Date.now() - at) > RELOAD) await load(day);
      if (state() !== 'granted' || who !== me + day) return; // 그사이 로그아웃
      let due = pending(day, min);
      if (due.length && Date.now() - at > 10e3) { await load(day); if (state() !== 'granted' || who !== me + day) return; due = pending(day, min); } // 방금 완료·수정한 것이 섞이지 않게 띄우기 직전에 다시 읽음
      due.forEach(([key, f]) => { mark(day, key); f(); });
    } catch { /* 네트워크가 끊겨도 화면은 그대로, 다음 번에 다시 */ } finally { busy = false; }
  }
  // 브라우저 허용은 사람이 버튼을 눌러야만 물어볼 수 있음
  async function ask() {
    if (state() === 'denied') { toast('브라우저에서 이 사이트의 알림이 차단돼 있습니다. 사이트 권한에서 알림을 허용해 주세요'); return; }
    if (await Notification.requestPermission() === 'granted') { show('on', '캘린더 알림을 켰습니다', 'X를 누를 때까지 사라지지 않습니다'); await tick(true); }
  }
  function start() {
    items = null; tick();
    if (timer) return;
    timer = setInterval(() => tick(), 30e3);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  }
  window.CRM_ALARM = { start, tick, state, ask };
})();
