// 오늘 할 일: 섹션 바로가기(건수·이동) + 업체를 눌러도 화면 이동 없이 상세 패널만 열림
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const NOW = '2026-12-07T01:00:00Z';
const data = {
  crm_settings: [{ key: 'camp_start', value: '2026-11-16' }],
  companies: [
    { id: 'c1', name: '확인식당', stage: '결제', run_status: '진행 중', needs_review: true, archived: false, review_reason: '구분 없음', sales_owner: 'u1' },
    { id: 'c2', name: '체크카페', stage: '결제', run_status: '진행 중', archived: false },
  ],
  contracts: [{ id: 't1', company_id: 'c2', kind: '결제', paid_at: '2026-12-01', handover_at: null, tax_invoice: '발행 필요' }],
};

module.exports = [
  {
    name: '오늘 할 일: 바로가기 칩이 건수와 함께 보이고 누르면 그 섹션으로 이동',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, now: NOW });
      await p.waitForSelector('.todo-jump button');
      await p.waitForFunction(() => /체크리스트/.test(document.querySelector('.todo-jump')?.textContent) && !/…/.test(document.querySelector('.todo-jump').textContent), null, { timeout: 5000 });
      const chips = await p.locator('.todo-jump button').allTextContents();
      assert.ok(chips.some((t) => /결제 체크리스트 미완료\d/.test(t)), chips.join('|'));
      assert.ok(chips.some((t) => /확인 필요\d/.test(t)), chips.join('|'));
      const topOf = () => p.evaluate(() => [...document.querySelectorAll('.todo-sec')].find((x) => /결제 체크리스트/.test(x.textContent)).getBoundingClientRect().top);
      const before = await topOf();
      await p.locator('.todo-jump button', { hasText: '결제 체크리스트' }).click(); await p.waitForTimeout(900);
      const top = await topOf();
      assert.ok(top < before || before < 200, `섹션이 위로 이동: ${before} → ${top}`);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '오늘 할 일: 업체를 눌러도 오늘 할 일에 머물고 패널만 열림 · 닫으면 그대로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, now: NOW });
      await p.waitForSelector('.todo-row strong');
      await p.locator('.todo-sec', { hasText: '확인 필요' }).locator('.todo-row').first().click();
      await p.waitForSelector('.drawer .dr-top h2');
      assert.equal(await p.textContent('.drawer .dr-top h2'), '확인식당');
      assert.equal(await p.evaluate(() => !document.querySelector('#calBody #todayWrap')), false, '오늘 할 일 화면 유지');
      assert.ok(!(await p.evaluate(() => location.hash)).startsWith('#co-'), '주소 안 바뀜');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      assert.equal(await p.locator('.drawer').count(), 0);
      assert.equal(await p.evaluate(() => !document.querySelector('#calBody #todayWrap')), false);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
