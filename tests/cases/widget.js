// 폰 위젯 화면: 코드 만들기 → 코드 표시(한 번) · 아이폰 스크립트 복사 버튼 · 갤럭시 APK 링크
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');
module.exports = [{
  name: '폰 위젯: 코드 만들기 → 표시 · 안내 두 가지',
  async run({ browser, base }) {
    const p = await adminPage(browser, base, { hash: '#widget', data: { __rpc: { widget_token_create: 'mw_' + 'a1'.repeat(24) } } });
    await p.waitForSelector('#widgetBody .wg-card');
    assert.match(await p.textContent('#widgetBody'), /아이폰.*Scriptable[\s\S]*갤럭시/);
    await p.click('#widgetBody .btn.primary'); await p.waitForSelector('.wg-tok');
    assert.match(await p.textContent('.wg-tok'), /^mw_[0-9a-f]{48}$/);
    assert.equal(await p.getAttribute('#widgetBody a.btn', 'href'), '/assets/widget/muyi-widget.apk');
    assert.deepEqual(p.errors, []);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
    await p.context().close();
  },
}];
