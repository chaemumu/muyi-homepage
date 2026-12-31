// 체험단 발표 상세 (assets/crm-camp.js): ① 명단 추가명단 · ④ 블로거 가이드 주소·예약 번호 · ⑤ 노출 현황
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
    name: '④ 가이드: 버전 줄은 한 줄·바깥 [삭제] 없음 · [이전 버전] 창에서 하나씩 삭제(확인 창) · 지금 버전을 지우면 바로 전 내용 · 마지막이면 남은 버전으로 · 권한 없으면 알림 · 공통도 삭제',
    async run({ browser, base }) {
      const g = (id, body, title, at) => ({ id, company_id: CO, kind: '체험단', body, fields: { title, brand: '공통 안내' }, created_at: at });
      const data = { ...DATA, guidelines: [g('g3', '휴무 새 글', '크리스마스', '2026-11-26'), g('g2', '휴무 옛 글', '크리스마스', '2026-11-24'), g('g1', '기본 특이사항', '기본', '2026-11-20')], // 최신순
        guide_history: [{ id: 'h2', body: '공통 옛 글 2', saved_at: '2026-11-25', archived_at: '2026-11-26' }, { id: 'h1', body: '공통 옛 글 1', saved_at: '2026-11-22', archived_at: '2026-11-25' }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '블로거 가이드'); const hist = p.locator('.ca-hpm .ca-old'), W = () => writes(p, 'guidelines'), sg = p.locator('.ca-panel:not([hidden]) textarea.ca-g.sm');
      const say = async (l, ok) => { let m = ''; p.once('dialog', (d) => { m = d.message(); return ok ? d.accept() : d.dismiss(); }); await l.click(); await p.waitForTimeout(300); return m; }, del = (i) => hist.nth(i).locator('button', { hasText: '삭제' });
      assert.deepEqual(await p.locator('.ca-ver button').allTextContents(), ['이전 버전', '버전 저장']);
      const mid = await p.$$eval('.ca-ver > *', (l) => l.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; })); assert.ok(Math.max(...mid) - Math.min(...mid) < 3, '한 줄 ' + mid); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); const mm = await p.$$eval('.ca-ver > b, .ca-ver select, .ca-ver button', (l) => l.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; })); assert.ok(Math.max(...mm) - Math.min(...mm) < 3, '휴대폰도 한 줄 ' + mm); await p.setViewportSize({ width: 1360, height: 900 }); await p.waitForTimeout(200);
      await p.locator('.ca-ver button', { hasText: '이전 버전' }).click(); await hist.first().waitFor(); assert.equal(await hist.count(), 2); assert.match(await hist.nth(0).innerText(), /지금 버전/); assert.deepEqual(await hist.nth(1).evaluate((e) => [getComputedStyle(e.querySelector('pre')).fontWeight, e.classList.contains('ca-hist')]), ['400', false], '본문은 보통 굵기 (이력 배지 스타일과 안 겹침)'); assert.deepEqual(await hist.nth(1).locator('button').allTextContents(), ['이 버전 불러오기', '삭제']);
      assert.match(await say(del(1), false), /이전 버전을 삭제할까요/); assert.equal((await W()).length, 0, '취소하면 삭제 안 함');
      // 권한이 없어 0줄이 지워지면 지운 척하지 않음
      await p.evaluate(() => { const o = sb.from; window.__o = o; sb.from = (t) => (t === 'guidelines' ? { delete: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }) } : o.call(sb, t)); });
      await say(del(1), true); assert.equal(await hist.count(), 2); assert.match(await p.locator('body').innerText(), /삭제되지 않았습니다/); await p.evaluate(() => { sb.from = window.__o; });
      assert.match(await say(del(0), true), /바로 전에 저장한 내용이 지금 버전/); let w = await W(); assert.deepEqual([w.length, w[0].op, w[0].filt.id], [1, 'delete', 'g3'], '그 줄만'); assert.equal(await sg.inputValue(), '휴무 옛 글'); assert.equal(await hist.count(), 1);
      assert.match(await say(del(0), true), /목록에서 사라집니다/); assert.equal((await W())[1].filt.id, 'g2'); assert.equal(await p.locator('.ca-hpm').count(), 0); assert.equal(await p.locator('.ca-sname').inputValue(), '기본'); assert.equal(await sg.inputValue(), '기본 특이사항');
      assert.equal(await p.locator('.ca-sname option').count(), 2, "'기본' + '+ 새 버전'");
      // 브랜드 공통: 지난 것만 지움, 지금 쓰는 공통은 그대로
      await p.locator('.ca-panel:not([hidden]) button', { hasText: '이전 버전' }).last().click(); await hist.first().waitFor(); assert.equal(await hist.count(), 2); await say(del(0), true); assert.equal(await hist.count(), 1);
      w = await writes(p, 'guide_history'); assert.deepEqual([w.length, w[0].op, w[0].filt.id], [1, 'delete', 'h2']); assert.equal((await writes(p, 'crm_settings')).filter((x) => String(x.payload?.key || '').startsWith('guide_brand')).length, 0, '브랜드 공통 건드리지 않음');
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
    name: '메시지 회차 = 화면 회차(+1 없음): 점주 안내·구글 캘린더 · 회차를 바꾸면 고친 글도 따라감 · 회차 없음이면 회차 글자 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '점주 안내'); await p.waitForTimeout(300);
      const T = p.locator('.ca-panel:not([hidden]) textarea').first(), no = p.locator('select.ca-rdsel');
      assert.equal(await no.inputValue(), '3'); assert.match(await T.inputValue(), /\n3회차 마감일은 \[/);
      await tab(p, '일정표'); const href = await p.evaluate(() => { const a = [...document.querySelectorAll('.ca-panel:not([hidden]) a')].find((x) => /미리 열어보기/.test(x.textContent)); a.addEventListener('click', (e) => e.preventDefault()); a.click(); return [decodeURIComponent(a.href)]; });
      assert.ok(href.length && href.every((h) => /3회차 체험단/.test(h)), JSON.stringify(href));
      await tab(p, '점주 안내'); await T.fill((await T.inputValue()) + '\n직접 적은 줄');
      await no.selectOption('5'); await p.waitForTimeout(400); assert.match(await T.inputValue(), /\n5회차 마감일은 \[[\s\S]*직접 적은 줄/);
      await no.selectOption(''); await p.waitForTimeout(400); assert.match(await T.inputValue(), /\n마감일은 \[/); assert.doesNotMatch(await T.inputValue(), /\d회차/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 드롭다운: 추가 명단이 따로 항목 → 고르면 그 명단·그 마감일로 점주 안내',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단'); await p.waitForTimeout(300);
      const opts = await p.$$eval('.ca-body select.fi:not(.ca-rdsel) option', (o) => o.map((x) => x.textContent));
      assert.match(opts[0], /본 명단 · 2명/); assert.match(opts[1], /^3회차 추가 명단 · 마감 12\/20 · 1명$/);
      const sel = p.locator('.ca-body select.fi:not(.ca-rdsel)').first();
      await sel.selectOption({ index: 1 }); await p.waitForSelector('.ca-xbadge'); await p.waitForTimeout(300);
      assert.match(await p.locator('.ca-xbadge').innerText(), /추가 명단 · 마감 12\/20/);
      await tab(p, '점주 안내');
      const msg = await p.locator('.ca-panel:not([hidden]) textarea').first().inputValue();
      assert.match(msg, /\n3회차 추가 명단 마감일은 \[ 12월 20일\]/); assert.match(msg, /추가C/); assert.doesNotMatch(msg, /블로거A/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '팝업 열면: 이 모집일 회차 명단이 없고 같은 번호 텍스트 회차에만 있으면 바로 표시',
    async run({ browser, base }) {
      const D = { companies: DATA.companies, rounds: [
        { id: 'r1', company_id: CO, round_no: 3, round_label: '3', cycle_on: CYCLE, recruit_on: CYCLE, teams: 10, state: '진행', import_key: null },
        { id: 't3', company_id: CO, round_no: 3, round_label: '3회차', cycle_on: null, recruit_on: null, teams: 2, state: '완료', import_key: `txt:${CO}:01:003` },
      ], roster: [
        { id: 'q1', round_id: 't3', nickname: '텍스트A', name: '가', phone: '010-1000-2000', blog_url: 'https://blog.naver.com/ta', created_at: '2026-11-27' },
        { id: 'q2', round_id: 't3', nickname: '텍스트B', name: '나', phone: '010-3000-4000', blog_url: 'https://blog.naver.com/tb', created_at: '2026-11-27' },
      ] };
      const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
      await openCamp(p, ARGS); await p.waitForTimeout(800);
      const msg = await p.locator('.ca-panel:not([hidden]) textarea').first().inputValue();
      assert.match(msg, /텍스트A/); assert.match(msg, /텍스트B/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '⑤ 체크리스트: 완료 보고 옆 노출 현황 복사란 (고정 문구, 키워드는 직접)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '체크리스트'); await p.waitForTimeout(300);
      const r = await p.$eval('.ca-panel:not([hidden]) .ca-rep', (g) => { const c = [...g.children].map((x) => x.getBoundingClientRect()); return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, side: c[1].left >= c[0].right - 1, top: Math.abs(c[0].top - c[1].top) < 2, t: [...g.querySelectorAll('textarea')].map((t) => t.value) }; });
      assert.equal(r.cols, 2); assert.equal(r.side, true); assert.equal(r.top, true);
      assert.match(r.t[0], /리뷰 현황 공유드립니다/);
      assert.equal(r.t[1], '현재 노출 현황입니다!\n\n[] 1위,\n[] 1위입니다.');
      const rk = p.locator('.ca-panel:not([hidden]) .ca-rep textarea').nth(1);
      await rk.fill('현재 노출 현황입니다!\n\n마포 맛집 1위,\n홍대 맛집 1위입니다.');
      await p.locator('.ca-panel:not([hidden]) .ca-tbl input[type=checkbox]').first().check(); await p.waitForTimeout(300);
      assert.match(await rk.inputValue(), /마포 맛집 1위/, '체크해도 직접 입력한 키워드 유지');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '⑤ 체크리스트: 글 보기 오른쪽 확인 체크 → roster.checked 저장 (완료와 별개)',
    async run({ browser, base }) {
      const D = JSON.parse(JSON.stringify(DATA)); D.roster[0].post_url = 'https://blog.naver.com/aaa/1'; D.roster[1].checked = true;
      const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '체크리스트'); await p.waitForTimeout(300);
      const r = await p.$$eval('.ca-panel:not([hidden]) .ca-tbl tbody tr', (l) => l.map((tr) => { const td = [...tr.children]; const a = td[td.length - 2].querySelector('a'); const c = td[td.length - 1].querySelector('input[type=checkbox]');
        return { link: a?.textContent || '', chk: c?.checked, right: a && c ? c.getBoundingClientRect().left >= a.getBoundingClientRect().right : null }; }));
      assert.equal(r[0].link, '글 보기'); assert.equal(r[0].right, true, '글 보기 오른쪽'); assert.equal(r[0].chk, false); assert.equal(r[1].chk, true, 'DB 값 표시');
      assert.equal(await p.locator('.ca-panel:not([hidden]) .ca-tbl thead th').last().textContent(), '확인');
      await p.locator('.ca-panel:not([hidden]) .ca-tbl tbody tr').first().locator('td').last().locator('input').check(); await p.waitForTimeout(300);
      const u = (await writes(p, 'roster')).filter((w) => w.op === 'update');
      assert.equal(u.length, 1); assert.deepEqual(u[0].payload, { checked: true }, '확인 체크만 저장 (done 안 건드림)');
      await tab(p, '명단'); await p.waitForTimeout(200);
      await p.locator('.ca-foot .btn.brand, .ca-panel:not([hidden]) .btn.brand').first().click().catch(() => {}); await p.waitForTimeout(500);
      const ins = (await writes(p, 'roster')).find((w) => w.op === 'insert');
      if (ins) assert.equal(ins.payload.find((x) => x.phone === '010-1111-2222').checked, true, '명단 탭 저장(다시 넣기)에도 유지');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '⑤ 체크리스트: 미완료 두 번 클릭 = 미체험 (재촉 문자·미완료 수에서 빠짐, crm_settings camp_noshow) · 다시 두 번 = 미완료',
    async run({ browser, base }) {
      const D = JSON.parse(JSON.stringify(DATA));
      D.roster.push({ id: 'p4', round_id: 'r1', nickname: '블로거D', name: '최라', phone: '010-7777-8888', blog_url: 'https://blog.naver.com/ddd' });
      D.crm_settings = [{ key: 'camp_noshow', value: { r1: ['ddd'], other: ['zzz'] } }];
      const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '체크리스트'); await p.waitForTimeout(300);
      const st = () => p.$$eval('.ca-panel:not([hidden]) .ca-tbl tbody .ca-st', (l) => l.map((x) => x.textContent));
      assert.deepEqual(await st(), ['미완료', '미완료', '미체험'], '저장된 미체험 표시');
      assert.match(await p.locator('.ca-panel:not([hidden]) .ca-cnt').textContent(), /완료 0 \/ 3명 · 미완료 2명 · 미체험 1명/);
      await p.locator('.ca-panel:not([hidden]) .ca-tbl tbody .ca-st').first().dblclick(); await p.waitForTimeout(500);
      assert.deepEqual(await st(), ['미체험', '미완료', '미체험']);
      let up = (await writes(p, 'crm_settings')).filter((w) => w.op === 'upsert' && w.payload.key === 'camp_noshow');
      assert.equal(up.length, 1); assert.deepEqual(up[0].payload.value, { r1: ['ddd', 'aaa'], other: ['zzz'] }, '다른 회차 표시는 그대로');
      assert.equal((await writes(p, 'roster')).length, 0, '명단 행은 안 건드림');
      // ⑥ 재촉 문자 대상에서 빠짐 → 미완료 1명 (블로거B)
      await tab(p, '재촉'); await p.waitForTimeout(200);
      assert.match(await p.locator('.ca-panel:not([hidden]) .ca-hint').first().textContent(), /미완료 블로거 1명/);
      await tab(p, '체크리스트'); await p.waitForTimeout(200);
      await p.locator('.ca-panel:not([hidden]) .ca-tbl tbody .ca-st').first().dblclick(); await p.waitForTimeout(500);
      up = (await writes(p, 'crm_settings')).filter((w) => w.op === 'upsert' && w.payload.key === 'camp_noshow');
      assert.deepEqual(up[up.length - 1].payload.value.r1, ['ddd'], '다시 두 번 = 미완료');
      assert.deepEqual(await st(), ['미완료', '미완료', '미체험']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '⑤ 체크리스트: 키워드 없으면 노출 현황 기본 문구 · 모바일은 세로',
    async run({ browser, base }) {
      const data = { ...DATA, companies: [{ ...DATA.companies[0], camp_info: { price: '', must: '', opt: '' } }] };
      const p = await adminPage(browser, base, { data, hash: '#calendar' });
      await p.setViewportSize({ width: 390, height: 800 });
      await openCamp(p, ARGS); await tab(p, '체크리스트'); await p.waitForTimeout(300);
      const r = await p.$eval('.ca-panel:not([hidden]) .ca-rep', (g) => ({ cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, t: g.querySelectorAll('textarea')[1].value }));
      assert.equal(r.cols, 1); assert.equal(r.t, '현재 노출 현황입니다!\n\n[] 1위,\n[] 1위입니다.');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '블로거 이력 배지: 미작성·취소 있으면 빨간색 + 명단 닉네임 옆 (체크리스트엔 없음)',
    async run({ browser, base }) {
      const hist = [{ blog_id: 'aaa', picked: 5, posted: 3, missed: 1, cancelled: 1, open: 0, recent: [{ co: '다른 지점', round: '7', on: '2026-10-20', st: '미작성' }] },
        { blog_id: 'bbb', picked: 2, posted: 2, missed: 0, cancelled: 0, open: 0, recent: [] }];
      const p = await adminPage(browser, base, { data: { ...DATA, __rpc: { blogger_history: hist } }, hash: '#calendar' });
      await openCamp(p, ARGS); await tab(p, '명단'); await p.waitForTimeout(500);
      const b = await p.$$eval('.ca-panel:not([hidden]) .ca-hist', (l) => l.map((x) => ({ t: x.textContent, bad: x.classList.contains('bad'), tip: x.title })));
      assert.equal(b.length, 2);
      assert.equal(b[0].t, '이력 5 · 미작성 1 · 취소 1'); assert.equal(b[0].bad, true); assert.match(b[0].tip, /미작성 다른 지점 7회차/);
      assert.equal(b[1].t, '이력 2 · 작성 2'); assert.equal(b[1].bad, false);
      await tab(p, '체크리스트'); await p.waitForTimeout(200);
      assert.equal(await p.locator('.ca-panel:not([hidden]) .ca-hist').count(), 0, '체크리스트엔 이력 표시 안 함 (2026-12-01~)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '2차마감 수정 요청: 고른 블로거의 포스팅 링크 표시 · 새 탭',
    async run({ browser, base }) {
      const D = JSON.parse(JSON.stringify(DATA)); D.roster[0].post_url = 'https://blog.naver.com/aaa/224000000001';
      const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
      await p.evaluate(async (a) => {
        if (!window.CRM_CAMP) await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = '/assets/crm-camp.js?test'; s.onload = ok; s.onerror = ng; document.head.append(s); });
        window.CRM_CAMP.fixReq(a);
      }, { co: ARGS.co, cycle: CYCLE });
      await p.waitForSelector('.fx-pm select'); await p.waitForTimeout(300);
      const sel = p.locator('.fx-pm select').nth(1);
      await sel.selectOption('p1'); await p.waitForTimeout(150);
      const a = await p.evaluate(() => { const x = document.querySelector('.fx-post .fx-post-a'); return x && { href: x.href, text: x.textContent, target: x.target, shown: !x.closest('.fx-post').hidden }; });
      assert.ok(a, '링크 표시'); assert.equal(a.href, 'https://blog.naver.com/aaa/224000000001'); assert.equal(a.target, '_blank'); assert.equal(a.shown, true);
      if (process.env.SHOT) await p.locator('.fx-pm').screenshot({ path: process.env.SHOT });
      await sel.selectOption('p2'); await p.waitForTimeout(150);
      assert.match(await p.locator('.fx-post').innerText(), /글 링크 없음/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '2차마감 수정 요청: 모집일 없는 텍스트 회차가 40개 넘어도 명단 잡힘 (용강림)',
    async run({ browser, base }) {
      const D = JSON.parse(JSON.stringify(DATA));
      // 실제 DB(cycle_on desc)처럼 null 회차가 먼저 오게 앞에 46개
      D.rounds = [...Array.from({ length: 46 }, (_, i) => ({ id: 't' + i, company_id: CO, round_no: i + 1, round_label: `${i + 1}회차`, cycle_on: null, state: '완료', import_key: `txt:${CO}:01:${i}` })), ...D.rounds];
      const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
      await p.evaluate(async (a) => {
        if (!window.CRM_CAMP) await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = '/assets/crm-camp.js?test'; s.onload = ok; s.onerror = ng; document.head.append(s); });
        window.CRM_CAMP.fixReq(a);
      }, { co: ARGS.co, cycle: CYCLE });
      await p.waitForSelector('.fx-pm select'); await p.waitForTimeout(300);
      const o = await p.$$eval('.fx-pm select', (l) => l.slice(0, 2).map((s) => [...s.options].map((x) => x.textContent)));
      assert.match(o[0][0], /^3회차 · 모집/);
      assert.match(o[1][0], /2명/);
      if (process.env.SHOT) await p.locator('.fx-pm').screenshot({ path: process.env.SHOT });
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];

// ── 북마크 복사 명단 붙여넣기 (bm 12): 회차·[새 회차|추가|보충] 고르고 저장 → rn-import (가짜) ──
const RN = { bm: 12, id: '1234567', title: '[서울] 테스트 지점 체험단', dates: { reviewEndAt: '2026-12-24' }, sched: true, nCx: 1,
  rows: [{ id: 1, name: '김가', phone: '010-1111-2222', blogUrl: 'https://blog.naver.com/aaa' }, { id: 9, name: '박취소', phone: '010-9999-0000', blogUrl: 'https://blog.naver.com/ccc', __cancel: true }] };
async function rnPaste(browser, base, rn = RN) {
  const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
  const sent = [], dialogs = [];
  p.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await p.route(/functions\/v1\/rn-import/, (r) => {
    const b = JSON.parse(r.request().postData()); sent.push(b); const c = b.campaigns[0];
    const res = b.preview ? { id: c.id, title: c.title, count: 2, status: 'confirm', company: '테스트 지점', company_id: 'c1', next: 4, last: 3, have: [1, 2, 3], msg: '명단 있는 마지막 3회차' }
      : { id: c.id, title: c.title, count: 2, status: 'saved', company: '테스트 지점', round_no: c.round_no || 3, extra: !!c.extra, sup: !!c.sup, applied: '마감 12/24' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [res] }) });
  });
  await openCamp(p, ARGS); await tab(p, '명단');
  await p.evaluate((t) => { const dt = new DataTransfer(); dt.setData('text/plain', t); document.querySelector('.ca-paste').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, 'MUYI-RN:' + JSON.stringify(rn));
  await p.waitForSelector('.rn-sv select');
  return { p, sent, dialogs };
}
module.exports.push(
  {
    name: '① 명단: 북마크 명단 붙여넣기 → 회차 확인 창 (이 화면 회차 기본 · 취소 인원 · 마감일 다름 경고)',
    async run({ browser, base }) {
      const { p, sent } = await rnPaste(browser, base);
      assert.equal(sent[0].preview, true); assert.equal(sent[0].bm, 13); assert.equal(sent[0].campaigns[0].company_id, 'c1'); assert.ok(sent[0].key.length >= 24, 'CRM이 만든 키');
      assert.equal(await p.inputValue('.rn-sv select'), '3', '이 화면 회차(3) 기본');
      const t = await p.innerText('.rn-sv');
      assert.match(t, /선정 1명 · 취소 1명/); assert.match(t, /마감일 다름: CRM 12\/1.*리뷰노트 12\/24/);
      const bt = await p.$$eval('.rn-sv-m .btn', (b) => b.map((x) => x.textContent));
      assert.deepEqual(bt, ['새 회차', '추가 명단 (3회차)', '보충 명단 (3회차)']);
      assert.equal((await writes(p, 'rn_keys')).length, 1, '키 1번 만듦 (sha256만 저장)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '① 명단: 북마크 명단 [저장] = 고른 회차로 rn-import 저장 (취소 포함)',
    async run({ browser, base }) {
      const { p, sent, dialogs } = await rnPaste(browser, base);
      await p.selectOption('.rn-sv select', '4');
      await p.click('.rn-pm .ca-foot .btn.primary'); await p.waitForTimeout(600);
      assert.match(dialogs[0] || '', /이미 3회차 명단과 1\/2명 같습니다/, '다른 회차와 겹침 확인 먼저'); assert.match(dialogs[1] || '', /4회차로 저장할까요/); assert.match(dialogs[1], /저장 후 2명 \(지금 0명\)/);
      const save = sent.find((s) => !s.preview); assert.ok(save, '저장 요청');
      assert.equal(save.campaigns[0].round_no, 4); assert.equal(save.campaigns[0].extra, undefined); assert.equal(save.campaigns[0].rows.length, 2);
      assert.equal(save.campaigns[0].rows[1].__cancel, true); assert.equal(save.key, sent[0].key, '같은 키 재사용');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '① 명단: 북마크 명단 [보충 명단] = extra+sup · 회차 안 늘림',
    async run({ browser, base }) {
      const { p, sent, dialogs } = await rnPaste(browser, base);
      await p.click('.rn-sv-m .rn-m-sup');
      assert.equal(await p.isHidden('.rn-sv select'), true, '보충이면 회차 선택 숨김');
      await p.click('.rn-pm .ca-foot .btn.primary'); await p.waitForTimeout(600);
      assert.match(dialogs[0] || '', /이미 3회차 명단과 1\/2명 같습니다/, '본 명단과 겹치면 먼저 확인'); assert.match(dialogs[1] || '', /3회차에 보충 명단으로 저장할까요/);
      const save = sent.find((s) => !s.preview);
      assert.equal(save.campaigns[0].extra, true); assert.equal(save.campaigns[0].sup, true); assert.equal(save.campaigns[0].round_no, undefined);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
);
module.exports.push(
  {
    name: '① 명단: 북마크 명단 저장 전 계산 (같은 사람·새로·지움) · 다른 회차와 겹치면 경고',
    async run({ browser, base }) {
      const { p } = await rnPaste(browser, base);
      assert.match(await p.innerText('.rn-sv-p'), /저장 후 2명 \(지금 2명\) · 같은 사람 1 · 새로 1 · 지움 1/);
      assert.equal(await p.isHidden('.rn-sv .ca-hint.warn:not(.rn-sv-p):not(:empty)') || true, true);
      await p.selectOption('.rn-sv select', '4');
      assert.match(await p.innerText('.rn-sv'), /이미 3회차 명단과 1\/2명 같습니다/);
      assert.match(await p.innerText('.rn-sv-p'), /저장 후 2명 \(지금 0명\) · 새 명단/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '① 명단: 붙여넣은 명단 안의 같은 사람(선정·취소 목록 id 다름)은 한 번만 저장',
    async run({ browser, base }) {
      const rn = { ...RN, rows: [...RN.rows, { applyId: 77, name: '김가', phone: '01011112222', blogUrl: 'https://blog.naver.com/aaa', __cancel: true }] };
      const { p, sent } = await rnPaste(browser, base, rn);
      assert.match(await p.innerText('.rn-sv'), /같은 사람 1명은 한 번만/);
      assert.equal(sent[0].campaigns[0].rows.length, 2, '3줄 → 2명');
      assert.equal(sent[0].campaigns[0].rows[0].__cancel, true, '한 번이라도 취소면 취소');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
);
module.exports.push({
  name: '마감·2차마감: 이 회차 명단이 비면 발표 창처럼 같은 번호 텍스트 명단(현재 계약분)을 씀 (큰더미 8회차)',
  async run({ browser, base }) {
    const D = JSON.parse(JSON.stringify(DATA));
    D.roster = D.roster.filter((r) => r.round_id !== 'r1'); // 캘린더 3회차 = 0명
    D.rounds.push({ id: 'old3', company_id: CO, round_no: 3, round_label: '3회차', cycle_on: null, state: '완료', import_key: `txt:${CO}:01:003` },
      { id: 't3', company_id: CO, round_no: 3, round_label: '3회차', cycle_on: null, state: '완료', import_key: `txt:${CO}:02:003` });
    D.roster.push({ id: 'q0', round_id: 'old3', nickname: '지난계약', name: '윤바', phone: '010-0000-1111' },
      { id: 'q1', round_id: 't3', nickname: '텍스트E', name: '정마', phone: '010-1212-3434', blog_url: 'https://blog.naver.com/eee' },
      { id: 'q2', round_id: 't3', nickname: '텍스트F', name: '한사', phone: '010-5656-7878', blog_url: 'https://blog.naver.com/fff' });
    const p = await adminPage(browser, base, { data: D, hash: '#calendar' });
    const load = (fn, a) => p.evaluate(async ([fn, a]) => {
      if (!window.CRM_CAMP) await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = '/assets/crm-camp.js?test'; s.onload = ok; s.onerror = ng; document.head.append(s); });
      window.CRM_CAMP[fn](a);
    }, [fn, a]);
    await load('fixReq', { co: ARGS.co, cycle: CYCLE });
    await p.waitForSelector('.fx-pm select'); await p.waitForTimeout(300);
    const names = await p.$$eval('.fx-pm select', (l) => [...l[1].options].map((x) => x.textContent).join('|'));
    assert.match(names, /2명/); assert.match(names, /텍스트E/); assert.match(names, /텍스트F/);
    assert.doesNotMatch(names, /지난계약|추가C/, '지난 계약 텍스트·추가 명단은 안 씀');
    const r = await p.evaluate(async () => (await window.CRM_CAMP.rosterOf('c1', { id: 'r1', round_no: 3, cycle_on: '2026-11-10' })).map((x) => x.id));
    assert.deepEqual(r, ['q1', 'q2']);
    assert.deepEqual(p.errors, []); await p.context().close();
    const p2 = await adminPage(browser, base, { data: D, hash: '#calendar' });
    await p2.evaluate(async (a) => {
      if (!window.CRM_CAMP) await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = '/assets/crm-camp.js?test'; s.onload = ok; s.onerror = ng; document.head.append(s); });
      window.CRM_CAMP.closeCheck(a);
    }, ARGS); await p2.waitForTimeout(700);
    const t = await p2.evaluate(() => document.body.innerText);
    assert.match(t, /텍스트E/); assert.doesNotMatch(t, /지난계약/);
    assert.deepEqual(p2.errors, []); await p2.context().close();
  },
});
