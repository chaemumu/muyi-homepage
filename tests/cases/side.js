// 오늘 할 일 (admin.html renderToday): 체험단 일정은 빼고(2026-12-10~, 캘린더에서만) 나머지 계약 업체 알림은 그대로
// 2026-12-10~ 오늘 할 일 = 캘린더 탭 [체험단][계약][오늘 할 일][무이 콘텐츠] (사이드바 메뉴 없음 · 첫 화면 = 캘린더 마지막 탭)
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
  {
    name: '오늘 할 일 = 캘린더 탭(계약과 무이 콘텐츠 사이) · 사이드바 메뉴 없음 · 처음엔 이 탭',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: {}, hash: '' });
      await p.waitForSelector('#calBody .cal-seg button');
      const segs = await p.$$eval('#calBody .cal-seg button', (b) => b.map((x) => ({ t: x.textContent, on: x.classList.contains('on') })));
      assert.deepEqual(segs.map((x) => x.t), ['체험단', '계약', '오늘 할 일', '무이 콘텐츠']);
      assert.equal(segs.find((x) => x.on)?.t, '오늘 할 일', '처음 열면 오늘 할 일');
      assert.equal(await p.$$eval('.mi[data-page]', (b) => b.filter((x) => x.dataset.page === 'today').length), 0, '사이드바에 오늘 할 일 없음');
      await p.waitForFunction(() => /오늘 처리할 일/.test(document.querySelector('#calBody #todayBody')?.innerText || ''));
      assert.equal(await p.isVisible('#calBody #todayAdd'), true, '문의 등록 버튼');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 = 마지막에 보던 탭 · #today 주소는 오늘 할 일 탭으로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: {}, hash: '' });
      await p.waitForSelector('#calBody .cal-seg button');
      await p.locator('#calBody .cal-seg button', { hasText: '계약' }).click(); await p.waitForTimeout(400);
      await p.reload(); await p.waitForFunction(() => !document.getElementById('app')?.hidden);
      await p.waitForSelector('#calBody .cal-seg button.on');
      assert.equal(await p.textContent('#calBody .cal-seg button.on'), '계약', '새로고침해도 마지막 탭');
      await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(600);
      assert.equal(await p.textContent('#calBody .cal-seg button.on'), '오늘 할 일');
      assert.equal(await p.isHidden('#pg-calendar'), false);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
