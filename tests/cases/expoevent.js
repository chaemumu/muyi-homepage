// 박람회 이벤트(/expo-event) 신청 = 인바운드 → 문의함에만 쌓임 (2026-12-18~)
// 가망 업체(아웃바운드)에는 '박람회 이벤트' 탭 없음. 문의함 유입 = 'muyi_expo → 홍보/계정 진단 신청'
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const M = '11111111-1111-1111-1111-111111111111';
const now = new Date().toISOString();
const data = () => ({
  admins: [{ user_id: M, name: '대표', email: 'a@muyi.co.kr', role: 'master' }],
  contacts: [
    { id: 'c1', created_at: now, name: '홍길동', phone: '010-1111-2222', source: 'expo-diagnosis', status: '신규', message: '진단 답변 전체(긴 글)', meta: { org: '무이베이커리', expo: 'CDF', instagram: 'muyi_bakery', diag: { types: ['place', 'insta'] } } },
    { id: 'c2', created_at: now, name: '김철수', phone: '010-3333-4444', source: 'expo-event', status: '신규', meta: { org: '다른곳', expo: 'CDF' } },
  ],
  contact_events: [],
  companies: [
    { id: 'x1', name: '현장상담', stage: '가망', archived: false, lead_source: 'expo', phone: '010-3333-4444', tags: ['박람회'] },
  ],
});

module.exports = [
  {
    name: '박람회 이벤트 신청: 가망 업체엔 탭 없음 · 문의함 유입 = muyi_expo',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: data(), hash: '#leads' });
      await p.waitForSelector('#pg-leads .co-seg button');
      const segs = await p.$$eval('#pg-leads .co-seg button', (b) => b.map((x) => x.textContent));
      assert.ok(!segs.some((t) => t.includes('박람회 이벤트')), '가망 업체에 박람회 이벤트 탭 없음');
      await p.goto(base + '/admin.html#inbox');
      await p.waitForSelector('#list tr');
      const t = await p.innerText('#list');
      assert.match(t, /muyi_expo[\s\S]*박람회 페이지 · 계정 진단 신청/);
      assert.match(t, /muyi_expo[\s\S]*박람회 페이지 · 인스타 홍보 신청/);
      const opts = await p.$$eval('#chSel option', (o) => o.map((x) => x.textContent));
      assert.ok(opts.some((x) => x.startsWith('muyi_expo 2')), '유입 필터에 muyi_expo로 묶임');
      // 목록: 연락처 옆에 업체명 · 펼치면 문의함 양식 요약(원문 대신), 상세는 메일 안내
      assert.match(t, /010-1111-2222 · 무이베이커리/);
      await p.click('#list tr:has-text("홍길동")');
      const box = await p.innerText('.panel .box');
      assert.match(box, /프로그램: 계정 진단/);
      assert.match(box, /업체: 무이베이커리/);
      assert.match(box, /진단: 네이버 플레이스 · 인스타그램/);
      assert.match(box, /인스타그램: @muyi_bakery/);
      assert.match(box, /메일 \[무이-Expo Event\]/);
      assert.doesNotMatch(box, /진단 답변 전체/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
