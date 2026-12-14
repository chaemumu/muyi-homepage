// ── 캘린더 사이드 탭 (2026-12-10~): 진행 중 계약 업체마다 한 줄 — 영수증 · 기자단 · SEO · SA · 인스타 진행 상황(보유·요청·완료·잔여) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
// 저장: crm_settings 'side:<업체id>' = { 영수증: '요청', SEO: '완료', … } (DB 칸 추가 없이) · 고를 때마다 그 업체 행만 다시 읽어 합친 뒤 저장
// 수량(2026-12-10~): 드롭다운 왼쪽 '한 수량/계약 수량' = deliverables(최근 계약 줄, 계약 업체 팝업 '계약·실행 > 실행 항목'과 같은 데이터)
//   더블클릭 → 직접 고침 → deliverables 저장 + work_logs(팝업 '작업 기록')에 '수량 수정' 한 줄(실행일·항목, 완료 예정일 done_on은 비워 둠)
// admin.html의 sb·el·me·admins·toast·todayKst·openCompanyPanel 사용
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).side = function (C) {
  const { draw } = C;
  const ITEMS = ['영수증', '기자단', 'SEO', 'SA', '인스타']; // 계약 진행 항목 6개 중 체험단 제외, 이 순서
  const ST = ['보유', '요청', '완료', '잔여'];
  const ST_C = { 보유: '#71717A', 요청: '#D97706', 완료: '#16A34A', 잔여: '#2563EB' };
  const KEY = (id) => 'side:' + id;
  // 실행 항목 이름(계약 등록 때 'pkg') ↔ 사이드 칸
  const DL = { 영수증: ['영수증 리뷰', /영수증/], 기자단: ['기자단', /기자단/], SEO: ['SEO', /seo/i], SA: ['플레이스 SA', /(^|\s)SA\b/i], 인스타: ['인스타 타겟', /인스타/] };
  const num = (v) => Number(v) || 0;
  if (!document.getElementById('cal-side-css')) document.head.append(el('style', { id: 'cal-side-css', textContent: `
.sd-card{overflow-x:auto}
.sd-row{display:grid;grid-template-columns:minmax(120px,1.2fr) repeat(5,minmax(132px,1fr));align-items:center;gap:8px;padding:9px 14px;border-bottom:1px solid var(--line-2);min-width:820px}
.sd-head>span:not(:first-child){text-align:center}
.sd-cell{display:flex;align-items:center;justify-content:center;gap:6px}
.sd-q{min-width:44px;text-align:right;font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--t2);cursor:text;padding:3px 4px;border-radius:6px;user-select:none}
.sd-q:hover{background:var(--surface-2)}
.sd-q.none{color:var(--t4);font-weight:500}
.sd-q.full{color:#16A34A}
.sd-qe{display:flex;align-items:center;gap:2px;font-size:12px}
.sd-qe input{width:38px;height:28px;border:1px solid var(--accent);border-radius:6px;text-align:center;font:inherit;font-weight:700;padding:0}
.sd-row:last-child{border-bottom:0}
.sd-head{font-size:12px;font-weight:700;color:var(--t3);padding-top:10px;padding-bottom:10px;background:var(--surface-2)}
.sd-co{display:flex;flex-direction:column;align-items:flex-start;min-width:0;border:0;background:none;padding:0;text-align:left;cursor:pointer;font:inherit;color:inherit}
.sd-co b{font-size:13.5px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-co small{font-size:12px;color:var(--t3)}
.sd-co:hover b{color:var(--accent)}
.sd-pill{position:relative;display:inline-flex;align-items:center;--c:var(--t4)}
.sd-pill::before{content:'';position:absolute;left:9px;width:6px;height:6px;border-radius:50%;background:var(--c);pointer-events:none}
.sd-pill::after{content:'';position:absolute;right:9px;width:5px;height:5px;border-right:1.5px solid var(--c);border-bottom:1.5px solid var(--c);transform:translateY(-2px) rotate(45deg);pointer-events:none}
.sd-sel{width:80px;height:26px;border:1px solid var(--line);border-radius:999px;padding:0 20px 0 20px;font:inherit;font-size:12.5px;font-weight:700;background:var(--surface);color:var(--t4);cursor:pointer;appearance:none;-webkit-appearance:none}
.sd-sel.on{color:var(--c);border-color:color-mix(in srgb,var(--c) 40%,transparent);background:color-mix(in srgb,var(--c) 10%,var(--surface))}
.sd-sel option{color:var(--t1);background:var(--surface)}
.sd-sum{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12.5px;color:var(--t2);margin-bottom:10px}
.sd-sum i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:5px}
` }));

  async function sideView() {
    const [{ data: cos, error }, { data: st }] = await Promise.all([
      sb.from('companies').select('id,name,archived,manager_owner_name,sales_owner_name').eq('stage', '결제').eq('run_status', '진행 중').order('name').limit(1000),
      sb.from('crm_settings').select('key,value').like('key', 'side:%').limit(1000),
    ]);
    if (error) throw error;
    const ids = (cos || []).map((c) => c.id), chunk = []; for (let i = 0; i < ids.length; i += 150) chunk.push(ids.slice(i, i + 150));
    const [cts, dls] = await Promise.all([
      Promise.all(chunk.map((x) => sb.from('contracts').select('id,company_id,paid_at').in('company_id', x).limit(1000))),
      Promise.all(chunk.map((x) => sb.from('deliverables').select('id,company_id,contract_id,item,planned,done').in('company_id', x).limit(1000))),
    ]);
    // 실행 항목 = 최근 계약 줄(재계약 때 예전 잔량은 새 줄에 합쳐짐) · 계약 없이 넣은 줄도 포함 — 실행 소진(execAlerts)과 같은 기준
    const latest = {}; cts.flatMap((r) => r.data || []).forEach((x) => { const l = latest[x.company_id]; if (!l || String(x.paid_at || '') > String(l.paid_at || '')) latest[x.company_id] = x; });
    const dlRows = dls.flatMap((r) => r.data || []).filter((d) => !latest[d.company_id] || !d.contract_id || d.contract_id === latest[d.company_id].id);
    const rowsOf = (id, k) => dlRows.filter((d) => d.company_id === id && d.item !== '체험단' && DL[k][1].test(d.item || ''));
    const cur = new Map((st || []).filter((r) => String(r.key).startsWith('side:')).map((r) => [r.key.slice(5), r.value && typeof r.value === 'object' ? r.value : {}]));
    const list = (cos || []).filter((c) => !c.archived);
    const sumBox = el('div', { className: 'sd-sum' });
    const paintSum = () => sumBox.replaceChildren(el('span', { text: `진행 중 계약 업체 ${list.length}곳` }), ...ST.map((s) => {
      const n = list.reduce((a, c) => a + ITEMS.filter((k) => (cur.get(c.id) || {})[k] === s).length, 0);
      const x = el('span', {}, [el('i'), `${s} ${n}`]); x.style.setProperty('--c', ST_C[s]); return x;
    }));
    paintSum();
    const sel = (c, k) => {
      const v = (cur.get(c.id) || {})[k] || '';
      const s = el('select', { className: 'sd-sel', title: `${c.name} · ${k}` }, [el('option', { value: '', text: '—' }), ...ST.map((x) => el('option', { value: x, text: x, selected: x === v }))]);
      const wrap = el('span', { className: 'sd-pill' }, s);
      const tint = () => { s.classList.toggle('on', !!s.value); wrap.style.setProperty('--c', ST_C[s.value] || 'var(--t4)'); };
      tint();
      s.onchange = async () => {
        const nv = s.value, prev = (cur.get(c.id) || {})[k] || ''; tint(); s.disabled = true;
        // 다른 사람이 같은 업체의 다른 항목을 바꿨을 수 있어 저장 직전에 다시 읽어 합침
        const { data: row } = await sb.from('crm_settings').select('value').eq('key', KEY(c.id)).maybeSingle();
        const val = { ...(row?.value && typeof row.value === 'object' ? row.value : {}) };
        if (nv) val[k] = nv; else delete val[k];
        const { error: e } = await sb.from('crm_settings').upsert({ key: KEY(c.id), value: val, updated_at: new Date().toISOString(), updated_by: me });
        s.disabled = false;
        if (e) { toast('저장 실패: ' + e.message); s.value = prev; tint(); return; }
        cur.set(c.id, val); paintSum();
      };
      return wrap;
    };
    // 수량: 한 수량/계약 수량 · 더블클릭으로 고침
    const qtyEl = (c, k) => {
      const q = el('span', { className: 'sd-q', title: '한 수량 / 계약 수량 · 더블클릭해서 고치기' });
      const paint = () => { const rs = rowsOf(c.id, k), dn = rs.reduce((a, d) => a + num(d.done), 0), pl = rs.reduce((a, d) => a + num(d.planned), 0);
        q.textContent = rs.length ? `${dn}/${pl}` : '0/0'; q.classList.toggle('none', !rs.length || !pl); q.classList.toggle('full', pl > 0 && dn >= pl); return { rs, dn, pl }; };
      paint();
      q.ondblclick = () => {
        const { dn, pl } = paint();
        const a = el('input', { type: 'number', min: 0, value: dn, title: '한 수량' }), b = el('input', { type: 'number', min: 0, value: pl, title: '계약 수량' });
        const box = el('span', { className: 'sd-qe' }, [a, '/', b]);
        let done = false;
        const close = () => { if (box.isConnected) box.replaceWith(q); };
        const save = async () => {
          if (done) return; done = true;
          const nd = Math.max(0, Math.floor(num(a.value))), np = Math.max(0, Math.floor(num(b.value)));
          if (nd === dn && np === pl) { close(); return; }
          a.disabled = b.disabled = true;
          try { await saveQty(c, k, nd, np, dn, pl); toast(`${c.name} ${k} ${nd}/${np} 저장`); } catch (e) { toast('저장 실패: ' + e.message); }
          close(); paint();
        };
        const key = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { done = true; close(); } };
        a.onkeydown = key; b.onkeydown = key;
        box.addEventListener('focusout', () => setTimeout(() => { if (!box.contains(document.activeElement)) save(); }, 0));
        q.replaceWith(box); a.focus(); a.select();
      };
      return q;
    };
    async function saveQty(c, k, nd, np, od, op) {
      const rs = rowsOf(c.id, k);
      if (rs.length) { // 같은 항목 줄이 여럿이면 첫 줄에서 차이를 맞춤
        const f = rs[0], oD = rs.slice(1).reduce((a, d) => a + num(d.done), 0), oP = rs.slice(1).reduce((a, d) => a + num(d.planned), 0);
        const patch = { done: Math.max(0, nd - oD), planned: Math.max(0, np - oP) };
        const { error } = await sb.from('deliverables').update(patch).eq('id', f.id); if (error) throw error;
        Object.assign(f, patch);
      } else {
        const row = { company_id: c.id, contract_id: latest[c.id]?.id || null, item: DL[k][0], planned: np, done: nd };
        const { data, error } = await sb.from('deliverables').insert(row).select().single(); if (error) throw error;
        dlRows.push(data || row);
      }
      const t = todayKst();
      const { error: e2 } = await sb.from('work_logs').insert({ company_id: c.id, item: rs[0]?.item || DL[k][0], title: `${k} 수량 수정 ${od}/${op} → ${nd}/${np}`, qty: `${nd}/${np}`, status: '수량 수정', scheduled_on: t, pm_name: admins[me] || null });
      if (e2) toast('수량은 저장됨 · 작업 기록 남기기 실패: ' + e2.message);
    }
    const head = el('div', { className: 'sd-row sd-head' }, [el('span', { text: '업체' }), ...ITEMS.map((k) => el('span', { text: k }))]);
    const rows = list.map((c) => el('div', { className: 'sd-row' }, [
      el('button', { className: 'sd-co', type: 'button', title: '업체 상세', onclick: () => openCompanyPanel(c.id, () => draw({ quiet: true })) },
        [el('b', { text: c.name }), el('small', { text: c.manager_owner_name ? '관리 ' + c.manager_owner_name : c.sales_owner_name ? '영업 ' + c.sales_owner_name : '미배정' })]),
      ...ITEMS.map((k) => el('div', { className: 'sd-cell' }, [qtyEl(c, k), sel(c, k)])),
    ]));
    return [sumBox, el('div', { className: 'card sd-card' }, rows.length ? [head, ...rows] : el('div', { className: 'empty', text: '진행 중인 계약 업체가 없습니다' }))];
  }
  return { sideView };
};
