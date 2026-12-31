// 업종별 가이드(local-business #guide): 구조화 데이터 · 탭 · 폼 연결 · 모바일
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
      const files = ['local-business.html'].map((f) => path.join(ROOT, f));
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
    name: '탭 전환 · #guide-clinic 주소로 바로 열림 · [진단서 무료로 받기] → 신청 화면 + 업종 선택',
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
      assert.ok(await page.isVisible('#apX'), '신청 화면 열림'); await page.click('#apX');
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
      assert.deepEqual(ids, ['hero', 'diag', 'cred', 'creds', 'cases', 'pain', 'studio', 'faq', 'cta', 'guide', 'insights'], '섹션 순서');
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
    name: 'local-business 업종 탭: 할인 문구 없음 · 탭/ ?biz= → 폼 업종 미리 선택(스크롤 안 끌고 감) · 하단 바',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html', { viewport: { width: 390, height: 844 } });
      assert.ok(!/50%\s*(할인|혜택)/.test(await page.textContent('body')), '첫 촬영 50% 할인은 2026-12-22 종료');
      assert.equal((await page.textContent('#mbar .m-primary')).trim(), '무료 진단서 받기');
      await page.click('#bizTabs .bt-b[data-k="beauty"]');
      assert.equal(await page.inputValue('#f-industry'), '미용·뷰티', '탭 → 폼 업종');
      assert.ok(!(await page.isVisible('#apX')), '탭 눌러도 폼으로 끌고 가지 않음');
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
    name: 'local-business 업종별 화면: ?biz= 마다 히어로·문제·고객사·사례·가이드·폼이 그 업종 내용 · 별칭 · 탭 전환과 기본 복귀 · 접수 표시',
    run: async ({ browser, base }) => {
      const L = require('../../scripts/landings-data');
      const strip = (s) => s.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
      const read = (page) => page.evaluate(() => ({
        h1: document.querySelector('#hero h1').textContent.trim(), lead: document.querySelector('#pain .pain-lead').textContent, sm: [...document.querySelectorAll('[data-sm]')].map((e) => e.textContent), pain: [...document.querySelectorAll('#pain .step-q')].map((e) => e.textContent), logos: new Set([...document.querySelectorAll('#credBiz img')].map((i) => i.src)).size,
        cases: [...document.querySelectorAll('#cases .cs-c:not([hidden])')].map((c) => c.dataset.id), guide: document.querySelector('#guide .gd-p.on').id, form: document.getElementById('f-industry').value, tab: [...document.querySelectorAll('#bizTabs .bt-b.sel')].map((b) => b.dataset.k), sw: document.documentElement.scrollWidth,
      }));
      for (const [k, v] of Object.entries(L.VIEWS)) {
        const p = L.INDUSTRIES.find((x) => x.slug === v.slug);
        const page = await open(browser, base, `local-business.html?biz=${k}`, { viewport: { width: 360, height: 780 } });
        await page.waitForFunction(() => document.getElementById('f-industry').value);
        const r = await read(page);
        assert.equal(r.h1, `${v.nm} 플레이스 진단서, 무료로 보내드립니다`, k);
        assert.ok(r.lead.includes(strip(p.h1)) && r.lead.includes(p.sub), `${k} 업종 문구`);
        assert.deepEqual(r.sm, [v.sm[0], ...v.sm.slice(1)], `${k} 견본`);
        assert.deepEqual(r.pain, p.pain.items.map((i) => i[0]), k);
        assert.equal(r.logos, L.CLIENTS[p.clients].l.length, `${k} 고객사 로고`);
        if (v.cases) assert.deepEqual(r.cases, v.cases.map((c) => L.CASES[c].id), `${k} 사례`);
        assert.equal(r.guide, 'guide-' + v.slug); assert.equal(r.form, p.industry); assert.deepEqual(r.tab, [v.on || k]);
        assert.ok(r.sw <= 360, `${k} 가로 넘침`);
        assert.deepEqual(page.errors, []);
        await page.context().close();
      }
      for (const [a, k] of Object.entries(L.VIEW_ALIAS)) assert.ok(L.VIEWS[k], `별칭 ${a}`);
      for (const p of L.INDUSTRIES) assert.ok(L.VIEWS[p.slug] || L.VIEWS[L.VIEW_ALIAS[p.slug]], `옛 업종 주소 ${p.slug} → 화면 없음`);
      const page = await open(browser, base, 'local-business.html?utm_source=google&biz=franchise', { viewport: { width: 390, height: 800 } });
      await page.waitForFunction(() => document.getElementById('f-industry').value === '기타');
      let body = null;
      await page.route(/functions\/v1\/contact/, (r) => { body = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
      await page.fill('#h-store', '테스트 본사'); await page.click('#heroForm .fsub'); await page.fill('#f-phone', '01012345678'); await page.check('#f-agree'); await page.click('#sbtn');
      await page.waitForFunction(() => document.querySelector('#f-store').value === '');
      assert.match(body.message, /^\[통화 없이 리포트만 요청\] \[받을 방법: 문자·카카오톡\] \[F&B 본사·프랜차이즈 화면\]/); assert.equal(body.industry, '기타'); assert.match(body.page_url, /biz=franchise/);
      const base0 = await open(browser, base, 'local-business.html?utm_source=google', { viewport: { width: 390, height: 800 } });
      const b0 = await read(base0);
      await base0.click('#bizTabs .bt-b[data-k="clinic"]');
      assert.equal((await read(base0)).h1, '병의원 플레이스 진단서, 무료로 보내드립니다');
      assert.equal(new URL(base0.url()).search, '?utm_source=google&biz=clinic', '광고 값 유지');
      await base0.click('#bizTabs .bt-b[data-k="etc"]');
      const b1 = await read(base0);
      assert.deepEqual([b1.h1, b1.pain, b1.cases, b1.logos, b1.sm, b1.lead], [b0.h1, b0.pain, b0.cases, 0, b0.sm, b0.lead], '기타 → 기본 화면');
      assert.deepEqual([...page.errors, ...base0.errors], []);
      await page.context().close(); await base0.context().close();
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
    name: '모바일(375px): 가이드·스튜디오 띠 가로 넘침 없음',
    run: async ({ browser, base }) => {
      for (const f of ['local-business.html']) {
        const page = await open(browser, base, f, { viewport: { width: 375, height: 800 } });
        const over = await page.evaluate(() => {
          return Math.max(...[...document.querySelectorAll('#guide *, #studio *')].map((e) => e.getBoundingClientRect().right)) - window.innerWidth;
        });
        assert.ok(over <= 1, `${f} 섹션 가로 넘침 ${over}px`);
        await page.context().close();
      }
    },
  },
  {
    name: 'local-business 진단서 견본: 가상 매장(○○)·예시 표시 · 실제 무료 진단서 3항목과 다른 약속 없음(화면·JSON-LD·llms.txt)',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'local-business.html');
      assert.match(await page.textContent('#hero .rp'), /예시/); assert.match(await page.textContent('#diag .sec-p'), /예시입니다/);
      assert.deepEqual(await page.$$eval('#diag .sh-k b', (bs) => bs.map((b) => b.textContent)), ['01 노출력', '02 경쟁력', '03 전환력']);
      for (const v of Object.values(require('../../scripts/landings-data').VIEWS)) for (const t of v.sm) assert.match(t, /○○/, t);
      const files = ['local-business.html', 'index.html', 'studio.html', 'llms.txt', ...fs.readdirSync(path.join(ROOT, 'insights')).filter((f) => f.endsWith('.html')).map((f) => 'insights/' + f)];
      for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), 'utf8'), /누수 리포트|30일 (실행 )?체크리스트|경쟁사 3곳/, f);
      assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'local-business.html'), 'utf8'), /누수|30일 실행/);
      await page.context().close();
    },
  },
];
