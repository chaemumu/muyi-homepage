// 문의함: 사업자등록증 칸 없음 · 유입(채널 → 경로) 표시 · 컨택 3회 전 '종료' 차단(거절 예외)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const now = new Date().toISOString();
const contacts = [
  { id: 'k1', created_at: now, name: '광고고객', phone: '010-1111-2222', source: 'local-business-diagnosis', status: '상담중', meta: { utm: { utm_source: 'meta', utm_campaign: 'c1' }, click: {} } },
  { id: 'k2', created_at: now, name: '전화고객', phone: '010-3333-4444', source: 'manual', status: '상담중', meta: { channel: '네이버 검색', route: '전화' } },
];
const ev = (id, kind, body) => ({ id: Math.random().toString(36).slice(2), contact_id: id, actor: 'u1', kind, body, created_at: now });
const data = { contacts, contact_events: [ev('k1', 'call', '부재'), ev('k1', 'call', '통화성공')] };

module.exports = [
  {
    name: '문의함: 유입 채널→경로 표시, 사업자등록증 칸 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      const t = await p.innerText('#list');
      assert.match(t, /메타 광고[\s\S]*무료진단 폼/); assert.doesNotMatch(t, /미확인/); assert.match(t, /네이버 검색[\s\S]*전화/);
      await p.locator('#list tr').first().click();
      await p.waitForSelector('.panel');
      const pt = await p.innerText('.panel'); assert.doesNotMatch(pt, /사업자등록증/); assert.match(pt, /컨택 2\/3회/); assert.equal(await p.locator('.panel .meta').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 채널 선택 + 결과 → 상태·다음 연락 자동, 메모와 결과를 한 번에 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').nth(1).click(); await p.waitForSelector('.panel');
      assert.equal(await p.locator('button:has-text("기록 저장")').count(), 0);
      await p.selectOption('.panel-r select[aria-label="채널"]', '카톡');
      await p.fill('.panel-r textarea', '답장 기다림');
      await p.click('.panel-r .seg button:has-text("무응답")');
      await p.waitForTimeout(400);
      const w = JSON.stringify(await writes(p, ''));
      assert.match(w, /부재/); assert.match(w, /next_contact_at/); assert.match(w, /무응답 · 카톡 · 답장 기다림/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 보기 선택 하나로 상태·내 담당 필터 (상태 탭 줄 없음)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('#pipeline').count(), 0);
      assert.equal(await p.locator('#list tr').count(), 2);
      await p.selectOption('#scope', 'st:상담중');
      assert.equal(await p.locator('#list tr').count(), 2); // k1,k2 모두 상담중
      await p.selectOption('#scope', 'unassigned');
      assert.ok((await p.locator('#list tr').count()) >= 1);
      await p.selectOption('#scope', 'st:종료');
      assert.match(await p.innerText('#list'), /조건에 맞는 문의가 없습니다/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 컨택 3회 전 종료 막힘 · 거절은 예외',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      await p.evaluate(() => { const s = document.querySelector('.panel-r select[aria-label="상태"]'); s.value = '종료'; s.dispatchEvent(new Event('change')); });
      assert.match(await p.innerText('#toast'), /컨택 3회 이상/);
      assert.equal((await writes(p, 'contacts')).length, 0);
      await p.click('.panel-r .seg button:has-text("거절")');
      await p.waitForTimeout(400);
      assert.ok((await writes(p, 'contacts')).some((w) => JSON.stringify(w).includes('종료')), '거절은 종료 저장됨');
      assert.ok((await writes(p, 'contact_events')).some((w) => JSON.stringify(w).includes('거절')), '거절 기록됨');
      await p.context().close();
    },
  },
];
