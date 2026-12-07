// 정산 계산 (assets/crm-settle.js): 인센 · 원천세 3.3% (3% + 0.3% 각 10원 절사)
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

module.exports = [
  {
    name: '인센 = (결제 − 실비) ÷ 1.1 × 비율 · 고정 인센 우선 · 원천세 10원 절사 · 음수면 0',
    async run({ browser, base }) {
      const p = await adminPage(browser, base);
      const r = await p.evaluate(async () => {
        await loadScript('/assets/crm-settle.js?v=9');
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
      const parsed = await p.evaluate(async (x) => { await loadScript('/assets/crm-settle.js?v=9'); return window.CRM_SETTLE.tax.parseTaxXml(x); }, XML);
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
];
