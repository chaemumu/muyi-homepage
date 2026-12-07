// 재계약 파이프라인: 담당자별 목록 · 연락 결과 기록(renew_calls) · 확정·보류는 연락 필요에서 빠짐
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const NOW = '2026-12-07T01:00:00Z';
const day = (n) => new Date(Date.parse('2026-12-07') + n * 864e5).toISOString().slice(0, 10);
const co = (id, name, owner, n) => ({ id, name, stage: '결제', run_status: '진행 중', manager_owner_name: owner, next_renew_due: day(n) });
const data = {
  companies: [co('c1', '가나다식당', '김동환', 3), co('c2', '라마바카페', '김동환', 20), co('c3', '사아자헤어', '유기림', -2), co('c4', '차카타치킨', null, 10), co('c5', '먼 업체', '김동환', 80)],
  renew_calls: [{ id: 'r1', company_id: 'c3', result: '확정', memo: '15회 재계약', created_by_name: '유기림', created_at: '2026-12-05T01:00:00Z' }],
};

module.exports = [
  {
    name: '재계약: 담당자별로 모이고 확정은 접힘 · 30일 밖은 안 나옴',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#renew', data, now: NOW });
      await p.waitForSelector('.rn-row');
      assert.equal(await p.locator('.rn-grp:not(.rn-fold) .rn-row').count(), 3);
      assert.deepEqual(await p.locator('.rn-gh span:first-child').allTextContents(), ['김동환', '미배정']);
      assert.equal(await p.locator('.rn-fold summary').first().textContent(), '확정 완료 1');
      assert.ok(!(await p.content()).includes('먼 업체'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '재계약: 통화 기록 저장 · 보류는 날짜 필수 · 확정 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#renew', data, now: NOW });
      await p.waitForSelector('.rn-row');
      const row = p.locator('.rn-row[data-co="c1"]');
      await row.locator('.memo').fill('다음 주 결정'); await row.locator('.btn').click(); await p.waitForTimeout(300);
      let w = await writes(p, 'renew_calls');
      assert.equal(w.length, 1); assert.equal(w[0].payload.result, '통화'); assert.equal(w[0].payload.company_id, 'c1'); assert.equal(w[0].payload.memo, '다음 주 결정');
      const r2 = p.locator('.rn-row[data-co="c2"]');
      await r2.locator('select').selectOption('보류'); assert.ok(await r2.locator('.on').inputValue());
      await r2.locator('.on').fill(''); await r2.locator('.btn').click(); await p.waitForTimeout(200);
      assert.equal((await writes(p, 'renew_calls')).length, 1, '보류는 다시 연락할 날 없으면 저장 안 됨');
      await r2.locator('.on').fill('2026-12-14'); await r2.locator('.btn').click(); await p.waitForTimeout(300);
      w = await writes(p, 'renew_calls'); assert.equal(w[1].payload.result, '보류'); assert.equal(w[1].payload.next_on, '2026-12-14');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
