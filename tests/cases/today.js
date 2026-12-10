// 오늘 할 일 (admin.html renderToday): 체험단 일정은 빼고(2026-12-10~, 캘린더에서만) 나머지 계약 업체 알림은 그대로
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

module.exports = [
  {
    name: '오늘 할 일: 체험단 일정 구역·숫자 없음 · 다른 계약 업체 구역은 그대로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { companies: [{ id: 'c1', name: '테스트 지점', stage: '결제', run_status: '진행 중', recruit_days: [new Date().getDate()] }] }, hash: '#today' });
      await p.waitForFunction(() => /재계약 임박/.test(document.getElementById('todayBody')?.innerText || ''), null, { timeout: 10000 });
      await p.waitForTimeout(500);
      const t = await p.innerText('#todayBody');
      assert.doesNotMatch(t, /체험단 일정/); assert.doesNotMatch(t, /체험단 \d/, 'KPI에 체험단 숫자 없음');
      assert.match(t, /실행 소진/); assert.match(t, /포스팅 마감 지남/); assert.match(t, /재계약 임박/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
