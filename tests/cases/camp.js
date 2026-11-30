// 체험단 발표 상세 (assets/crm-camp.js): ① 명단 추가명단 · ④ 블로거 가이드 주소·예약 번호
const assert = require('node:assert/strict');
const { adminPage, writes, openCamp, tab } = require('../lib');

const CO = 'c1', CYCLE = '2026-11-10';
const DATA = {
  companies: [{ id: CO, name: '테스트 지점', address: '서울 마포구 원래로 1', phone: '010-9999-0000', store_phone: '02-111-2222', camp_info: { price: '2인 3만원', must: '마포 맛집', opt: '' } }],
  rounds: [
    { id: 'r1', company_id: CO, round_no: 3, round_label: '3', cycle_on: CYCLE, recruit_on: CYCLE, teams: 10, state: '진행', import_key: null },
    { id: 'x1', company_id: CO, round_no: 3, round_label: '3회차 추가', cycle_on: null, recruit_on: CYCLE, deadline: '2026-12-20', teams: 1, state: '추가', rn_campaign_id: '999', created_at: '2026-11-26' },
  ],
  roster: [
    { id: 'p1', round_id: 'r1', nickname: '블로거A', name: '김가', phone: '010-1111-2222', blog_url: 'https://blog.naver.com/aaa' },
    { id: 'p2', round_id: 'r1', nickname: '블로거B', name: '이나', phone: '010-3333-4444', blog_url: 'https://blog.naver.com/bbb' },
    { id: 'p3', round_id: 'x1', nickname: '추가C', name: '박다', phone: '010-5555-6666', blog_url: 'https://blog.naver.com/ccc' },
  ],
};
const ARGS = { co: { id: CO, name: '테스트 지점', phone: '010-9999-0000' }, cycle: CYCLE, cfg: { off: { 발표: 7, 마감: 21, '2차마감': 7 }, start: '2026-01-01' }, announce: '2026-11-17', deadline: '2026-12-01', rno: 3 };

