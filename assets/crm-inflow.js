// ── 문의 유입 성과: 언제(월·일) · 어떤 채널 · 어떤 접수 방식으로 문의가 왔고 계약까지 갔는지 ──
// + 유입 대조(2026-12-31~): CRM이 보여 주는 유입 채널 vs 폼이 수집한 값(UTM·클릭ID·네이버 광고 n_*·referrer·처음 들어온 페이지)로 따로 추정한 채널을 문의별로 비교
// window.CRM_INFLOW.mount(container). admin.html의 rows·events·origin·isAd·el·kst·kstDay·firstResponse·fmtMin·STATUS_COLOR 사용 (읽기 전용, 저장 없음)
// 캘린더 코드·칩(camp_tasks, cal_marks)은 건드리지 않음
(function () {
  const css = `
.if-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.if-bar .seg-tabs{margin-left:auto}
.if-note{font-size:13px;color:var(--t2)}
.if-tbl{width:100%;border-collapse:collapse}
.if-tbl th{text-align:left;font-size:12px;font-weight:600;color:var(--t3);padding:0 12px;height:36px;border-bottom:1px solid var(--line-strong);background:var(--muted);white-space:nowrap}
.if-tbl td{padding:9px 12px;border-bottom:1px solid var(--line-2);font-size:14px;font-variant-numeric:tabular-nums}
.if-tbl th.n,.if-tbl td.n{text-align:right}
.if-tbl td.k{font-weight:600;color:var(--t1)}
.if-det{font-size:13px;color:var(--t2);min-width:200px}
.if-empty{padding:32px 16px;text-align:center;color:var(--t2);font-size:15px}
.if-bars{display:flex;align-items:flex-end;gap:3px;height:160px;padding:16px}
.if-bars div{flex:1;background:var(--muted-2);border-radius:3px 3px 0 0;min-height:2px;position:relative}
.if-bars div:hover{background:var(--t1)}
.if-bars div:hover::after{content:attr(data-t);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:var(--t1);color:var(--surface);font-size:11px;padding:3px 7px;border-radius:5px;white-space:nowrap;z-index:2}
.if-axis{display:flex;justify-content:space-between;padding:0 16px 12px;font-size:12px;color:var(--t3)}
@media (max-width:700px){
  .if-bar .seg-tabs{margin-left:0;width:100%;overflow-x:auto}
  .if-tbl th,.if-tbl td{padding:8px 8px;font-size:13px}
}`;
  let st = null; // { body, days, view }

  const NONE = '(미확인)';

  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '-';
  const reached = (r) => (events[r.id] || []).some((e) => e.kind === 'call' && e.body.startsWith('통화성공'));
  const engaged = (r) => ['상담중', '계약'].includes(r.status);
  function stats(xs) {
    const resp = xs.map(firstResponse).filter((x) => x != null);
    return { n: xs.length, reached: xs.filter(reached).length, engaged: xs.filter(engaged).length, won: xs.filter((r) => r.status === '계약').length, ended: xs.filter((r) => r.status === '종료').length,
      resp: resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length) : null };
  }
  function groupBy(list, keyOf) {
    const m = new Map();
    list.forEach((r) => { const k = keyOf(r); (m.get(k) || m.set(k, []).get(k)).push(r); });
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }
  const tbl = (head, rows, empty = '이 기간에 들어온 문의가 없습니다.') => rows.length
    ? el('div', { className: 'tbl-wrap' }, el('table', { className: 'if-tbl' }, [
      el('thead', {}, el('tr', {}, head.map((h, i) => el('th', { className: i ? 'n' : '', text: h })))),
      el('tbody', {}, rows)]))
    : el('div', { className: 'if-empty', text: empty });
  const tr = (cells) => el('tr', {}, cells.map((c, i) => c instanceof Node ? c : el('td', { className: i ? 'n' : 'k', text: String(c) })));
  const card = (title, sub, body) => el('div', { className: 'card' }, [el('div', { className: 'card-t' }, [title, sub && el('small', { text: ' ' + sub })]), body]);
  const kpi = (lbl, val, sub) => el('div', { className: 'kpi' }, [el('div', { className: 'kpi-lbl', text: lbl }), el('div', { className: 'kpi-val', text: val }), sub && el('div', { className: 'kpi-sub', text: sub })]);

  function breakdown(list, keyOf, label) {
    const total = list.length;
    return tbl([label, '문의', '비중', '상담 진행', '계약', '계약률', '종료', '평균 첫 응답'], groupBy(list, keyOf).map(([k, xs]) => {
      const s = stats(xs);
      return tr([k, s.n, pct(s.n, total), s.engaged, s.won, pct(s.won, s.n), s.ended, fmtMin(s.resp)]);
    }));
  }


  function crossCard(list) {
    const vs = list.map((r) => [r, verdict(r)]);
    const cnt = (v) => vs.filter((x) => x[1].v === v).length;
    const f = st.chk || 'all';
    const shown = vs.filter((x) => f === 'all' ? true : f === 'diff' ? x[1].v === '다름' : x[1].v === '확인 불가').slice(0, 200);
    const tabs = [['all', `전체 ${vs.length}`], ['diff', `다름 ${cnt('다름')}`], ['none', `확인 불가 ${cnt('확인 불가')}`]];
    const head = el('div', { className: 'if-bar' }, [
      el('span', { className: 'if-note', text: `같음 ${cnt('같음')} · 다름 ${cnt('다름')} · 자동 확인 ${cnt('자동 확인')} · 확인 불가 ${cnt('확인 불가')}` }),
      el('div', { className: 'seg-tabs' }, tabs.map(([k, t]) => el('button', { className: f === k ? 'on' : '', text: t, onclick: () => { st.chk = k; draw(); } })))]);
    const rowsEl = shown.map(([r, x]) => el('tr', {}, [
      el('td', { className: 'k', text: kst(r.created_at) }),
      el('td', { className: 'k', text: r.name || '-' }),
      el('td', { text: x.crm || NONE }),
      el('td', { text: x.tr.ch ? `${x.tr.ch} — ${x.tr.how}` : '-' }),
      el('td', { className: 'if-det', text: x.tr.det || x.why || '-' }),
      el('td', {}, el('b', { text: x.v, style: 'color:' + V_COLOR[x.v] }))]));
    const tb = shown.length ? el('div', { className: 'tbl-wrap' }, el('table', { className: 'if-tbl' }, [
      el('thead', {}, el('tr', {}, ['접수', '이름', 'CRM에 적힌 유입', '실제 들어온 경로(자동 기록)', '자세히', '비교'].map((h) => el('th', { text: h })))), el('tbody', {}, rowsEl)])) : el('div', { className: 'if-empty', text: '해당하는 문의가 없습니다.' });
    return card('유입 경로 대조 (문의별)', '문의를 남길 때 홈페이지가 자동으로 기록한 값(광고 클릭·검색한 말·어느 사이트에서 왔는지)과 CRM에 적힌 유입 채널을 비교합니다. 기록 기능은 2026-12-31 시작이라 그 전 문의는 대부분 (확인 불가)', el('div', {}, [head, tb]));
  }

  function csv(list) {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const lines = [['접수일시', '유입 채널', '접수 경로', '캠페인', '상태', '첫 응답(분)', '실제 들어온 경로(자동 기록)', '비교', '자세히']].concat(list.map((r) => {
      const o = origin(r), u = (r.meta && r.meta.utm) || {};
      return [kst(r.created_at), o.channel || NONE, o.route, u.utm_campaign || '', r.status, firstResponse(r) ?? '', verdict(r).tr.ch, verdict(r).v, verdict(r).tr.det];
    })).map((l) => l.map(q).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines], { type: 'text/csv;charset=utf-8' }));
    a.download = `문의유입_${kstDay(new Date())}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function draw() {
    const { body, days } = st;
    const since = days ? Date.now() - days * 864e5 : 0;
    const list = rows.filter((r) => !isAd(r) && +new Date(r.created_at) >= since);
    const s = stats(list);
    const channelOf = (r) => origin(r).channel || NONE, routeOf = (r) => origin(r).route || NONE;

    const bar = el('div', { className: 'if-bar' }, [
      el('span', { className: 'if-note', text: '광고성 문의는 제외 · 같은 연락처 재문의도 각각 1건으로 셉니다' }),
      el('div', { className: 'seg-tabs' }, [[7, '7일'], [30, '30일'], [90, '90일'], [365, '1년'], [0, '전체']].map(([d, t]) =>
        el('button', { className: days === d ? 'on' : '', text: t, onclick: () => { st.days = d; draw(); } }))),
      el('button', { className: 'btn', text: 'CSV', title: '이 기간 문의를 날짜·채널·경로와 함께 내려받기', onclick: () => csv(list) })]);

    const kpis = el('div', { className: 'kpi-row' }, [
      kpi('문의', s.n, days ? `최근 ${days}일` : '전체 기간'),
      kpi('상담 진행', s.engaged, '전환 ' + pct(s.engaged, s.n)),
      kpi('계약', s.won, '계약률 ' + pct(s.won, s.n)),
      kpi('평균 첫 응답', fmtMin(s.resp), '접수 후 첫 통화·기록까지')]);

    // 일별 (최대 90일)
    const span = Math.min(days || 90, 90), byDay = {};
    list.forEach((r) => { const d = kstDay(r.created_at); byDay[d] = (byDay[d] || 0) + 1; });
    const keys = Array.from({ length: span }, (_, i) => kstDay(Date.now() - (span - 1 - i) * 864e5));
    const mx = Math.max(1, ...keys.map((k) => byDay[k] || 0));
    const bars = el('div', { className: 'if-bars' }, keys.map((k) => { const d = el('div'); d.style.height = ((byDay[k] || 0) / mx * 100) + '%'; d.dataset.t = `${k.slice(5).replace('-', '/')} · ${byDay[k] || 0}건`; return d; }));
    const axis = el('div', { className: 'if-axis' }, [el('span', { text: keys[0].slice(5).replace('-', '/') }), el('span', { text: `하루 최대 ${mx}건` }), el('span', { text: keys[keys.length - 1].slice(5).replace('-', '/') })]);

    // 월별 (전체 문의 기준, 최근 12개월)
    const all = rows.filter((r) => !isAd(r)), months = groupBy(all, (r) => kstDay(r.created_at).slice(0, 7)).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
    const monthTbl = tbl(['월', '문의', '상담 진행', '계약', '계약률', '주요 채널'], months.map(([m, xs]) => {
      const t = stats(xs), top = groupBy(xs, channelOf)[0];
      return tr([m.replace('-', '년 ') + '월', t.n, t.engaged, t.won, pct(t.won, t.n), top ? `${top[0]} ${top[1].length}건` : '-']);
    }));
    // 요일·시간대
    const dow = ['일', '월', '화', '수', '목', '금', '토'];
    const byDow = groupBy(list, (r) => dow[new Date(new Date(r.created_at).toLocaleString('en-US', { timeZone: 'Asia/Seoul' })).getDay()]).sort((a, b) => dow.indexOf(a[0]) - dow.indexOf(b[0]));
    const hour = (r) => +new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false });
    const slots = [['새벽 0~6시', (h) => h < 6], ['오전 6~12시', (h) => h >= 6 && h < 12], ['오후 12~18시', (h) => h >= 12 && h < 18], ['저녁 18~24시', (h) => h >= 18]];

    body.replaceChildren(bar, kpis,
      crossCard(list),
      card('일별 문의 수', '', el('div', {}, [bars, axis])),
      card('월별 문의', '전체 기간 · 최근 12개월', monthTbl),
      card('유입 채널별', '광고 UTM·클릭ID 또는 직접 등록 때 고른 채널. 채널을 모르면 (미확인)', breakdown(list, channelOf, '유입 채널')),
      card('접수 경로별', '어떤 폼·방식으로 들어왔나', breakdown(list, routeOf, '접수 경로')),
      card('요일 · 시간대', '', tbl(['구분', '문의', '비중'], [...byDow.map(([k, xs]) => tr([k + '요일', xs.length, pct(xs.length, s.n)])), ...slots.map(([k, f]) => { const n = list.filter((r) => f(hour(r))).length; return tr([k, n, pct(n, s.n)]); })])));
  }

  window.CRM_INFLOW = {
    mount(body) {
      if (!document.getElementById('if-css')) { const c = document.createElement('style'); c.id = 'if-css'; c.textContent = css; document.head.appendChild(c); }
      st = st || { days: 30 }; st.body = body; draw();
    },
  };
})();
