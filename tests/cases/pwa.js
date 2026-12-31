// 설치 앱(PWA, 2026-12-31~): 홈 화면 설치 조건 · 폰 세로 화면에서 옆으로 밀리지 않음
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { adminPage, ROOT } = require('../lib');

module.exports = [
  {
    name: 'pwa · crm.webmanifest: 이름 MUYI CRM · standalone · 캘린더로 시작 · 아이콘 파일 있음 · admin.html이 연결',
    async run() {
      const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'crm.webmanifest'), 'utf8'));
      assert.equal(m.name, 'MUYI CRM'); assert.equal(m.display, 'standalone');
      assert.match(m.start_url, /^\/admin.*#content$/); assert.ok(m.start_url.startsWith(m.scope));
      for (const i of m.icons) assert.ok(fs.existsSync(path.join(ROOT, i.src.split('?')[0])), i.src);
      assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any') && m.icons.some((i) => i.purpose === 'maskable'));
      const h = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');
      assert.match(h, /rel="manifest" href="\/crm\.webmanifest/); assert.match(h, /apple-mobile-web-app-capable/); assert.match(h, /rel="apple-touch-icon"/); assert.match(h, /viewport-fit=cover/);
      assert.match(fs.readFileSync(path.join(ROOT, 'crm-sw.js'), 'utf8'), /addEventListener\('fetch'/);
      assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'crm-sw.js'), 'utf8'), /caches\./, '서비스 워커는 아무것도 저장하지 않음(예전 일정이 보이면 안 됨)');
    },
  },
  {
    name: 'pwa · 폰 세로(390px): 콘텐츠·체험단 캘린더가 옆으로 밀리지 않고 일정 추가 버튼이 화면에 떠 있음',
    async run({ browser, base }) {
      const it = { id: 'a', title: '회의', status: '기획', starts_on: '2026-12-21', ends_on: '2026-12-21', owner: 'u1', owner_name: '기림' };
      const data = { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '기림' }], content_items: [it], companies: [{ id: 'c1', name: '지점', stage: '결제', run_status: '진행 중' }] };
      for (const hash of ['#content', '#calendar']) {
        const p = await adminPage(browser, base, { hash, viewport: { width: 390, height: 844 }, now: '2026-12-21T10:00:00+09:00', data });
        await p.waitForTimeout(1200);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390, hash + ' 옆으로 밀림');
        if (hash === '#content') assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.cal-wrap > .ck-side > .btn.primary')).position), 'fixed');
        assert.deepEqual(p.errors, []); await p.context().close();
      }
    },
  },
];
