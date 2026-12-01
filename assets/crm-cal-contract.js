// ── 캘린더 계약 탭 (재계약 달력 · 그룹) — crm-calendar.js에서 분리 (2026-12-01, 동작 그대로) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).contract = function (C) {
  const { DOW, S, addRenew, dayDiff, draw, dropZone, endDrag, execAlerts, flash, gridDays, isMine, loadMarks, markCell, md, monthBar, monthOf, popup, startDrag } = C;
  // 계약 그룹: 진행 중 · 재계약 지남 · 홀딩 · 종료(계약종료·환불·양도) · 정보 없음(재계약일·결제일 비어 있음)
  const CGROUPS = [['all', '전체', 'var(--accent)'], ['run', '진행 중', '#16A34A'], ['past', '재계약 지남', '#E11D48'], ['hold', '홀딩', '#D97706'], ['end', '종료', '#71717A'], ['none', '정보 없음', '#7C3AED']];
  const groupOf = (c, today) => {
    const g = ['all'];
    if (c.run_status === '진행 중') g.push(c.next_renew_due && c.next_renew_due < today ? 'past' : 'run');
    else if (c.run_status === '홀딩') g.push('hold');
    else g.push('end');
    if (!c.next_renew_due || !c.last_paid_at) g.push('none');
    return g;
  };
  async function contractView() {
    const days = gridDays(); const today = todayKst();
    if (!S.cc || Date.now() - S.cc.at > 60000) S.cc = { at: Date.now(), p: Promise.all([execAlerts(), sb.from('companies').select('id,name,run_status,service_type,next_renew_due,last_paid_at,total_paid_won,sales_owner,manager_owner,sales_owner_name,manager_owner_name').eq('stage', '결제').limit(3000)]) };
    const [[A, all], marks] = await Promise.all([S.cc.p.catch((e) => { S.cc = null; throw e; }), loadMarks('contract', days[0], days[41])]);
    const f = (l) => S.mine ? l.filter((x) => isMine(x.co || x)) : l;
    const cos = f(all.data || []);
    const groups = Object.fromEntries(CGROUPS.map(([k]) => [k, []])); cos.forEach((c) => groupOf(c, today).forEach((g) => groups[g].push(c)));
    if (!S.cgroup) S.cgroup = 'all';
    const cur = groups[S.cgroup];
    const seg = el('div', { className: 'cal-seg cg-seg' }, CGROUPS.map(([k, t, c]) => { const b = el('button', { type: 'button', className: S.cgroup === k ? 'on' : '', onclick: () => { S.cgroup = k; draw(); } }, [el('i'), t, el('span', { className: 'n', text: groups[k].length })]); b.style.setProperty('--c', c); return b; }));
    const byDay = {}; cur.filter((c) => c.next_renew_due && c.next_renew_due >= days[0] && c.next_renew_due <= days[41]).forEach((c) => { (byDay[c.next_renew_due] = byDay[c.next_renew_due] || []).push(c); });
    // 칩: 진행 중은 D-day 색, 홀딩·종료(계약종료·환불·양도)는 상태로 표시 (전체 탭에서 한눈에)
    const chip = (c) => { const dd = dayDiff(c.next_renew_due, today); const st = c.run_status === '진행 중' ? null : c.run_status;
      const tag = st ? (st === '홀딩' ? '홀딩' : st === '환불' ? '환불' : '종료') : dd < 0 ? '지남' : 'D-' + dd;
      const cls = st ? (st === '홀딩' ? ' hold' : ' end') : dd <= 7 ? ' hot' : dd > 30 ? ' cold' : '';
      const b = el('button', { type: 'button', draggable: true, className: 'chip-ev rn-chip' + cls, title: `${c.name} · ${st || '진행 중'} · 재계약 ${c.next_renew_due} (${dd < 0 ? -dd + '일 지남' : 'D-' + dd}) — 누르면 업체 열기 · 끌어서 다른 날짜로 옮기기`, onclick: (e) => { e.stopPropagation(); openCompanyFromToday(c.id); } }, [el('span', { className: 's', text: tag }), el('span', { className: 'n', text: c.name })]);
      b.addEventListener('dragstart', (x) => { x.stopPropagation(); startDrag(x, { kind: 'renew', c, label: c.name }, b.closest('.pm-layer')); });
      b.addEventListener('dragend', () => endDrag(b.closest('.pm-layer')));
      return b; };
    // 재계약일 옮기기 (끌어다 놓기)
    const dropRenew = async (c, d) => {
      if (d === c.next_renew_due) return;
      if (!confirm(`${c.name} 재계약일\n${c.next_renew_due} → ${d}\n\n바꿀까요?`)) return;
      const { error } = await sb.from('companies').update({ next_renew_due: d }).eq('id', c.id);
      if (error) { toast('저장 실패: ' + error.message); return; }
      document.querySelector('.pm-layer')?.remove();
      toast(`${c.name} 재계약일 → ${md(d)}`); S.cc = null; await draw(); flash([d]);
    };
    const pri = (c) => ({ '진행 중': 0, 홀딩: 1 })[c.run_status] ?? 2;
    const cells = days.map((d) => { const list = (byDay[d] || []).sort((a, b) => pri(a) - pri(b) || a.name.localeCompare(b.name));
      const cell = el('div', { className: 'cal-day' + (monthOf(d) !== S.month ? ' out' : '') + (d === today ? ' today' : '') }, [el('div', { className: 'dn' }, el('b', { text: String(+d.slice(8)) })), ...list.slice(0, 4).map(chip), list.length > 4 ? el('button', { type: 'button', className: 'cal-more', text: `+${list.length - 4}곳 더`, onclick: (e) => { e.stopPropagation(); popup(`${+d.slice(5, 7)}월 ${+d.slice(8)}일 재계약 ${list.length}곳`, list.map(chip)); } }) : null].filter(Boolean));
      markCell(cell, { cal: 'contract', cat: S.cgroup, day: d, color: (CGROUPS.find(([k]) => k === S.cgroup) || CGROUPS[0])[2], marks, add: (v) => addRenew(v, d, all.data || []) });
      dropZone(cell, d, (g) => g.kind === 'renew' && dropRenew(g.c, d));
      return cell; });
    const grid = el('div', { className: 'cal-grid' }, [...DOW.map((w) => el('div', { className: 'cal-dow', text: w })), ...cells]);
    // 그룹 목록 (정렬 · 빠진 정보 표시)
    const SORT = { renew: ['재계약일순', (a, b) => String(a.next_renew_due || '9999').localeCompare(String(b.next_renew_due || '9999'))], paid: ['최근 결제순', (a, b) => String(b.last_paid_at || '').localeCompare(String(a.last_paid_at || ''))], name: ['이름순', (a, b) => a.name.localeCompare(b.name)] };
    if (!S.csort) S.csort = 'renew';
    const sortSel = el('select', { className: 'fi', onchange: (e) => { S.csort = e.target.value; draw(); } }, Object.entries(SORT).map(([k, [t]]) => el('option', { value: k, text: t, selected: S.csort === k })));
    const miss = (c) => [!c.next_renew_due && '재계약일 없음', !c.last_paid_at && '결제일 없음', !(c.manager_owner_name || c.sales_owner_name) && '담당 없음'].filter(Boolean);
    const rows = cur.slice().sort(SORT[S.csort][1]);
    const RUNC = { '진행 중': '#16A34A', 홀딩: '#D97706', 계약종료: '#A1A1AA', 환불: '#DC2626', 양도: '#71717A' };
    const tbl = el('div', { className: 'card' }, [
      el('div', { className: 'cs-h' }, [el('h3', { text: `${CGROUPS.find(([k]) => k === S.cgroup)[1]} ${rows.length}곳` }), sortSel]),
      rows.length ? el('div', { className: 'tbl-wrap cg-wrap' }, el('table', { className: 'tbl cg-tbl' }, [
        el('thead', {}, el('tr', {}, ['업체', '상태', '구분', '담당', '최근 결제', '재계약', '확인할 것', ''].map((h) => el('th', { text: h })))),
        el('tbody', {}, rows.slice(0, 300).map((c) => { const dd = c.next_renew_due ? dayDiff(c.next_renew_due, today) : null; const m = miss(c); const st = el('span', { className: 'pill', text: c.run_status || '—' }); st.style.setProperty('--c', RUNC[c.run_status] || '#71717A');
          return el('tr', { className: 'click', onclick: () => openCompanyFromToday(c.id) }, [el('td', {}, el('b', { text: c.name })), el('td', {}, st), el('td', { className: 'sub', text: c.service_type || '—' }), el('td', { className: 'sub', text: c.manager_owner_name || c.sales_owner_name || '미배정' }),
            el('td', { className: 'sub', text: c.last_paid_at || '—' }), el('td', { className: dd != null && dd < 0 ? 'err' : 'sub', text: c.next_renew_due ? `${c.next_renew_due}${dd < 0 ? ` (${-dd}일 지남)` : dd <= 30 ? ` (D-${dd})` : ''}` : '—' }),
            el('td', {}, m.length ? el('span', { className: 'cg-miss', text: m.join(' · ') }) : el('span', { className: 'sub', text: '—' })), el('td', {}, el('button', { className: 'btn sm ghost', type: 'button', text: '열기' }))]); })),
      ])) : el('div', { className: 'cs-empty cs-char' }, [el('img', { src: '/assets/brand/muyi-char-idea.webp', alt: '' }), '이 그룹에 해당하는 업체가 없습니다.']),
    ]);
    const soon = cos.filter((c) => c.run_status === '진행 중' && c.next_renew_due && dayDiff(c.next_renew_due, today) <= 30 && dayDiff(c.next_renew_due, today) >= -30).sort((a, b) => a.next_renew_due.localeCompare(b.next_renew_due));
    // 옆 카드: 업체당 한 줄(항목 묶음), 줄 전체 클릭 → 업체, 5줄 넘으면 [더 보기]
    const sec = (key, title, items, emptyT) => {
      const open = S.secOpen?.[key]; const n = items.length;
      const more = n > 5 ? el('button', { className: 'cs-more', type: 'button', text: open ? '접기' : `${n - 5}곳 더 보기`, onclick: () => { S.secOpen = { ...S.secOpen, [key]: !open }; paintSide(); } }) : null;
      return el('div', { className: 'card cs-card' }, [el('div', { className: 'cs-h' }, [el('h3', { text: title }), el('span', { className: 'n', text: n })]),
        ...(n ? [el('div', { className: 'cs-list' + (open ? ' open' : '') }, (open ? items : items.slice(0, 5)).map(([c, sub, cls]) => el('button', { type: 'button', className: 'cs-line', onclick: () => openCompanyFromToday(c.id) }, [el('b', { text: c.name }), el('small', { className: cls || '', text: sub }), el('span', { className: 'go', text: '›' })]))), more] : [el('div', { className: 'cs-empty', text: emptyT })]).filter(Boolean)]);
    };
    const byCo = (list, fmt) => { const m = new Map(); list.forEach((x) => { const k = x.co.id; if (!m.has(k)) m.set(k, { co: x.co, xs: [] }); m.get(k).xs.push(x); }); return [...m.values()].map(({ co, xs }) => [co, fmt(xs)]); };
    const low = f(A.low), empty = f(A.empty), stale = f(A.stale);
    const side = el('div', { className: 'cal-side' });
    const paintSide = () => side.replaceChildren(
      sec('soon', '재계약 임박 (±30일)', soon.map((c) => { const dd = dayDiff(c.next_renew_due, today); return [c, `${md(c.next_renew_due)} · ${dd < 0 ? -dd + '일 지남' : 'D-' + dd} · ${c.manager_owner_name || c.sales_owner_name || '미배정'}`, dd <= 7 ? 'late' : '']; }), '30일 안에 재계약할 업체가 없습니다.'),
      sec('low', '실행 소진 임박 (남은 20% 이하)', byCo(low, (xs) => xs.map((x) => `${x.d.item} ${Number(x.left).toLocaleString()}/${Number(x.d.planned).toLocaleString()} 남음`).join(' · ')), '없습니다.'),
      sec('empty', '실행 소진 완료 → 재계약 제안', byCo(empty, (xs) => `${xs.map((x) => x.d.item).join(' · ')} 완료`).map((r) => [...r, 'late']), '없습니다.'),
      sec('stale', '실행 수량 입력 필요 (14일)', stale.map((x) => [x.co, `마지막 수정 ${kstDay(x.t)}`]), '모든 업체 수량이 최신입니다.'),
    );
    paintSide();
    return [el('div', { className: 'cal-tools' }, [seg]), el('div', { className: 'cal-wrap' }, [el('div', { className: 'stack' }, [el('div', { className: 'card cal-card' }, [monthBar(), grid]), tbl]), side])];
  }

  return { contractView };
};
