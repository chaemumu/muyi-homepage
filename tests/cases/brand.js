// '브랜드' 칸: 가망·계약 업체 등록 창과 결제·재계약 등록 창에서 바로 입력 (기존 브랜드 자동완성)
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [
    { id: 'c1', name: '가나다식당 본점', brand: '가나다식당', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지' },
    { id: 'c2', name: '라마바 카페', brand: '라마바', stage: '가망' },
  ],
  contracts: [{ id: 'k1', company_id: 'c1', kind: '신규계약', paid_at: '2026-06-01', amount_won: 1000000 }],
};
const writes = (p, t) => p.evaluate((t) => window.__writes.filter((x) => x.table === t), t);

module.exports = [
  {
    name: '가망 등록: 브랜드 칸 입력 → 업체 저장 · 기존 브랜드 자동완성 목록',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#leads' });
      const add = p.locator('button', { hasText: /^\+ 가망 등록$/ });
      await add.waitFor({ timeout: 8000 }); await add.click();
      const box = p.locator('.pm', { hasText: '가망 등록 · 매장 영업' });
      const brand = box.locator('label', { hasText: '브랜드' }).locator('input');
      await brand.waitFor();
      assert.equal(await brand.getAttribute('list'), 'crm-brand-list');
      await p.waitForFunction(() => document.querySelectorAll('#crm-brand-list option').length === 2);
      assert.deepEqual(await p.$$eval('#crm-brand-list option', (o) => o.map((x) => x.value).sort()), ['가나다식당', '라마바']);
      await box.locator('input[placeholder="업체명 (네이버 링크로 자동)"]').fill('새 업체 테스트');
      await brand.fill('  새브랜드 ');
      await box.locator('label', { hasText: '대표 연락처' }).locator('input').fill('01012345678');
      await box.locator('input[placeholder*="naver"], input[placeholder*="네이버"]').first().evaluate((i) => { i.value = 'https://naver.me/x'; });
      await box.locator('button', { hasText: /^저장$/ }).click(); await p.waitForTimeout(600);
      const ins = (await writes(p, 'companies')).find((x) => x.op === 'insert');
      assert.ok(ins, '업체 저장됨: ' + await box.locator('.err, .pm-err').allTextContents().catch(() => ''));
      assert.equal(ins.payload.brand, '새브랜드');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '재계약 등록: 브랜드 = 업체 브랜드로 미리 채움 · 바꾸면 업체 브랜드 변경 + 변경 이력',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await p.evaluate(() => openCompanyPanel('c1'));
      await p.locator('.drawer button', { hasText: '재계약 등록' }).first().click();
      const box = p.locator('.pm', { hasText: '재계약 등록 · 가나다식당 본점' });
      const brand = box.locator('label', { hasText: '브랜드' }).locator('input');
      assert.equal(await brand.inputValue(), '가나다식당');
      await brand.fill('가나다');
      await box.locator('label', { hasText: '결제금액' }).locator('input').fill('1584000');
      await box.locator('button', { hasText: /^재계약 등록$/ }).click(); await p.waitForTimeout(800);
      const up = (await writes(p, 'companies')).find((x) => x.op === 'update' && x.payload.stage === '결제');
      assert.equal(up.payload.brand, '가나다');
      const ev = (await writes(p, 'company_events')).map((x) => x.payload.body);
      assert.ok(ev.some((b) => /브랜드: 가나다식당 → 가나다/.test(b)), '변경 이력 기록');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
