// 업종 랜딩(/local-business/<slug>) · 칼럼(/insights): 생성 결과 · 구조화 데이터 · 주소 연결 · 진단 폼 · 모바일
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { build, regions, columnsFor } = require('../../scripts/build-landings');
const D = require('../../scripts/landings-data');

const ROOT = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FILES = Object.keys(build());
const VERCEL = JSON.parse(read('vercel.json'));
const urlOf = (f) => f.startsWith('industry/') ? '/local-business/' + path.basename(f, '.html') : f === 'insights/index.html' ? '/insights' : '/' + f.replace(/\.html$/, '');

async function open(browser, base, file, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.errors = []; page.posts = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route(/googletagmanager|fonts\.(googleapis|gstatic)|connect\.facebook|clarity\.ms|pstatic/, (r) => r.fulfill({ status: 200, body: '' }));
  await page.route(/supabase\.co\//, (r) => { page.posts.push({ url: r.request().url(), body: r.request().postData() }); r.fulfill({ status: page.failNext ? 500 : 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(`${base}/${file}`);
  return page;
}
const graph = (page) => page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => { const d = JSON.parse(s.textContent); return d['@graph'] || [d]; }));

module.exports = [
  {
    name: '생성 스크립트: 커밋된 HTML = 다시 만든 결과',
    run: async () => { for (const [f, html] of Object.entries(build())) assert.equal(read(f), html, `${f} 바뀜 — node scripts/build-landings.js 를 돌리고 커밋할 것`); },
  },
  {
    name: '주소: vercel 연결 · sitemap · llms.txt · OG 이미지 · 내부 링크가 모두 살아 있음',
    run: async () => {
      const sitemap = read('sitemap.xml'), llms = read('llms.txt');
      const rw = new Map(VERCEL.rewrites.map((r) => [r.source, r.destination]));
      for (const f of FILES) {
        const u = urlOf(f);
        assert.equal(rw.get(u), '/' + f, `vercel rewrite ${u}`);
        assert.ok(VERCEL.redirects.some((r) => r.source === '/' + f && r.destination === u), `vercel redirect /${f}`);
        assert.ok(sitemap.includes(`<loc>https://www.muyi.co.kr${u}</loc>`), `sitemap ${u}`);
        assert.ok(llms.includes(`https://www.muyi.co.kr${u})`), `llms.txt ${u}`);
        const html = read(f);
        assert.ok(html.includes(`<link rel="canonical" href="https://www.muyi.co.kr${u}">`), `canonical ${f}`);
        assert.ok(html.includes('/assets/muyi-monitor.js?v='), `장애 감지 스크립트 ${f}`);
        const og = html.match(/og:image" content="https:\/\/www\.muyi\.co\.kr\/([^"]+)"/)[1];
        assert.ok(fs.existsSync(path.join(ROOT, og)), `OG 이미지 없음 ${og}`);
        for (const [, h] of html.matchAll(/href="(\/[^"#?]*)/g)) {
          if (h.startsWith('/assets/')) { assert.ok(fs.existsSync(path.join(ROOT, h)), `${f}: ${h}`); continue; }
          const p = h === '/' ? 'index.html' : rw.has(h) ? rw.get(h).slice(1) : h.slice(1);
          assert.ok(fs.existsSync(path.join(ROOT, p)), `${f}: 깨진 링크 ${h}`);
        }
      }
    },
  },
  {
    name: '업종 랜딩: h1 하나 · FAQPage = 화면 FAQ · Service·Breadcrumb · 모바일 360/430 가로 넘침 없음',
    run: async ({ browser, base }) => {
      for (const p of D.INDUSTRIES) {
        for (const width of [1280, 430, 360]) {
          const page = await open(browser, base, `industry/${p.slug}.html`, { width, height: 800 });
          const info = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, sw: document.documentElement.scrollWidth, faq: [...document.querySelectorAll('.faq-q')].map((b) => b.textContent.trim()) }));
          assert.equal(info.h1, 1, `${p.slug} h1`);
          assert.ok(info.sw <= width, `${p.slug} ${width}px 가로 넘침 ${info.sw}`);
          if (width === 1280) {
            const g = await graph(page);
            assert.deepEqual(g.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => q.name), info.faq);
            assert.ok(g.some((n) => n['@type'] === 'Service') && g.some((n) => n['@type'] === 'BreadcrumbList'), `${p.slug} 스키마`);
          }
          assert.deepEqual(page.errors, []);
          await page.context().close();
        }
      }
    },
  },
  {
    name: '진단 폼: 빈 값 막음 → contact로 업종·출처·페이지 표시 전송 → 완료 화면 / 실패 시 재시도 안내',
    run: async ({ browser, base }) => {
      const page = await open(browser, base, 'industry/clinic.html', { width: 390, height: 800 });
      await page.click('#sbtn');
      assert.match(await page.textContent('#fst'), /상호명/);
      assert.equal(page.posts.length, 0);
      await page.fill('#f-store', '테스트 한의원');
      await page.fill('#f-phone', '01012345678');
      assert.equal(await page.inputValue('#f-phone'), '010-1234-5678');
      await page.click('#sbtn');
      assert.match(await page.textContent('#fst'), /동의/);
      await page.check('#f-agree');
      await page.click('#ctGrid [data-ct="오전 (9~12시)"]');
      page.failNext = true;
      await page.click('#sbtn');
      await page.waitForFunction(() => /다시/.test(document.getElementById('fst').textContent));
      assert.equal(await page.isEnabled('#sbtn'), true);
      page.failNext = false;
      await page.click('#sbtn');
      await page.waitForSelector('.done');
      const sent = page.posts.filter((x) => /functions\/v1\/contact/.test(x.url)).map((x) => JSON.parse(x.body));
      const last = sent[sent.length - 1];
      assert.equal(last.industry, '병의원');
      assert.equal(last.source, 'local-business-diagnosis');
      assert.equal(last.phone, '010-1234-5678');
      assert.match(last.message, /^\[병원·한의원 페이지\]/);
      assert.match(last.message, /\[통화 편한 시간\] 오전/);
      assert.match(last.event_id, /^lbi-/);
      assert.deepEqual(page.errors, []);
      await page.context().close();
    },
  },
  {
    name: '칼럼: BlogPosting · 목차 = 본문 소제목 · 허브에 전체 글 · 모바일 넘침 없음',
    run: async ({ browser, base }) => {
      for (const a of D.ARTICLES) {
        const page = await open(browser, base, `insights/${a.slug}.html`, { width: 360, height: 800 });
        const g = await graph(page);
        const post = g.find((n) => n['@type'] === 'BlogPosting');
        assert.equal(post.headline, await page.textContent('h1'));
        assert.equal(post.mainEntityOfPage, `https://www.muyi.co.kr/insights/${a.slug}`);
        const info = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, toc: [...document.querySelectorAll('.toc a')].map((x) => x.getAttribute('href')), h2: [...document.querySelectorAll('.prose h2')].map((x) => '#' + x.id) }));
        assert.ok(info.sw <= 360, `${a.slug} 가로 넘침 ${info.sw}`);
        assert.deepEqual(info.toc, info.h2);
        assert.deepEqual(page.errors, []);
        await page.context().close();
      }
      const hub = await open(browser, base, 'insights/index.html', { width: 360, height: 800 });
      assert.deepEqual((await hub.$$eval('.ins-card', (as) => as.map((x) => x.getAttribute('href')))).sort(), D.ARTICLES.map((a) => `/insights/${a.slug}`).sort());
      assert.deepEqual(hub.errors, []);
      await hub.context().close();
    },
  },
  {
    name: '업종별 칼럼: 태그 유효 · 업종 랜딩 하단 카드 = 최신 같은 업종 글 · 허브 필터 · local-business ?biz= · 메인',
    run: async ({ browser, base }) => {
      for (const a of D.ARTICLES) { assert.ok(a.tags && a.tags.length, `${a.slug} tags 없음`); for (const t of a.tags) assert.ok(D.TOPICS[t], `${a.slug} 모르는 태그 ${t}`); }
      for (const [f, html] of Object.entries(regions())) assert.equal(read(f), html, `${f} 칼럼 구간 바뀜 — node scripts/build-landings.js`);
      // 카드: 그 업종 태그 글이 먼저, 최대 3개, 칼럼 본문은 안 들어감(폼 아래)
      for (const p of D.INDUSTRIES) {
        const want = columnsFor(p.slug);
        assert.ok(want.length >= 1 && want.length <= 3);
        assert.ok(want[0].tags.includes(p.slug) || want[0].tags.includes(D.TOPICS[p.slug].side), `${p.slug} 첫 카드 업종 불일치`);
        const page = await open(browser, base, `industry/${p.slug}.html`, { width: 360, height: 800 });
        const info = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#insights .icol-c')].map((x) => x.getAttribute('href')), afterForm: !!(document.getElementById('cta').compareDocumentPosition(document.getElementById('insights')) & 4), prose: !!document.querySelector('#insights .prose'), sw: document.documentElement.scrollWidth }));
        assert.deepEqual(info.hrefs, want.map((a) => `/insights/${a.slug}`), p.slug);
        assert.ok(info.afterForm && !info.prose && info.sw <= 360, `${p.slug} 위치·넘침`);
        await page.context().close();
      }
      const hub = await open(browser, base, 'insights/index.html#t-professional', { width: 390, height: 800 });
      const vis = await hub.$$eval('.ins-card:not([hidden])', (as) => as.map((x) => x.getAttribute('href')));
      assert.ok(vis.length >= 1 && vis.every((h) => D.ARTICLES.find((a) => `/insights/${a.slug}` === h).tags.includes('professional')));
      assert.ok(await hub.evaluate(() => document.documentElement.scrollWidth <= 390));
      await hub.click('#insTags a[data-t=""]');
      assert.equal(await hub.$$eval('.ins-card:not([hidden])', (as) => as.length), D.ARTICLES.length);
      assert.deepEqual(hub.errors, []);
      await hub.context().close();
      for (const [q, key] of [['', 'local'], ['?biz=clinic', 'clinic'], ['?biz=pro', 'professional']]) {
        const lb = await open(browser, base, 'local-business.html' + q, { width: 360, height: 800 });
        const shown = await lb.$$eval('#insights .icol-c:not([hidden])', (as) => as.map((x) => x.getAttribute('href')));
        assert.deepEqual(shown.sort(), columnsFor(key).map((a) => `/insights/${a.slug}`).sort(), `local-business${q}`);
        assert.equal(await lb.getAttribute('#insights .icol-all', 'href'), `/insights#t-${key}`);
        assert.ok(await lb.evaluate(() => document.documentElement.scrollWidth <= 360));
        await lb.context().close();
      }
      const main = read('index.html');
      for (const a of columnsFor('b2b')) assert.ok(main.includes(`href="/insights/${a.slug}"`), `메인 카드 ${a.slug}`);
    },
  },
];
