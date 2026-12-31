// 메인(/)·로컬(/local-business) 문의 흐름: 버튼이 보이는지 · 폼 순서 · 서비스 펼침 · '통화 없이' 약속
const assert = require('node:assert/strict');

/* 외부 스크립트(gsap·three)는 테스트 환경에 없어도 폼은 동작해야 함 → 빈 응답 */
async function open(browser, url, viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 768, isMobile: viewport.width < 768 });
  const page = await ctx.newPage();
  page.posts = [];
  /* gsap·three 자리에 무엇을 불러도 넘어가는 빈 객체 → 뒤쪽 폼 코드까지 실행됨 */
  await page.addInitScript(() => {
    const any = () => new Proxy(function () {}, {
      get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : k === 'then' ? undefined : (k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = any()))),
      set: (t, k, v) => { t[k] = v; return true; },
      apply: () => any(), construct: () => any(),
    });
    window.gsap = any(); window.ScrollTrigger = any(); window.THREE = any();
  });
  page.on('pageerror', (e) => { page.err = page.err || e.message; });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => {
    if (/functions\/v1\/contact/.test(r.request().url()) && r.request().method() === 'POST') page.posts.push(JSON.parse(r.request().postData()));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' });
  });
  await page.goto(url);
  return page;
}
const click = (page, s) => page.evaluate((q) => document.querySelector(q).click(), s);
const MO = { width: 360, height: 740 }, PC = { width: 1440, height: 900 };

