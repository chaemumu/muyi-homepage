// 가망 업체 > 박람회 이벤트 탭: expo-event 신청(DB 트리거로 생성된 가망)만 보이고, 박람회 회차·담당자·신청 내용이 보인다
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const M = '11111111-1111-1111-1111-111111111111';
const data = () => ({
  admins: [{ user_id: M, name: '대표', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [
    { id: 'e1', name: '무이베이커리', stage: '가망', archived: false, lead_source: 'expo-event', rep_name: '홍길동', phone: '010-1111-2222', email: 'a@b.co',
      tags: ['박람회 이벤트', '일산 킨텍스 · 2027 카페디저트페어 (CDF) (1/21~1/24)', '진단', '홍보'], notes: '뉴스레터 수신: 동의\n[진단 신청]\n진단 종류: 네이버 플레이스\n\n[홍보 신청]\n인스타그램: @muyi\n해시태그: #카페 #디저트\n홍보 문구', contact_id: 'ct1' },
    { id: 'e2', name: '옛신청', stage: '가망', archived: false, lead_source: 'expo-event', rep_name: '김철수', phone: '010-5555-6666',
      tags: ['박람회 이벤트', '일산 킨텍스 · 2027 카페디저트페어 (CDF) (1/21~1/24)'], notes: '인스타그램: @old', contact_id: 'ct2' },
    { id: 'x1', name: '현장상담', stage: '가망', archived: false, lead_source: 'expo', phone: '010-3333-4444', tags: ['박람회'] },
  ],
});

module.exports = [
  {
    name: '가망 업체: 박람회 이벤트 탭 · 목록 · 상세',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: data(), hash: '#leads' });
      await p.waitForSelector('#pg-leads .co-seg button');
      const segs = await p.$$eval('#pg-leads .co-seg button', (b) => b.map((x) => x.textContent));
      assert.ok(segs.some((t) => t.includes('박람회 이벤트')), '박람회 이벤트 탭 있음');
      await p.locator('#pg-leads .co-seg button', { hasText: '박람회 이벤트' }).click();
      await p.waitForSelector('#pg-leads .co-tbl tbody tr td.nm');
      const head = await p.$$eval('#pg-leads .co-tbl thead th', (t) => t.map((x) => x.textContent));
      assert.deepEqual(head, ['업체', '박람회', '신청', '담당자', '연락처', '영업 담당', '신청 내용']);
      const rows = await p.$$eval('#pg-leads .co-tbl tbody tr', (r) => r.map((x) => x.textContent));
      assert.equal(rows.length, 2, '현장 상담(expo)은 안 섞임');
      const cells = await p.$$eval('#pg-leads .co-tbl tbody tr', (r) => r.map((x) => [...x.children].map((c) => c.textContent)));
      const row = (nm) => cells.find((c) => c[0].includes(nm));
      assert.ok(row('무이베이커리')[1].includes('카페디저트페어') && !row('무이베이커리')[1].includes('진단'), '박람회 칸에 진단/홍보 태그 안 섞임');
      assert.equal(row('무이베이커리')[2], '진단 · 홍보', '진단·홍보 둘 다 신청');
      assert.equal(row('옛신청')[2], '홍보', '태그 없는 예전 신청 = 홍보');
      assert.ok(row('무이베이커리')[3].includes('홍길동'));
      await p.locator('#pg-leads .co-tbl tbody tr', { hasText: '무이베이커리' }).click();
      await p.waitForSelector('.dr-h h2');
      const dr = await p.locator('.dr-grid').textContent();
      assert.ok(dr.includes('신청 내용') && dr.includes('담당자') && dr.includes('이메일'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
