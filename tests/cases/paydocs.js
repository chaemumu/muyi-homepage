// 결제 체크리스트 개편: 항목 지우기·되살리기 · 카드 입력 · 서류 목록 · 계약서 항목 제거
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [{ id: 'c1', name: '테스트점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', name_key: 'x', ck_hidden: ['세금계산서 발행'] }],
  documents: [{ id: 'd1', company_id: 'c1', kind: '견적서', title: '견적', created_at: '2026-12-10T01:00:00Z', file_path: 'c1/a.webp', data: { pages: ['c1/a.webp'], bytes: 40000 } }],
};
const open = (browser, base, viewport) => adminPage(browser, base, { data: DATA, hash: '#co-c1', viewport });

module.exports = [
  {
    name: '체크리스트: 계약서 항목 없음 · 지운 항목은 빠지고 되살리기 가능 · 지우기 저장',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.waitForSelector('.ck-list');
      const labels = await p.locator('.ck b').allTextContents();
      assert.ok(!labels.includes('계약서 업로드') && !labels.includes('세금계산서 발행'), labels.join());
      assert.match(await p.textContent('.ck-gone'), /지운 항목 1개[\s\S]*세금계산서 발행/);
      await p.locator('.ck', { hasText: '모집글 가이드라인 작성' }).locator('.ck-x').click(); await p.waitForTimeout(300);
      let w = await writes(p, 'companies');
      assert.deepEqual(w.at(-1).payload.ck_hidden, ['세금계산서 발행', '모집글 가이드라인 작성']);
      await p.locator('.ck-gone .btn', { hasText: '세금계산서 발행' }).click(); await p.waitForTimeout(300);
      w = await writes(p, 'companies');
      assert.ok(!w.at(-1).payload.ck_hidden.includes('세금계산서 발행'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '서류 탭: 카드 입력(법인/개인·CVC·기타) 저장 · 서류 목록 · 필수 검증',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.locator('.dr-tabs button', { hasText: '가이드라인·서류' }).click();
      await p.waitForSelector('.dc-row');
      assert.match(await p.textContent('.dc-row'), /견적서/);
      await p.locator('.btn', { hasText: '+ 카드 정보 입력' }).click();
      await p.locator('.cd-form .btn.primary').click(); await p.waitForTimeout(150);
      assert.equal((await writes(p, 'payment_cards')).length, 0, '필수값 없으면 저장 안 됨');
      const f = p.locator('.cd-form');
      await f.locator('select').selectOption('개인');
      await f.locator('input').nth(0).fill('신한'); await f.locator('input').nth(1).fill('1234123412341234');
      await f.locator('input').nth(2).fill('1228'); await f.locator('input').nth(3).fill('일시불');
      await f.locator('input').nth(4).fill('123'); await f.locator('input').nth(5).fill('법인명의');
      await f.locator('.btn.primary').click(); await p.waitForTimeout(300);
      const w = (await writes(p, 'payment_cards'))[0].payload;
      assert.equal(w.card_number, '1234-1234-1234-1234'); assert.equal(w.expiry, '12/28'); assert.equal(w.payer_type, '개인'); assert.equal(w.cvc, '123'); assert.equal(w.memo, '법인명의');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '서류 업로드: 사진 → 변환 저장(견적서) · 사업자등록증은 AI 확인 창 거침',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.evaluate(() => { window.__fnData = { 'biz-ocr': { fields: { brn: '220-81-62517', company_name: '테스트점', rep_name: '홍길동', unclear: [] } } }; });
      await p.locator('.dr-tabs button', { hasText: '가이드라인·서류' }).click();
      await p.waitForSelector('.dc-row');
      // 1x1 PNG
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await p.evaluate(() => {
        const it = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y] });
        window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => ({ getTextContent: async () => ({ items: [it('견적서', 200, 800), it('품목', 50, 700), it('금액', 300, 700), it('체험단 15회', 50, 680), it('1,584,000원', 300, 680)] }) }) }) }) };
      });
      let [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.btn', { hasText: '+ 견적서' }).click()]);
      await fc.setFiles({ name: 'q.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(300);
      assert.equal((await writes(p, 'documents')).length, 0, '견적서는 PDF만');
      [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.btn', { hasText: '+ 견적서' }).click()]);
      await fc.setFiles({ name: 'q.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }); await p.waitForTimeout(800);
      const d = (await writes(p, 'documents'))[0].payload;
      assert.equal(d.kind, '견적서'); assert.equal(d.data.mode, 'text'); assert.ok(!d.file_path);
      assert.match(d.body, /품목\s+금액\n체험단 15회\s+1,584,000원/, d.body);
      [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.btn', { hasText: '+ 사업자등록증' }).click()]);
      await fc.setFiles({ name: 'b.png', mimeType: 'image/png', buffer: png });
      await p.waitForSelector('.pm .dc-edit'); assert.equal(await p.locator('.pm .dc-edit input').first().inputValue(), '220-81-62517');
      await p.locator('.pm .btn.primary').click(); await p.waitForTimeout(800);
      const b = (await writes(p, 'documents')).find((w) => w.payload.kind === '사업자등록증').payload;
      assert.equal(b.data.fields.rep_name, '홍길동'); assert.match(b.body, /사업자등록번호: 220-81-62517/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '체크리스트 [입력]: 견적서는 바로 파일 선택창 · 카드는 서류 탭으로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { ...DATA, documents: [] }, hash: '#co-c1' });
      await p.waitForSelector('.ck-list');
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.ck', { hasText: '견적서 업로드' }).locator('.btn', { hasText: '입력' }).click()]);
      assert.ok(fc, '파일 선택창');
      await p.locator('.ck', { hasText: '카드 정보 입력' }).locator('.btn', { hasText: '입력' }).click();
      await p.waitForSelector('.cd-form', { state: 'attached' });
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모바일: 서류 탭 가로 넘침 없음',
    async run({ browser, base }) {
      const p = await open(browser, base, { width: 390, height: 800 });
      await p.locator('.dr-tabs button', { hasText: '가이드라인·서류' }).click();
      await p.waitForSelector('.dc-row');
      await p.locator('.btn', { hasText: '+ 카드 정보 입력' }).click();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '가로 스크롤');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
