// 뉴스레터 구독자: 타일 집계 · 상태 필터 · 수신거부 · 재확인 · 직접 추가(동의 경로 필수)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const NOW = '2026-12-17T01:00:00Z';
const sub = (id, email, at, x = {}) => ({ id, email, name: null, company: null, source: 'expo-event', consented_at: at, reconfirmed_at: null, unsubscribed_at: null, unsub_reason: null, consent_note: '신청서 뉴스레터 수신 동의 (expo-event)', ...x });
const data = {
  newsletter_subscribers: [
    sub('n1', 'kim@brand.kr', '2026-12-10T02:00:00Z', { name: '김대표', company: '가나다돈카츠' }),
    sub('n2', 'lee@cafe.kr', '2026-11-03T02:00:00Z', { source: 'manual' }),
    sub('n3', 'old@shop.kr', '2024-12-01T02:00:00Z'),
    sub('n4', 'bye@shop.kr', '2026-10-01T02:00:00Z', { unsubscribed_at: '2026-12-01T02:00:00Z', unsub_reason: '본인 요청' }),
  ],
};

module.exports = [
  {
    name: '뉴스레터: 타일 집계 · 기본은 구독 중만 · 2년 가까운 구독자는 재확인 필요',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#news', data, now: NOW });
      await p.waitForSelector('.nl-row[data-id]');
      assert.deepEqual(await p.locator('.nl-tile .v').allTextContents(), ['3', '1', '1', '1']);
      assert.equal(await p.locator('.nl-row[data-id]').count(), 3);
      assert.equal(await p.locator('.nl-row[data-id="n3"] .nl-st').textContent(), '재확인 필요');
      await p.locator('.nl-bar select').selectOption('off');
      assert.deepEqual(await p.locator('.nl-row[data-id] .nl-em').allTextContents(), ['bye@shop.kr']);
      await p.locator('.nl-bar select').selectOption('all');
      await p.locator('.nl-bar .q').fill('가나다');
      assert.deepEqual(await p.locator('.nl-row[data-id] .nl-em').allTextContents(), ['kim@brand.kr']);
      assert.equal(await p.locator('.mi[data-page="news"]').getAttribute('class'), 'mi active');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '뉴스레터: 수신거부 · 재확인 완료 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#news', data, now: NOW });
      await p.waitForSelector('.nl-row[data-id]');
      await p.locator('.nl-row[data-id="n1"] .btn', { hasText: '수신거부' }).click();
      await p.locator('.nl-pm select').selectOption('메일 반송(주소 오류)');
      await p.locator('.nl-pm .f .btn.primary').click(); await p.waitForTimeout(300);
      let w = await writes(p, 'newsletter_subscribers');
      assert.equal(w.length, 1); assert.equal(w[0].op, 'update'); assert.equal(w[0].filt.id, 'n1');
      assert.ok(w[0].payload.unsubscribed_at); assert.equal(w[0].payload.unsub_reason, '메일 반송(주소 오류)');
      await p.waitForSelector('.nl-row[data-id="n3"]');
      await p.locator('.nl-row[data-id="n3"] .btn', { hasText: '재확인 완료' }).click(); await p.waitForTimeout(300);
      w = await writes(p, 'newsletter_subscribers');
      assert.equal(w[1].filt.id, 'n3'); assert.ok(w[1].payload.reconfirmed_at); assert.ok(!('unsubscribed_at' in w[1].payload));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '뉴스레터: 직접 추가는 이메일 형식·동의 경로 필수 · 소문자로 upsert',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#news', data, now: NOW });
      await p.waitForSelector('.nl-row[data-id]');
      await p.locator('.nl-bar .btn', { hasText: '구독자 추가' }).click();
      const [em, nm, co, note] = await p.locator('.nl-pm input').all();
      await em.fill('not-an-email'); await p.locator('.nl-pm .f .btn.primary').click(); await p.waitForTimeout(150);
      assert.match(await p.locator('.nl-pm .err').textContent(), /이메일/);
      await em.fill('New@Brand.KR'); await nm.fill('박실장'); await p.locator('.nl-pm .f .btn.primary').click(); await p.waitForTimeout(150);
      assert.match(await p.locator('.nl-pm .err').textContent(), /동의 경로/);
      assert.equal((await writes(p, 'newsletter_subscribers')).length, 0);
      await co.fill('라마바치킨'); await note.fill('12/17 전화 상담 중 구두 동의');
      await p.locator('.nl-pm .f .btn.primary').click(); await p.waitForTimeout(300);
      const w = await writes(p, 'newsletter_subscribers');
      assert.equal(w.length, 1); assert.equal(w[0].op, 'upsert');
      assert.equal(w[0].payload.email, 'new@brand.kr'); assert.equal(w[0].payload.source, 'manual');
      assert.equal(w[0].payload.consent_note, '12/17 전화 상담 중 구두 동의'); assert.equal(w[0].payload.unsubscribed_at, null);
      assert.equal(await p.locator('.nl-pm').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
