// ── 누락 데이터 점검: 비어 있는 업체 정보(결제일·담당자·연락처·주소·구분)만 모아 표에서 바로 입력 ──
// window.CRM_CHECK.mount(container). admin.html의 sb·el·toast·admins·me·fmtPhone 사용
// 캘린더 코드·칩(camp_tasks, cal_marks)은 건드리지 않음 (companies·contracts 읽기, companies 일부 열·contracts.paid_at만 쓰기)
(function () {
  const css = `
.ck-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ck-bar .chip{height:32px;font-size:13px}
.ck-bar .chip b{color:var(--red)}
.ck-bar .chip.on b{color:inherit}
.ck-note{font-size:13px;color:var(--t2)}
.ck-wrap{overflow-x:auto}
.ck-tbl{width:100%;border-collapse:collapse;min-width:900px}
.ck-tbl th{text-align:left;font-size:12px;font-weight:600;color:var(--t3);padding:0 8px;height:36px;border-bottom:1px solid var(--line-strong);background:var(--muted);white-space:nowrap;position:sticky;top:0}
.ck-tbl td{padding:6px 8px;border-bottom:1px solid var(--line-2);vertical-align:middle}
select.ck-master{border-color:color-mix(in srgb,#7C3AED 45%,var(--line))!important;background-color:color-mix(in srgb,#7C3AED 6%,var(--surface))}
select.ck-master:disabled{opacity:1;color:var(--t2);cursor:not-allowed}
.ck-tbl .fi{height:36px;font-size:14px;min-width:0;padding:0 8px}
.ck-tbl td.miss .fi{background:#FEF2F2;border-color:#FCA5A5}
.ck-tbl td.ok .fi{background:#F0FDF4;border-color:#86EFAC}
.ck-name{font-weight:700;color:var(--t1);background:none;border:0;padding:0;cursor:pointer;text-align:left;font-size:14px}
.ck-name:hover{color:var(--brand);text-decoration:underline}
.ck-sub{font-size:12px;color:var(--t3);display:block;margin-top:2px}
.ck-miss{font-size:12px;font-weight:600;color:var(--red)}
.ck-empty{padding:40px 16px;text-align:center;color:var(--t2);font-size:15px}
@media (max-width:700px){
  .ck-wrap{overflow:visible}
  .ck-tbl{min-width:0}.ck-tbl thead{display:none}
  .ck-tbl,.ck-tbl tbody,.ck-tbl tr,.ck-tbl td{display:block;width:100%}
  .ck-tbl tr{border:1px solid var(--line);border-radius:10px;margin-bottom:10px;padding:8px 6px;background:var(--surface)}
  .ck-tbl td{border:0;padding:4px 8px}
  .ck-tbl td[data-l]::before{content:attr(data-l);display:block;font-size:12px;font-weight:600;color:var(--t3);margin-bottom:3px}
  .ck-tbl .fi{height:42px;font-size:16px}
}`;
  if (!document.getElementById('ck-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'ck-css', textContent: css }));

  const ENDED = ['계약종료', '환불', '양도'];
  const SVC = ['체험단 패키지', '광고 운영', '프로젝트'];
  const svcName = (v) => (v === '체험단 패키지' ? '체험단' : v);
  const CT = ['B2C', 'B2B', 'B2G'];
  // [키, 이름, 누락 판정(회사, 결제일 있음 집합), 적용 범위]
  const CHECKS = {
    clients: [
      ['paid', '결제일', (c, ctx) => !ctx.paid.has(c.id)],
      ['sales', '영업 담당', (c) => !c.sales_owner && !c.sales_owner_name],
      ['manager', '관리 담당', (c) => !c.manager_owner && !c.manager_owner_name],
      ['phone', '연락처', (c) => !c.phone && !c.store_phone],
      ['address', '주소', (c) => !c.address],
      ['svc', '구분', (c) => !c.service_type],
      ['ct', '고객 유형', (c) => !c.customer_type],
    ],
    leads: [
      ['sales', '영업 담당', (c) => !c.sales_owner && !c.sales_owner_name],
      ['phone', '연락처', (c) => !c.phone && !c.store_phone],
      ['address', '주소', (c) => !c.address],
      ['category', '업종', (c) => !c.category],
    ],
  };
  const COLS = 'id,name,address,phone,store_phone,category,service_type,customer_type,run_status,stage,sales_owner,sales_owner_name,manager_owner,manager_owner_name,last_paid_at,archived';
  let S = null;

  async function fetchAll(build) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await build().order('id').range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) break;
    }
    return out;
  }

  async function load() {
    const clients = S.scope === 'clients';
    const [cos, cts] = await Promise.all([
      fetchAll(() => { let q = sb.from('companies').select(COLS); q = clients ? q.eq('stage', '결제') : q.neq('stage', '결제').eq('archived', false); return q; }),
      clients ? fetchAll(() => sb.from('contracts').select('id,company_id,paid_at')) : Promise.resolve([]),
    ]);
    const paid = new Set(), nullCt = {}, anyCt = new Set();
    cts.forEach((c) => { anyCt.add(c.company_id); if (c.paid_at) paid.add(c.company_id); else (nullCt[c.company_id] = nullCt[c.company_id] || []).push(c.id); });
    S.ctx = { paid, nullCt, anyCt };
    S.rows = cos.filter((c) => !clients || !ENDED.includes(c.run_status)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }

  const missOf = (c) => CHECKS[S.scope].filter(([, , f]) => f(c, S.ctx)).map(([k]) => k);

  async function save(c, patch, label) {
    const { error } = await sb.from('companies').update(patch).eq('id', c.id);
    if (error) { toast('저장 실패: ' + error.message); return false; }
    Object.assign(c, patch);
    await sb.from('company_events').insert({ company_id: c.id, actor: me, kind: 'system', body: '누락 점검: ' + label });
    toast('저장됨 — ' + label); return true;
  }

  function mark(td, ok) { td.classList.toggle('miss', !ok); td.classList.toggle('ok', ok); }

  function textCell(c, key, label, { tel, addr } = {}) {
    const td = el('td', { dataset: {} }); td.setAttribute('data-l', label);
    const inp = el('input', { className: 'fi', value: c[key] || '', placeholder: label, type: tel ? 'tel' : 'text' });
    mark(td, !!c[key]);
    if (tel) inp.addEventListener('input', () => { inp.value = window.fmtPhone ? window.fmtPhone(inp.value) || '' : inp.value; });
    inp.addEventListener('change', async () => {
      const v = inp.value.trim() || null;
      if (v === (c[key] || null)) return;
      if (await save(c, { [key]: v }, `${label} → ${v || '비움'}`)) { mark(td, !!v); refreshCounts(); }
      else inp.value = c[key] || '';
    });
    if (addr && !c[key]) inp.placeholder = '주소 입력';
    td.append(inp); return td;
  }

  function ownerCell(c, key, nameKey, label) {
    const td = el('td'); td.setAttribute('data-l', label);
    const masterOnly = key === 'sales_owner';
    const sel = el('select', { className: masterOnly ? 'fi ck-master' : 'fi', disabled: masterOnly && !S.master, title: masterOnly && !S.master ? '영업 담당은 마스터만 지정할 수 있습니다' : '' }, [
      el('option', { value: '', text: c[nameKey] && !c[key] ? c[nameKey] : '미배정' }),
      ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === c[key] }))]);
    mark(td, !!(c[key] || c[nameKey]));
    sel.addEventListener('change', async () => {
      const v = sel.value || null;
      if (await save(c, { [key]: v, [nameKey]: v ? admins[v] : null }, `${label} → ${v ? admins[v] : '미배정'}`)) { mark(td, !!v); refreshCounts(); }
      else sel.value = c[key] || '';
    });
    td.append(sel); return td;
  }

  function svcCell(c) {
    const td = el('td'); td.setAttribute('data-l', '구분');
    const sel = el('select', { className: 'fi' }, [el('option', { value: '', text: '선택' }), ...SVC.map((v) => el('option', { value: v, text: svcName(v), selected: v === c.service_type }))]);
    mark(td, !!c.service_type);
    sel.addEventListener('change', async () => {
      if (!sel.value) { sel.value = c.service_type || ''; return; }
      if (await save(c, { service_type: sel.value }, `구분 → ${svcName(sel.value)}`)) { mark(td, true); refreshCounts(); } else sel.value = c.service_type || '';
    });
    td.append(sel); return td;
  }

  function ctCell(c) {
    const td = el('td'); td.setAttribute('data-l', '고객 유형');
    const sel = el('select', { className: 'fi' }, [el('option', { value: '', text: '선택' }), ...CT.map((v) => el('option', { value: v, text: v, selected: v === c.customer_type }))]);
    mark(td, !!c.customer_type);
    sel.addEventListener('change', async () => {
      if (!sel.value) { sel.value = c.customer_type || ''; return; }
      if (await save(c, { customer_type: sel.value }, `고객 유형 → ${sel.value}`)) { mark(td, true); refreshCounts(); } else sel.value = c.customer_type || '';
    });
    td.append(sel); return td;
  }

  function catCell(c) { return textCell(c, 'category', '업종'); }

  function paidCell(c) {
    const td = el('td'); td.setAttribute('data-l', '결제일');
    const has = S.ctx.paid.has(c.id);
    if (has) { mark(td, true); td.append(el('input', { className: 'fi', type: 'date', value: c.last_paid_at ? String(c.last_paid_at).slice(0, 10) : '', disabled: true })); return td; }
    mark(td, false);
    const ids = S.ctx.nullCt[c.id];
    if (!ids || !ids.length) { // 계약 이력 자체가 없음 → 결제 등록은 업체 상세에서
      td.append(el('button', { className: 'btn', text: '결제 등록 (상세 열기)', onclick: () => { location.hash = '#co/' + c.id; } }));
      return td;
    }
    const inp = el('input', { className: 'fi', type: 'date' });
    inp.addEventListener('change', async () => {
      if (!inp.value) return;
      const { error } = await sb.from('contracts').update({ paid_at: inp.value }).eq('id', ids[0]);
      if (error) { toast('저장 실패: ' + error.message); inp.value = ''; return; }
      S.ctx.paid.add(c.id);
      if (!c.last_paid_at) await sb.from('companies').update({ last_paid_at: inp.value }).eq('id', c.id);
      await sb.from('company_events').insert({ company_id: c.id, actor: me, kind: 'system', body: '누락 점검: 결제일 → ' + inp.value });
      toast('저장됨 — 결제일 ' + inp.value); mark(td, true); refreshCounts();
    });
    td.append(inp); return td;
  }

  function rowOf(c) {
    const clients = S.scope === 'clients';
    const name = el('td'); name.setAttribute('data-l', '업체');
    name.append(el('button', { className: 'ck-name', text: c.name, title: '업체 상세 열기', onclick: () => { location.hash = '#co/' + c.id; } }),
      el('span', { className: 'ck-sub', text: [c.run_status, c.category].filter(Boolean).join(' · ') }));
    const cells = clients
      ? [name, paidCell(c), ownerCell(c, 'sales_owner', 'sales_owner_name', '영업 담당'), ownerCell(c, 'manager_owner', 'manager_owner_name', '관리 담당'),
        textCell(c, 'phone', '연락처', { tel: true }), textCell(c, 'address', '주소', { addr: true }), svcCell(c), ctCell(c)]
      : [name, ownerCell(c, 'sales_owner', 'sales_owner_name', '영업 담당'), textCell(c, 'phone', '연락처', { tel: true }), textCell(c, 'address', '주소', { addr: true }), catCell(c)];
    return el('tr', {}, cells);
  }

  function visible() {
    return S.rows.filter((c) => { const m = S.miss.get(c.id) || missOf(c); return S.filter === 'all' ? m.length : m.includes(S.filter); });
  }

  function refreshCounts() {
    const counts = { all: 0 };
    S.rows.forEach((c) => { const m = missOf(c); if (m.length) counts.all++; m.forEach((k) => { counts[k] = (counts[k] || 0) + 1; }); });
    S.chips.forEach(([k, node]) => { const b = node.querySelector('b'); b.textContent = counts[k] || 0; });
    S.summary.textContent = counts.all ? `누락이 있는 업체 ${counts.all}곳 — 빨간 칸을 채우면 바로 저장됩니다` : '누락 없음 — 모두 채워졌습니다';
  }

  function draw() {
    // 현재 필터 기준으로 누락 있는 업체를 고정(입력해도 행이 바로 사라지지 않게 — 새로고침·필터 변경 때만 다시 계산)
    S.miss = new Map(S.rows.map((c) => [c.id, missOf(c)]));
    const list = visible();
    const clients = S.scope === 'clients';
    const heads = clients ? ['업체', '결제일', '영업 담당', '관리 담당', '연락처', '주소', '구분', '고객 유형'] : ['업체', '영업 담당', '연락처', '주소', '업종'];
    const body = list.length
      ? el('div', { className: 'ck-wrap card' }, el('table', { className: 'ck-tbl' }, [el('thead', {}, el('tr', {}, heads.map((h) => el('th', { text: h === '영업 담당' ? '영업 담당 👑' : h, title: h === '영업 담당' ? '마스터만 지정·변경할 수 있습니다' : '' })))), el('tbody', {}, list.slice(0, 300).map(rowOf))]))
      : el('div', { className: 'ck-empty card', text: '🎉 이 항목은 누락된 업체가 없습니다' });
    S.out.replaceChildren(...[body, list.length > 300 ? el('div', { className: 'ck-note', text: `${list.length}곳 중 300곳만 표시 — 입력 후 새로고침하면 다음 업체가 나옵니다` }) : null].filter(Boolean));
    refreshCounts();
  }

  async function reloadAll() {
    S.out.replaceChildren(el('div', { className: 'ck-note', text: '불러오는 중…' }));
    try { await load(); } catch (e) { S.out.replaceChildren(el('div', { className: 'ck-note', text: '불러오기 실패: ' + (e.message || e) })); return; }
    buildBar(); draw();
  }

  function buildBar() {
    S.chips = [];
    const mk = (k, label) => { const n = el('button', { className: 'chip' + (S.filter === k ? ' on' : ''), onclick: () => { S.filter = k; S.chips.forEach(([kk, nn]) => nn.classList.toggle('on', kk === k)); draw(); } }, [label + ' ', el('b', { text: '0' })]); S.chips.push([k, n]); return n; };
    const scopeBtn = (k, label) => el('button', { className: 'chip' + (S.scope === k ? ' on' : ''), text: label, onclick: () => { if (S.scope === k) return; S.scope = k; S.filter = 'all'; reloadAll(); } });
    S.bar.replaceChildren(scopeBtn('clients', '계약 업체'), scopeBtn('leads', '가망 업체'), el('span', { style: 'width:12px' }),
      mk('all', '전체 누락'), ...CHECKS[S.scope].map(([k, l]) => mk(k, l)),
      el('button', { className: 'btn', text: '새로고침', onclick: reloadAll }));
  }

  async function mount(box) {
    let master = false; try { master = !!(await sb.rpc('is_master')).data; } catch {}
    S = { scope: 'clients', filter: 'all', master };
    S.bar = el('div', { className: 'ck-bar' }); S.summary = el('div', { className: 'ck-note' }); S.out = el('div');
    box.replaceChildren(S.bar, S.summary, S.out);
    await reloadAll();
  }
  window.CRM_CHECK = { mount };
})();