module.exports = [
  {
    name: '① 명단: [추가명단 생성]이 관리팀 TXT 왼쪽 · 기존 추가 명단 표시',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단');
      const r = await p.evaluate(() => { const row = document.querySelector('.ca-txtrow'), b = row?.querySelector('.btn'), s = row?.querySelector('summary');
        return { shown: !!row && !row.hidden, text: b?.textContent, left: b && s ? b.getBoundingClientRect().right <= s.getBoundingClientRect().left + 1 : false, xl: document.querySelector('.ca-xl')?.innerText || '' }; });
      assert.equal(r.shown, true); assert.equal(r.text, '추가명단 생성'); assert.equal(r.left, true, '버튼이 TXT 미리보기 왼쪽');
      assert.match(r.xl, /3회차 추가/); assert.match(r.xl, /12\/20/); assert.match(r.xl, /1명/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '① 명단: 추가명단 저장 = 새 회차 없이 3회차에 state 추가 + 마감일',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단');
      await p.locator('.ca-txtrow .btn').click();
      await p.fill('.rt-pm textarea', '닉네임D\n최라\n010-7777-8888\nhttps://blog.naver.com/ddd\n\n닉네임E\n정마\n010-1212-3434\nhttps://blog.naver.com/eee');
      await p.locator('.rt-pm input[type=date]').fill('2026-12-24');
      await p.locator('.rt-pm .btn.primary').click(); await p.waitForTimeout(500);
      const rd = (await writes(p, 'rounds')).find((w) => w.op === 'insert');
      assert.ok(rd, 'rounds insert'); assert.equal(rd.payload.state, '추가'); assert.equal(rd.payload.round_no, 3);
      assert.equal(rd.payload.cycle_on, null); assert.equal(rd.payload.recruit_on, CYCLE); assert.equal(rd.payload.deadline, '2026-12-24');
      const ro = (await writes(p, 'roster')).find((w) => w.op === 'insert');
      assert.equal(ro.payload.length, 2);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '④ 가이드: 주소·예약 번호 입력 → 메시지 즉시 반영 → 업체 정보 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '블로거 가이드');
      const addr = p.locator('.ca-info input').nth(0), tel = p.locator('.ca-info input').nth(1);
      assert.equal(await addr.inputValue(), '서울 마포구 원래로 1'); assert.equal(await tel.inputValue(), '02-111-2222');
      await addr.fill('서울 마포구 새주소 99'); await tel.fill('0212345678');
      const msg = await p.locator('.ca-panel:not([hidden]) textarea.ca-msg').inputValue();
      assert.match(msg, /업체 주소\t\t: 서울 마포구 새주소 99/); assert.match(msg, /예약 번호\t\t: 02-1234-5678/);
      await addr.press('Tab'); await p.waitForTimeout(300);
      const up = (await writes(p, 'companies')).map((w) => w.payload);
      assert.deepEqual(up, [{ address: '서울 마포구 새주소 99' }, { store_phone: '02-1234-5678' }]);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: "④ 가이드: 지점 특이사항이 있어도 '~확인 사항' 머리 없음",
    async run({ browser, base }) {
      const data = { ...DATA, guidelines: [{ company_id: CO, kind: '체험단', body: '주차 가능, 월요일 휴무', fields: { title: '기본' }, created_at: '2026-11-26' }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '블로거 가이드');
      const msg = await p.locator('.ca-panel:not([hidden]) textarea.ca-msg').inputValue();
      assert.match(msg, /주차 가능, 월요일 휴무/); assert.doesNotMatch(msg, /확인 사항/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '전체 회차 명단: 추가·보충 명단은 그 회차 아래 구분선 + "추가 명단 · 마감"',
    async run({ browser, base }) {
      const data = { ...DATA, rounds: [...DATA.rounds,
        { id: 'x2', company_id: CO, round_no: 3, round_label: '3회차 보충', cycle_on: null, recruit_on: CYCLE, deadline: '2026-12-27', teams: 1, state: '추가', created_at: '2026-11-27' },
        { id: 't1', company_id: CO, round_no: 2, round_label: '2회차', cycle_on: null, recruit_on: null, state: '완료', import_key: 'txt:c1:01:02' }],
        roster: [...DATA.roster, { id: 'p4', round_id: 'x2', nickname: '보충D', name: '최라', phone: '010-7777-8888' }, { id: 'p5', round_id: 't1', nickname: '옛E', name: '정마', phone: '010-1212-3434' }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단');
      await p.locator('button', { hasText: '전체 회차 명단' }).first().click(); await p.waitForSelector('.ra-g');
      const g = await p.$$eval('.ra-g', (gs) => gs.map((x) => ({ h: x.querySelector('.ra-h b').innerText, main: [...x.querySelectorAll(':scope > .ca-tbl .nick')].map((n) => n.innerText), xs: [...x.querySelectorAll('.ra-x')].map((r) => r.querySelector('.ra-xh').innerText.replace(/\n/g, ' ') + ' | ' + [...r.querySelectorAll('.nick')].map((n) => n.innerText).join(',')) })));
      assert.equal(g.length, 2, JSON.stringify(g)); assert.equal(g[0].h, '3회차'); assert.deepEqual(g[0].main, ['블로거A', '블로거B']);
      assert.match(g[0].xs[0], /^추가 명단 마감 12\/20.*1명.*\| 추가C$/); assert.match(g[0].xs[1], /^보충 명단 마감 12\/27.*\| 보충D$/);
      assert.equal(g[1].h, '2회차'); assert.equal(g[1].xs.length, 0);
      const bd = await p.$eval('.ra-x', (x) => getComputedStyle(x).borderTopStyle); assert.equal(bd, 'dashed');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '① 명단: 모집일 없는 회차에 붙은 추가 명단(recruit_on 없음)도 표시 + 블로거 표',
    async run({ browser, base }) {
      const data = { ...DATA, rounds: [DATA.rounds[0], { ...DATA.rounds[1], recruit_on: null }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단');
      await p.waitForSelector('.ca-xg');
      const r = await p.$eval('.ca-xg', (x) => ({ h: x.querySelector('.ca-xr').innerText.replace(/\n/g, ' '), nick: [...x.querySelectorAll('.nick')].map((n) => n.innerText) }));
      assert.match(r.h, /3회차 추가 명단/); assert.match(r.h, /마감 12\/20/); assert.deepEqual(r.nick, ['추가C']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 명단: 1,000명 넘는 회차도 인원 전부 셈 (1,000줄씩 이어 읽기)',
    async run({ browser, base }) {
      const big = Array.from({ length: 1200 }, (_, i) => ({ id: 'b' + i, round_id: 'r0', nickname: 'N' + i }));
      const data = { ...DATA, rounds: [...DATA.rounds, { id: 'r0', company_id: CO, round_no: 2, round_label: '2', cycle_on: '2026-10-10', recruit_on: '2026-10-10', state: '완료', import_key: null }], roster: [...DATA.roster, ...big] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단'); await p.waitForTimeout(500);
      const opts = await p.$$eval('select.fi option', (os) => os.map((o) => o.textContent));
      assert.ok(opts.some((t) => /^2회차 .*1200명/.test(t)), JSON.stringify(opts.filter((t) => /^2회차/.test(t))));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '④ 가이드: 버전 버튼으로 전환(camp_info.ver 저장) · [이전 버전] = 저장된 버전 목록 · 다음에 열면 그 버전',
    async run({ browser, base, shot }) {
      const gl = [
        { company_id: CO, kind: '체험단', body: '겨울 특이사항', fields: { title: '겨울', price: '겨울 4만원', must: '겨울 맛집', opt: '', brand: '' }, created_at: '2026-11-28' },
        { company_id: CO, kind: '체험단', body: '기본 특이사항', fields: { title: '기본', price: '2인 3만원', must: '마포 맛집', opt: '' }, created_at: '2026-11-20' },
        { company_id: CO, kind: '체험단', body: '기본 예전', fields: { title: '기본', price: '2인 2만원' }, created_at: '2026-11-01' },
      ];
      const data = { ...DATA, guidelines: gl, crm_settings: [{ key: 'guide_brand:테스트', value: '브랜드 공통 내용' }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '블로거 가이드');
      assert.equal(await p.$('.ca-ver select'), null, '드롭다운 없음');
      const btns = await p.$$eval('.ca-vb', (bs) => bs.map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')));
      assert.deepEqual(btns, ['겨울*', '기본', '＋ 새 버전']);
      if (shot) await shot(p, 'guide-version-buttons');
      await p.locator('.ca-vb', { hasText: '기본' }).click(); await p.waitForTimeout(300);
      const out = await p.$eval('.ca-panel:not([hidden]) .ca-msg', (t) => t.value).catch(async () => (await p.$$eval('.ca-msg', (ts) => ts.map((t) => t.value))).join('|'));
      assert.match(out, /2인 3만원/); assert.match(out, /기본 특이사항/); assert.match(out, /브랜드 공통 내용/, '버전 공통이 비어 있으면 브랜드 공통 그대로');
      const w = (await writes(p, 'companies')).filter((x) => x.payload?.camp_info);
      assert.equal(w.at(-1)?.payload.camp_info.ver, '기본', JSON.stringify(w));
      assert.deepEqual(await p.$$eval('.ca-vb.on', (bs) => bs.map((b) => b.textContent)), ['기본']);
      // [이전 버전] = 저장된 버전 전체
      await p.locator('.ca-ver button', { hasText: '이전 버전' }).click(); await p.waitForSelector('.ca-hpm .ca-hist');
      const rows = await p.$$eval('.ca-hpm .ca-hist', (hs) => hs.map((h) => h.innerText.replace(/\s+/g, ' ')));
      assert.equal(rows.length, 3, JSON.stringify(rows));
      assert.match(rows[0], /겨울.*최신.*이 버전으로 전환/); assert.match(rows[1], /기본.*지금 버전/); assert.match(rows[2], /기본.*이 내용 불러오기/);
      if (shot) await shot(p, 'guide-version-list');
      await p.locator('.ca-hpm .ca-hist').first().locator('button', { hasText: '이 버전으로 전환' }).click(); await p.waitForTimeout(300);
      assert.deepEqual(await p.$$eval('.ca-vb.on', (bs) => bs.map((b) => b.textContent)), ['겨울']);
      assert.deepEqual(p.errors, []); await p.context().close();
      // 다음에 열면 camp_info.ver 버전으로
      const d2 = { ...data, companies: [{ ...DATA.companies[0], camp_info: { price: '2인 3만원', must: '마포 맛집', opt: '', ver: '기본' } }] };
      const q = await adminPage(browser, base, { data: d2, hash: '#calendar' });
      await openCamp(q, ARGS); await tab(q, '블로거 가이드');
      assert.deepEqual(await q.$$eval('.ca-vb.on', (bs) => bs.map((b) => b.textContent)), ['기본']);
      assert.deepEqual(q.errors, []); await q.context().close();
    },
  },
];
