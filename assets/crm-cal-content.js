// ── 캘린더 콘텐츠 탭 (무이 자체 마케팅 제작 일정) — crm-calendar.js에서 분리 (2026-12-01, 동작 그대로) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).content = function (C) {
  const { CH, CST, DOW, S, dayNum, dowRow, addDays, dayDiff, draw, gridDays, loadMarks, markCell, md, monthBar, monthOf, popup, toggle } = C;
  // ── 무이 콘텐츠 (자체 마케팅 제작 일정): 구글 캘린더처럼 날짜를 끌어 등록 · 막대를 끌어 옮기기 · 눌러서 수정 ──
  const CH_C = Object.fromEntries(CH);
  const barColor = (x) => CH_C[x.channel] || '#71717A'; // 막대 = 채널 색 (채널 없음 = 회색)
  // (2026-12-15) 진행 단계와 따로 '완료' 체크 — crm_settings 'content_done' = { 콘텐츠 id: 완료한 날 } (표에 칸 추가 없이)
  //   칸을 눌러 색(완료 표시)이 들어가면 그날 끝나는 콘텐츠(채널 탭을 골랐으면 그 채널만)를 완료, 색을 지우면 완료 해제
  //   단계 이름 '업로드 완료'는 화면에서 '업로드'로 (저장값은 그대로 — 예전 데이터·DB 제약과 맞춤)
  const LAB = (s) => (s === '업로드 완료' ? '업로드' : s);
  const DONE_KEY = 'content_done';
  let done = {};
  const isDone = (x) => !!(x && x.id && done[x.id]);
  const loadDone = async () => { const { data } = await sb.from('crm_settings').select('value').eq('key', DONE_KEY).maybeSingle(); const v = data && data.value; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  async function setDone(ids, on, day) {
    const cur = await loadDone(); // 저장 직전에 다시 읽어 다른 사람이 체크한 것을 지우지 않음
    ids.forEach((id) => { if (on) cur[id] = day || todayKst(); else delete cur[id]; });
    const { error } = await sb.from('crm_settings').upsert({ key: DONE_KEY, value: cur, updated_at: new Date().toISOString() });
    if (error) { toast('완료 저장 실패: ' + error.message); return false; }
    done = cur; return true;
  }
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
  const loadOpen = async () => { const { data, error } = await sb.from('crm_settings').select('value,updated_at').eq('key', OPEN_KEY).maybeSingle(); if (error) throw error; const v = data && data.value; return { v: v && typeof v === 'object' && !Array.isArray(v) ? v : {}, at: data ? data.updated_at : null, has: !!data }; };
  // 읽은 뒤 다른 사람이 먼저 바꿨으면 다시 읽고 시도 → 두 명이 동시에 열어도 같은 날짜가 두 번 안 생김. fn이 false면 바꿀 것 없음
  async function editOpen(fn) {
    try {
      for (let i = 0; i < 3; i++) {
        const cur = await loadOpen(); if (fn(cur.v) === false) return false;
        const row = { value: cur.v, updated_at: new Date().toISOString() };
        if (!cur.has) { const { error } = await sb.from('crm_settings').insert({ key: OPEN_KEY, ...row }); if (!error) return true; continue; }
        const { data, error } = await sb.from('crm_settings').update(row).eq('key', OPEN_KEY).eq('updated_at', cur.at).select('key');
        if (error) return false; if ((data || []).length) return true;
      }
    } catch { /* 아래에서 실패로 */ }
    return false;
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
      if (error) { await editOpen((c) => { if (!c[gid] || c[gid].until !== to) return false; c[gid].until = o.until; }); toast('반복 일정을 이어 만들지 못했습니다: ' + error.message); continue; }
      made += ds.length; await editRep((c) => { c[gid] = [...(c[gid] || [gid]), ...(data || []).map((x) => x.id)]; });
    }
    return made;
  }
  const chunk = (a, n = 150) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  async function contentView() {
    const days = gridDays(), today = todayKst();
    const items0 = () => sb.from('content_items').select('*').lte('starts_on', days[41]).gte('ends_on', days[0]).order('starts_on').limit(1000);
    let [{ data, error }, marks, dn, open] = await Promise.all([items0(), loadMarks('content', days[0], days[41]), loadDone(), loadOpen().catch(() => null)]);
    if (!error && open && (await growOpen(open.v, days[41]))) ({ data, error } = await items0());
    if (error) throw error;
    done = dn;
    const items = (data || []).filter((x) => !S.cch || x.channel === S.cch);
    // 채널 필터 (누르면 그 채널만)
    const inMonth = (data || []).filter((x) => x.starts_on <= `${S.month}-31` && x.ends_on >= `${S.month}-01`);
    const chSeg = el('div', { className: 'cal-seg cg-seg' }, [['', 'var(--accent)'], ...CH].map(([k, c]) => { const b = el('button', { type: 'button', className: (S.cch || '') === k ? 'on' : '', onclick: () => { S.cch = (S.cch || '') === k ? '' : k; draw(); } }, [el('i'), k || '전체', el('span', { className: 'n', text: (k ? inMonth.filter((x) => x.channel === k) : inMonth).length })]); b.style.setProperty('--c', c); return b; }));
    // 주 단위 줄: 막대가 여러 날에 걸쳐 이어짐 (겹치면 아래 줄로)
    let sel = null; // 끌어서 고르는 중인 범위 {a, b}
    const weeks = [];
    for (let w = 0; w < 6; w++) {
      const wd = days.slice(w * 7, w * 7 + 7);
      const segs = items.filter((x) => x.starts_on <= wd[6] && x.ends_on >= wd[0]).map((x) => ({ x, a: Math.max(0, wd.indexOf(x.starts_on < wd[0] ? wd[0] : x.starts_on)), b: wd.indexOf(x.ends_on > wd[6] ? wd[6] : x.ends_on) }))
        .sort((p, q) => p.a - q.a || (q.b - q.a) - (p.b - p.a));
      const lanes = []; segs.forEach((g) => { let l = lanes.findIndex((end) => end < g.a); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = g.b; g.l = l; });
      const MAXL = 4;
      const row = el('div', { className: 'ct-week' });
      wd.forEach((d, i) => {
        const more = segs.filter((g) => g.l >= MAXL && g.a <= i && g.b >= i).length;
        const c = el('div', { className: 'ct-day' + (monthOf(d) !== S.month ? ' out' : '') + (d === today ? ' today' : '') }, [dayNum(d), more ? el('button', { type: 'button', className: 'cal-more', text: `+${more}개`, onclick: (e) => { e.stopPropagation(); dayList(d); } }) : null].filter(Boolean));
        c.style.gridColumn = `${i + 1}`; c.dataset.d = d;
        markCell(c, { cal: 'content', cat: S.cch || '전체', day: d, color: CH_C[S.cch] || 'var(--accent)', marks, onDbl: () => itemModal({ starts_on: d, ends_on: d, channel: S.cch || '' }),
          onFill: async (on) => { const t = items.filter((x) => x.ends_on === d && isDone(x) !== on); if (!t.length) return; if (await setDone(t.map((x) => x.id), on, d)) { toast(`${t.map((x) => x.title).join(', ')} ${on ? '완료' : '완료 해제'}`); draw(); } } });
        c.addEventListener('pointerdown', (e) => { if (e.button !== 0 || e.target.closest('.ct-bar, .cal-more, .mk-note, .mk-in')) return; e.preventDefault(); sel = { a: d, b: d }; grid.classList.add('dragging'); paintSel(); });
        c.addEventListener('pointerenter', () => { if (sel) { sel.b = d; paintSel(); } if (mv) { mv.to = d; paintMove(); } });
        row.append(c);
      });
      segs.filter((g) => g.l < MAXL).forEach((g) => {
        const x = g.x, ok = isDone(x);
        const bar = el('button', { type: 'button', className: 'ct-bar' + (ok ? ' done' : '') + (x.starts_on < wd[0] ? ' cont-l' : '') + (x.ends_on > wd[6] ? ' cont-r' : ''), title: `${x.title} · ${x.channel || '채널 없음'} · ${LAB(x.status)}${ok ? ' · 완료' : ''}\n${x.starts_on}${x.ends_on !== x.starts_on ? ' ~ ' + x.ends_on : ''}${x.owner_name ? ' · ' + x.owner_name : ''}\n끌어서 옮기기 · 눌러서 수정` },
          [el('span', { className: 'st', text: (ok ? '✓' : '') + (x.status === '기획' && !ok ? '' : LAB(x.status)) }), el('span', { className: 'tt', text: x.title })]);
        bar.style.gridColumn = `${g.a + 1} / ${g.b + 2}`; bar.style.gridRow = `${g.l + 2}`; bar.style.setProperty('--c', barColor(x));
        bar.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); mv = { x0: e.clientX, y0: e.clientY, x, from: wd[Math.max(g.a, 0)], grab: null, to: null, moved: false }; mv.grab = (() => { const r = bar.getBoundingClientRect(); const i = Math.min(6, Math.max(0, g.a + Math.floor((e.clientX - r.left) / (r.width / (g.b - g.a + 1))))); return wd[i]; })(); mv.to = mv.grab; });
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
    function paintMove() { if (!mv) return; const delta = dayDiff(mv.to, mv.grab), a = addDays(mv.x.starts_on, delta), b = addDays(mv.x.ends_on, delta); if (delta) mv.moved = true; allCells().forEach((c) => c.classList.toggle('pick', mv.moved && c.dataset.d >= a && c.dataset.d <= b)); }
    const up = async () => {
      grid.classList.remove('dragging');
      // 한 칸만 누름 = 완료 표시/메모(칸 클릭), 여러 날을 끌면 = 등록 창
      if (sel) { const [a, b] = [sel.a, sel.b].sort(); sel = null; paintSel(); if (a !== b) itemModal({ starts_on: a, ends_on: b }); return; }
      if (mv) {
        const m = mv; mv = null; allCells().forEach((c) => c.classList.remove('pick'));
        const delta = m.to ? dayDiff(m.to, m.grab) : 0;
        if (!m.moved || !delta) return;
        mvJustMoved = true; setTimeout(() => { mvJustMoved = false; }, 0);
        const patch = { starts_on: addDays(m.x.starts_on, delta), ends_on: addDays(m.x.ends_on, delta) };
        const { error } = await sb.from('content_items').update(patch).eq('id', m.x.id);
        if (error) { toast('저장 실패: ' + error.message); return; }
        toast(`${m.x.title} → ${md(patch.starts_on)}${patch.ends_on !== patch.starts_on ? ' ~ ' + md(patch.ends_on) : ''}`); draw();
      }
    };
    document.removeEventListener('pointerup', S.ctUp || (() => {})); S.ctUp = up; document.addEventListener('pointerup', up);
    // 막대를 4px 넘게 움직이면 그때부터 끌기 (그냥 누르면 수정 창)
    const moveStart = (e) => { if (mv && !grid.classList.contains('dragging') && Math.hypot(e.clientX - mv.x0, e.clientY - mv.y0) > 4) grid.classList.add('dragging'); };
    document.removeEventListener('pointermove', S.ctMove || (() => {})); S.ctMove = moveStart; document.addEventListener('pointermove', moveStart);
    const grid = el('div', { className: 'ct-grid' }, [el('div', { className: 'ct-dows' }, dowRow()), ...weeks]);
    function dayList(d) {
      const list = items.filter((x) => x.starts_on <= d && x.ends_on >= d);
      const P = popup(`${md(d)} 콘텐츠 ${list.length}개`, list.map((x) => { const b = el('button', { type: 'button', className: 'ct-bar list', onclick: () => { P.close(); itemModal(x); } }, [el('span', { className: 'st', text: (isDone(x) ? '✓' : '') + LAB(x.status) }), el('span', { className: 'tt', text: x.title })]); if (isDone(x)) b.classList.add('done'); b.style.setProperty('--c', barColor(x)); return b; }));
    }
    // 오른쪽: 이번 달 상태별
    const mine = inMonth.filter((x) => !S.cch || x.channel === S.cch);
    const side = el('div', { className: 'cal-side' }, [
      el('div', { className: 'card cs-card' }, [el('div', { className: 'cs-h' }, [el('h3', { text: `${+S.month.slice(5)}월 콘텐츠` }), el('span', { className: 'n', text: mine.length })]),
        el('div', { className: 'ct-stat' }, [...CST.map((st) => el('div', {}, [el('b', { text: mine.filter((x) => x.status === st && !isDone(x)).length }), el('small', { text: LAB(st) })])), el('div', { className: 'ok' }, [el('b', { text: mine.filter(isDone).length }), el('small', { text: '완료' })])]),
        el('div', { className: 'cs-list' }, mine.filter((x) => !isDone(x)).sort((a, b) => a.ends_on.localeCompare(b.ends_on)).slice(0, 12).map((x) => el('button', { type: 'button', className: 'cs-line', onclick: () => itemModal(x) }, [el('b', { text: x.title }), el('small', { className: x.ends_on < today ? 'late' : '', text: `${x.channel || '—'} · ${LAB(x.status)} · ${x.ends_on < today ? '마감 지남 ' : ''}~${md(x.ends_on)}` }), el('span', { className: 'go', text: '›' })])))]),
      el('button', { className: 'btn primary', type: 'button', text: '+ 콘텐츠 추가', onclick: () => itemModal({ starts_on: today, ends_on: today }) }),
    ]);
    return [el('div', { className: 'cal-tools' }, [chSeg, el('span', { className: 'sp' }), el('span', { className: 'ct-hint', text: '빈 곳 두 번 = 등록 · 여러 날 끌어서 기간 등록 · 막대 끌어서 옮기기 · 한 번 = 그날 끝나는 콘텐츠 완료' })]), el('div', { className: 'cal-wrap' }, [el('div', { className: 'card cal-card' }, [monthBar(), grid]), side])];
  }
  // 콘텐츠 등록·수정 창
  // copy = 기존 일정 복사(2026-12-18~): 제목·채널·담당·링크·메모·기간 길이 그대로, 진행 상태는 기획부터 · 날짜만 고르면 새 일정
  function itemModal(x, copy) {
    const isNew = !x.id, len = copy ? Math.max(0, dayDiff(x.ends_on || x.starts_on, x.starts_on)) : 0;
    const f = (tag, props, kids) => el(tag, { className: 'fi', ...props }, kids || []);
    const F = { title: f('input', { value: x.title || '', placeholder: '예: 체험단 브이로그 2편 · 릴스 3개' }), s: f('input', { type: 'date', value: x.starts_on }), e: f('input', { type: 'date', value: x.ends_on || x.starts_on }),
      owner: f('select', {}, [el('option', { value: '', text: '담당 없음' }), ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === (isNew && !copy ? me : x.owner) }))]),
      link: f('input', { value: x.link || '', placeholder: '기획안·드라이브·업로드 링크' }), memo: f('textarea', { rows: 3, value: x.memo || '', placeholder: '메모 (컨셉·촬영 장소·필요한 것)' }) };
    let ch = x.channel || '', st = copy ? '기획' : x.status || '기획', ok = isDone(x);
    const okBox = isNew ? null : el('button', { type: 'button', className: 'chip ct-ok' + (ok ? ' on' : ''), text: '✓ 완료', title: '진행 단계와 따로 체크 (예: 편집 + 완료 = 편집 끝남)', onclick: () => { ok = !ok; okBox.classList.toggle('on', ok); } });
    const chips = (list, get, set, colors) => { const box = el('div', { className: 'fs-btns' }); const paint = () => box.replaceChildren(...list.map((v) => { const b = el('button', { type: 'button', className: 'chip' + (get() === v ? ' on' : ''), text: LAB(v), onclick: () => { set(v); paint(); } }); if (colors) b.style.setProperty('--c', colors[v]); return b; })); paint(); return box; };
    // 반복: 요일·날짜는 직접 고르기 전엔 시작일을 따라감
    //  기존 일정(2026-12-23~): 이 일정은 그대로 두고 이후 날짜(오늘 이후)만 새로 만들어 한 묶음으로. 이미 반복 묶음이면 안내만
    const from = () => (isNew ? F.s.value : F.s.value > todayKst() ? F.s.value : todayKst());
    const R = { kind: '없음', set: new Set(), own: false, end: f('input', { type: 'date', value: addDays(!isNew && x.starts_on < todayKst() ? todayKst() : x.starts_on, 90) }), ownEnd: false, open: false };
    const repBox = el('div', { className: 'ct-rep' });
    const endOf = () => (F.e.value && F.e.value >= F.s.value ? F.e.value : F.s.value);
    const dates = () => repDates(R.kind, R.set, from(), R.open ? addDays(from() > todayKst() ? from() : todayKst(), AHEAD) : R.end.value).filter((d) => isNew || d > F.s.value);
    const repInfo = el('div', { className: 'ct-rep-n' });
    const paintInfo = () => { const ds = dates(); repInfo.textContent = !ds.length ? '기간 안에 해당하는 날짜가 없습니다' : ds.length > REP_MAX ? `한 번에 ${REP_MAX}개까지 등록할 수 있습니다. 종료일을 줄여 주세요` : `${ds.slice(0, 4).map(md).join(', ')}${ds.length > 4 ? ` … ${R.open ? '' : md(ds[ds.length - 1])}` : ''} · ${R.open ? '종료일 없이 계속 (6개월 앞까지 먼저 등록하고, 이후는 자동으로 이어짐) · ' : ''}${isNew ? '총' : '이 일정 말고 새로'} ${ds.length}개`; };
    const paintRep = () => {
      if (!R.own && F.s.value) R.set = new Set([R.kind === '매달' ? +F.s.value.slice(8) : dowOf(F.s.value)]);
      if (!R.ownEnd && F.s.value) R.end.value = addDays(from(), 90);
      const pick = (v, t) => el('button', { type: 'button', className: 'chip' + (R.set.has(v) ? ' on' : ''), text: t, onclick: () => { R.own = true; if (R.set.has(v)) R.set.delete(v); else R.set.add(v); paintRep(); } });
      repBox.replaceChildren(el('div', { className: 'fs-btns' }, ['없음', '매주', '매달'].map((k) => el('button', { type: 'button', className: 'chip' + (R.kind === k ? ' on' : ''), text: k, onclick: () => { if (R.kind === k) return; R.kind = k; R.own = false; paintRep(); } }))),
        ...(R.kind === '없음' ? [] : [
          el('div', { className: R.kind === '매주' ? 'fs-btns ct-rep-w' : 'ct-rep-d' }, R.kind === '매주' ? DOW.map((w, i) => pick(i, w)) : Array.from({ length: 31 }, (_, i) => pick(i + 1, String(i + 1)))),
          R.kind === '매달' && [...R.set].some((n) => n > 28) ? el('div', { className: 'ct-rep-n', text: '그 날짜가 없는 달은 말일에 등록됩니다' }) : null,
          el('div', { className: 'ct-rep-e' }, [el('span', { className: 'lbl', text: '반복 종료일' }), el('div', { className: 'ct-rep-er' }, [R.open ? null : R.end,
            el('button', { type: 'button', className: 'chip ct-rep-open' + (R.open ? ' on' : ''), text: '종료일 없음', onclick: () => { R.open = !R.open; paintRep(); } })].filter(Boolean))]), repInfo].filter(Boolean)));
      paintInfo();
    };
    R.end.oninput = () => { R.ownEnd = true; paintInfo(); };
    let canRep = isNew;
    if (isNew) paintRep();
    else Promise.all([loadRep(), loadOpen()]).then(([c, o]) => { const g = Object.entries(c).find(([, v]) => Array.isArray(v) && v.includes(x.id)); canRep = !g; if (canRep) paintRep(); else repBox.replaceChildren(el('div', { className: 'ct-rep-n', text: g && o.v[g[0]] ? '이미 반복으로 등록된 일정입니다 · 종료일 없음 (멈추려면 [삭제] → 이후 반복 모두)' : '이미 반복으로 등록된 일정입니다' })); })
      .catch(() => repBox.replaceChildren(el('div', { className: 'ct-rep-n', text: '반복 정보를 불러오지 못했습니다. 창을 다시 열어 주세요' })));
    F.s.oninput = () => { if (copy && F.s.value) F.e.value = addDays(F.s.value, len); else if (!F.e.value || F.e.value < F.s.value) F.e.value = F.s.value; if (canRep) paintRep(); };
    const L = (t, c) => el('label', {}, [el('span', { className: 'lbl', text: t }), c]);
    const err = el('div', { className: 'err' });
    let busy = false;
    // 종료일 없음: 만든 묶음을 이어 갈 규칙 저장
    const keepOpen = (gid, row, span) => { const base = from() > todayKst() ? from() : todayKst(), { title, channel, owner, owner_name, link, memo } = row;
      return editOpen((c) => { c[gid] = { kind: R.kind, set: [...R.set], until: addDays(base, AHEAD), span, row: { title, channel, owner, owner_name, link, memo } }; }); };
    const openFail = ' · 종료일 없음 저장 실패 (등록된 날짜까지만 반복)';
    const save = async () => { if (busy) return; busy = true; try { await doSave(); } finally { busy = false; } }; // 두 번 눌러 중복 등록 방지
    const doSave = async () => {
      const title = F.title.value.trim(); if (!title) { err.textContent = '제목을 입력하세요'; return; }
      if (!F.s.value) { err.textContent = '시작일을 고르세요'; return; }
      const row = { title, channel: ch || null, status: st, starts_on: F.s.value, ends_on: endOf(), owner: F.owner.value || null, owner_name: F.owner.value ? admins[F.owner.value] : null, link: F.link.value.trim() || null, memo: F.memo.value.trim() || null };
      if (isNew && R.kind !== '없음') {
        const ds = dates(), span = dayDiff(row.ends_on, row.starts_on);
        if (!ds.length || ds.length > REP_MAX) { err.textContent = !ds.length ? '반복할 요일·날짜와 종료일을 확인하세요' : `한 번에 ${REP_MAX}개까지 등록할 수 있습니다`; return; }
        const { data, error } = await sb.from('content_items').insert(ds.map((d) => ({ ...row, starts_on: d, ends_on: addDays(d, span) }))).select('id');
        if (error) { err.textContent = '저장 실패: ' + error.message; return; }
        const ids = (data || []).map((r) => r.id);
        const linked = ids.length < 2 || (await editRep((c) => { c[ids[0]] = ids; }));
        if (R.open && !(await keepOpen(ids[0], row, span))) { P.close(); toast(`${title} 반복 ${ds.length}개 등록${openFail}`); draw(); return; }
        P.close(); toast(linked ? `${title} 반복 ${ds.length}개 등록` : `${title} ${ds.length}개 등록 · 반복 묶음 저장 실패(삭제는 하나씩)`); draw(); return;
      }
      const more = !isNew && canRep && R.kind !== '없음' ? dates() : null; // 기존 일정에 반복 추가
      if (more && (!more.length || more.length > REP_MAX)) { err.textContent = !more.length ? '반복할 요일·날짜와 종료일을 확인하세요' : `한 번에 ${REP_MAX}개까지 등록할 수 있습니다`; return; }
      const q = isNew ? sb.from('content_items').insert(row) : sb.from('content_items').update(row).eq('id', x.id);
      const { error } = await q; if (error) { err.textContent = '저장 실패: ' + error.message; return; }
      if (!isNew && ok !== isDone(x) && !(await setDone([x.id], ok, todayKst()))) return;
      if (more) {
        const span = dayDiff(row.ends_on, row.starts_on);
        const { data, error: e2 } = await sb.from('content_items').insert(more.map((d) => ({ ...row, status: '기획', starts_on: d, ends_on: addDays(d, span) }))).select('id');
        if (e2) { err.textContent = '이 일정은 저장됨 · 반복 등록 실패: ' + e2.message; return; }
        const ids = [x.id, ...(data || []).map((r) => r.id)], linked = await editRep((c) => { c[x.id] = ids; });
        if (R.open && !(await keepOpen(x.id, row, span))) { P.close(); toast(`${title} 반복 ${more.length}개 추가${openFail}`); draw(); return; }
        P.close(); toast(linked ? `${title} 반복 ${more.length}개 추가` : `${title} ${more.length}개 추가 · 반복 묶음 저장 실패(삭제는 하나씩)`); draw(); return;
      }
      P.close(); toast(copy ? `${title} 복사해 등록` : isNew ? `${title} 등록` : '저장됨'); draw();
    };
    const dup = isNew ? null : el('button', { className: 'btn ghost ct-copy', type: 'button', text: '복사', title: '같은 내용으로 새 일정 만들기 (날짜만 고르기)', onclick: () => { P.close(); itemModal({ title: x.title, channel: x.channel, owner: x.owner, link: x.link, memo: x.memo, starts_on: x.starts_on, ends_on: x.ends_on }, true); } });
    const remove = async (ids, msg) => {
      for (const part of chunk(ids)) { const { error } = await sb.from('content_items').delete().in('id', part); if (error) { toast('삭제 실패: ' + error.message); return; } }
      P.close(); toast(msg); draw();
    };
    const del = isNew ? null : el('button', { className: 'btn ghost', type: 'button', text: '삭제', onclick: async () => {
      let later = [], gid = null;
      try {
        const g = Object.entries(await loadRep()).find(([, v]) => Array.isArray(v) && v.includes(x.id));
        if (g) {
          if ((await loadOpen()).v[g[0]]) gid = g[0];
          for (const part of chunk(g[1])) { const { data, error } = await sb.from('content_items').select('id,starts_on').in('id', part); if (error) throw error; later.push(...(data || []).filter((r) => r.id !== x.id && r.starts_on >= x.starts_on).map((r) => r.id)); }
        }
      } catch { toast('반복 일정을 확인하지 못했습니다. 다시 눌러 주세요'); return; }
      if (!later.length && !gid) { if (confirm(`${x.title} 삭제할까요?`)) await remove([x.id], '삭제됨'); return; }
      const D = popup('반복 일정 삭제', [el('div', { text: `${x.title} · ${md(x.starts_on)}` }), el('div', { className: 'ct-rep-n', text: '이 날짜보다 앞선 일정은 그대로 남습니다.' + (gid ? ' [이후 반복 모두]를 누르면 종료일 없는 반복도 멈춥니다.' : '') })], [
        el('button', { className: 'btn ghost ct-del-1', type: 'button', text: '이 일정만', onclick: async () => { D.close(); await remove([x.id], '삭제됨'); } }), el('span', { className: 'sp' }),
        el('button', { className: 'btn primary ct-del-all', type: 'button', text: `이후 반복 모두 (${later.length + 1}개)`, onclick: async () => { D.close(); if (gid && !(await editOpen((c) => { delete c[gid]; }))) { toast('반복을 멈추지 못했습니다. 다시 시도해 주세요'); return; } await remove([x.id, ...later], `반복 ${later.length + 1}개 삭제됨`); } })]);
      D.layer.firstChild.classList.add('ct-pm');
    } });
    const P = popup(copy ? '콘텐츠 복사 — 날짜를 고르세요' : isNew ? '콘텐츠 추가' : '콘텐츠 수정', [
      L('제목', F.title),
      el('div', {}, [el('span', { className: 'lbl', text: '채널' }), chips(CH.map(([k]) => k), () => ch, (v) => { ch = ch === v ? '' : v; }, CH_C)]),
      el('div', {}, [el('span', { className: 'lbl', text: '진행 상태' }), el('div', { className: 'ct-st-row' }, [chips(CST, () => st, (v) => { st = v; }), okBox].filter(Boolean))]),
      el('div', { className: 'ct-form' }, [L('시작', F.s), L('끝', F.e), L('담당', F.owner)]),
      el('div', {}, [el('span', { className: 'lbl', text: '반복' }), repBox]),
      L('링크', F.link), L('메모', F.memo), err,
    ].filter(Boolean), [del, dup, el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: isNew ? '등록' : '저장', onclick: save })].filter(Boolean));
    P.layer.firstChild.classList.add('ct-pm');
    if (copy) F.s.focus(); else F.title.focus();
    F.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  }

  return { contentView };
};
