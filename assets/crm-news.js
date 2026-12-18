// ── 뉴스레터 구독자 (2026-12-17~): 이메일 광고성 정보 수신 동의 명단 · 수신거부 · 2년 재확인 · 발송용 CSV ──
// 데이터: newsletter_subscribers (RLS = is_admin). 박람회 신청서 등에서 뉴스레터 동의 시 contacts 트리거가 자동 등록
// 정보통신망법 50조: 사전 동의 증빙(동의 시각·경로) · 수신거부 즉시 반영 · 2년마다 수신동의 재확인
// 화면: window.CRM_NEWS.mount(container). admin.html의 sb·el·toast·me·admins·todayKst 사용
(function () {
  const css = `
.nl-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.nl-tile{padding:14px 16px}
.nl-tile .k{font-size:12px;color:var(--t3)}
.nl-tile .v{font-size:24px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums}
.nl-tile .v.warn{color:var(--red)}
.nl-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.nl-bar .q{flex:1 1 220px;min-width:0}
.nl-bar select{width:auto}
.nl-list{padding:0;overflow:hidden}
.nl-row{display:grid;grid-template-columns:minmax(160px,1.2fr) minmax(140px,1.3fr) 92px 88px 92px 212px;gap:10px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line);font-size:13px}
.nl-row:last-child{border-bottom:0}
.nl-row.h{font-size:12px;font-weight:600;color:var(--t3);background:var(--muted)}
.nl-em{font-weight:600;word-break:break-all}
.nl-sub{color:var(--t2);word-break:break-all}
.nl-st{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px}
.nl-st.on{background:#DCFCE7;color:#15803D}.nl-st.off{background:var(--muted);color:var(--t3)}.nl-st.re{background:#FEF3C7;color:#B45309}
.nl-acts{display:flex;gap:6px;justify-content:flex-end}
.nl-empty{padding:18px 14px;color:var(--t3);font-size:13px}
.nl-more{padding:10px 14px;font-size:12px;color:var(--t3)}
.nl-layer{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60;display:grid;place-items:center;padding:16px}
.nl-pm{width:440px;max-width:100%;background:var(--surface);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.2);display:flex;flex-direction:column}
.nl-pm .h{padding:14px 18px;border-bottom:1px solid var(--line);font-weight:700}
.nl-pm .b{padding:16px 18px;display:grid;gap:10px}
.nl-pm .b label{display:grid;gap:4px;font-size:12px;font-weight:600;color:var(--t2)}
.nl-pm .b .err{color:var(--red);font-size:12px;min-height:16px}
.nl-pm .f{padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end}
@media(max-width:900px){.nl-tiles{grid-template-columns:1fr 1fr;gap:8px}.nl-tile{padding:10px 12px}.nl-tile .v{font-size:20px}.nl-bar .q{flex:1 1 100%}.nl-bar select,.nl-bar .btn{flex:1 1 0}.nl-row{grid-template-columns:1fr auto;gap:4px 10px}.nl-row.h{display:none}.nl-row>.nl-c-src,.nl-row>.nl-c-at{display:none}.nl-row>.nl-c-who{grid-column:1}.nl-row>.nl-c-st{grid-row:1;grid-column:2}.nl-acts{grid-column:2;grid-row:2}}`;
  if (!document.getElementById('nl-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'nl-css', textContent: css }));

  const SRC = { 'expo-event': '박람회 신청', manual: '직접 추가', 'local-business': '소상공인 문의', contact: '홈페이지 문의', 'shortform-order': '숏폼 의뢰' };
  const REASONS = ['본인 요청', '메일 반송(주소 오류)', '기타'];
  const RECONFIRM_DAYS = 730, WARN_DAYS = 30; // 2년 주기 · 30일 전부터 '재확인 필요'
  const kst = (iso) => (iso ? new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) : '');
  const base = (r) => Date.parse(r.reconfirmed_at && r.reconfirmed_at > r.consented_at ? r.reconfirmed_at : r.consented_at);
  const needRe = (r) => !r.unsubscribed_at && Date.now() - base(r) >= (RECONFIRM_DAYS - WARN_DAYS) * 864e5;
  const okEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  async function fetchAll() {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb.from('newsletter_subscribers').select('*').order('consented_at', { ascending: false }).range(i, i + 999);
      if (error) throw error;
      out.push(...(data || []));
      if (!data || data.length < 1000) return out;
    }
  }

  function modal(title, body, okText, onOk) {
    const err = el('div', { className: 'err' });
    const ok = el('button', { className: 'btn primary', type: 'button', text: okText });
    const L = el('div', { className: 'nl-layer' }, el('div', { className: 'nl-pm', role: 'dialog' }, [
      el('div', { className: 'h', text: title }), el('div', { className: 'b' }, [...body, err]),
      el('div', { className: 'f' }, [el('button', { className: 'btn', type: 'button', text: '취소', onclick: () => close() }), ok])]));
    const esc = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { L.remove(); document.removeEventListener('keydown', esc); };
    ok.onclick = async () => { err.textContent = ''; ok.disabled = true; const m = await onOk(); ok.disabled = false; if (m) err.textContent = m; else close(); };
    document.addEventListener('keydown', esc);
    L.addEventListener('mousedown', (e) => { if (e.target === L) close(); });
    document.body.appendChild(L);
    L.querySelector('input,select')?.focus();
    return L;
  }

  async function mount(box) {
    box.replaceChildren(el('div', { className: 'hint', text: '불러오는 중…' }));
    let rows;
    try { rows = await fetchAll(); } catch (e) { box.replaceChildren(el('div', { className: 'hint', text: '불러오지 못했습니다: ' + e.message })); return; }
    const reload = () => mount(box);
    const active = rows.filter((r) => !r.unsubscribed_at), off = rows.filter((r) => r.unsubscribed_at);
    const month = todayKst().slice(0, 7);
    const tile = (k, v, cls = '') => el('div', { className: 'card nl-tile' }, [el('div', { className: 'k', text: k }), el('div', { className: 'v ' + cls, text: v.toLocaleString() })]);
    const reN = active.filter(needRe).length;
    const tiles = el('div', { className: 'nl-tiles' }, [
      tile('구독 중', active.length), tile('이번 달 신규', active.filter((r) => kst(r.consented_at).startsWith(month)).length),
      tile('수신거부', off.length), tile('재확인 필요', reN, reN ? 'warn' : ''),
    ]);

    const q = el('input', { className: 'fi q', type: 'search', placeholder: '이메일 · 이름 · 업체 검색' });
    const st = el('select', { className: 'fi' }, [['on', '구독 중'], ['re', '재확인 필요'], ['off', '수신거부'], ['all', '전체']].map(([v, t]) => el('option', { value: v, text: t })));
    const add = el('button', { className: 'btn primary', type: 'button', text: '구독자 추가', onclick: () => addModal(reload) });
    const csv = el('button', { className: 'btn', type: 'button', text: '발송용 CSV', title: '구독 중인 이메일만 내려받기', onclick: () => exportCsv(active) });
    const list = el('div', { className: 'card nl-list' });

    const rowOf = (r) => {
      const re = needRe(r);
      const badge = r.unsubscribed_at ? el('span', { className: 'nl-st off', text: '수신거부', title: `${kst(r.unsubscribed_at)}${r.unsub_reason ? ' · ' + r.unsub_reason : ''}` })
        : re ? el('span', { className: 'nl-st re', text: '재확인 필요' }) : el('span', { className: 'nl-st on', text: '구독 중' });
      const acts = el('div', { className: 'nl-acts' });
      if (!r.unsubscribed_at) {
        if (re) acts.append(el('button', { className: 'btn sm', type: 'button', text: '재확인 완료', title: '수신동의 재확인 안내를 보냈고 거부가 없을 때', onclick: () => reconfirm(r, reload) }));
        acts.append(el('button', { className: 'btn sm', type: 'button', text: '수신거부', onclick: () => unsubModal(r, reload) }));
      }
      const row = el('div', { className: 'nl-row' }, [
        el('span', { className: 'nl-em', text: r.email }),
        el('span', { className: 'nl-sub nl-c-who', text: [r.name, r.company].filter(Boolean).join(' · ') || '—' }),
        el('span', { className: 'nl-sub nl-c-src', text: SRC[r.source] || r.source || '—', title: r.consent_note || '' }),
        el('span', { className: 'nl-sub nl-c-at', text: kst(r.consented_at), title: r.reconfirmed_at ? '재확인 ' + kst(r.reconfirmed_at) : '' }),
        el('span', { className: 'nl-c-st' }, [badge]), acts,
      ]);
      row.dataset.id = r.id; return row;
    };
    const MAXV = 300;
    const paint = () => {
      const t = q.value.trim().toLowerCase(), s = st.value;
      const hit = rows.filter((r) => (s === 'all' || (s === 'on' ? !r.unsubscribed_at : s === 'off' ? r.unsubscribed_at : needRe(r)))
        && (!t || [r.email, r.name, r.company].some((v) => (v || '').toLowerCase().includes(t))));
      const head = el('div', { className: 'nl-row h' }, ['이메일', '이름 · 업체', '출처', '동의일', '상태', ''].map((x) => el('span', { text: x })));
      list.replaceChildren(head, ...(hit.length ? hit.slice(0, MAXV).map(rowOf) : [el('div', { className: 'nl-empty', text: rows.length ? '조건에 맞는 구독자가 없습니다.' : '아직 구독자가 없습니다. 신청서에서 뉴스레터 수신에 동의하면 자동으로 들어옵니다.' })]),
        ...(hit.length > MAXV ? [el('div', { className: 'nl-more', text: `${hit.length.toLocaleString()}명 중 ${MAXV}명 표시 — 검색으로 좁혀주세요` })] : []));
    };
    q.addEventListener('input', paint); st.onchange = paint; paint();

    box.replaceChildren(tiles, el('div', { className: 'nl-bar' }, [q, st, csv, add]), list,
      el('div', { className: 'hint', text: '광고성 메일은 제목 앞에 (광고), 본문에 수신거부 방법을 넣어 보내야 합니다. 수신거부 요청은 받은 즉시 [수신거부] 처리하고, 구독 2년마다 수신동의 여부를 다시 안내한 뒤 [재확인 완료]를 누르세요(정보통신망법 50조). 발송용 CSV는 구독 중인 이메일만 담습니다.' }));
  }

  function addModal(done) {
    const em = el('input', { className: 'fi', type: 'email', placeholder: 'name@company.com', maxLength: 200 });
    const nm = el('input', { className: 'fi', placeholder: '이름 (선택)', maxLength: 50 });
    const co = el('input', { className: 'fi', placeholder: '업체 (선택)', maxLength: 100 });
    const note = el('input', { className: 'fi', placeholder: '예: 12/17 전화 상담 중 구두 동의, 메일 회신으로 동의', maxLength: 200 });
    modal('구독자 추가', [
      el('label', {}, ['이메일', em]), el('label', {}, ['이름', nm]), el('label', {}, ['업체', co]),
      el('label', {}, ['동의 경로 (필수 · 수신 동의를 받은 방법)', note]),
    ], '추가', async () => {
      const email = em.value.trim().toLowerCase();
      if (!okEmail(email)) { em.focus(); return '이메일 주소를 확인해주세요.'; }
      if (!note.value.trim()) { note.focus(); return '동의 경로를 적어주세요. 동의 없이 광고 메일을 보낼 수 없습니다.'; }
      const now = new Date().toISOString();
      const { error } = await sb.from('newsletter_subscribers').upsert({
        email, name: nm.value.trim() || null, company: co.value.trim() || null, source: 'manual', consent_note: note.value.trim(),
        consented_at: now, unsubscribed_at: null, unsub_reason: null, created_by: admins[me] || null, updated_at: now,
      }, { onConflict: 'email' });
      if (error) return '저장 실패: ' + error.message;
      toast(`${email} 구독자 추가`); done(); return '';
    });
  }

  function unsubModal(r, done) {
    const why = el('select', { className: 'fi' }, REASONS.map((v) => el('option', { value: v, text: v })));
    const memo = el('input', { className: 'fi', placeholder: '메모 (선택)', maxLength: 200 });
    modal('수신거부 처리', [el('div', { className: 'nl-em', text: r.email }), el('label', {}, ['사유', why]), el('label', {}, ['메모', memo])], '수신거부', async () => {
      const now = new Date().toISOString();
      const { error } = await sb.from('newsletter_subscribers').update({ unsubscribed_at: now, unsub_reason: [why.value, memo.value.trim()].filter(Boolean).join(' · '), updated_at: now }).eq('id', r.id);
      if (error) return '저장 실패: ' + error.message;
      toast(`${r.email} 수신거부 처리`); done(); return '';
    });
  }

  async function reconfirm(r, done) {
    const now = new Date().toISOString();
    const { error } = await sb.from('newsletter_subscribers').update({ reconfirmed_at: now, updated_at: now }).eq('id', r.id);
    if (error) { toast('저장 실패: ' + error.message); return; }
    toast(`${r.email} 재확인 완료`); done();
  }

  function exportCsv(active) {
    if (!active.length) { toast('내려받을 구독자가 없습니다'); return; }
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['이메일', '이름', '업체', '출처', '동의일', '동의 경로'];
    const lines = active.map((r) => [r.email, r.name, r.company, SRC[r.source] || r.source, kst(r.consented_at), r.consent_note].map(cell).join(','));
    const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [head.map(cell).join(','), ...lines].join('\r\n')], { type: 'text/csv' })), download: `뉴스레터_구독자_${todayKst()}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
  }

  window.CRM_NEWS = { mount };
})();
