// 캘린더 사이드 탭 (assets/crm-cal-side.js, 2026-12-10~): 진행 중 계약 업체 × 영수증·기자단·SEO·SA·인스타 진행 상황(보유·요청·완료·잔여)
// 예전 '오늘 할 일' 화면은 없어짐 — 사이드바 메뉴 없음 · 로그인 첫 화면 = 캘린더(마지막에 보던 탭) · #today = 사이드 탭
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const data = {
  companies: [
    { id: 'c1', name: '가나다식당', stage: '결제', run_status: '진행 중', sales_owner_name: '김동환' },
    { id: 'c2', name: '라마바카페', stage: '결제', run_status: '진행 중' },
  ],
  crm_settings: [],
};
const openSide = async (p) => { await p.locator('#calBody .cal-seg button', { hasText: '사이드' }).click(); await p.waitForSelector('.sd-row:not(.sd-head)'); };

module.exports = [
  {
    name: '체험단 화면 탭: 체험단 · 계약 · 사이드 (콘텐츠는 캘린더 메뉴로) · 사이드바에 오늘 할 일 없음 · 처음엔 체험단',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data });
      await p.waitForSelector('#calBody .cal-seg button.on');
      assert.deepEqual(await p.$$eval('#calBody .cal-top .cal-seg button', (b) => b.map((x) => x.textContent)), ['체험단', '계약', '사이드']);
      assert.equal(await p.textContent('#calBody .cal-top .cal-seg button.on'), '체험단');
      assert.deepEqual(await p.$$eval('.mi[data-page]', (b) => b.map((x) => x.dataset.page).filter((k) => k === 'today')), []);
      assert.equal(await p.$('#todayBody'), null, '예전 오늘 할 일 화면 없음');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '사이드: 업체마다 한 줄 · 상태 자동(꽉 참 = 완료 · 완료 예정일 안 지난 작업 = 요청 · 한 0 = 보유 · 그 밖 = 잔여 · 계약 수량 없음 = —)',
    async run({ browser, base }) {
      const d = { ...data,
        deliverables: [
          { id: 'd1', company_id: 'c1', item: '영수증 리뷰', planned: 40, done: 40 },
          { id: 'd2', company_id: 'c1', item: '기자단', planned: 10, done: 5 },
          { id: 'd3', company_id: 'c1', item: 'SEO', planned: 2, done: 0 },
          { id: 'd4', company_id: 'c1', item: '플레이스 SA', planned: 3, done: 1 },
        ],
        work_logs: [
          { id: 'w1', company_id: 'c1', item: '기자단', title: '기자단 수량 수정', done_on: '2026-12-20' },
          { id: 'w2', company_id: 'c1', item: '플레이스 SA', title: 'SA 세팅', done_on: '2026-12-01' },
        ] };
      const p = await adminPage(browser, base, { data: d, hash: '#calendar', now: '2026-12-14T12:00:00+09:00' });
      await openSide(p);
      assert.deepEqual(await p.$$eval('.sd-head span', (s) => s.map((x) => x.textContent)), ['업체', '영수증', '기자단', 'SEO', 'SA', '인스타']);
      const rows = await p.$$eval('.sd-row:not(.sd-head)', (rs) => rs.map((r) => ({ name: r.querySelector('.sd-co b').textContent, v: [...r.querySelectorAll('.sd-st')].map((s) => s.textContent) })));
      assert.deepEqual(rows, [{ name: '가나다식당', v: ['완료', '요청', '보유', '잔여', '—'] }, { name: '라마바카페', v: ['—', '—', '—', '—', '—'] }]);
      assert.equal(await p.locator('.sd-row select').count(), 0, '손으로 고르는 칸 없음');
      assert.match(await p.innerText('.sd-sum'), /보유 1.*요청 1.*완료 1.*잔여 1/s);
      // SEO 0/2 → 2/2 로 고치면 바로 완료 · 상태는 저장하지 않음(계산)
      const row = p.locator('.sd-row:not(.sd-head)').first();
      await row.locator('.sd-q').nth(2).dblclick();
      const ed = row.locator('.sd-qe').first();
      await ed.locator('input').first().fill('2'); await ed.locator('input').first().press('Enter'); await p.waitForTimeout(400);
      assert.equal(await row.locator('.sd-st').nth(2).textContent(), '완료');
      assert.equal((await writes(p, 'crm_settings')).filter((x) => String(x.payload?.key).startsWith('side:')).length, 0, '상태는 저장 안 함');
      assert.match(await p.innerText('.sd-sum'), /보유 0.*완료 2/s);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '사이드바 [체험단](#calendar) · [캘린더](#content) 따로 · 오가도 각자 화면 · 예전에 보던 탭이 무이 콘텐츠였으면 체험단으로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#content' });
      await p.waitForSelector('#contentBody .ct-grid');
      assert.deepEqual(await p.$$eval('.mi[data-page]', (b) => b.slice(0, 2).map((x) => x.textContent.trim())), ['캘린더', '체험단']);
      assert.equal(await p.textContent('.mi.active'), '캘린더'); assert.equal(await p.textContent('#pg-content h1'), '캘린더'); assert.equal(await p.locator('#pg-content .topbar .count, #pg-calendar .topbar .count').count(), 0, '설명 글 없음');
      await p.evaluate(() => localStorage.setItem('crm-cal-tab', 'content'));
      await p.click('.mi[data-page="calendar"]'); await p.waitForSelector('#calBody .cal-seg button.on');
      assert.equal(await p.textContent('#calBody .cal-top .cal-seg button.on'), '체험단'); assert.equal(await p.textContent('#pg-calendar h1'), '체험단');
      assert.ok(await p.locator('#pg-content').isHidden()); assert.equal(await p.locator('.ct-grid').count(), 0);
      await p.goBack(); await p.waitForSelector('#contentBody .ct-grid'); assert.ok(await p.locator('#pg-calendar').isHidden());
      await p.evaluate(() => { showPage('calendar'); showPage('content'); showPage('calendar'); }); await p.waitForTimeout(1200); // 빠르게 오가도 마지막 화면만
      assert.equal(await p.locator('.ct-grid').count(), 0); assert.ok(await p.locator('#calBody .cal-top').isVisible());
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '예전 #today 주소 = 체험단 화면의 사이드 탭 · 새로고침하면 마지막 탭',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#today' });
      await p.waitForSelector('.sd-row');
      assert.equal(await p.textContent('#calBody .cal-seg button.on'), '사이드');
      await p.locator('#calBody .cal-seg button', { hasText: '계약' }).click(); await p.waitForTimeout(400);
      await p.goto(base + '/admin.html#calendar'); await p.reload(); await p.waitForSelector('#calBody .cal-seg button.on');
      assert.equal(await p.textContent('#calBody .cal-seg button.on'), '계약');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
