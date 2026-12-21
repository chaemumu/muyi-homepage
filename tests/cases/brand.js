// '브랜드' 칸: 계약 업체 등록 창에서만 입력(기존 브랜드 자동완성). 가망 등록 창엔 없음, 재계약은 업체 브랜드 그대로 승계(창에 칸 없음)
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
    name: '계약 업체 등록: 브랜드 칸 입력 → 업체 저장 · 기존 브랜드 자동완성 / 가망 등록 창엔 브랜드 칸 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#clients' });
      const add = p.locator('button', { hasText: /^\+ 계약 업체 등록$/ });
      await add.waitFor({ timeout: 8000 }); await add.click();
      const box = p.locator('.pm', { hasText: '계약 업체 등록' });
      const brand = box.locator('label', { hasText: '브랜드' }).locator('input');
      await brand.waitFor();
      assert.equal(await brand.getAttribute('list'), 'crm-brand-list');
      await p.waitForFunction(() => document.querySelectorAll('#crm-brand-list option').length === 2);
      assert.deepEqual(await p.$$eval('#crm-brand-list option', (o) => o.map((x) => x.value).sort()), ['가나다식당', '라마바']);
      assert.ok(!/null/.test(await box.locator('.cat-pick').textContent()), '업종 칸에 null 글자 없음');
      await box.locator('input[placeholder="업체명 (네이버 링크로 자동)"]').fill('새 업체 테스트');
      await brand.fill('  새브랜드 ');
      await box.locator('label', { hasText: '대표 연락처' }).locator('input').fill('01012345678');
      await box.locator('input[placeholder*="naver"]').first().evaluate((i) => { i.value = 'https://naver.me/x'; });
      await box.locator('button', { hasText: /^저장하고 결제 등록/ }).click(); await p.waitForTimeout(600);
      const ins = (await writes(p, 'companies')).find((x) => x.op === 'insert');
      assert.ok(ins, '업체 저장됨');
      assert.equal(ins.payload.brand, '새브랜드');
      await p.context().close();
      const q = await adminPage(browser, base, { data: DATA, hash: '#leads' });
      const add2 = q.locator('button', { hasText: /^\+ 가망 등록$/ });
      await add2.waitFor({ timeout: 8000 }); await add2.click();
      await q.locator('.pm', { hasText: '가망 등록 · 매장 영업' }).waitFor();
      assert.equal(await q.locator('.pm label', { hasText: '브랜드' }).count(), 0, '가망 등록 창엔 브랜드 칸 없음');
      assert.deepEqual(q.errors, []); await q.context().close();
    },
  },
  {
    name: '재계약 등록: 브랜드 칸 없음 · 저장해도 업체 브랜드는 건드리지 않음(그대로 승계)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await p.evaluate(() => openCompanyPanel('c1'));
      await p.locator('.drawer button', { hasText: '재계약 등록' }).first().click();
      const box = p.locator('.pm', { hasText: '재계약 등록 · 가나다식당 본점' });
      await box.waitFor();
      assert.equal(await box.locator('label', { hasText: '브랜드' }).count(), 0);
      await box.locator('label', { hasText: '결제금액' }).locator('input').fill('1584000');
      await box.locator('button', { hasText: /^재계약 등록$/ }).click(); await p.waitForTimeout(800);
      const up = (await writes(p, 'companies')).find((x) => x.op === 'update' && x.payload.stage === '결제');
      assert.ok(up && !('brand' in up.payload), '업체 브랜드 그대로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '브랜드 자동완성: 브랜드 업체 1,000곳 넘어도 전부 목록에',
    async run({ browser, base }) {
      const companies = Array.from({ length: 1005 }, (_, i) => ({ id: 'b' + String(i).padStart(4, '0'), name: '업체' + i, brand: '브랜드' + i, stage: '결제', run_status: '진행 중' }));
      const p = await adminPage(browser, base, { data: { ...DATA, companies }, hash: '#clients' });
      const add = p.locator('button', { hasText: /^\+ 계약 업체 등록$/ });
      await add.waitFor({ timeout: 8000 }); await add.click();
      await p.waitForFunction(() => document.querySelectorAll('#crm-brand-list option').length === 1005, null, { timeout: 8000 });
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
