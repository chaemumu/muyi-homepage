// 정산 계산 (assets/crm-settle.js): 인센 · 원천세 3.3% (3% + 0.3% 각 10원 절사)
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

module.exports = [
  {
    name: '인센 = (결제 − 실비) ÷ 1.1 × 비율 · 고정 인센 우선 · 원천세 10원 절사 · 음수면 0',
    async run({ browser, base }) {
      const p = await adminPage(browser, base);
      const r = await p.evaluate(async () => {
        await loadScript('/assets/crm-settle.js?v=14');
        const { incentive, tax33 } = window.CRM_SETTLE.calc;
        return {
          inc: incentive({ amount_won: 1100000, exec_won: 110000, incentive_rate: 0.6 }),
          fixed: incentive({ amount_won: 1100000, exec_won: 0, incentive_rate: 0.6, incentive_fixed_won: 50000 }),
          t1: tax33(1234567), t2: tax33(999), t3: tax33(-500000), t4: tax33(0),
        };
      });
      assert.equal(r.inc, 540000); assert.equal(r.fixed, 50000);
      assert.equal(r.t1, 37030 + 3700, '1,234,567 → 소득세 37,030 + 지방세 3,700');
      assert.equal(r.t2, 20 + 0); assert.equal(r.t3, 0); assert.equal(r.t4, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '월 정산: 기본은 전체(담당자별 요약) · 담당자 탭으로 개인 정산 · 정산 대상 아닌 담당자도 요약에 보임',
    async run({ browser, base }) {
      const data = {
        settle_people: [{ name: '김동환', rate: 0.6, insured_base_won: 1000000 }, { name: '이영업', rate: 0.5, insured_base_won: 0 }],
        settlements: [],
        ledger: [
          { id: 'A', paid_on: '2026-11-24', settle_month: '2026-11', owner_name: '김동환', kind: '결제', company_name: '가야국수', amount_won: 1100000, exec_won: 0, incentive_rate: 0.6 },
          { id: 'B', paid_on: '2026-11-20', settle_month: '2026-11', owner_name: '이영업', kind: '결제', company_name: '다른가게', amount_won: 1100000, exec_won: 0, incentive_rate: 0.5 },
          { id: 'C', paid_on: '2026-11-21', settle_month: '2026-11', owner_name: '박외부', kind: '결제', company_name: '또다른', amount_won: 550000, exec_won: 0, incentive_rate: 0.5 },
        ],
      };
      const p = await adminPage(browser, base, { data, hash: '#settle', now: '2026-11-27T03:00:00Z' });
      await p.evaluate(() => localStorage.setItem('crm-settle-tab', 'settle'));
      await p.reload(); await p.waitForFunction(() => !document.getElementById('app')?.hidden);
      await p.waitForSelector('.st-seg button', { timeout: 8000 });
      await p.locator('.st-seg button', { hasText: '월 정산' }).click();
      await p.waitForSelector('.st-seg button.on:has-text("전체")');
      const t = await p.locator('#settleBody').innerText();
      for (const n of ['김동환', '이영업', '박외부', '정산 대상 아님']) assert.ok(t.includes(n), n + ' 표시');
      await p.locator('.st-seg button', { hasText: '이영업' }).click();
      await p.waitForSelector('.st-calc');
      const t2 = await p.locator('#settleBody').innerText();
      assert.ok(t2.includes('이영업') && !t2.includes('박외부'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '세금계산서: XML 읽기 · 금액+업체 일치 건 자동 연결 · 저장하면 계산서 기록 + 원장 완료',
    async run({ browser, base }) {
      const XML = `<?xml version="1.0" encoding="UTF-8"?><TaxInvoice xmlns="urn:kr:or:kec:standard:Tax:ReusableAggregateBusinessInformationEntitySchemaModule:1:0"><ExchangedDocument><IssueDateTime>20261125</IssueDateTime></ExchangedDocument><TaxInvoiceDocument><IssueID>2026112541000000-12345678</IssueID></TaxInvoiceDocument><TaxInvoiceTradeSettlement><InvoicerParty><ID>1234567890</ID><NameText>무이코퍼레이션</NameText></InvoicerParty><InvoiceeParty><ID>2208801234</ID><NameText>(주)가야국수</NameText><PrimaryDefinedContact><EmailURICommunication><URIID>gaya@example.com</URIID></EmailURICommunication></PrimaryDefinedContact></InvoiceeParty><SpecifiedMonetarySummation><ChargeTotalAmount>1000000</ChargeTotalAmount><TaxTotalAmount>100000</TaxTotalAmount><GrandTotalAmount>1100000</GrandTotalAmount></SpecifiedMonetarySummation></TaxInvoiceTradeSettlement><TaxInvoiceTradeLineItem><NameText>체험단 패키지</NameText></TaxInvoiceTradeLineItem></TaxInvoice>`;
      const ledger = [
        { id: 'L1', paid_on: '2026-11-24', settle_month: '2026-11', kind: '결제', company_name: '가야국수', item: '체험단', amount_won: 1100000, tax_invoice: '미처리', checked: '완료' },
        { id: 'L2', paid_on: '2026-11-20', settle_month: '2026-11', kind: '결제', company_name: '다른가게', item: '체험단', amount_won: 1100000, tax_invoice: '미처리', checked: '완료' },
        { id: 'L3', paid_on: '2026-11-21', settle_month: '2026-11', kind: '결제', company_name: '또다른', item: '플레이스', amount_won: 550000, tax_invoice: '미처리', checked: '완료' },
      ];
      const p = await adminPage(browser, base, { data: { ledger, tax_invoices: [] }, hash: '#settle', now: '2026-11-27T03:00:00Z' });
      const parsed = await p.evaluate(async (x) => { await loadScript('/assets/crm-settle.js?v=14'); return window.CRM_SETTLE.tax.parseTaxXml(x); }, XML);
      assert.equal(parsed.issue_date, '2026-11-25'); assert.equal(parsed.buyer_name, '(주)가야국수'); assert.equal(parsed.buyer_brn, '220-88-01234');
      assert.equal(parsed.total_won, 1100000); assert.equal(parsed.vat_won, 100000); assert.equal(parsed.approval_no, '202611254100000012345678');
      assert.equal(parsed.item, '체험단 패키지'); assert.equal(parsed.buyer_email, 'gaya@example.com');
      const m = await p.evaluate((a) => window.CRM_SETTLE.tax.matchLedger(a.inv, a.rows, new Set()).map((x) => [x.r.id, x.s]), { inv: parsed, rows: ledger });
      assert.deepEqual(m, [['L1', 4], ['L2', 2]], '금액+업체 일치가 1순위, 금액만 일치는 2점 후보');
      // 화면: 올리기 → 자동 선택 확인 → 저장
      await p.getByRole('button', { name: '세금계산서 올리기' }).click();
      await p.locator('.pm input[type=file]').setInputFiles({ name: 'gaya.xml', mimeType: 'text/xml', buffer: Buffer.from(XML) });
      await p.waitForSelector('.st-tx-item select');
      assert.equal(await p.locator('.st-tx-item select').inputValue(), 'L1', '금액+업체 일치 건이 자동 선택됨');
      assert.equal(await p.locator('.st-tx-item input[type=date]').inputValue(), '2026-11-25');
      await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/tax-upload-desk.png` : '/tmp/tax-upload-desk.png' });
      await p.locator('.pm-f .btn.primary').click();
      await p.waitForFunction(() => !document.querySelector('.pm-layer'));
      const w = await p.evaluate(() => window.__writes || []);
      const ins = w.find((x) => x.table === 'tax_invoices' && x.op === 'insert'), upd = w.find((x) => x.table === 'ledger' && x.op === 'update');
      assert.ok(ins, '계산서 저장'); assert.equal(ins.payload.ledger_id, 'L1'); assert.equal(ins.payload.total_won, 1100000); assert.equal(ins.payload.source, 'xml'); assert.equal(ins.payload.buyer_email, 'gaya@example.com');
      assert.ok(upd && upd.payload.tax_invoice === '완료', '원장 세금계산서 → 완료');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '지급(용역·하청): 3.3% 실지급 · 부가세 10% 합계 · 원장 줄 추가에서 유형 선택 · 목록 합계(원천세·부가세)가 매출 집계와 분리',
    async run({ browser, base }) {
      const ledger = [
        { id: 'S1', paid_on: '2026-11-24', settle_month: '2026-11', kind: '결제', payout_type: null, owner_name: '김동환', company_name: '가야국수', amount_won: 1100000, exec_won: 0, incentive_rate: 0.6, tax_invoice: '미처리', checked: '완료' },
        { id: 'P1', paid_on: '2026-11-25', settle_month: '2026-11', kind: '지급', payout_type: 'freelance', company_name: '홍길동', item: '촬영', supply_won: 1000000, withhold_won: 33000, vat_won: 0, net_won: 967000, checked: '미처리' },
        { id: 'P2', paid_on: '2026-11-26', settle_month: '2026-11', kind: '지급', payout_type: 'subcontract', company_name: '영상스튜디오', item: '편집', supply_won: 2000000, withhold_won: 0, vat_won: 200000, net_won: 2200000, tax_invoice: '미처리', checked: '완료' },
      ];
      const p = await adminPage(browser, base, { data: { ledger, settle_people: [] }, hash: '#settle', now: '2026-11-27T03:00:00Z' });
      await p.evaluate(() => localStorage.setItem('crm-settle-tab', 'ledger'));
      await p.reload(); await p.waitForFunction(() => !document.getElementById('app')?.hidden);
      await p.waitForSelector('.st-pkpi', { timeout: 8000 });
      const c = await p.evaluate(async () => { const { payoutCalc } = window.CRM_SETTLE.calc; return { f: payoutCalc('freelance', 1000000), f2: payoutCalc('freelance', 1234567), s: payoutCalc('subcontract', 2000000), s0: payoutCalc('subcontract', 0) }; });
      assert.deepEqual(c.f, { supply: 1000000, withhold: 33000, vat: 0, net: 967000 });
      assert.equal(c.f2.withhold, 37030 + 3700); assert.equal(c.f2.net, 1234567 - 40730);
      assert.deepEqual(c.s, { supply: 2000000, withhold: 0, vat: 200000, net: 2200000 }); assert.equal(c.s0.net, 0);
      const t = await p.locator('#settleBody').innerText();
      assert.ok(t.includes('홍길동') && t.includes('영상스튜디오'), '지급 목록 표시');
      const kp = await p.locator('.st-pkpi').innerText();
      assert.ok(kp.includes('33,000') && kp.includes('200,000') && kp.includes('3,167,000'), '원천세·부가세·실지급 합계: ' + kp);
      // 매출 집계에는 지급이 섞이지 않음 (총 매출 = 결제 1건)
      const k0 = await p.locator('.st-kpi').first().innerText();
      assert.ok(k0.includes('1,100,000') && !k0.includes('2,200,000'), '매출 KPI에 지급 안 섞임');
      // 유형 필터
      await p.locator('.chip', { hasText: '하청 VAT' }).click();
      await p.waitForFunction(() => !document.querySelector('.st-pkpi')?.innerText.includes('33,000'));
      const t2 = await p.locator('.st-pkpi').innerText();
      assert.ok(t2.includes('200,000') && !t2.includes('33,000'), '필터 합계');
      // 줄 추가 → 프리랜서 용역
      await p.getByRole('button', { name: '+ 줄 추가' }).click();
      await p.locator('.st-type .st-seg button', { hasText: '용역 지급' }).click();
      await p.waitForSelector('.st-pcalc');
      const dirs = process.env.SHOT_DIR || '/tmp';
      await p.locator('.st-modal input[placeholder="프리랜서 이름"]').fill('김프리');
      await p.locator('.st-modal input[placeholder^="세전 금액"]').fill('500000');
      assert.ok((await p.locator('.st-pcalc').innerText()).includes('483,500'), '500,000 → 실지급 483,500');
      assert.equal(await p.locator('.st-modal label:has-text("결제방식")').count(), 0, '지급 입력엔 결제방식 칸 없음');
      await p.locator('.pm-f .btn.primary').click();
      await p.waitForFunction(() => !document.querySelector('.pm-layer'));
      let w = await p.evaluate(() => window.__writes || []);
      const a = w.find((x) => x.table === 'ledger' && x.op === 'insert');
      assert.ok(a, '원장 insert');
      assert.equal(a.payload.payout_type, 'freelance'); assert.equal(a.payload.kind, '지급'); assert.equal(a.payload.supply_won, 500000);
      assert.equal(a.payload.pay_method, '법인 현금'); assert.equal(await p.locator('.st-modal').count(), 0);
      assert.equal(a.payload.withhold_won, 16500); assert.equal(a.payload.net_won, 483500); assert.equal(a.payload.amount_won, null);
      // 줄 추가 → 하청 (부가세 자동)
      await p.getByRole('button', { name: '+ 줄 추가' }).click();
      await p.locator('.st-type .st-seg button', { hasText: '하청 지급' }).click();
      await p.waitForSelector('.st-pcalc');
      await p.locator('.st-modal input[placeholder="하청 업체명"]').fill('편집사');
      await p.locator('.st-modal input[placeholder^="공급가액"]').fill('1000000');
      assert.equal(await p.locator('.st-modal input[placeholder^="자동"]').inputValue(), '100,000');
      assert.ok((await p.locator('.st-pcalc').innerText()).includes('1,100,000'));
      await p.locator('.pm-f .btn.primary').click();
      await p.waitForFunction(() => !document.querySelector('.pm-layer'));
      w = await p.evaluate(() => window.__writes || []);
      const b = w.filter((x) => x.table === 'ledger' && x.op === 'insert')[1];
      assert.equal(b.payload.payout_type, 'subcontract'); assert.equal(b.payload.pay_method, '법인 현금'); assert.equal(b.payload.vat_won, 100000); assert.equal(b.payload.net_won, 1100000); assert.equal(b.payload.tax_invoice, '미처리');
      // 월 정산 요약에는 지급 줄이 섞이지 않음
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '원장: 법인 카드 = 세금계산서 처리(불필요) 잠금 · 영업사원·품목 드롭다운(고르기·삭제·직접 입력) · 입금확인 없음',
    async run({ browser, base }) {
      const ledger = [
        { id: 'L1', paid_on: '2026-11-24', settle_month: '2026-11', kind: '결제', owner_name: '김동환', item: '체험단', company_name: '가야국수', amount_won: 1100000, exec_won: 0, incentive_rate: 0.6, pay_method: '법인 카드', tax_invoice: '미처리' },
        { id: 'L2', paid_on: '2026-11-25', settle_month: '2026-11', kind: '결제', owner_name: '이영업', item: '패키지', company_name: '다른가게', amount_won: 550000, exec_won: 0, incentive_rate: 0.5, pay_method: '개인 현금', tax_invoice: '미처리' },
      ];
      const p = await adminPage(browser, base, { data: { ledger, settle_people: [] }, hash: '#settle', now: '2026-11-27T03:00:00Z' });
      await p.evaluate(() => localStorage.setItem('crm-settle-tab', 'ledger'));
      await p.reload(); await p.waitForFunction(() => !document.getElementById('app')?.hidden);
      await p.waitForSelector('.st-tbl tbody tr', { timeout: 8000 });
      const t = await p.locator('.st-tbl').nth(1).innerText();
      assert.ok(!t.includes('입금확인'), '입금확인 열 없음');
      assert.equal(await p.locator('.st-tbl').nth(1).locator('tbody tr').nth(0).locator('.tg.lock').innerText(), '처리(불필요)', '법인 카드 줄은 잠김');
      assert.equal(await p.locator('.st-tbl').nth(1).locator('tbody tr').nth(1).locator('button.tg').innerText(), '미처리');
      // 줄 추가: 결제방식을 법인 카드로 → 세금계산서 잠김
      await p.getByRole('button', { name: '+ 줄 추가' }).click();
      await p.waitForSelector('.st-modal .cb');
      assert.equal(await p.locator('.st-modal label:has-text("입금확인")').count(), 0, '입금확인 칸 없음');
      await p.locator('.st-modal label:has-text("결제방식") select').selectOption('법인 카드');
      const tax = p.locator('.st-modal label:has-text("세금계산서") select');
      assert.equal(await tax.isDisabled(), true); assert.equal(await tax.inputValue(), '완료');
      await p.locator('.st-modal label:has-text("결제방식") select').selectOption('개인 현금');
      assert.equal(await tax.isDisabled(), false);
      // 영업사원 드롭다운: 목록에서 고르기 · 삭제
      await p.locator('.st-modal label:has-text("영업사원") .cb-btn').click();
      const opts = await p.locator('.st-modal label:has-text("영업사원") .cb-opt').allInnerTexts();
      assert.ok(opts.includes('김동환') && opts.includes('이영업'), '기존 영업사원 목록: ' + opts);
      await p.locator('.st-modal label:has-text("영업사원") .cb-row', { hasText: '이영업' }).locator('.cb-del').click();
      await p.waitForFunction(() => ![...document.querySelectorAll('.st-modal label .cb-opt')].some((b) => b.textContent === '이영업'));
      let w = await p.evaluate(() => window.__writes || []);
      assert.ok(w.some((x) => x.table === 'crm_settings' && x.payload.key === 'settle_combo' && x.payload.value.owner.hide.includes('이영업')), '삭제 저장');
      await p.locator('.st-modal label:has-text("영업사원") .cb-opt', { hasText: '김동환' }).click();
      assert.equal(await p.locator('.st-modal label:has-text("영업사원") input').inputValue(), '김동환');
      // 품목: 직접 입력 + 저장
      await p.locator('.st-modal label:has-text("품목") input').fill('새품목');
      await p.locator('.st-modal label:has-text("결제일") input').fill('2026-11-26');
      await p.locator('.pm-f .btn.primary').click();
      await p.waitForFunction(() => !document.querySelector('.pm-layer'));
      w = await p.evaluate(() => window.__writes || []);
      const ins = w.find((x) => x.table === 'ledger' && x.op === 'insert');
      assert.equal(ins.payload.owner_name, '김동환'); assert.equal(ins.payload.item, '새품목'); assert.ok(!('checked' in ins.payload), 'checked 안 보냄');
      assert.ok(w.some((x) => x.table === 'crm_settings' && x.payload.value.item?.add?.includes('새품목')), '새 품목 목록에 추가');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
