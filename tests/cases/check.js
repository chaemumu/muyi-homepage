// 누락 점검: 빈 칸만 모아 보이고, 입력하면 저장(쓰기 기록)되며 캘린더 데이터는 건드리지 않는다
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const M = '11111111-1111-1111-1111-111111111111';
const data = () => ({
  admins: [{ user_id: M, name: '대표', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [
    { id: 'c1', name: 'A식당', stage: '결제', run_status: '진행 중', phone: null, store_phone: null, address: null, service_type: '체험단 패키지', sales_owner: null, sales_owner_name: null, manager_owner: M, manager_owner_name: '대표' },
    { id: 'c2', name: 'B카페', stage: '결제', run_status: '진행 중', phone: '010-1111-2222', address: '서울', service_type: '체험단 패키지', customer_type: 'B2C', sales_owner: M, sales_owner_name: '대표', manager_owner: M, manager_owner_name: '대표' },
    { id: 'c3', name: 'C종료', stage: '결제', run_status: '계약종료', phone: null },
  ],
  contracts: [{ id: 'k1', company_id: 'c1', paid_at: null }, { id: 'k2', company_id: 'c2', paid_at: '2026-11-05' }],
});

module.exports = [
  {
    name: '누락 점검: 빈 업체만 표시 · 결제일·연락처 입력 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: data(), hash: '#check' });
      await p.waitForSelector('.ck-tbl tbody tr');
      assert.equal(await p.locator('.mi[data-page=check]').count(), 0, '사이드바 단독 메뉴 없음');
      assert.equal(await p.locator('.mi.active').getAttribute('data-page'), 'inbox', '문의함 메뉴가 활성');
      await p.click('#pg-check .ib-switch .tab[data-page=inbox]');
      assert.equal(await p.locator('#pg-inbox').isVisible(), true, '문의 탭으로 이동');
      await p.click('#pg-inbox .ib-switch .tab[data-page=check]');
      await p.waitForSelector('.ck-tbl tbody tr');
      const names = await p.$$eval('.ck-name', (n) => n.map((x) => x.textContent));
      assert.deepEqual(names, ['A식당'], '채워진 업체·종료 업체는 안 보임');
      assert.ok(!(await p.$$eval('.ck-tbl th', (t) => t.map((x) => x.textContent))).includes('관리 담당'), '관리 담당 칸 없음(2026-12-21 삭제)');
      await p.fill('.ck-tbl tbody tr input[type=date]', '2026-12-01');
      await p.fill('.ck-tbl tbody tr input[type=tel]', '01012345678');
      await p.dispatchEvent('.ck-tbl tbody tr input[type=tel]', 'change');
      await p.waitForTimeout(300);
      const w = await writes(p);
      assert.ok(w.some((x) => x.table === 'contracts' && JSON.stringify(x).includes('2026-12-01')), '결제일 저장');
      assert.ok(w.some((x) => x.table === 'companies' && JSON.stringify(x).includes('010-1234-5678')), '연락처 저장');
      assert.ok(!w.some((x) => /camp_tasks|cal_marks/.test(x.table)), '캘린더 데이터 안 건드림');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
