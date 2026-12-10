// ── 캘린더 사이드 탭 (2026-12-10~): 진행 중 계약 업체마다 한 줄 — 영수증 · 기자단 · SEO · SA · 인스타 진행 상황(보유·요청·완료·잔여) ──
// crm-calendar.js가 필요할 때 불러와 자기 헬퍼·상태(C)를 넘겨 실행함 — 전역 공유 아님(스크립트가 두 번 실려도 각자 짝이 맞게).
// 저장: crm_settings 'side:<업체id>' = { 영수증: '요청', SEO: '완료', … } (DB 칸 추가 없이) · 고를 때마다 그 업체 행만 다시 읽어 합친 뒤 저장
// admin.html의 sb·el·me·toast·openCompanyPanel 사용
(window.CRM_CAL_MODS = window.CRM_CAL_MODS || {}).side = function (C) {
  const { draw } = C;
  const ITEMS = ['영수증', '기자단', 'SEO', 'SA', '인스타']; // 계약 진행 항목 6개 중 체험단 제외, 이 순서
  const ST = ['보유', '요청', '완료', '잔여'];
  const ST_C = { 보유: '#71717A', 요청: '#D97706', 완료: '#16A34A', 잔여: '#2563EB' };
  const KEY = (id) => 'side:' + id;
  if (!document.getElementById('cal-side-css')) document.head.append(el('style', { id: 'cal-side-css', textContent: `
.sd-card{overflow-x:auto}
.sd-row{display:grid;grid-template-columns:minmax(120px,1.3fr) repeat(5,minmax(76px,1fr));align-items:center;gap:8px;padding:9px 14px;border-bottom:1px solid var(--line-2);min-width:560px}
.sd-row:last-child{border-bottom:0}
.sd-head{font-size:12px;font-weight:700;color:var(--t3);padding-top:10px;padding-bottom:10px;background:var(--surface-2)}
.sd-co{display:flex;flex-direction:column;align-items:flex-start;min-width:0;border:0;background:none;padding:0;text-align:left;cursor:pointer;font:inherit;color:inherit}
.sd-co b{font-size:13.5px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-co small{font-size:12px;color:var(--t3)}
.sd-co:hover b{color:var(--accent)}
.sd-sel{width:100%;height:32px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;font-size:13px;font-weight:600;background:var(--surface);color:var(--t3);cursor:pointer}
.sd-sel.on{color:var(--c);border-color:color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 9%,var(--surface))}
.sd-sum{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12.5px;color:var(--t2);margin-bottom:10px}
.sd-sum i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:5px}
` }));

  async function sideView() {
    const [{ data: cos, error }, { data: st }] = await Promise.all([
      sb.from('companies').select('id,name,archived,manager_owner_name,sales_owner_name').eq('stage', '결제').eq('run_status', '진행 중').order('name').limit(1000),
      sb.from('crm_settings').select('key,value').like('key', 'side:%').limit(1000),
    ]);
    if (error) throw error;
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
      const tint = () => { s.classList.toggle('on', !!s.value); s.style.setProperty('--c', ST_C[s.value] || 'var(--t3)'); };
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
      return s;
    };
    const head = el('div', { className: 'sd-row sd-head' }, [el('span', { text: '업체' }), ...ITEMS.map((k) => el('span', { text: k }))]);
    const rows = list.map((c) => el('div', { className: 'sd-row' }, [
      el('button', { className: 'sd-co', type: 'button', title: '업체 상세', onclick: () => openCompanyPanel(c.id, () => draw({ quiet: true })) },
        [el('b', { text: c.name }), el('small', { text: c.manager_owner_name ? '관리 ' + c.manager_owner_name : c.sales_owner_name ? '영업 ' + c.sales_owner_name : '미배정' })]),
      ...ITEMS.map((k) => sel(c, k)),
    ]));
    return [sumBox, el('div', { className: 'card sd-card' }, rows.length ? [head, ...rows] : el('div', { className: 'empty', text: '진행 중인 계약 업체가 없습니다' }))];
  }
  return { sideView };
};
