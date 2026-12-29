// ── 캘린더 알림 (2026-12-28~): CRM 화면 카드(모두에게, 켤 것 없음) + 윈도우 알림(허용한 사람만) · 둘 다 X를 누를 때까지 안 사라짐 · 하나를 닫으면 같이 닫힘 · CRM 탭이 열려 있을 때만 ──
// admin.html의 sb·me·admins·isMaster·toast·showPage 사용. window.CRM_ALARM = { start(), tick(force), state(), ask() }
// 받는 일정: 내 캘린더 + 공유받은 것 + [모두에게] (완료·메모·남의 '나만 보기' 제외). 읽기만 하고 아무 것도 저장하지 않음(보낸 기록은 이 브라우저 localStorage)
//  ① 오늘 처음 볼 때: 시간 없는 오늘 일정 모아서  ② 마감 1시간 전: 끝 시간(없으면 하루짜리 일정의 적어 둔 시간)  ③ 16시: 오늘 일정 중 완료 안 한 것  ④ 시작 시간(2026-12-29~): 시작 시간. CRM을 늦게 열었으면 10분 뒤까지만 · 여러 날 일정은 ②④가 날마다
(function () {
  const CALS = ['채원', '동환', '기림', '지호'], BASE_CAL = '기림', ALL = '모두', ALL_CAL = '채원'; // crm-cal-content.js와 같은 규칙
  const KEYS = ['content_cal', 'content_share', 'content_time', 'content_done', 'content_private'], LS = 'crm-alarm-sent', BOX = 'crm-alarm-box', BEFORE = 60, LATE = 10, EVENING = 16 * 60, RELOAD = 3 * 60e3;
  const open = new Map(); // tag → 떠 있는 윈도우 알림 (안 붙잡으면 눌러도 반응이 없을 수 있음)
  let items = null, late = [], at = 0, who = null, timer = 0, busy = false;
  const myCal = () => (isMaster ? ALL_CAL : CALS.find((k) => String(admins[me] || '').trim().endsWith(k)));
  const now = () => { const s = new Date(Date.now() + 9 * 36e5).toISOString(); return { day: s.slice(0, 10), min: +s.slice(11, 13) * 60 + +s.slice(14, 16) }; }; // 한국 시간
  const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const ready = () => !!me && !!myCal();
  const state = () => (!('Notification' in window) || /Android|iPhone|iPad/.test(navigator.userAgent) || !me || !myCal() ? 'none' : Notification.permission); // 휴대폰은 이 방식의 알림을 못 띄움
  const sent = (day) => { let v = null; try { v = JSON.parse(localStorage.getItem(LS)); } catch {} return v && v.day === day && v.me === me && Array.isArray(v.keys) ? v : { day, me, keys: [] }; };
  const mark = (day, key) => { const v = sent(day); v.keys.push(key); try { localStorage.setItem(LS, JSON.stringify(v)); } catch {} };
  // 화면 카드(팝업 z-index 60보다 뒤 — 저장 버튼을 가리지 않게): 안 닫은 것은 이 브라우저에 남겨 새로고침·다른 탭에서도 보임. 날짜가 바뀌면 지난 것은 사라짐('오늘 …'이라 헷갈림)
  const box = () => { let v = null; try { v = JSON.parse(localStorage.getItem(BOX)); } catch {} return ready() && v && v.day === now().day && v.me === me && Array.isArray(v.list) ? v.list : []; };
  const setBox = (list) => { try { localStorage.setItem(BOX, JSON.stringify({ day: now().day, me, list })); } catch {} paint(); };
  function css() {
    if (document.getElementById('al-css')) return;
    document.head.append(el('style', { id: 'al-css', textContent: `#al-fab{position:fixed;right:20px;bottom:20px;z-index:54;width:46px;height:46px;border:1px solid var(--line);border-radius:50%;background:var(--surface);color:var(--t1);box-shadow:0 4px 14px rgba(0,0,0,.18);font-size:20px;line-height:1;cursor:pointer}#al-fab:hover{border-color:var(--accent);box-shadow:0 6px 18px rgba(0,0,0,.24)}#al-fab b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--accent);color:#fff;font-size:11px;line-height:18px;font-weight:800;box-sizing:border-box}@media (max-width:720px){#al-fab{right:14px;bottom:14px}}
#al-box{position:fixed;right:0;bottom:0;z-index:55;width:364px;max-height:var(--vh,100vh);overflow-y:auto;display:grid;gap:12px;padding:32px 22px 22px;box-sizing:border-box;pointer-events:none}
.al-c{position:relative;pointer-events:auto;background:var(--surface);color:var(--t1);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.18)}
.al-t{display:block;width:100%;padding:14px 44px 14px 16px;border:0;background:none;text-align:left;cursor:pointer}.al-t b{display:block;font-size:14px}.al-t span{display:block;margin-top:6px;font-size:13px;line-height:1.6;color:var(--t2);white-space:pre-line;overflow-wrap:anywhere}
.al-t .al-s{margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.al-t .al-s b{color:var(--red)}.al-x{position:absolute;top:8px;right:8px;width:30px;height:30px;border:0;border-radius:8px;background:none;color:var(--t2);cursor:pointer}.al-x:hover{background:var(--hover)}
@media (max-width:720px){#al-box{left:0;right:0;top:0;bottom:auto;width:auto;padding:10px 12px 24px}}` }));
  }
  // 닫은 뒤 다시 보기 (2026-12-29~): 카드가 하나도 없을 때만 오른쪽 아래에 🔔 버튼 → 누르면 오늘 할 일(완료 안 한 것 전부)을 카드로 다시 띄움
  function fab(on) {
    let f = document.getElementById('al-fab');
    if (!on) { f?.remove(); return; }
    if (f) return; css();
    f = el('button', { id: 'al-fab', type: 'button', title: '오늘 할 일 다시 보기', onclick: recall }, '🔔'); f.setAttribute('aria-label', '오늘 할 일 다시 보기'); document.body.append(f);
  }
  async function recall() {
    const f = document.getElementById('al-fab'); if (f) f.disabled = true;
    try {
      await load(now().day);
      const { day, min } = now(), ck = ckCard(day, min), sec = ck && { title: ck.title, body: ck.body }; // 팝업은 하나: 오늘 할 일 + 아래에 '체크리스트' 구분
      const card = items.length ? { tag: `${day}-recall`, title: `오늘 할 일 ${items.length}개`, body: names(items), ...(sec ? { ck: sec } : {}) } : ck;
      if (!card) toast('오늘 남은 일정이 없습니다');
      else setBox([card]);
    } catch { toast('오늘 할 일을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요'); } finally { if (f) f.disabled = false; }
  }
  function paint() {
    const list = box(), key = JSON.stringify(list); let b = document.getElementById('al-box');
    fab(!list.length && ready());
    if (!list.length) { b?.remove(); return; }
    if (!b) {
      css();
      b = el('div', { id: 'al-box' }); b.setAttribute('role', 'alert'); document.body.append(b);
    }
    if (b.dataset.k === key) return; b.dataset.k = key;
    b.replaceChildren(...list.map((c) => {
      const x = el('button', { type: 'button', className: 'al-x', text: '✕', onclick: () => close(c.tag) }); x.setAttribute('aria-label', '알림 닫기');
      return el('div', { className: 'al-c' }, [el('button', { type: 'button', className: 'al-t', onclick: () => go(c.tag) }, [el('b', { text: c.title }), el('span', { text: c.body }), ...(c.ck ? [el('span', { className: 'al-s' }, [el('b', { text: c.ck.title }), el('span', { text: c.ck.body })])] : [])]), x]);
    }));
  }
  const drop = (tag) => { const n = open.get(tag); if (n) { open.delete(tag); n.onclose = null; n.close(); } };
  const close = (tag) => { drop(tag); const list = box(); if (list.some((c) => c.tag === tag)) setBox(list.filter((c) => c.tag !== tag)); }; // 카드·윈도우 알림 같이 닫기
  const go = (tag) => { close(tag); showPage('content'); };
  function win(tag, title, body) {
    if (state() !== 'granted') return;
    const n = new Notification(title, { body, tag: 'muyi-' + tag, requireInteraction: true, renotify: true, icon: '/assets/icons/crm-favicon-192.png?v=1' }); // 같은 tag = CRM 탭이 여러 개여도 하나만
    open.set(tag, n); n.onclose = () => { if (open.get(tag) === n) close(tag); };
    n.onclick = () => { window.focus(); go(tag); };
  }
  function show(tag, title, body) { setBox([...box().filter((c) => c.tag !== tag), { tag, title, body }]); try { win(tag, title, body); } catch { /* 윈도우 알림을 못 띄워도 화면 카드는 남음 */ } }
  const names = (xs) => xs.slice(0, 4).map((x) => '· ' + x.title).join('\n') + (xs.length > 4 ? `\n외 ${xs.length - 4}개` : '');
  // 체크리스트 미완료 = 날짜가 지난 일정 + 오늘 일정 중 끝 시간이 지난 것 (완료 체크 안 한 것만)
  const overdue = (min) => [...late.map((x) => ({ ...x, d: x.ends_on })), ...items.filter((x) => x.end && toMin(x.end) < min).map((x) => ({ ...x, d: x.ends_on }))];
  const dated = (xs) => xs.slice(0, 4).map((x) => `· ${+x.d.slice(5, 7)}/${+x.d.slice(8)} ${x.title}`).join('\n') + (xs.length > 4 ? `\n외 ${xs.length - 4}개` : '');
  const ckCard = (day, min) => { const xs = overdue(min); return xs.length ? { tag: `${day}-ck`, title: `체크리스트 · 미완료 ${xs.length}개`, body: dated(xs) } : null; };
  async function load(day) {
    const user = me, cal = myCal();
    const [a, b, o] = await Promise.all([sb.from('content_items').select('id,title,starts_on,ends_on').lte('starts_on', day).gte('ends_on', day), sb.from('crm_settings').select('key,value').in('key', KEYS), sb.from('content_items').select('id,title,starts_on,ends_on').gte('ends_on', day.slice(0, 8) + '01').lt('ends_on', day).neq('starts_on', '2000-01-01')]); // o = 이번 달에 이미 끝난 일정 (체크리스트의 '지난 일정'과 같은 범위, 메모 제외)
    if (a.error || b.error || o.error) throw a.error || b.error || o.error;
    const m = Object.fromEntries((b.data || []).map((r) => [r.key, r.value || {}])), g = (k, id) => (m[k] || {})[id];
    items = (a.data || []).filter((x) => {
      if (!(x.starts_on <= day && x.ends_on >= day) || g('content_done', x.id)) return false;
      const p = g('content_private', x.id), c = String(g('content_cal', x.id) || BASE_CAL).replace(/^지호[12]$/, '지호'), sh = g('content_share', x.id);
      return p ? p === user : c === ALL || c === cal || (Array.isArray(sh) && sh.includes(cal));
    }).map((x) => { const t = g('content_time', x.id), s = (t && t.s) || '', e = (t && t.e) || ''; const one = x.starts_on === x.ends_on, last = x.ends_on === day, night = !one && !!e && e <= s; // night = 밤을 넘기는 일정(14:30 → 며칠 뒤 09:00): 첫날엔 끝, 마지막 날엔 시작이 없음
      return { ...x, timed: !!s, s, e: night ? '' : e, last, start: night && last ? '' : s, end: night && x.starts_on === day ? '' : e || (one ? s : '') }; })
      .sort((p, q) => (p.end || '99').localeCompare(q.end || '99'));
    late = (o.data || []).filter((x) => {
      if (g('content_done', x.id) || !(x.ends_on < day && x.ends_on >= day.slice(0, 8) + '01' && x.starts_on !== '2000-01-01')) return false;
      const p = g('content_private', x.id), c = String(g('content_cal', x.id) || BASE_CAL).replace(/^지호[12]$/, '지호'), sh = g('content_share', x.id);
      return p ? p === user : c !== ALL && (c === cal || (Array.isArray(sh) && sh.includes(cal))); // 체크리스트처럼 [모두에게] 일정은 뺌
    }).sort((p, q) => p.ends_on.localeCompare(q.ends_on));
    at = Date.now(); who = user + day;
  }
  function pending(day, min) { // 지금 띄울 것 [보낸 기록 키, 띄우기]
    const done = new Set(sent(day).keys), out = [];
    for (const x of items) {
      const left = x.end ? toMin(x.end) - min : -1;
      if (left > 0 && left <= BEFORE) out.push([`end:${x.id}:${x.end}`, () => show(`${day}-${x.id}`, `${x.last ? '마감' : '오늘 종료'} ${left === 60 ? '1시간' : left + '분'} 전 · ${x.title}`, x.last ? `오늘 ${x.end} 마감` : `오늘 ${x.end}까지 · ${+x.ends_on.slice(5, 7)}/${+x.ends_on.slice(8)} 마감`)]);
      const late = x.start ? min - toMin(x.start) : -1; // 마감 알림과 같은 tag라 한 일정에 카드는 하나, 같은 때 겹치면 시작이 남음
      if (late >= 0 && late <= LATE) out.push([`start:${x.id}:${x.start}`, () => show(`${day}-${x.id}`, `시작 · ${x.title}`, x.e ? `오늘 ${x.s} ~ ${x.e}` : `오늘 ${x.s} 시작`)]);
    }
    if (min >= EVENING) out.push(['evening', () => { if (items.length) show(`${day}-evening`, `오늘 남은 일 ${items.length}개`, names(items)); }]);
    else if (document.visibilityState === 'visible') out.push(['morning', () => { const xs = items.filter((x) => !x.timed); if (xs.length) show(`${day}-morning`, `오늘 할 일 ${xs.length}개`, names(xs)); }]);
    const ck = ckCard(day, min); if (ck && document.visibilityState === 'visible') out.push(['ck', () => { const list = box(), base = list.find((c) => /-(recall|morning|evening)$/.test(c.tag)); if (base) { base.ck = { title: ck.title, body: ck.body }; setBox(list); } else show(ck.tag, ck.title, ck.body); }]); // 체크리스트 미완료는 하루 한 번
    return out.filter(([k]) => !done.has(k));
  }
  async function tick(force) {
    paint(); if (busy || !ready()) return;
    busy = true;
    try {
      const { day, min } = now();
      if (force || !items || who !== me + day || Math.abs(Date.now() - at) > RELOAD) await load(day);
      if (!ready() || who !== me + day) return; // 그사이 로그아웃
      let due = pending(day, min);
      if (due.length && Date.now() - at > 10e3) { await load(day); if (!ready() || who !== me + day) return; due = pending(day, min); } // 방금 완료·수정한 것이 섞이지 않게 띄우기 직전에 다시 읽음
      due.forEach(([key, f]) => { mark(day, key); f(); });
    } catch { /* 네트워크가 끊겨도 화면은 그대로, 다음 번에 다시 */ } finally { busy = false; }
  }
  // 브라우저 허용은 사람이 버튼을 눌러야만 물어볼 수 있음
  async function ask() {
    if (state() === 'denied') { toast('브라우저에서 이 사이트의 알림이 차단돼 있습니다. 사이트 권한에서 알림을 허용해 주세요'); return; }
    if (await Notification.requestPermission() === 'granted') { win('on', '캘린더 알림을 켰습니다', 'X를 누를 때까지 사라지지 않습니다'); await tick(true); }
  }
  // 매 분 정각에 확인 (2026-12-29~): 뒤에 있는 탭의 타이머는 Chrome이 1분에 한 번으로 늦춰 알림이 늦게 뜸 → 늦춰지지 않는 Worker가 시각을 알려 줌. Worker를 못 쓰면 아래 30초 타이머만
  const CLOCK = 'const f = () => setTimeout(() => { postMessage(0); f(); }, 60050 - Date.now() % 60000); f();';
  function clock() { try { const w = new Worker(URL.createObjectURL(new Blob([CLOCK], { type: 'text/javascript' }))); w.onmessage = () => tick(); return w; } catch { return null; } }
  let worker = null;
  function start() {
    items = null; tick();
    if (timer) return;
    timer = setInterval(() => tick(), 30e3); worker = clock();
    window.addEventListener('storage', (e) => { if (e.key !== BOX) return; const tags = new Set(box().map((c) => c.tag)); [...open.keys()].forEach((t) => { if (t !== 'on' && !tags.has(t)) drop(t); }); paint(); }); // 다른 탭에서 닫으면 여기도
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  }
  window.CRM_ALARM = { start, tick, state, ask };
})();
