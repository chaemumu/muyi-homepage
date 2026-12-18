// 계약 업체 팝업 '실행 항목': 같은 작업은 계약 여러 건을 한 줄로 합산 · 예전 이름도 통일 라벨 · 체험단은 최근 계약만
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [{ id: 'c1', name: '카페 테스트', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지' }],
  contracts: [
    { id: 'k1', company_id: 'c1', kind: '신규계약', paid_at: '2026-06-01', amount_won: 330000 },
    { id: 'k2', company_id: 'c1', kind: '재계약', paid_at: '2026-11-24', amount_won: 590000 },
  ],
  deliverables: [
    { id: 'd1', company_id: 'c1', contract_id: 'k1', item: '체험단', planned: 3, done: 3 },
    { id: 'd2', company_id: 'c1', contract_id: 'k1', item: '영수증 리뷰', planned: 30, done: 20 },
    { id: 'd3', company_id: 'c1', contract_id: 'k1', item: '인스타 타겟', planned: null, done: 0 },
    { id: 'd4', company_id: 'c1', contract_id: 'k2', item: '체험단', planned: 7, done: 0 },
    { id: 'd5', company_id: 'c1', contract_id: 'k2', item: '영수증', planned: 10, done: 2 },
    { id: 'd6', company_id: 'c1', contract_id: 'k2', item: '플레이스 SA', planned: 1, done: 0 },
    { id: 'd7', company_id: 'c1', contract_id: 'k2', item: '블로그 상위노출', planned: 4, done: 1 },
  ],
};

module.exports = [{
  name: '실행 항목: 같은 작업 합산(영수증 리뷰+영수증) · 라벨 통일(SA·타겟팅) · 체험단은 최근 계약 줄만',
  async run({ browser, base }) {
    const p = await adminPage(browser, base, { data: DATA, hash: '#co-c1' });
    await p.getByText('계약·실행', { exact: true }).first().click();
    const sec = p.locator('.dr-sec', { hasText: '실행 항목' }).first();
    await sec.waitFor({ timeout: 8000 });
    const rows = await sec.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].slice(0, 4).map((td) => td.textContent.trim())));
    assert.deepEqual(rows, [
      ['체험단', '7', '0', '7'],
      ['영수증', '40', '22', '18'],
      ['타겟팅', '—', '0', '—'],
      ['SA', '1', '0', '1'],
      ['블로그 상위노출', '4', '1', '3'],
    ]);
    assert.match(await sec.textContent(), /실행 항목 5개/);
    assert.deepEqual(p.errors, []); await p.context().close();
  },
}];