module.exports.push({
  name: '재계약 등록: 예전 계약에 남은 사이드 수량은 새 줄에 더해 한 줄로(예전 이름도 같은 라벨로) · 예전 줄은 한 만큼으로 닫음 · 체험단은 이월 안 함 · 빈 수량은 저장 안 함',
  async run({ browser, base }) {
    const d = {
      companies: [{ id: 'c1', name: '가나다식당', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지' }],
      contracts: [{ id: 'k1', company_id: 'c1', kind: '신규계약', paid_at: '2026-06-01', amount_won: 1000000 }],
      deliverables: [
        { id: 'd1', company_id: 'c1', contract_id: 'k1', item: '영수증 리뷰', planned: 30, done: 20 },
        { id: 'd2', company_id: 'c1', contract_id: 'k1', item: 'SEO', planned: 5, done: 5 },
        { id: 'd3', company_id: 'c1', contract_id: 'k1', item: '체험단', planned: 6, done: 2 },
        { id: 'd4', company_id: 'c1', contract_id: 'k1', item: '블로그 상위노출', planned: 4, done: 1 },
      ],
    };
    const p = await adminPage(browser, base, { data: d, hash: '#calendar' });
    await p.evaluate(() => openCompanyPanel('c1'));
    await p.locator('.drawer button', { hasText: '재계약 등록' }).first().click();
    const box = p.locator('.pm', { hasText: '재계약 등록 · 가나다식당' });
    await box.locator('label', { hasText: '결제금액' }).locator('input').fill('1584000');
    await box.locator('.pi', { hasText: '영수증' }).locator('input').fill('30');
    await box.locator('button', { hasText: /^재계약 등록$/ }).click(); await p.waitForTimeout(800);
    const w = await p.evaluate(() => window.__writes.filter((x) => x.table === 'deliverables'));
    const ins = w.find((x) => x.op === 'insert').payload, by = Object.fromEntries(ins.map((r) => [r.item, r.planned]));
    assert.equal(by['영수증'], 40, '새 30 + 남은 10 (예전 \'영수증 리뷰\' → \'영수증\')');
    assert.ok(!('SEO' in by) && !('기자단' in by), '수량 빈 항목은 저장 안 함');
    assert.equal(by['블로그 상위노출'], 3, '새 계약에 없는 항목도 남은 3 이월');
    assert.equal(by['체험단'], 12, '체험단 = 이번 계약 회차(12개월)만, 이월 안 함');
    const up = w.filter((x) => x.op === 'update').map((x) => [x.filt.id, x.payload.planned]).sort();
    assert.deepEqual(up, [['d1', 20], ['d4', 1]], '예전 줄은 한 만큼으로 닫음');
    const pre = await p.evaluate(() => window.__writes.find((x) => x.table === 'companies' && x.payload.camp_renew_next != null));
    assert.ok(pre && pre.payload.camp_renew_next === 12 && pre.payload.camp_renew_next_on === pre.payload.camp_renew_next_on.slice(0, 10) && /선재계약 \+12회/.test(pre.payload.camp_memo), '재계약 등록 = 선재계약 자동(체험단 회차 + 결제일)');
    const ev = await p.evaluate(() => window.__writes.find((x) => x.table === 'company_events')?.payload.body);
    assert.match(ev, /이월 영수증 10, 블로그 상위노출 3/);
    assert.deepEqual(p.errors, []); await p.context().close();
  },
});
module.exports.push({
  name: '사이드 수량: 한/계약 수량 표시(최근 계약 줄) · 더블클릭으로 고치면 실행 항목 저장 + 작업 기록 · 없던 항목은 새 줄',
  async run({ browser, base }) {
    const d = {
      companies: [{ id: 'c1', name: '가나다식당', stage: '결제', run_status: '진행 중' }],
      contracts: [{ id: 'k0', company_id: 'c1', paid_at: '2025-06-01' }, { id: 'k1', company_id: 'c1', paid_at: '2026-06-01' }],
      deliverables: [
        { id: 'd0', company_id: 'c1', contract_id: 'k0', item: '영수증 리뷰', planned: 10, done: 10 },
        { id: 'd1', company_id: 'c1', contract_id: 'k1', item: '영수증 리뷰', planned: 40, done: 12 },
        { id: 'd2', company_id: 'c1', contract_id: 'k1', item: '플레이스 SA', planned: 3, done: 3 },
      ],
    };
    const p = await adminPage(browser, base, { data: d, hash: '#calendar' });
    await openSide(p);
    const row = p.locator('.sd-row:not(.sd-head)').first();
    assert.deepEqual(await row.locator('.sd-q').allTextContents(), ['12/40', '0/0', '0/0', '3/3', '0/0']);
    await row.locator('.sd-q').first().dblclick();
    const ed = row.locator('.sd-qe').first();
    await ed.locator('input').first().fill('15'); await ed.locator('input').first().press('Enter'); await p.waitForTimeout(400);
    let w = await p.evaluate(() => window.__writes.filter((x) => x.table === 'deliverables' || x.table === 'work_logs'));
    assert.deepEqual(w[0], { table: 'deliverables', op: 'update', payload: { done: 15, planned: 40 }, filt: { id: 'd1' } });
    assert.equal(w[1].table, 'work_logs'); assert.equal(w[1].payload.company_id, 'c1'); assert.equal(w[1].payload.item, '영수증 리뷰');
    assert.match(w[1].payload.title, /영수증 수량 수정 12\/40 → 15\/40/); assert.equal(w[1].payload.done_on, undefined, '완료 예정일은 비워 둠');
    assert.equal(await row.locator('.sd-q').first().textContent(), '15/40');
    // 없던 항목(기자단) → 최근 계약에 새 줄
    await row.locator('.sd-q').nth(1).dblclick();
    const e2 = row.locator('.sd-qe').first();
    await e2.locator('input').nth(1).fill('8'); await e2.locator('input').nth(1).press('Enter'); await p.waitForTimeout(400);
    w = await p.evaluate(() => window.__writes.filter((x) => x.table === 'deliverables' && x.op === 'insert'));
    assert.deepEqual(w[0].payload, { company_id: 'c1', contract_id: 'k1', item: '기자단', planned: 8, done: 0 });
    assert.equal(await row.locator('.sd-q').nth(1).textContent(), '0/8');
    assert.deepEqual(p.errors, []); await p.context().close();
  },
});
module.exports.push({
  name: '작업 기록: 종류-n차 · 요청/계약 수량 · 실행사 · 상태 = 사이드 탭과 같은 자동 규칙 · 실행일 · 완료 예정일 더블클릭 수정(안 지난 날짜면 요청)',
  async run({ browser, base }) {
    const d = {
      companies: [{ id: 'c1', name: '가나다식당', stage: '결제', run_status: '진행 중' }],
      contracts: [{ id: 'k1', company_id: 'c1', paid_at: '2026-06-01' }],
      deliverables: [{ id: 'd1', company_id: 'c1', contract_id: 'k1', item: '영수증 리뷰', planned: 40, done: 15 }],
      work_logs: [
        { id: 'w2', company_id: 'c1', item: '영수증 리뷰', title: '영수증 수량 수정 12/40 → 15/40', qty: '15/40', status: '수량 수정', scheduled_on: '2026-12-11' },
        { id: 'w1', company_id: 'c1', item: '영수증 리뷰', title: '영수증 리뷰 1차', qty: '12', vendor: '샘플 실행사', status: '완료', scheduled_on: '2026-11-20', done_on: '2026-11-25' },
        { id: 'w0', company_id: 'c1', item: '체험단', title: '체험단 1차', qty: '5', status: '진행', scheduled_on: '2026-11-01' },
      ],
    };
    const p = await adminPage(browser, base, { data: d, hash: '#co-c1', now: '2026-12-14T12:00:00+09:00' });
    await p.locator('.dr-tabs button', { hasText: '계약·실행' }).click();
    const sec = p.locator('.dr-sec', { hasText: '작업 기록' });
    await sec.locator('tbody tr').first().waitFor();
    assert.deepEqual(await sec.locator('th').allTextContents(), ['작업', '수량', '실행사', '상태', '실행일', '완료 예정일']);
    const cells = async (i) => (await sec.locator('tbody tr').nth(i).locator('td').allTextContents()).map((s) => s.trim());
    const r0 = await cells(0), r1 = await cells(1), r2 = await cells(2);
    assert.deepEqual([r0[0], r0[1], r0[2], r0[4], r0[5]], ['영수증-2차', '3/40', '—', '2026-12-11', '—']);
    assert.deepEqual([r1[0], r1[1], r1[2], r1[4], r1[5]], ['영수증-1차', '12/40', '샘플 실행사', '2026-11-20', '2026-11-25']);
    assert.deepEqual([r2[0], r2[3]], ['체험단-1차', '진행'], '사이드 칸이 없는 종류는 기록 상태 그대로');
    const st = async () => sec.locator('.wk-st').allTextContents();
    assert.deepEqual(await st(), ['잔여', '잔여'], '15/40 · 완료 예정일 안 지난 작업 없음 = 잔여');
    assert.equal(await sec.locator('select').count(), 0);
    // 완료 예정일 더블클릭 → 날짜 저장
    await sec.locator('tbody tr').first().locator('.wk-due').dblclick();
    await sec.locator('input.wk-date').fill('2026-12-20'); await sec.locator('input.wk-date').press('Enter'); await p.waitForTimeout(400);
    const wl = (await writes(p, 'work_logs')).filter((x) => x.op === 'update');
    assert.deepEqual(wl[0], { table: 'work_logs', op: 'update', payload: { done_on: '2026-12-20' }, filt: { id: 'w2' } });
    assert.equal((await cells(0))[5], '2026-12-20');
    assert.deepEqual(await st(), ['요청', '요청'], '완료 예정일이 오늘 이후인 작업 = 요청');
    assert.equal((await writes(p, 'crm_settings')).filter((x) => String(x.payload?.key).startsWith('side:')).length, 0, '상태는 저장 안 함');
    assert.deepEqual(p.errors, []); await p.context().close();
  },
});
