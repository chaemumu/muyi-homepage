// 업종별 가이드(local-business #guide) · 숏폼 비용(shortform-marketing #cost): 구조화 데이터 · 탭 · 폼 연결 · 모바일
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { PAGES } = require('../../scripts/guides-data');

const ROOT = path.resolve(__dirname, '../..');

async function open(browser, base, file, { viewport = { width: 1280, height: 900 }, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route(/googletagmanager|fonts\.(googleapis|gstatic)|connect\.facebook|cdn\.jsdelivr|cdnjs/, (r) => r.fulfill({ status: 200, body: '' }));
  await page.route(/supabase\.co\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await page.goto(`${base}/${file}${hash}`);
  return page;
}
const faqNames = (page) => page.evaluate(() => {
  const g = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => { const d = JSON.parse(s.textContent); return d['@graph'] || [d]; });
  return g.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => q.name);
});

module.exports = [
  {
    name: '생성 스크립트: 다시 돌려도 결과가 같음',
    run: async () => {
      const files = ['local-business.html', 'shortform-marketing.html'].map((f) => path.join(ROOT, f));
      const before = files.map((f) => fs.readFileSync(f, 'utf8'));
      execFileSync('node', [path.join(ROOT, 'scripts/build-guides.js')]);
      files.forEach((f, i) => assert.equal(fs.readFileSync(f, 'utf8'), before[i], `${path.basename(f)} 바뀜 — build-guides.js 를 돌리고 커밋할 것`));
    },
  },
  {
    name: 'local-business: 업종 탭 8개 · FAQPage = 화면 질문(중복 없음) · llms.txt 주소',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html');
      const info = await page.evaluate(() => ({
        tabs: [...document.querySelectorAll('#guide [data-g]')].map((b) => b.dataset.g),
        panels: [...document.querySelectorAll('#guide .gd-p')].map((p) => p.id),
        visible: [...document.querySelectorAll('.faq-q')].map((b) => b.textContent.trim()),
      }));
      assert.deepEqual(info.tabs, PAGES.map((p) => p.slug));
      assert.deepEqual(info.panels, PAGES.map((p) => 'guide-' + p.slug));
      const names = await faqNames(page);
      assert.equal(new Set(names).size, names.length, 'FAQPage 질문 중복');
      assert.equal(new Set(info.visible).size, info.visible.length, '화면 질문 중복');
      assert.deepEqual([...names].sort(), [...info.visible].sort(), 'FAQPage = 화면 FAQ');
      const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
      PAGES.forEach((p) => assert.ok(llms.includes(`/local-business#guide-${p.slug}`), `llms.txt ${p.slug}`));
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: '탭 전환 · #guide-clinic 주소로 바로 열림 · [무료 진단 신청] → 폼 + 업종 선택',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html', { hash: '#guide-clinic' });
      assert.ok(await page.isVisible('#guide-clinic'), '주소로 연 업종이 보임');
      assert.ok(!(await page.isVisible('#guide-restaurant')), '다른 업종은 숨김');
      await page.click('#gdt-cafe');
      assert.ok(await page.isVisible('#guide-cafe'));
      assert.ok(!(await page.isVisible('#guide-clinic')));
      assert.equal(new URL(page.url()).hash, '#guide-cafe', '주소 갱신');
      await page.click('#guide-cafe .gd-cta');
      await page.waitForFunction(() => document.getElementById('f-industry').value === '음식점·카페');
      assert.equal(await page.locator('#bizGrid .biz-b.sel[data-biz="음식점·카페"]').count(), 1, '업종 버튼 선택됨');
      await page.waitForFunction(() => { const r = document.getElementById('cta').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 4000 }); // 폼 구간으로 이동
      await page.click('#guide-cafe .faq-q');
      assert.equal(await page.getAttribute('#guide-cafe .faq-q', 'aria-expanded'), 'true', '업종 FAQ 열림');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: '업종 가이드 접힘: 처음엔 탭만 · [펼치기]·탭 클릭으로 열림 · 섹션 순서',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html');
      const ids = await page.$$eval('main > section, main > .fold > section', (ss) => ss.map((s) => s.id));
      assert.deepEqual(ids, ['hero', 'pain', 'cred', 'creds', 'cases', 'studio', 'diag', 'cta', 'guide', 'faq', 'insights'], '섹션 순서');
      assert.ok(await page.isVisible('#gdt-cafe'), '탭은 보임');
      assert.ok(!(await page.isVisible('#guide-restaurant')), '상세 글은 접힘');
      assert.equal(await page.locator('#guide-restaurant .gd-q').count(), 1, '내용은 DOM에 그대로');
      await page.click('#guideFold .fold-btn');
      assert.ok(await page.isVisible('#guide-restaurant'), '펼치기 → 보임');
      assert.ok(!(await page.isVisible('#guideFold .fold-btn')), '펼친 뒤 버튼 숨김');
      const p2 = await open(browser, base, 'local-business.html');
      await p2.click('#gdt-clinic');
      assert.ok(await p2.isVisible('#guide-clinic'), '탭 클릭 → 펼침');
      assert.deepEqual([...page.errors, ...p2.errors], []);
      await page.context().close(); await p2.context().close();
    },
  },
  {
    name: 'local-business 혜택·업종 탭: 첫 촬영 50% 문구 · 탭/ ?biz= → 폼 업종 미리 선택(스크롤 안 끌고 감) · 하단 바',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html', { viewport: { width: 390, height: 844 } });
      assert.match(await page.textContent('#hero .perk'), /첫 촬영 50% 할인/);
      assert.match(await page.textContent('#form .perk'), /30일 안 계약/);
      assert.equal((await page.textContent('#mbar .m-primary')).trim(), '50% 혜택 받기');
      await page.click('#bizTabs .bt-b[data-k="beauty"]');
      assert.equal(await page.inputValue('#f-industry'), '미용·뷰티', '탭 → 폼 업종');
      assert.ok(await page.evaluate(() => scrollY < 400), '탭 눌러도 폼으로 끌고 가지 않음');
      const p2 = await open(browser, base, 'local-business.html?biz=clinic', { viewport: { width: 360, height: 780 } });
      await p2.waitForFunction(() => document.getElementById('f-industry').value === '병의원');
      assert.ok(await p2.evaluate(() => document.querySelector('#bizTabs .bt-b[data-k="clinic"]').classList.contains('sel')));
      assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth <= 360), '360px 가로 넘침 없음');
      // 광고 업종별 캠페인: 히어로 탭 없는 업종(?biz=pro|fitness)·별칭(?biz=hair)도 폼 업종 미리 선택
      const p3 = await open(browser, base, 'local-business.html?biz=pro', { viewport: { width: 360, height: 780 } });
      await p3.waitForFunction(() => document.getElementById('f-industry').value === '전문직');
      const p4 = await open(browser, base, 'local-business.html?biz=hair', { viewport: { width: 360, height: 780 } });
      await p4.waitForFunction(() => document.getElementById('f-industry').value === '미용·뷰티');
      assert.deepEqual([...page.errors, ...p2.errors, ...p3.errors, ...p4.errors], []);
      await page.context().close(); await p2.context().close(); await p3.context().close(); await p4.context().close();
    },
  },
  {
    name: 'local-business 노션 보드: 문제 다음 해결 블록 · 보이면 채널 칩이 보드로 모임 · 이미지 webp·크기 지정 · 360px 넘침 없음',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html', { viewport: { width: 360, height: 780 } });
      assert.match(await page.textContent('#pain #solution h3'), /노션 한 페이지/);
      assert.equal(await page.locator('#solution .nb-chip').count(), 6);
      const img = page.locator('#solution img');
      assert.match(await img.getAttribute('src'), /\.webp$/);
      assert.ok(await img.getAttribute('width') && await img.getAttribute('height'), 'CLS 방지 크기');
      assert.ok(!(await page.evaluate(() => document.getElementById('solution').classList.contains('on'))), '처음엔 흩어짐');
      await page.evaluate(() => document.querySelector('#solution .nb-stage').scrollIntoView({ block: 'center' }));
      await page.waitForFunction(() => document.getElementById('solution').classList.contains('on'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), '360px 가로 넘침 없음');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: 'shortform-marketing: 비용 섹션 · FAQPage = 화면 질문',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'shortform-marketing.html');
      assert.ok(await page.isVisible('#cost table.pt'));
      assert.match(await page.textContent('#cost'), /29\.7만원부터\(VAT 포함\)/);
      const visible = await page.$$eval('.faq-q', (bs) => bs.map((b) => b.textContent.trim()));
      const names = await faqNames(page);
      assert.equal(new Set(visible).size, visible.length, '화면 질문 중복');
      assert.deepEqual([...names].sort(), [...visible].sort(), 'FAQPage = 화면 FAQ');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: 'local-business #studio: 사례 다음 진입 띠(질문 + /studio 버튼) · 긴 섹션·Service JSON-LD·스튜디오 FAQ 없음 · 내부 링크는 /studio',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html', { hash: '#studio', viewport: { width: 390, height: 844 } });
      assert.match(await page.textContent('#studio h2'), /조회수 터지는 숏폼이나 브랜딩 필름을 원한다면\?/);
      assert.equal(await page.getAttribute('#studio a.btn', 'href'), '/studio');
      assert.equal(await page.locator('#studio .st-reel, #studio .st-kinds, #studio .faq-i').count(), 0, '긴 섹션 내용 없음');
      const ld = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(''));
      assert.ok(!ld.includes('local-business#studio') && !ld.includes('faq-g-studio'), 'Service·FAQ는 /studio에만');
      assert.ok(await page.evaluate(() => { const r = document.getElementById('studio').getBoundingClientRect(); return r.height < 420; }), '모바일에서 짧은 띠');
      for (const f of ['llms.txt', 'index.html', 'scripts/landings-data.js']) assert.ok(!fs.readFileSync(path.join(ROOT, f), 'utf8').includes('/local-business#studio'), f);
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: '모바일(375px): 두 페이지 가로 넘침 없음',
    run: async ({ browser, base }) => {
      for (const f of ['local-business.html', 'shortform-marketing.html']) {
        const page = await open(browser, base, f, { viewport: { width: 375, height: 800 } });
        const over = await page.evaluate(() => {
          return Math.max(...[...document.querySelectorAll('#guide *, #studio *, #cost *')].map((e) => e.getBoundingClientRect().right)) - window.innerWidth;
        });
        assert.ok(over <= 1, `${f} 섹션 가로 넘침 ${over}px`);
        await page.context().close();
      }
    },
  },
];
