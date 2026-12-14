// 마스터 전용 화면(정산·가져오기·계정 관리): 마스터가 아니면 메뉴도 주소(#settle 등)도 안 열림
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const visible = (p) => p.evaluate(() => ['calendar', 'settle', 'import', 'accounts'].filter((k) => !document.getElementById('pg-' + k).hidden));
const navs = (p) => p.evaluate(() => ['navSettle', 'navImport', 'navAccounts'].filter((k) => !document.getElementById(k).hidden));

module.exports = [
  ...['settle', 'import', 'accounts'].map((pg) => ({
    name: `마스터 아님: 주소 #${pg}로 들어와도 오늘 할 일 · 메뉴 숨김`,
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#' + pg, data: { __rpc: { is_master: false } } });
      await p.waitForTimeout(600);
      assert.deepEqual(await visible(p), ['calendar']); assert.deepEqual(await navs(p), []);
      await p.evaluate((k) => { location.hash = k; window.dispatchEvent(new PopStateEvent('popstate')); }, pg); await p.waitForTimeout(300);
      assert.deepEqual(await visible(p), ['calendar'], '뒤로가기·주소 변경으로도 안 열림');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  })),
  {
    name: '마스터: 주소 #settle로 들어오면 정산 화면 · 메뉴 보임',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#settle' });
      await p.waitForTimeout(800);
      assert.deepEqual(await visible(p), ['settle']); assert.deepEqual(await navs(p), ['navSettle', 'navImport', 'navAccounts']);
      await p.context().close();
    },
  },
  {
    name: '마스터 비밀번호 재확인: 틀리면 안 열림 · 맞으면 열림 · 이후 다시 안 물음 · 취소하면 오늘 할 일',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#settle', data: { __askMasterPw: true, __goodPw: 'right-pw' } });
      await p.waitForSelector('#mpwBg:not([hidden])');
      assert.deepEqual(await visible(p), ['calendar'], '비밀번호 전엔 정산 화면 안 열림');
      await p.fill('#mpwInput', 'wrong'); await p.click('#mpwOk'); await p.waitForTimeout(300);
      assert.match(await p.textContent('#mpwErr'), /맞지 않습니다/); assert.deepEqual(await visible(p), ['calendar']);
      await p.fill('#mpwInput', 'right-pw'); await p.click('#mpwOk'); await p.waitForTimeout(500);
      assert.deepEqual(await visible(p), ['settle']);
      assert.equal(await p.evaluate(() => window.__signIn[window.__signIn.length - 1].email), 'test@muyi.co.kr');
      await p.click('.mi[data-page="accounts"]'); await p.waitForTimeout(300);
      assert.deepEqual(await visible(p), ['accounts'], '30분 안에는 다시 안 물음');
      // 30분 지나면 다시 물음
      await p.evaluate(() => sessionStorage.setItem('muyi-master-ok', 'u1:' + (Date.now() - 31 * 60000)));
      await p.click('.mi[data-page="import"]'); await p.waitForSelector('#mpwBg:not([hidden])');
      await p.click('#mpwCancel'); await p.waitForTimeout(200);
      assert.deepEqual(await visible(p), ['accounts'], '취소하면 이전 화면 그대로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
