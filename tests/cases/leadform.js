// 메인(/)·로컬(/local-business) 문의 흐름: 버튼이 보이는지 · 폼 순서 · 서비스 펼침 · '통화 없이' 약속
const assert = require('node:assert/strict');

/* 외부 스크립트(gsap·three)는 테스트 환경에 없어도 폼은 동작해야 함 → 빈 응답 */
async function open(browser, url, viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 768, isMobile: viewport.width < 768 });
  const page = await ctx.newPage();
  page.posts = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => {
    if (/functions\/v1\/contact/.test(r.request().url()) && r.request().method() === 'POST') page.posts.push(JSON.parse(r.request().postData()));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' });
  });
  await page.goto(url);
  return page;
}
const click = (page, s) => page.evaluate((q) => document.querySelector(q).click(), s);
const MO = { width: 360, height: 740 }, PC = { width: 1440, height: 900 };

module.exports = [
  {
    name: '메인: 첫 화면 [무료 진단 받기]가 투명하지 않음 (PC 버튼 자체의 opacity)',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', PC);
      assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('enter-btn')).opacity), '1');
      await p.context().close();
    },
  },
  {
    name: '메인 HTML: 폼은 문의 종류 → 담당자 정보(바로 제출) → 추가 정보(선택) 순서, 전화번호는 링크',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', MO);
      const r = await p.evaluate(() => ({
        contact: document.querySelector('[name=phone]').closest('.ct-step').dataset.step,
        budget: document.getElementById('ctBudGrid').closest('.ct-step').dataset.step,
        file: document.getElementById('f-file').closest('.ct-step').dataset.step,
        steps: document.querySelectorAll('.ct-step').length,
        tel: !!document.querySelector('.ct-footer-meta a[href="tel:07088338210"]'),
      }));
      assert.deepEqual(r, { contact: '2', budget: '3', file: '3', steps: 3, tel: true });
      await p.context().close();
    },
  },
  {
    name: "로컬: '통화 없이'를 고르면 전화·녹음 동의가 빠지고, 업종 화면(?biz=cafe)에서도 표시가 message 맨 앞",
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/local-business.html?biz=cafe', MO);
      await p.waitForSelector('#step2.on');
      assert.equal(await p.locator('#agreeCall').isVisible(), true);
      await p.fill('#f-store', '테스트'); await p.fill('#f-phone', '01000000000');
      await click(p, '#f-nocall');
      assert.equal(await p.evaluate(() => document.getElementById('agreeCall').hidden && document.getElementById('ctTime').hidden), true);
      await click(p, '#f-agree'); await click(p, '#sbtn');
      await p.waitForSelector('#muyi-success-overlay');
      assert.equal(p.posts.length, 1);
      assert.ok(p.posts[0].message.startsWith('[통화 없이 리포트만 요청]'), p.posts[0].message);
      assert.match(await p.locator('#muyi-success-overlay').innerText(), /전화는 드리지 않을게요/);
      assert.equal(await p.evaluate(() => document.getElementById('agreeCall').hidden), false, '다음 신청을 위해 원래대로');
      await p.context().close();
    },
  },
  {
    name: '로컬 모바일: 업종을 고르면 신청 버튼이 첫 화면 안, 사례 설명이 보임',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/local-business.html', MO);
      await p.locator('#bizGrid .biz-b').first().click();
      await p.waitForFunction(() => { const r = document.getElementById('sbtn').getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }, null, { timeout: 5000 });
      assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.cs-d')).display), 'none');
      await p.context().close();
    },
  },
];
