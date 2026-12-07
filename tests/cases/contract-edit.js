// 계약 업체 정보 수정: 그 계약 한 줄만 UPDATE — contracts insert(= 정산 원장 행 생성 트리거)·ledger 쓰기 없음
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [{ id: 'c1', name: '테스트점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', name_key: 'x' }],
  contracts: [{ id: 'k1', company_id: 'c1', kind: '신규계약', paid_at: '2026-11-01', amount_won: 1584000, period_months: 12, pay_method: '개인 카드', tax_invoice: '발행 필요', owner_name: '김동환',
    updated_at: '2026-12-07T05:20:00Z', updated_by: 'u1' }],
  contract_history: [{ id: 'h1', contract_id: 'k1', actor: 'u1', created_at: '2026-12-07T05:20:00Z', changes: { amount_won: [1500000, 1584000] } }],
};

module.exports = [{
  name: '계약 정보 수정: contracts UPDATE만 · 정산 원장·새 계약 insert 없음 · 수정 표시 · i 이력',
  async run({ browser, base }) {
    const p = await adminPage(browser, base, { data: DATA, hash: '#co-c1' });
    await p.waitForSelector('.dr-tbl', { timeout: 8000 }).catch(() => {});
    if (!(await p.$('.ct-meta'))) { await p.evaluate(() => window.CRM_COMPANIES?.open?.('c1', 'contract')); }
    await p.locator('.dr-tabs button, .dr-tab', { hasText: '계약' }).first().click().catch(() => {});
    await p.waitForSelector('.ct-meta', { timeout: 8000 });
    assert.match(await p.textContent('.ct-meta small'), /수정 .* · 김동환/);
    await p.click('.ct-i'); await p.waitForSelector('.ct-h');
    assert.match(await p.textContent('.ct-h'), /1500000 → 1584000/);
    await p.click('.pm-f .btn'); await p.waitForTimeout(200);
    await p.locator('.dr-tbl .btn.sm', { hasText: '수정' }).click();
    await p.fill('.pm input[inputmode=numeric]', '1,700,000');
    await p.locator('.pm .btn.primary').click(); await p.waitForTimeout(400);
    const w = await writes(p);
    assert.deepEqual(w.filter((x) => x.table === 'contracts').map((x) => [x.op, x.filt.id, x.payload.amount_won]), [['update', 'k1', 1700000]]);
    assert.equal(w.filter((x) => x.table === 'ledger' || (x.table === 'contracts' && x.op !== 'update')).length, 0);
    assert.deepEqual(p.errors, []); await p.context().close();
  },
}];
