// 문의 유입 성과: 채널 필터(문의함) + 월·일·채널·경로별 집계 화면 (읽기 전용 — 쓰기 없음)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
const contacts = [
  { id: 'k1', created_at: d(1), name: '광고고객', phone: '010-1111-2222', source: 'local-business-diagnosis', status: '계약', meta: { utm: { utm_source: 'meta', utm_campaign: 'c1' }, click: {} } },
  { id: 'k2', created_at: d(2), name: '전화고객', phone: '010-3333-4444', source: 'manual', status: '상담중', meta: { channel: '네이버 검색', route: '전화' } },
  { id: 'k3', created_at: d(3), name: '모름고객', phone: '010-5555-6666', source: 'index-b2b-contact', status: '신규', meta: {} },
];

module.exports = [
  {
    name: '문의함: 유입 채널로 걸러 보기',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { contacts }, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('#list > tr').count(), 2, '진행중 탭: 계약 건은 종료 보관함');
      await p.selectOption('#chSel', '네이버 검색');
      assert.equal(await p.locator('#list > tr').count(), 1);
      await p.selectOption('#chSel', '(미확인)');
      assert.match(await p.innerText('#list'), /모름고객/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의 유입 성과: 채널·경로·월별 집계 · 쓰기 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { contacts }, hash: '#inflow' });
      await p.waitForSelector('.if-tbl');
      const t = await p.innerText('#inflowBody');
      assert.match(t, /메타 광고/); assert.match(t, /네이버 검색/); assert.match(t, /\(미확인\)/); assert.match(t, /무료진단 폼/);
      assert.equal(await p.locator('#inflowBody .kpi-val').first().innerText(), '3');
      assert.equal((await writes(p)).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
