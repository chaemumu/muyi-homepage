// ── 캘린더 콘텐츠 탭 (무이 자체 마케팅 제작 일정) — crm-calendar.js에서 분리 (2026-12-01, 동작 그대로) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).content = function (C) {
  const { CH, CST, DOW, S, addDays, dayDiff, draw, gridDays, loadMarks, markCell, md, monthBar, monthOf, popup, toggle } = C;
  // ── 무이 콘텐츠 (자체 마케팅 제작 일정): 구글 캘린더처럼 날짜를 끌어 등록 · 막대를 끌어 옮기기 · 눌러서 수정 ──
  const CH_C = Object.fromEntries(CH);
  const barColor = (x) => CH_C[x.channel] || '#71717A'; // 막대 = 채널 색 (채널 없음 = 회색)
  async function contentView() {
    const days = gridDays(), today = todayKst();
    const [{ data, error }, marks] = await Promise.all([sb.from('content_items').select('*').lte('starts_on', days[41]).gte('ends_on', days[0]).order('starts_on').limit(1000), loadMarks('content', days[0], days[41])]);
    if (error) throw error;
    const items = (S.mine ? (data || []).filter((x) => x.owner === me) : data || []).filter((x) => !S.cch || x.channel === S.cch);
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
        const c = el('div', { className: 'ct-day' + (monthOf(d) !== S.month ? ' out' : '') + (d === today ? ' today' : '') }, [el('div', { className: 'dn' }, el('b', { text: String(+d.slice(8)) })), more ? el('button', { type: 'button', className: 'cal-more', text: `+${more}개`, onclick: (e) => { e.stopPropagation(); dayList(d); } }) : null].filter(Boolean));
        c.style.gridColumn = `${i + 1}`; c.dataset.d = d;
        markCell(c, { cal: 'content', cat: S.cch || '전체', day: d, color: CH_C[S.cch] || 'var(--accent)', marks, onDbl: () => itemModal({ starts_on: d, ends_on: d, channel: S.cch || '' }) });
        c.addEventListener('pointerdown', (e) => { if (e.button !== 0 || e.target.closest('.ct-bar, .cal-more, .mk-note, .mk-in')) return; e.preventDefault(); sel = { a: d, b: d }; grid.classList.add('dragging'); paintSel(); });
        c.addEventListener('pointerenter', () => { if (sel) { sel.b = d; paintSel(); } if (mv) { mv.to = d; paintMove(); } });
        row.append(c);
      });
      segs.filter((g) => g.l < MAXL).forEach((g) => {
        const x = g.x, done = x.status === '업로드 완료';
        const bar = el('button', { type: 'button', className: 'ct-bar' + (done ? ' done' : '') + (x.starts_on < wd[0] ? ' cont-l' : '') + (x.ends_on > wd[6] ? ' cont-r' : ''), title: `${x.title} · ${x.channel || '채널 없음'} · ${x.status}\n${x.starts_on}${x.ends_on !== x.starts_on ? ' ~ ' + x.ends_on : ''}${x.owner_name ? ' · ' + x.owner_name : ''}\n끌어서 옮기기 · 눌러서 수정` },
          [el('span', { className: 'st', text: done ? '✓' : x.status === '기획' ? '' : x.status }), el('span', { className: 'tt', text: x.title })]);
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
    const grid = el('div', { className: 'ct-grid' }, [el('div', { className: 'ct-dows' }, DOW.map((w) => el('div', { className: 'cal-dow', text: w }))), ...weeks]);
    function dayList(d) {
      const list = items.filter((x) => x.starts_on <= d && x.ends_on >= d);
      const P = popup(`${md(d)} 콘텐츠 ${list.length}개`, list.map((x) => { const b = el('button', { type: 'button', className: 'ct-bar list', onclick: () => { P.close(); itemModal(x); } }, [el('span', { className: 'st', text: x.status }), el('span', { className: 'tt', text: x.title })]); b.style.setProperty('--c', barColor(x)); return b; }));
    }
    // 오른쪽: 이번 달 상태별
    const mine = inMonth.filter((x) => !S.cch || x.channel === S.cch);
    const side = el('div', { className: 'cal-side' }, [
      el('div', { className: 'card cs-card' }, [el('div', { className: 'cs-h' }, [el('h3', { text: `${+S.month.slice(5)}월 콘텐츠` }), el('span', { className: 'n', text: mine.length })]),
        el('div', { className: 'ct-stat' }, CST.map((st) => el('div', {}, [el('b', { text: mine.filter((x) => x.status === st).length }), el('small', { text: st })]))),
        el('div', { className: 'cs-list' }, mine.filter((x) => x.status !== '업로드 완료').sort((a, b) => a.ends_on.localeCompare(b.ends_on)).slice(0, 12).map((x) => el('button', { type: 'button', className: 'cs-line', onclick: () => itemModal(x) }, [el('b', { text: x.title }), el('small', { className: x.ends_on < today ? 'late' : '', text: `${x.channel || '—'} · ${x.status} · ${x.ends_on < today ? '마감 지남 ' : ''}~${md(x.ends_on)}` }), el('span', { className: 'go', text: '›' })])))]),
      el('button', { className: 'btn primary', type: 'button', text: '+ 콘텐츠 추가', onclick: () => itemModal({ starts_on: today, ends_on: today }) }),
    ]);
    return [el('div', { className: 'cal-tools' }, [chSeg, el('span', { className: 'sp' }), el('span', { className: 'ct-hint', text: '빈 곳 두 번 = 등록 · 여러 날 끌어서 기간 등록 · 막대 끌어서 옮기기 · 한 번 = 완료 표시' })]), el('div', { className: 'cal-wrap' }, [el('div', { className: 'card cal-card' }, [monthBar(), grid]), side])];
  }
  // 콘텐츠 등록·수정 창
  function itemModal(x) {
    const isNew = !x.id;
    const f = (tag, props, kids) => el(tag, { className: 'fi', ...props }, kids || []);
    const F = { title: f('input', { value: x.title || '', placeholder: '예: 체험단 브이로그 2편 · 릴스 3개' }), s: f('input', { type: 'date', value: x.starts_on }), e: f('input', { type: 'date', value: x.ends_on || x.starts_on }),
      owner: f('select', {}, [el('option', { value: '', text: '담당 없음' }), ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === (isNew ? me : x.owner) }))]),
      link: f('input', { value: x.link || '', placeholder: '기획안·드라이브·업로드 링크' }), memo: f('textarea', { rows: 3, value: x.memo || '', placeholder: '메모 (컨셉·촬영 장소·필요한 것)' }) };
    let ch = x.channel || '', st = x.status || '기획';
    const chips = (list, get, set, colors) => { const box = el('div', { className: 'fs-btns' }); const paint = () => box.replaceChildren(...list.map((v) => { const b = el('button', { type: 'button', className: 'chip' + (get() === v ? ' on' : ''), text: v, onclick: () => { set(v); paint(); } }); if (colors) b.style.setProperty('--c', colors[v]); return b; })); paint(); return box; };
    F.s.oninput = () => { if (!F.e.value || F.e.value < F.s.value) F.e.value = F.s.value; };
    const L = (t, c) => el('label', {}, [el('span', { className: 'lbl', text: t }), c]);
    const err = el('div', { className: 'err' });
    const save = async () => {
      const title = F.title.value.trim(); if (!title) { err.textContent = '제목을 입력하세요'; return; }
      if (!F.s.value) { err.textContent = '시작일을 고르세요'; return; }
      const row = { title, channel: ch || null, status: st, starts_on: F.s.value, ends_on: F.e.value && F.e.value >= F.s.value ? F.e.value : F.s.value, owner: F.owner.value || null, owner_name: F.owner.value ? admins[F.owner.value] : null, link: F.link.value.trim() || null, memo: F.memo.value.trim() || null };
      const q = isNew ? sb.from('content_items').insert(row) : sb.from('content_items').update(row).eq('id', x.id);
      const { error } = await q; if (error) { err.textContent = '저장 실패: ' + error.message; return; }
      P.close(); toast(isNew ? `${title} 등록` : '저장됨'); draw();
    };
    const del = isNew ? null : el('button', { className: 'btn ghost', type: 'button', text: '삭제', onclick: async () => { if (!confirm(`${x.title} 삭제할까요?`)) return; const { error } = await sb.from('content_items').delete().eq('id', x.id); if (error) { toast('삭제 실패: ' + error.message); return; } P.close(); toast('삭제됨'); draw(); } });
    const P = popup(isNew ? '콘텐츠 추가' : '콘텐츠 수정', [
      L('제목', F.title),
      el('div', {}, [el('span', { className: 'lbl', text: '채널' }), chips(CH.map(([k]) => k), () => ch, (v) => { ch = ch === v ? '' : v; }, CH_C)]),
      el('div', {}, [el('span', { className: 'lbl', text: '진행 상태' }), chips(CST, () => st, (v) => { st = v; })]),
      el('div', { className: 'ct-form' }, [L('시작', F.s), L('끝', F.e), L('담당', F.owner)]),
      L('링크', F.link), L('메모', F.memo), err,
    ], [del, el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: isNew ? '등록' : '저장', onclick: save })].filter(Boolean));
    P.layer.firstChild.classList.add('ct-pm');
    F.title.focus();
    F.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  }

  return { contentView };
};
