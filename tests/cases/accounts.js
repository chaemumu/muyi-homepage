// 계정 생성(초대): 아이디는 @muyi.co.kr 고정, 마스터 전용 화면, 서버에 앞부분만 보냄
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const USERS = [
  { user_id: '11111111-1111-1111-1111-111111111111', name: '대표', email: 'ceo@muyi.co.kr', role: 'master', confirmed: true, last_sign_in_at: null },
  { user_id: '22222222-2222-2222-2222-222222222222', name: '신입', email: 'new@muyi.co.kr', role: 'admin', confirmed: false, last_sign_in_at: null },
];
const open = async (browser, base) => {
  const p = await adminPage(browser, base, { hash: '#accounts' });
  await p.evaluate((u) => { window.__fnData = { 'admin-users': (b) => (b && b.action === 'invite' ? { ok: true, to: [b.local + '@muyi.co.kr'] } : { users: u }) }; }, USERS);
  await p.evaluate(() => window.CRM_ACCOUNTS ? window.CRM_ACCOUNTS.mount(document.getElementById('accountsBody')) : null);
  await p.waitForTimeout(800);
  if (!(await p.$('.ac-top'))) { await p.evaluate(() => window.CRM_ACCOUNTS.mount(document.getElementById('accountsBody'))); await p.waitForTimeout(500); }
  return p;
};

module.exports = [
  {
    name: '계정 생성: 도메인 고정 · 가입 대기 표시 · 초대 요청에 앞부분만 전송',
    async run({ browser, base }) {
      const p = await open(browser, base);
      assert.match(await p.textContent('.ac-wait'), /가입 대기/);
      await p.click('.ac-top .btn.primary');
      assert.match(await p.textContent('.ac-id span'), /@muyi\.co\.kr/);
      await p.click('.ac-pm .btn.primary'); // 빈 입력
      assert.match(await p.textContent('.ac-err'), /아이디/);
      await p.fill('.ac-id .fi', 'Hong.Gil'); await p.fill('.ac-pm input[placeholder="이름"]', '홍길동');
      await p.click('.ac-pm .btn.primary'); await p.waitForTimeout(500);
      const calls = await p.evaluate(() => window.__fn.filter((c) => c.n === 'admin-users' && c.body.action === 'invite'));
      assert.equal(calls.length, 1); assert.equal(calls[0].body.local, 'hong.gil'); assert.equal(calls[0].body.role, 'admin');
      assert.equal(await p.$('.ac-pm'), null, '성공하면 창 닫힘');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