module.exports = [
  {
    name: '메인: 첫 화면 [무료 진단 받기]가 투명하지 않음 (PC 버튼 자체의 opacity)',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', PC);
      assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('enter-btn')).opacity), '1');
      await p.context().close();
    },
  },
  {
    name: '메인 HTML: 폼은 문의 종류 → 담당자 정보(바로 제출) → 추가 정보(선택) 순서, 전화번호는 링크',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', MO);
      const r = await p.evaluate(() => ({
        contact: document.querySelector('[name=phone]').closest('.ct-step').dataset.step,
        budget: document.getElementById('ctBudGrid').closest('.ct-step').dataset.step,
        file: document.getElementById('f-file').closest('.ct-step').dataset.step,
        steps: document.querySelectorAll('.ct-step').length,
        tel: !!document.querySelector('.ct-footer-meta a[href="tel:07088338210"]'),
      }));
      assert.deepEqual(r, { contact: '2', budget: '3', file: '3', steps: 3, tel: true });
      await p.context().close();
    },
  },
  {
    name: '메인: 접수되면 입력이 비워지고 첫 단계로 돌아감(폼은 그대로 보임) → 바로 새 문의 가능',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', MO);
      const send = async (nm) => {
        await click(p, '#ctTypeGrid .ct-chip-b'); await click(p, '#ctNext');
        await p.evaluate((n) => { document.querySelector('#form [name=name]').value = n; document.querySelector('#form [name=phone]').value = '010-0000-0000'; }, nm);
        await click(p, '#sbtn');
        await p.waitForSelector('#muyi-success-overlay');
      };
      await send('첫 문의');
      assert.deepEqual(await p.evaluate(() => ({
        name: document.querySelector('#form [name=name]').value, phone: document.querySelector('#form [name=phone]').value,
        sel: document.querySelectorAll('#form .ct-chip-b.sel').length, step: document.querySelector('#form .ct-step.is-act').dataset.step,
        shown: getComputedStyle(document.getElementById('form')).display !== 'none', off: document.getElementById('sbtn').disabled,
      })), { name: '', phone: '', sel: 0, step: '1', shown: true, off: false });
      await p.evaluate(() => document.getElementById('muyi-success-overlay').remove());
      await send('둘째 문의');
      assert.deepEqual(p.posts.map((x) => x.name), ['첫 문의', '둘째 문의']);
      await p.context().close();
    },
  },
  {
    name: '메인 모바일: 고객사 분야 버튼을 누르면 그 분야 로고가 켜지고, 다시 누르면 꺼짐',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html', MO);
      const gov = p.locator('.cli-case[data-cat=gov]');
      const on = () => p.evaluate(() => ({ gov: document.querySelector('.cli-case[data-cat=gov]').classList.contains('on'), logos: [...document.querySelectorAll('.cl-i.on')].filter((l) => l.dataset.cat === 'gov').length > 0, others: [...document.querySelectorAll('.cl-i.on')].some((l) => l.dataset.cat !== 'gov') }));
      const press = () => gov.evaluate((b) => { b.focus(); b.click(); }); // 터치 브라우저의 실제 순서: focus → click
      await press(); assert.deepEqual(await on(), { gov: true, logos: true, others: false });
      await press(); assert.deepEqual(await on(), { gov: false, logos: false, others: false });
      await p.context().close();
    },
  },
  {
    name: '로컬: 첫 화면 상호명 → 신청 화면(#apply)으로 이어지고, 뒤로가기·X·Esc로 닫으면 보던 자리로 · 첫 화면 안에 신청 버튼',
    run: async ({ browser, base }) => {
      for (const vp of [MO, { width: 360, height: 640 }, { width: 430, height: 932 }, PC]) {
        const p = await open(browser, base + '/local-business.html?utm_source=google', vp);
        assert.ok(await p.evaluate(() => document.querySelector('#heroForm .fsub').getBoundingClientRect().bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth), `${vp.width}x${vp.height}`);
        const on = () => p.evaluate(() => document.documentElement.classList.contains('apply'));
        await p.fill('#h-store', '무이식당 가산점'); await p.click('#heroForm .fsub');
        assert.equal(await on(), true);
        assert.equal(await p.inputValue('#f-store'), '무이식당 가산점');
        assert.equal(await p.innerText('#apStore'), '무이식당 가산점');
        assert.match(p.url(), /\?utm_source=google#apply$/, '광고 값 유지');
        assert.ok(await p.evaluate(() => document.getElementById('hero').inert && document.getElementById('hd').inert), '뒤 화면은 탭 이동에서 빠짐');
        await p.goBack(); assert.equal(await on(), false);
        await p.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' })); await click(p, '#diag .sh-ct a'); assert.equal(await on(), true);
        await p.click('#apX'); await p.waitForFunction(() => !document.documentElement.classList.contains('apply'));
        assert.equal(await p.evaluate(() => Math.round(scrollY)), 1500, '보던 자리로');
        await click(p, '.hd-cta'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.documentElement.classList.contains('apply'));
        assert.ok(!p.err, p.err);
        await p.context().close();
      }
      const d = await open(browser, base + '/local-business.html#apply', MO); // 광고·문자에서 바로 여는 주소
      assert.equal(await d.isVisible('#apX'), true); await d.click('#apX');
      assert.equal(new URL(d.url()).hash, ''); assert.equal(await d.isVisible('#h-store'), true);
      await d.context().close();
      const lp = await open(browser, base + '/local-business.html?lp=1', MO);
      assert.ok(await lp.evaluate(() => { const r = document.getElementById('form').getBoundingClientRect(); return r.width > 300 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), '?lp=1 폼 폭');
      await lp.context().close();
    },
  },
  {
    name: "로컬: 기본은 '통화 없이'(표시가 message 맨 앞) · 이메일이면 번호는 선택 · 설명 통화를 고르면 번호 필수 + 표시 없음",
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/local-business.html?biz=cafe', MO);
      await p.fill('#h-store', '테스트'); await p.click('#heroForm .fsub'); await click(p, '#f-agree');
      await click(p, '#sbtn'); assert.match(await p.locator('#fst').innerText(), /휴대폰/, '문자로 받으면 번호 필수');
      await click(p, '#rpGrid [data-rp="이메일"]'); await click(p, '#sbtn');
      assert.match(await p.locator('#fst').innerText(), /이메일/, '이메일을 골랐는데 주소가 없으면 막음');
      assert.equal(p.posts.length, 0);
      await p.fill('#f-email', 'a@example.com'); await click(p, '#sbtn');
      await p.waitForSelector('#muyi-success-overlay');
      assert.ok(p.posts[0].message.startsWith('[통화 없이 리포트만 요청] [받을 방법: 이메일] [카페·디저트 화면]'), p.posts[0].message);
      assert.equal(p.posts[0].email, 'a@example.com'); assert.equal(p.posts[0].phone, ''); assert.equal(p.posts[0].industry, '음식점·카페');
      assert.match(await p.locator('#muyi-success-overlay').innerText(), /영업일 기준 2일 안에 이메일로[\s\S]*전화는 드리지 않습니다/);
      await p.click('.dn-x'); await p.waitForFunction(() => !document.documentElement.classList.contains('apply'));
      assert.equal(await p.inputValue('#h-store'), '');

      await p.fill('#h-store', '테스트2'); await p.click('#heroForm .fsub');
      assert.equal(await p.isVisible('#f-email'), false, '다음 신청을 위해 원래대로');
      assert.equal(await p.isVisible('#ctTime'), false);
      await click(p, '#f-call'); assert.equal(await p.isVisible('#ctTime'), true);
      await click(p, '#ctGrid [data-ct="언제든"]'); await p.fill('#f-phone', '01000000000'); await click(p, '#f-agree'); await click(p, '#sbtn');
      await p.waitForSelector('#muyi-success-overlay');
      assert.ok(p.posts[1].message.startsWith('[진단서 + 설명 통화 요청] [받을 방법: 문자·카카오톡]'), p.posts[1].message);
      assert.match(p.posts[1].message, /\[통화 편한 시간\] 언제든/); assert.doesNotMatch(p.posts[1].message, /통화 없이/);
      assert.match(await p.locator('#muyi-success-overlay').innerText(), /24시간 안에/);
      assert.ok(!p.err, p.err);
      await p.context().close();
    },
  },
  {
    name: '메타 제공은 선택 동의: 체크 안 하면 픽셀 Lead 없음 + consents.meta=false, 체크하면 같은 event_id로 전송 (로컬·메인·스튜디오)',
    run: async ({ browser, base }) => {
      const cases = {
        '/local-business.html?biz=cafe': async (p) => { await p.fill('#f-store', '테스트'); await p.fill('#f-phone', '01000000000'); await click(p, '#f-agree'); },
        '/index.html': async (p) => { await click(p, '#ctTypeGrid .ct-chip-b'); await click(p, '#ctNext'); await p.evaluate(() => { document.querySelector('#form [name=name]').value = '테스트'; document.querySelector('#form [name=phone]').value = '010-0000-0000'; }); },
        '/studio.html': async (p) => { await p.fill('#f-store', '테스트'); await p.fill('#f-phone', '01000000000'); await click(p, '#f-agree'); },
      };
      for (const [url, fill] of Object.entries(cases)) for (const ok of [false, true]) {
        const p = await open(browser, base + url, MO);
        await p.evaluate(() => { window.__fb = []; window.fbq = (...a) => window.__fb.push(a); });
        assert.equal(await p.evaluate(() => document.getElementById('f-meta').checked), false, url + ' 미리 체크돼 있으면 안 됨');
        await fill(p); if (ok) await click(p, '#f-meta');
        await click(p, '#sbtn'); await p.waitForFunction(() => document.querySelector('#muyi-success-overlay,#fst.ok'));
        const lead = (await p.evaluate(() => window.__fb)).filter((a) => a[1] === 'Lead');
        assert.equal(p.posts[0].consents.meta, ok, url);
        assert.equal(lead.length, ok ? 1 : 0, url);
        if (ok) assert.equal(lead[0][3].eventID, p.posts[0].event_id);
        await p.context().close();
      }
    },
  },
  {
    name: '메인: 광고로 들어온 문의에 UTM·클릭ID·페이지 주소가 함께 저장됨, 채널톡에는 이름·연락처·내용을 안 보냄',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/index.html?utm_source=meta&utm_campaign=b2b&fbclid=abc&gclid=xyz', MO);
      await p.evaluate(() => { window.__ch = []; window.ChannelIO = (...a) => window.__ch.push(a); });
      await click(p, '#ctTypeGrid .ct-chip-b'); await click(p, '#ctNext');
      await p.evaluate(() => { document.querySelector('#form [name=name]').value = '홍길동'; document.querySelector('#form [name=phone]').value = '010-0000-0000'; document.querySelector('#form [name=message]').value = '비밀내용'; });
      await click(p, '#sbtn'); await p.waitForSelector('#muyi-success-overlay');
      const b = p.posts[0];
      assert.deepEqual(b.utm, { utm_source: 'meta', utm_campaign: 'b2b' });
      assert.equal(b.click.fbclid, 'abc'); assert.equal(b.click.gclid, 'xyz'); assert.match(b.click.fbc, /^fb\.1\.\d+\.abc$/);
      assert.match(b.event_id, /^ix-/); assert.match(b.page_url, /utm_source=meta/);
      assert.doesNotMatch(JSON.stringify(await p.evaluate(() => window.__ch)), /홍길동|0000|비밀내용/);
      await p.context().close();
    },
  },
  ...[['3D 파일 차단', /three-r128/], ['움직임 파일 차단', /gsap-3/], ['3D 기능(WebGL) 꺼짐', null], ['3D 코드 실행 오류', 'throw']].flatMap(([why, block]) => [PC, MO].map((vp) => ({
    name: `메인 ${vp === PC ? 'PC' : '모바일'}: ${why} → 흰 화면 없이 세로 스크롤 화면, 문의까지 접수`,
    run: async ({ browser, base }) => {
      const ctx = await browser.newContext({ viewport: vp });
      const p = await ctx.newPage(), posts = [];
      if (block === 'throw') await p.addInitScript(() => { Object.defineProperty(window, 'THREE', { get: () => { throw new Error('고장'); }, set() {} }); });
      if (block === null) await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
      await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => {
        if (/functions\/v1\/contact/.test(r.request().url()) && r.request().method() === 'POST') posts.push(1);
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' });
      });
      if (block instanceof RegExp) await p.route(block, (r) => r.abort());
      await p.goto(base + '/index.html');
      await p.waitForFunction(() => { const l = document.getElementById('loader'); return !l || getComputedStyle(l).visibility === 'hidden'; }, null, { timeout: 4000 });
      await p.locator('#enter-btn').click();
      await p.waitForFunction(() => { const r = document.getElementById('form').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 4000 });
      await p.locator('#ctTypeGrid .ct-chip-b').first().click(); await p.locator('#ctNext').click();
      await p.fill('#f-name', '테스트'); await p.fill('#f-phone', '01000000000');
      await p.locator('#sbtn').click();
      await p.waitForSelector('#muyi-success-overlay');
      assert.equal(posts.length, 1);
      assert.equal(new URL(p.url()).search, '', '이름·연락처가 주소창에 붙지 않음');
      await ctx.close();
    },
  }))),
  {
    name: '개인정보처리방침: 네 곳이 같은 글을 쓰고 AI 전화·통화 녹음 문구가 없음, 스튜디오 [전문 보기]는 바로 열림',
    run: async ({ browser, base }) => {
      const seen = [];
      for (const [url, openIt, box] of [['/index.html', () => openLegalModal('privacy'), '#legalContent'], ['/local-business.html#privacy', () => {}, '#legalBody'], ['/insights/index.html', () => document.querySelector('[data-legal=privacy]').click(), '#lmBody']]) {
        const p = await open(browser, base + url, MO);
        await p.waitForFunction(() => document.readyState === 'complete' && window.MUYI_PRIVACY);
        await p.evaluate(openIt); await p.waitForFunction((b) => document.querySelector(b).textContent, box);
        seen.push(await p.locator(box).innerText());
        assert.doesNotMatch(await p.content(), /AI 상담원|통화 녹음/, url);
        await p.context().close();
      }
      assert.match(seen[0], /선택 동의하신 경우만/); assert.equal(new Set(seen.map((t) => t.replace(/\s+/g, ''))).size, 1);
    },
  },
  {
    name: '로컬 모바일: 신청 화면을 열면 신청 버튼까지 한 화면 · [수정]으로 상호명 고치기 · 사례 설명이 보임',
    run: async ({ browser, base }) => {
      const p = await open(browser, base + '/local-business.html', MO);
      await p.fill('#h-store', '테스트'); await p.click('#heroForm .fsub');
      await p.waitForFunction(() => { const r = document.getElementById('sbtn').getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }, null, { timeout: 5000 });
      assert.equal(await p.isVisible('#f-store'), false); await p.click('#apStore'); assert.equal(await p.isVisible('#f-store'), true);
      assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.cs-d')).display), 'none');
      await p.context().close();
    },
  },
];
