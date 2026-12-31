// 칼럼(/insights) · 업종별 화면 데이터(/local-business?biz=) · 없앤 주소 301: 생성 결과 · 구조화 데이터 · 주소 연결 · 모바일
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { build, regions, columnsFor } = require('../../scripts/build-landings');
const D = require('../../scripts/landings-data');

const ROOT = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FILES = Object.keys(build());
const VERCEL = JSON.parse(read('vercel.json'));
const urlOf = (f) => f === 'insights/index.html' ? '/insights' : '/' + f.replace(/\.html$/, '');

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
    name: '없앤 페이지 10개: 옛 주소 전부 301 → 살아 있는 화면 · 파일·sitemap·llms.txt·내부 링크에 안 남음',
    run: async () => {
      const to = new Map(VERCEL.redirects.map((r) => [r.source, r]));
      const rw = new Map(VERCEL.rewrites.map((r) => [r.source, r.destination]));
      const gone = { '/shortform-marketing': '/studio', '/shortform-marketing.html': '/studio', '/case-studies': '/#cases', '/case-studies.html': '/#cases' };
      for (const p of D.INDUSTRIES) {
        assert.ok(D.VIEWS[D.BIZ[p.slug]], `${p.slug} ?biz= 화면 없음`);
        assert.equal(D.VIEWS[D.BIZ[p.slug]].slug, p.slug);
        gone[`/local-business/${p.slug}`] = gone[`/industry/${p.slug}.html`] = D.bizUrl(p.slug);
      }
      for (const [src, dest] of Object.entries(gone)) {
        assert.equal(to.get(src) && to.get(src).destination, dest, src);
        assert.equal(to.get(src).permanent, true, src);
        assert.ok(!rw.has(src), `rewrite 남음 ${src}`);
      }
      for (const f of ['shortform-marketing.html', 'case-studies.html', 'industry']) assert.ok(!fs.existsSync(path.join(ROOT, f)), f);
      const dead = /\/(shortform-marketing|case-studies)\b|\/local-business\/[a-z]|\/industry\//;
      for (const f of ['index.html', 'local-business.html', 'studio.html', 'sitemap.xml', 'llms.txt', ...FILES]) {
        const hit = read(f).split('\n').find((l) => dead.test(l) && !/옛 \/case-studies/.test(l));
        assert.ok(!hit, `${f}: 없앤 주소 ${String(hit).slice(0, 160)}`);
      }
      // /case-studies → /#cases: 메인이 이 주소로 서비스별 사례 화면을 엶 (화면 자체는 three.js CDN이 필요해 여기선 연결만 확인)
      assert.match(read('index.html'), /function openCases\(\)\{if\(location\.hash==='#cases'\)setTimeout\(function\(\)\{goto\(S\.SVC\);\}/);
      // 기업 칼럼 버튼(/#contact) → 메인 문의 폼 화면이 바로 열림. 기업 글 CTA는 전부 이 주소
      assert.match(read('index.html'), /function openContact\(\)\{if\(location\.hash==='#contact'\)setTimeout\(function\(\)\{goto\(S\.CT\);\}/);
      assert.equal(read('index.html').split('openContact();').length - 1, 2, 'PC·모바일 양쪽에서 호출');
      for (const a of require('../../scripts/landings-data.js').ARTICLES.filter((x) => x.tags.includes('b2b'))) assert.equal(a.cta.href, '/#contact', a.slug);
    },
  },
  {
    name: '스튜디오: 숏폼 페이지 내용 이어받음(영상 7개 VideoObject · FAQPage = 화면 질문) · 360/430 가로 넘침 없음',
    run: async ({ browser, base }) => {
      for (const width of [1280, 430, 360]) {
        const page = await open(browser, base, 'studio.html', { width, height: 800 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `studio ${width}px 가로 넘침`);
        if (width === 1280) {
          const g = await graph(page);
          const visible = await page.$$eval('.faq-q', (bs) => bs.map((b) => b.textContent.trim()));
          assert.deepEqual(g.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => q.name), visible);
          assert.equal(new Set(visible).size, visible.length);
          const v = g.filter((n) => n['@type'] === 'VideoObject').map((n) => n.contentUrl.replace('https://www.muyi.co.kr/', ''));
          assert.deepEqual(v.map((x) => path.basename(x, '.mp4')).sort(), (await page.$$eval('#reelGrid [data-v]', (bs) => bs.map((b) => b.dataset.v))).sort());
          for (const x of v) { assert.ok(fs.existsSync(path.join(ROOT, x)), x); assert.ok(read('sitemap.xml').includes(x), `sitemap ${x}`); }
        }
        assert.deepEqual(page.errors, []);
        await page.context().close();
      }
    },
  },
  {
    name: '업종별 고객사 로고: 파일 있음 · 중복 없음 · 동종 고객사로 오해될 제목 금지',
    run: async () => {
      for (const p of D.INDUSTRIES) {
        const c = D.CLIENTS[p.clients];
        assert.ok(c && c.l.length >= 10 && new Set(c.l).size === c.l.length, `${p.slug} 고객사 구성`);
        for (const k of c.l) assert.ok(D.LOGO[k] && fs.existsSync(path.join(ROOT, `assets/logos/client-${String(D.LOGO[k][0]).padStart(2, '0')}.webp`)), `${p.slug} 로고 ${k}`);
        if (['clinic', 'professional', 'academy', 'pilates', 'hair-salon'].includes(p.slug)) assert.ok(c.h.startsWith('업종은 달라도'), `${p.slug} 제목`);
      }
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
    name: '칼럼 v2: 문오·문아 대화 · 그림(크기·파일) · 정리 상자 · 중간 배너 · 소제목 번호는 글자로도 남음',
    run: async () => {
      const { md } = require('../../scripts/build-landings');
      const r = md('# 제목\n\n## 1. 첫 소제목\n\n**문오(울음)**: 이거 왜 그래?\n**문아**: **이유**가 있어.\n\n![요약](/assets/insights/char/muno-lg.webp)\n*캡션*\n\n::: 한눈에 정리\n- 하나\n:::\n\n문단');
      assert.match(r.html, /<div class="talk"><p class="say say-muno"><img src="\/assets\/insights\/char\/muno-cry\.webp"[^>]*><span class="bub"><b>문오<\/b>이거 왜 그래\?<\/span><\/p><p class="say say-muna">/);
      assert.match(r.html, /<strong>이유<\/strong>/);
      assert.match(r.html, /<figure class="fig"><img src="\/assets\/insights\/char\/muno-lg\.webp" width="320" height="320" alt="요약" loading="lazy"[^>]*><figcaption>캡션<\/figcaption><\/figure>/);
      assert.match(r.html, /<aside class="box"><b class="box-t">한눈에 정리<\/b><ul><li>하나<\/li><\/ul><\/aside>/);
      assert.match(r.html, /<h2 id="s1"><span class="h2-n" aria-hidden="true">01<\/span><span class="vh">1\. <\/span>첫 소제목<\/h2>/);
      assert.match(r.html, /<p>문단<\/p>$/);
      for (const a of D.ARTICLES) {
        const html = read(`insights/${a.slug}.html`);
        for (const [, src] of html.matchAll(/<img src="(\/assets\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, src)), `${a.slug}: 그림 없음 ${src}`);
        for (const [tag] of html.matchAll(/<img [^>]*>/g)) assert.ok(/width="\d+" height="\d+"/.test(tag) || /muyi-mark/.test(tag), `${a.slug}: 크기 없는 그림 ${tag}`);
        if ((html.match(/<h2 id="s\d+"/g) || []).length >= 3) assert.equal((html.match(/class="mid-cta"/g) || []).length, 1, `${a.slug}: 중간 배너`);
      }
    },
  },
  {
    name: '업종별 칼럼: 태그 유효 · 하단 카드 = 최신 같은 업종 글 · 허브 필터 · local-business ?biz= · 메인',
    run: async ({ browser, base }) => {
      for (const a of D.ARTICLES) { assert.ok(a.tags && a.tags.length, `${a.slug} tags 없음`); for (const t of a.tags) assert.ok(D.TOPICS[t], `${a.slug} 모르는 태그 ${t}`); }
      for (const [f, html] of Object.entries(regions())) assert.equal(read(f), html, `${f} 칼럼 구간 바뀜 — node scripts/build-landings.js`);
      // 카드: 그 업종 태그 글이 먼저, 최대 3개, 칼럼 본문은 안 들어감(폼 아래)
      for (const p of D.INDUSTRIES) {
        const want = columnsFor(p.slug);
        assert.ok(want.length >= 1 && want.length <= 3);
        assert.ok(want[0].tags.includes(p.slug) || want[0].tags.includes(D.TOPICS[p.slug].side), `${p.slug} 첫 카드 업종 불일치`);
      }
      const hub = await open(browser, base, 'insights/index.html#t-professional', { width: 390, height: 800 });
      const vis = await hub.$$eval('.ins-card:not([hidden])', (as) => as.map((x) => x.getAttribute('href')));
      assert.ok(vis.length >= 1 && vis.every((h) => D.ARTICLES.find((a) => `/insights/${a.slug}` === h).tags.includes('professional')));
      assert.ok(await hub.evaluate(() => document.documentElement.scrollWidth <= 390));
      await hub.click('#insTags a[data-t=""]');
      assert.equal(await hub.$$eval('.ins-card:not([hidden])', (as) => as.length), D.ARTICLES.length);
      assert.deepEqual(hub.errors, []);
      await hub.context().close();
      for (const [q, key] of [['', 'local'], ...D.INDUSTRIES.map((p) => ['?biz=' + D.BIZ[p.slug], p.slug])]) {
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
