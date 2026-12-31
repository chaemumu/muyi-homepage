// 문의 유입 성과: 채널 필터(문의함) + 월·일·채널·경로별 집계 화면 (읽기 전용 — 쓰기 없음)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
const contacts = [
  { id: 'k1', created_at: d(1), name: '광고고객', phone: '010-1111-2222', source: 'local-business-diagnosis', status: '계약', meta: { utm: { utm_source: 'meta', utm_campaign: 'c1' }, click: {} } },
  { id: 'k2', created_at: d(2), name: '전화고객', phone: '010-3333-4444', source: 'manual', status: '상담중', meta: { channel: '네이버 검색', route: '전화' } },
  { id: 'k4', created_at: d(1), name: '네이버광고', phone: '010-7777-8888', source: 'local-business-diagnosis', status: '신규', meta: { trace: { ref: 'search.naver.com/', landing: '/local-business', n: { n_media: 'ad', n_keyword: '미용실마케팅', n_rank: '1' } } } },
  { id: 'k5', created_at: d(1), name: '불일치고객', phone: '010-9999-0000', source: 'manual', status: '신규', meta: { channel: '인스타그램', route: '전화', trace: { ref: 'search.naver.com/', landing: '/' } } },
  { id: 'k6', created_at: d(1), name: '플레이스고객', phone: '010-2222-3333', source: 'local-business-diagnosis', status: '신규', meta: { utm: { utm_source: 'naver', utm_medium: 'place' } } },
  { id: 'k7', created_at: d(1), name: '검색광고고객', phone: '010-4444-5555', source: 'index-b2b-contact', status: '신규', meta: { utm: { utm_source: 'naver', utm_medium: 'cpc', utm_campaign: '파워링크' } } },
  { id: 'k3', created_at: d(3), name: '모름고객', phone: '010-5555-6666', source: 'index-b2b-contact', status: '신규', meta: {} },
];

module.exports = [
  {
    name: '문의함: 유입 채널로 걸러 보기',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { contacts }, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('#list > tr').count(), 6, '진행중 탭: 계약 건은 종료 보관함');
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
      assert.match(t, /메타 광고/); assert.match(t, /네이버 플레이스/); assert.match(t, /네이버 검색광고/); assert.match(t, /네이버 검색/); assert.match(t, /\(미확인\)/); assert.match(t, /무료 진단 신청/);
      assert.equal(await p.locator('#inflowBody .kpi-val').first().innerText(), '7');
      assert.equal((await writes(p)).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의 유입 성과: 유입 대조(네이버 광고 키워드 · 불일치 표시)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { contacts }, hash: '#inflow' });
      await p.waitForSelector('.if-tbl');
      const t = await p.innerText('#inflowBody');
      assert.match(t, /유입 경로 대조/); assert.match(t, /네이버 검색광고/); assert.match(t, /검색한 말 미용실마케팅/);
      assert.match(t, /다름 1/);
      await p.click('text=/^다름 1$/');
      assert.match(await p.innerText('#inflowBody'), /불일치고객/);
      assert.equal((await writes(p)).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의 상세: 유입 경로(어느 폼·어떻게 들어왔나·검색한 말) 표시 · 쓰기 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { contacts }, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      await p.locator('#list > tr', { hasText: '네이버광고' }).click();
      await p.waitForSelector('.flow-r');
      const t = await p.innerText('.panel .flow');
      assert.match(t, /소상공인 페이지/); assert.match(t, /네이버 검색광고/); assert.match(t, /미용실마케팅/); assert.match(t, /처음 본 페이지\s*\/local-business/);
      assert.equal((await writes(p)).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
