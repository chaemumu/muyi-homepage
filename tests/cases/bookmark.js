// 리뷰노트 북마크 (crm-camp.js rnGrab, bm 12~): 가짜 리뷰노트 화면에서 읽어 복사만 함 (CRM으로 보내지 않음 — 리뷰노트 CSP)
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../lib');

const SRC = fs.readFileSync(path.join(ROOT, 'assets/crm-camp.js'), 'utf8');
const RN = SRC.slice(SRC.indexOf('  function rnGrab() {'), SRC.indexOf('  const RN_FN = ')).trim().replace(/^function rnGrab\(\)/, 'function ()');
const CAMP = 1234567; // 주소 숫자는 4자리 이상이어야 캠페인 번호로 인식

async function bookmark(browser, o = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message));
  const out = [];
  await page.addInitScript(() => { window.__copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied.push(t); } } }); });
  await page.route('https://www.reviewnote.co.kr/**', (r) => {
    const u = r.request().url();
    if (/\/api\/campaign\?id=/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { id: CAMP, title: '[서울] 테스트 지점 체험단', applyStartAt: '2026-11-10', reviewEndAt: '2026-12-24' } }) });
    if (/selectedApplies/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ objects: [{ id: 1, name: '김가', phone: '010-1111-2222', blogUrl: 'https://blog.naver.com/aaa' }] }) });
    if (o.applies && /\/applies$/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ objects: o.applies }) });
    if (/\/api\//.test(u)) return r.fulfill({ status: 404, body: '{}' });
    return r.fulfill({ contentType: 'text/html', body: '<html><body><h1>테스트 지점 체험단</h1></body></html>' });
  });
  page.on('request', (q) => { if (!/reviewnote\.co\.kr/.test(q.url())) out.push(q.url()); });
  await page.goto(`https://www.reviewnote.co.kr/users/campaigns/${CAMP}`);
  await page.evaluate(`(${RN})()`);
  await page.waitForSelector('#muyi-rn [data-cp]', { timeout: 15000 });
  return { page, out };
}
const copied = async (page) => { await page.waitForFunction(() => window.__copied.length, null, { timeout: 3000 }); const t = await page.evaluate(() => window.__copied.at(-1)); assert.match(t, /^MUYI-RN:/); return JSON.parse(t.slice(8)); };

module.exports = [
  {
    name: '북마크(bm 12): 명단·마감일을 복사만 하고 CRM으로 보내지 않음',
    async run({ browser }) {
      const { page, out } = await bookmark(browser);
      const t = await page.innerText('#muyi-rn');
      assert.match(t, /테스트 지점 체험단/); assert.match(t, /선정 1명/); assert.match(t, /리뷰노트 마감일 2026-12-24/);
      const j = await copied(page);
      assert.equal(j.bm, 12); assert.equal(String(j.id), String(CAMP)); assert.equal(j.dates.reviewEndAt, '2026-12-24'); assert.equal(j.rows.length, 1);
      await page.click('#muyi-rn [data-cp]'); await page.waitForTimeout(200);
      assert.match(await page.innerText('#muyi-rn [data-cp]'), /복사됨/);
      assert.deepEqual(out, [], '리뷰노트 밖으로 나가는 요청 없음');
      assert.ok(!/__RN_KEY__|__RN_FN__|rn-import/.test(RN), '북마크에 키·저장 주소 없음');
      assert.deepEqual(page.errors, []); await page.context().close();
    },
  },
  {
    name: '북마크: 리뷰노트에서 취소한 사람도 같이 복사 (__cancel) · 화면에 취소 인원',
    async run({ browser }) {
      const { page } = await bookmark(browser, { applies: [{ id: 1, name: '김가', status: 'SELECTED' }, { id: 9, name: '박취소', phone: '010-9999-0000', blogUrl: 'https://blog.naver.com/ccc', status: 'CANCELED' }] });
      const j = await copied(page);
      assert.equal(j.rows.length, 2, '선정 1 + 취소 1 (선정 목록과 겹치는 사람은 한 번만)');
      assert.equal(j.rows.find((r) => r.name === '박취소').__cancel, true); assert.equal(j.nCx, 1);
      assert.match(await page.innerText('#muyi-rn'), /취소 1명 같이 복사/);
      assert.deepEqual(page.errors, []); await page.context().close();
    },
  },
  {
    name: '북마크: 취소 인원을 못 찾으면 안내',
    async run({ browser }) {
      const { page } = await bookmark(browser);
      assert.match(await page.innerText('#muyi-rn'), /취소 인원을 리뷰노트에서 못 찾음/);
      await page.context().close();
    },
  },
];
