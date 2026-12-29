// 견적서: 자동 계산 · 단가표 추가 · 저장(문서함) · 작성자 명함 표시 · 모바일
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', role: 'master', email: 'a@naver.com', card_title: '전략기획2팀 / 팀장', card_phone: '010-7654-4431', card_email: 'ryan@muyi.co.kr' }],
  companies: [{ id: 'c1', name: '테스트점', rep_name: '홍길동', stage: '가망', name_key: 'x' }],
  documents: [],
};
const open = (browser, base, viewport) => adminPage(browser, base, { data: DATA, hash: '#co-c1', viewport });

module.exports = [
  {
    name: '견적서: 단가표 항목 추가 → 할인·부가세 계산 → 저장(documents) + 명함 표시',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.locator('.dr-top .btn', { hasText: '견적서' }).click();
      await p.waitForSelector('.qt-wrap');
      const sel = p.locator('.qt-pick');
      await sel.selectOption({ label: '플레이스 SEO 최적화 (1회) · 100,000원' });
      await sel.selectOption({ label: '블로그 기자단 배포 (일반) · 6,000원' });
      await p.locator('.qt-it').nth(1).locator('.r .fi').nth(2).fill('100');
      await p.locator('.qt-dmode').selectOption('pct');
      await p.locator('.qt-sec .fi[inputmode=numeric]').last().fill('10');
      // 공급가 700,000 − 10% = 630,000 · 부가세 63,000 · 합계 693,000
      const pv = await p.textContent('.q-doc');
      assert.match(pv, /700,000원/); assert.match(pv, /-70,000원/); assert.match(pv, /63,000원/); assert.match(pv, /693,000원/);
      assert.match(pv, /MUYI-\d{6}-테스트점/); assert.match(pv, /홍길동 대표님 귀하/);
      assert.match(pv, /김동환/); assert.match(pv, /전략기획2팀 \/ 팀장/); assert.match(pv, /010-7654-4431/); assert.match(pv, /ryan@muyi\.co\.kr/);
      assert.match(pv, /Head Office/); assert.doesNotMatch(pv, /보장합니다|도달 보장/);
      await p.locator('.qt-f .btn', { hasText: /^저장$/ }).click(); await p.waitForTimeout(300);
      const w = (await writes(p, 'documents')).at(-1);
      assert.equal(w.op, 'insert'); assert.equal(w.payload.kind, '견적서'); assert.equal(w.payload.company_id, 'c1');
      assert.equal(w.payload.data.total, 693000); assert.equal(w.payload.data.quote.items.length, 2);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '견적서: 선택 옵션은 합계 제외 · 빈 견적 저장 막힘 · 모바일에서 넘치지 않음',
    async run({ browser, base }) {
      const p = await open(browser, base, { width: 390, height: 800 });
      await p.locator('.dr-top .btn', { hasText: '견적서' }).click();
      await p.waitForSelector('.qt-wrap');
      await p.locator('.qt-f .btn', { hasText: /^저장$/ }).click(); await p.waitForTimeout(200);
      assert.equal((await writes(p, 'documents')).length, 0, '항목 없으면 저장 안 됨');
      await p.locator('.qt-pick').selectOption({ label: '배포용 촬영 · 200,000원' });
      await p.locator('.qt-it .opt input').check();
      assert.match(await p.textContent('.qt-sum'), /공급가액 0원/);
      assert.match(await p.textContent('.q-doc'), /선택 옵션/);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 1, '가로 넘침 ' + over);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
