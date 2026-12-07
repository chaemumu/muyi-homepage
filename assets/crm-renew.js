// ── 재계약 파이프라인 (2026-12-07~): 재계약 임박 업체를 담당자별로 모으고, 연락 결과(통화·보류·확정)를 한 줄로 기록 ──
// 대상: 진행 중 계약 업체 중 재계약 예정일(companies.next_renew_due)이 ±30일 안 — 오늘 할 일·아침 요약(daily-digest)과 같은 기준. 캘린더 칩·계산은 건드리지 않음
// 기록: renew_calls (RLS = is_admin). 확정 = 알림에서 뺌 · 보류 = 다시 연락할 날(next_on)까지 알림에서 뺌 · 통화 = 계속 알림
// 화면: window.CRM_RENEW.mount(container). admin.html의 sb·el·toast·me·admins·todayKst·openCompanyFromToday 사용
(function () {
  const css = `
.rn-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rn-bar .sp{margin-left:auto;font-size:12px;color:var(--t3)}
.rn-grp{padding:0;overflow:hidden}
.rn-gh{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line);font-weight:700}
.rn-gh .n{font-size:12px;font-weight:600;color:var(--t2);background:var(--muted);border-radius:999px;padding:1px 8px}
.rn-row{display:grid;grid-template-columns:minmax(150px,1.1fr) minmax(130px,1fr) minmax(170px,1.3fr) minmax(340px,2.2fr);gap:10px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line)}
.rn-row:last-child{border-bottom:0}
.rn-nm{font-weight:700;background:none;border:0;padding:0;text-align:left;color:inherit;cursor:pointer;font-size:14px}
.rn-nm:hover{text-decoration:underline}
.rn-due{font-size:13px;color:var(--t2)}
.rn-due.over{color:var(--red);font-weight:700}
.rn-last{font-size:12px;color:var(--t2);line-height:1.4;word-break:break-all}
.rn-b{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px;margin-right:4px;background:var(--muted);color:var(--t2)}
.rn-b.r통화{background:#DBEAFE;color:#1D4ED8}.rn-b.r보류{background:#FEF3C7;color:#B45309}.rn-b.r확정{background:#DCFCE7;color:#15803D}
.rn-f{display:flex;gap:6px;align-items:center}
.rn-f select{width:84px;flex:none}.rn-f .memo{flex:1;min-width:0}.rn-f .on{width:128px;flex:none}.rn-f .btn{flex:none}
.rn-fold summary{cursor:pointer;padding:10px 14px;font-weight:700;list-style:none}
.rn-fold .rn-row{opacity:.8}
.rn-empty{padding:18px 14px;color:var(--t3);font-size:13px}
@media(max-width:900px){.rn-row{grid-template-columns:1fr;gap:6px}.rn-f{flex-wrap:wrap}.rn-f .memo{flex:1 1 100%;order:3}.rn-f select,.rn-f .on{flex:1}}`;
  if (!document.getElementById('rn-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'rn-css', textContent: css }));

  const COLS = 'id,name,sales_owner_name,manager_owner_name,next_renew_due';
  const owner = (c) => c.manager_owner_name || c.sales_owner_name || '미배정';
  const dayN = (d, t) => Math.round((Date.parse(d) - Date.parse(t)) / 864e5);
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const md = (d) => d.slice(5).replace('-', '/');
  const dueText = (c, t) => { const n = dayN(c.next_renew_due, t); return `${md(c.next_renew_due)} · ${n < 0 ? -n + '일 지남' : n === 0 ? '오늘' : 'D-' + n}`; };

  async function mount(box) {
    box.replaceChildren(el('div', { className: 'hint', text: '불러오는 중…' }));
    const today = todayKst();
    const { data: raw, error } = await sb.from('companies').select(COLS).eq('stage', '결제').eq('run_status', '진행 중')
      .gte('next_renew_due', addDays(today, -30)).lte('next_renew_due', addDays(today, 30)).order('next_renew_due').limit(500);
    if (error) { box.replaceChildren(el('div', { className: 'hint', text: '불러오지 못했습니다: ' + error.message })); return; }
    const lo = addDays(today, -30), hi = addDays(today, 30);
    const cos = (raw || []).filter((c) => c.next_renew_due && c.next_renew_due >= lo && c.next_renew_due <= hi).sort((a, b) => a.next_renew_due.localeCompare(b.next_renew_due));
    const ids = cos.map((c) => c.id);
    const { data: logs } = ids.length ? await sb.from('renew_calls').select('*').in('company_id', ids).gte('created_at', new Date(Date.now() - 60 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(2000) : { data: [] };
    const last = new Map(); (logs || []).forEach((l) => { if (!last.has(l.company_id)) last.set(l.company_id, l); });
    const state = (c) => { const l = last.get(c.id); if (!l) return 'todo'; if (l.result === '확정') return 'done'; if (l.result === '보류' && l.next_on && l.next_on > today) return 'hold'; return 'todo'; };

    const lastLine = (c) => {
      const l = last.get(c.id); if (!l) return el('span', { text: '연락 기록 없음' });
      const when = new Date(l.created_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
      return el('span', { title: l.memo || '' }, [el('span', { className: 'rn-b r' + l.result, text: l.result }), `${md(when)} ${l.created_by_name || ''}${l.next_on ? ' · ' + md(l.next_on) + '에 다시' : ''}${l.memo ? ' — ' + l.memo : ''}`]);
    };
    const rowOf = (c) => {
      const sel = el('select', { className: 'fi' }, ['통화', '보류', '확정'].map((v) => el('option', { value: v, text: v })));
      const memo = el('input', { className: 'fi memo', placeholder: '메모 (예: 다음 주 결정)', maxLength: 200 });
      const on = el('input', { className: 'fi on', type: 'date', title: '다시 연락할 날 (보류일 때)', hidden: true });
      sel.onchange = () => { on.hidden = sel.value !== '보류'; if (!on.hidden && !on.value) on.value = addDays(today, 7); };
      const save = async () => {
        if (sel.value === '보류' && !on.value) { on.focus(); return; }
        btn.disabled = true;
        const { error: er } = await sb.from('renew_calls').insert({ company_id: c.id, result: sel.value, memo: memo.value.trim() || null, next_on: sel.value === '보류' ? on.value : null, created_by: me, created_by_name: admins[me] || null });
        if (er) { btn.disabled = false; toast('저장 실패: ' + er.message); return; }
        toast(`${c.name} · ${sel.value} 기록`); mount(box);
      };
      const btn = el('button', { className: 'btn primary sm', type: 'button', text: '기록', onclick: save });
      memo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) save(); });
      const n = dayN(c.next_renew_due, today);
      const row = el('div', { className: 'rn-row' }, [
        el('button', { className: 'rn-nm', type: 'button', text: c.name, title: '업체 상세', onclick: () => openCompanyFromToday(c.id) }),
        el('span', { className: 'rn-due' + (n <= 7 ? ' over' : ''), text: dueText(c, today) }),
        el('span', { className: 'rn-last' }, [lastLine(c)]),
        el('div', { className: 'rn-f' }, [sel, on, memo, btn]),
      ]);
      row.dataset.co = c.id; return row;
    };

    const todo = (cos || []).filter((c) => state(c) === 'todo'), hold = (cos || []).filter((c) => state(c) === 'hold'), done = (cos || []).filter((c) => state(c) === 'done');
    const owners = [...new Set(todo.map(owner))].sort((a, b) => (a === '미배정') - (b === '미배정') || a.localeCompare(b));
    const pick = el('select', { className: 'fi' }, [el('option', { value: '', text: '담당자 전체' }), ...owners.map((o) => el('option', { value: o, text: o }))]);
    const sections = el('div', { className: 'stack' });
    const paint = () => {
      const who = pick.value;
      const groups = owners.filter((o) => !who || o === who).map((o) => {
        const rows = todo.filter((c) => owner(c) === o);
        return el('div', { className: 'card rn-grp' }, [el('div', { className: 'rn-gh' }, [el('span', { text: o }), el('span', { className: 'n', text: rows.length })]), ...rows.map(rowOf)]);
      });
      const fold = (title, rows) => rows.length ? el('details', { className: 'card rn-grp rn-fold' }, [el('summary', { text: `${title} ${rows.length}` }), ...rows.filter((c) => !who || owner(c) === who).map(rowOf)]) : null;
      sections.replaceChildren(...(groups.length ? groups : [el('div', { className: 'card rn-empty', text: '연락할 재계약 업체가 없습니다. 재계약 예정일 30일 전부터 여기에 나옵니다.' })]), ...[fold('보류 중 (다시 연락할 날 전)', hold), fold('확정 완료', done)].filter(Boolean));
    };
    pick.onchange = paint; paint();
    box.replaceChildren(el('div', { className: 'rn-bar' }, [pick, el('span', { className: 'sp', text: `연락 필요 ${todo.length} · 보류 ${hold.length} · 확정 ${done.length} · 알림은 평일 9시·13시·17시 (확정·보류는 제외)` })]), sections);
  }
  window.CRM_RENEW = { mount };
})();
