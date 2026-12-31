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
    name: 'pwa · 설치 앱: 캘린더 하나만(메뉴·검색 숨김, 다른 주소로 가도 캘린더) · 옆으로 밀리지 않음 · 일정 추가 버튼 떠 있음 / 일반 브라우저는 그대로',
    async run({ browser, base }) {
      const it = { id: 'a', title: '회의', status: '기획', starts_on: '2026-12-21', ends_on: '2026-12-21', owner: 'u1', owner_name: '기림' };
      const data = { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '기림' }], content_items: [it], companies: [{ id: 'c1', name: '지점', stage: '결제', run_status: '진행 중' }] };
      const o = { viewport: { width: 390, height: 844 }, now: '2026-12-21T10:00:00+09:00', data };
      const a = await adminPage(browser, base, { ...o, hash: '#calendar', app: true }); // 체험단 주소로 열어도 캘린더로
      await a.waitForSelector('.ct-grid'); await a.waitForTimeout(800);
      assert.equal(await a.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.equal(await a.evaluate(() => getComputedStyle(document.querySelector('.sb-nav')).display), 'none');
      assert.equal(await a.evaluate(() => getComputedStyle(document.querySelector('.cal-wrap > .ck-side > .btn.primary')).position), 'fixed');
      assert.ok(!(await a.evaluate(() => document.querySelector('.cal-seg button')?.textContent?.includes('체험단'))));
      for (const sel of ['.mm-card', '.ck-card']) assert.equal(await a.evaluate((q) => getComputedStyle(document.querySelector(q)).display, sel), 'none', sel + ' 앱에선 숨김');
      assert.deepEqual(a.errors, []); await a.context().close();
      const b = await adminPage(browser, base, { ...o, hash: '#content' }); // 일반 브라우저
      await b.waitForSelector('.ct-grid'); await b.waitForTimeout(800);
      assert.notEqual(await b.evaluate(() => getComputedStyle(document.querySelector('.sb-nav')).display), 'none');
      for (const sel of ['.mm-card', '.ck-card']) assert.notEqual(await b.evaluate((q) => getComputedStyle(document.querySelector(q)).display, sel), 'none', sel + ' 브라우저에선 그대로');
      assert.notEqual(await b.evaluate(() => getComputedStyle(document.querySelector('.cal-wrap > .ck-side > .btn.primary')).position), 'fixed');
      await b.locator('.ct-day[data-d="2026-12-21"]').click({ position: { x: 6, y: 6 } }); await b.waitForTimeout(300); assert.equal(await b.locator('.ct-sheet-l').count(), 0);
      await b.context().close();
    },
  },
  {
    name: 'pwa · 설치 앱(폰): 날짜 탭 → 그날 일정 시트(누르면 상세) · 좌우로 쓸면 달 이동 · PC는 탭해도 시트 없음',
    async run({ browser, base }) {
      const it = { id: 'a', title: '촬영 미팅', status: '기획', starts_on: '2026-12-21', ends_on: '2026-12-21', owner: 'u1', owner_name: '기림' };
      const data = { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '기림' }], content_items: [it] };
      const now = '2026-12-21T10:00:00+09:00';
      const p = await adminPage(browser, base, { hash: '#content', viewport: { width: 390, height: 844 }, now, data, app: true });
      await p.waitForSelector('.ct-grid'); await p.waitForTimeout(800);
      await p.locator('.ct-day[data-d="2026-12-21"]').click({ position: { x: 6, y: 6 } }); await p.waitForTimeout(300);
      assert.match(await p.locator('.ct-sheet-l .pm-h h3').innerText(), /12\/21|12월 21/); assert.match(await p.locator('.ct-sheet-l').innerText(), /촬영 미팅/);
      await p.locator('.ct-sheet-l .tl-c').click(); await p.waitForTimeout(300);
      assert.equal(await p.locator('.ct-sheet-l').count(), 0); assert.ok(await p.locator('.ct-pm').count() >= 1, '일정 상세 창');
      await p.context().close();
      // 쓸어서 달 이동
      const q = await adminPage(browser, base, { hash: '#content', viewport: { width: 390, height: 844 }, now, data, app: true });
      await q.waitForSelector('.ct-grid'); await q.waitForTimeout(800);
      const m0 = await q.locator('.cal-mbar b').innerText();
      await q.evaluate(() => { const g = document.querySelector('.ct-grid'), mk = (x) => new Touch({ identifier: 1, target: g, clientX: x, clientY: 300 }); g.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(300)], bubbles: true })); g.dispatchEvent(new TouchEvent('touchend', { changedTouches: [mk(100)], bubbles: true })); });
      await q.waitForTimeout(900); assert.notEqual(await q.locator('.cal-mbar b').innerText(), m0);
      // 이름·색 필터: 한 줄 버튼 → 시트 → 고르면 원래 탭이 눌림
      await q.locator('.fl-btn').first().click(); await q.waitForTimeout(300);
      assert.match(await q.locator('.ct-sheet-l .pm-h h3').innerText(), /캘린더/);
      await q.locator('.ct-sheet-l .fl-row', { hasText: '채원' }).click(); await q.waitForTimeout(900);
      assert.match(await q.locator('.fl-btn').first().innerText(), /채원/);
      assert.ok(await q.locator('.ct-mchips .mc.on').count() === 1 && await q.locator('.ct-week[data-wk]').count() >= 5, '달 칩 · 주차 번호');
      assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.ct-cals')).display), 'none');
      await q.context().close();
      // PC
      const d = await adminPage(browser, base, { hash: '#content', viewport: { width: 1280, height: 900 }, now, data });
      await d.waitForSelector('.ct-grid'); await d.waitForTimeout(800);
      await d.locator('.ct-day[data-d="2026-12-22"]').click({ position: { x: 6, y: 6 } }); await d.waitForTimeout(300);
      assert.equal(await d.locator('.ct-sheet-l').count(), 0); await d.context().close();
    },
  },
];
