// 문의함: 사업자등록증 칸 없음 · 유입(채널 → 경로) 표시 · 컨택 3회 전 '종료' 차단(거절 예외)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const now = new Date().toISOString();
const contacts = [
  { id: 'k1', created_at: now, name: '광고고객', phone: '010-1111-2222', source: 'local-business-diagnosis', status: '상담중', meta: { utm: { utm_source: 'meta', utm_campaign: 'c1' }, click: {} } },
  { id: 'k2', created_at: now, name: '전화고객', phone: '010-3333-4444', source: 'manual', status: '상담중', meta: { channel: '네이버 검색', route: '전화' } },
];
const ev = (id, kind, body) => ({ id: Math.random().toString(36).slice(2), contact_id: id, actor: 'u1', kind, body, created_at: now });
const data = { contacts, contact_events: [ev('k1', 'call', '부재'), ev('k1', 'call', '통화성공')] };

module.exports = [
  {
    name: '문의함: 유입 채널→경로 표시, 사업자등록증 칸 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      const t = await p.innerText('#list');
      assert.match(t, /메타 광고[\s\S]*무료 진단 신청/); assert.doesNotMatch(t, /미확인/); assert.match(t, /네이버 검색[\s\S]*전화/);
      await p.locator('#list tr').first().click();
      await p.waitForSelector('.panel');
      const pt = await p.innerText('.panel'); assert.doesNotMatch(pt, /사업자등록증/); assert.match(pt, /컨택 2\/3회/); assert.equal(await p.locator('.panel .meta').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 채널 선택 + 결과 → 상태·다음 연락 자동, 메모와 결과를 한 번에 저장',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').nth(1).click(); await p.waitForSelector('.panel');
      assert.equal(await p.locator('.panel-r .chips:not(.res) .rchip').count(), 3, '채널 칩 3개는 작성란 안');
      assert.deepEqual(await p.$$eval('.panel-r .chips.res .rchip', (b) => b.map((x) => x.textContent)), ['부재', '거절', '계약'], '결과 = 부재·거절·계약 (연결됨 없음)');
      await p.click('.panel-r .rchip:text-is("카톡")');
      await p.fill('.panel-r textarea', '답장 기다림');
      await p.click('.panel-r .chips.res .rchip:text-is("부재")');
      await p.click('.panel-r .rec-top .btn');
      await p.waitForTimeout(400);
      const w = JSON.stringify(await writes(p, ''));
      assert.match(w, /부재/); assert.match(w, /next_contact_at/); assert.match(w, /무응답 · 카톡 · 답장 기다림/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 보기 선택 하나로 상태·내 담당 필터 (상태 탭 줄 없음)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('#pipeline').count(), 0);
      assert.equal(await p.locator('#list tr').count(), 2);
      await p.selectOption('#scope', 'st:상담중');
      assert.equal(await p.locator('#list tr').count(), 2); // k1,k2 모두 상담중
      await p.selectOption('#scope', 'unassigned');
      assert.ok((await p.locator('#list tr').count()) >= 1);
      await p.click('.ib-switch .tab[data-box=closed]');
      assert.equal(await p.locator('#scope option[value="st:신규"]').count(), 0, '종료 보관함에는 진행중 상태 없음');
      await p.selectOption('#scope', 'st:종료');
      assert.match(await p.innerText('#list'), /종료된 문의가 없습니다/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 카테고리 칩 — expo-event·소상공인·기업 분리',
    async run({ browser, base }) {
      const d = { contacts: [
        { id: 'c1', created_at: now, name: '소상공인A', phone: '010-1000-0001', source: 'local-business', status: '신규', meta: {} },
        { id: 'c2', created_at: now, name: '메인B', phone: '010-1000-0002', source: 'index-b2b-contact', status: '신규', meta: {} },
        { id: 'c3', created_at: now, name: '박람회C', phone: '010-1000-0003', source: 'expo-event', status: '신규', meta: { org: '박람회C', expo: 'X' } },
        { id: 'c4', created_at: now, name: '진단D', phone: '010-1000-0004', source: 'expo-diagnosis', status: '신규', meta: {} }] };
      const p = await adminPage(browser, base, { data: d, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('#list tr').count(), 4);
      await p.click('#catBar .cat[data-cat=expo]');
      assert.equal(await p.locator('#list tr').count(), 2, 'expo-event 2건');
      await p.click('#catBar .cat[data-cat=biz]');
      assert.equal(await p.locator('#list tr').count(), 1);
      await p.click('#catBar .cat[data-cat=main]');
      assert.equal(await p.locator('#list tr').count(), 1);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 카테고리 — 광고로 옮기고 되돌리기, 진행중에서 빠짐',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      p.on('dialog', (d) => d.accept());
      assert.equal(await p.locator('#list tr').count(), 2);
      await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      await p.selectOption('.panel .cat-sel', 'ad');
      await p.waitForTimeout(400);
      assert.match(JSON.stringify(await writes(p, '')), /광고/);
      assert.equal(await p.locator('#list tr').count(), 1, '진행중에서 빠짐');
      await p.click('#catBar .cat[data-cat=ad]');
      assert.equal(await p.locator('#list tr').count(), 1, '광고 보관함에 1건');
      await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      assert.equal(await p.inputValue('.panel .cat-sel'), 'ad');
      await p.selectOption('.panel .cat-sel', { index: 0 }); await p.waitForTimeout(400);
      await p.click('#catBar .cat[data-cat=""]');
      assert.equal(await p.locator('#list tr').count(), 2, '되돌리면 진행중으로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 진행중 / 종료 보관함 탭 · 종료·계약은 보관함에만',
    async run({ browser, base }) {
      const d2 = { ...data, contacts: [...contacts,
        { id: 'k3', created_at: now, name: '계약고객', phone: '010-5555-6666', source: 'manual', status: '계약', meta: {} },
        { id: 'k4', created_at: now, name: '종료고객', phone: '010-7777-8888', source: 'manual', status: '종료', meta: {} }] };
      const p = await adminPage(browser, base, { data: d2, hash: '#inbox' });
      await p.waitForSelector('#list tr');
      assert.equal(await p.locator('.ib-switch').first().locator('.tab').count(), 3);
      assert.equal(await p.locator('#pg-inbox .tab.on').getAttribute('data-box'), 'open');
      const openN = await p.locator('#list tr').count();
      assert.ok(!/종료|계약/.test(await p.innerText('#list .pill >> nth=0')));
      await p.click('#pg-inbox .tab[data-box=closed]');
      assert.equal(await p.locator('#pg-inbox .tab.on').getAttribute('data-box'), 'closed');
      assert.equal(openN, 2, '진행중엔 상담중 2건만');
      assert.equal(await p.locator('#list tr').count(), 2, '보관함엔 계약·종료 2건');
      assert.deepEqual((await p.$$eval('#list .pill', (n) => n.map((x) => x.textContent.trim()))).sort(), ['계약', '종료'], '보관함엔 종료·계약만');
      await p.fill('#q', '광고고객');
      assert.equal(await p.locator('#list tr').count(), 1, '검색은 진행중·종료 전체에서');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 계약 결과 → 보관함으로 · 보관함 문의는 일반 기록으로 안 되돌아가고 진행 재개로만',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      assert.equal(await p.locator('.panel-r .rchip:text-is("진행 재개")').count(), 0, '진행중 문의엔 재개 칩 없음');
      await p.click('.panel-r .chips.res .rchip:text-is("계약")');
      await p.click('.panel-r .rec-top .btn'); await p.waitForTimeout(400);
      assert.match(JSON.stringify(await writes(p, 'contacts')), /"status":"계약"/);
      await p.click('#pg-inbox .tab[data-box=closed]'); await p.waitForSelector('#list tr .pill');
      await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      await p.fill('.panel-r textarea', '다시 통화함');
      await p.click('.panel-r .rec-top .btn'); await p.waitForTimeout(400);
      assert.equal((await writes(p, 'contacts')).length, 1, '보관함 문의는 일반 기록으로 상태 안 바뀜');
      await p.click('.panel-r .chips.res .rchip:text-is("진행 재개")');
      await p.click('.panel-r .rec-top .btn'); await p.waitForTimeout(400);
      assert.match(JSON.stringify((await writes(p, 'contacts')).pop()), /상담중/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 컨택 3회 전 종료 막힘 · 거절은 예외',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      assert.equal(await p.locator('.panel-r select[aria-label="상태"], .panel-r input[type=date]').count(), 0, '상태·다음 연락일 칸 없음');
      p.once('dialog', (d) => d.accept()); // 거절은 확인을 한 번 더 받는다
      await p.click('.panel-r .chips.res .rchip:text-is("거절")');
      await p.click('.panel-r .rec-top .btn');
      await p.waitForTimeout(400);
      assert.ok((await writes(p, 'contacts')).some((w) => JSON.stringify(w).includes('종료')), '거절은 종료 저장됨');
      assert.ok((await writes(p, 'contact_events')).some((w) => JSON.stringify(w).includes('거절')), '거절 기록됨');
      await p.context().close();
    },
  },
  {
    name: '문의함: 거절 확인에서 취소하면 아무것도 저장 안 됨',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      p.once('dialog', (d) => d.dismiss());
      await p.click('.panel-r .chips.res .rchip:text-is("거절")');
      await p.click('.panel-r .rec-top .btn');
      await p.waitForTimeout(300);
      assert.equal((await writes(p, '')).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 저장 전 메모는 담당자를 바꿔도 남아 있음',
    async run({ browser, base }) {
      const d2 = { ...data, admins: [{ user_id: 'u1', name: '테스트' }, { user_id: 'u2', name: '동료' }] };
      const p = await adminPage(browser, base, { data: d2, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      await p.click('.panel-r .rchip:text-is("카톡")');
      await p.fill('.panel-r textarea', '내일 견적 보내기로 함');
      await p.evaluate(() => { const s = document.querySelector('.panel-r select[aria-label="담당자"]'); s.value = s.options[s.options.length - 1].value; s.dispatchEvent(new Event('change')); });
      await p.waitForTimeout(300);
      assert.equal(await p.inputValue('.panel-r textarea'), '내일 견적 보내기로 함');
      assert.equal(await p.locator('.panel-r .chips:not(.res) .rchip.on').innerText(), '카톡');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 직접 잡은 앞날짜 다음 연락일은 결과 버튼이 덮어쓰지 않음',
    async run({ browser, base }) {
      const future = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10) + 'T00:00:00+09:00';
      const d3 = { contacts: [{ ...contacts[1], next_contact_at: future }], contact_events: [] };
      const p = await adminPage(browser, base, { data: d3, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      await p.click('.panel-r .chips.res .rchip:text-is("부재")');
      await p.click('.panel-r .rec-top .btn');
      await p.waitForTimeout(400);
      const w = JSON.stringify(await writes(p, 'contacts'));
      assert.match(w, /부재/); assert.doesNotMatch(w, /next_contact_at/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: [기록 저장] = 연결된 것(컨택으로 셈, 답장·통화성공으로 기록) · 내용 없으면 안 됨 · 두 번 눌러도 한 번만 저장',
    async run({ browser, base }) {
      const d4 = { contacts, contact_events: [...data.contact_events, ev('k1', 'note', '메모1'), ev('k1', 'note', '메모2')] };
      const p = await adminPage(browser, base, { data: d4, hash: '#inbox' });
      await p.waitForSelector('#list tr'); await p.locator('#list tr').first().click(); await p.waitForSelector('.panel');
      assert.match(await p.innerText('.panel'), /컨택 2\/3회/);
      await p.click('.panel-r .rchip:text-is("문자")');
      const save = () => p.evaluate(() => { const b = [...document.querySelectorAll('.panel-r button')].find((x) => x.textContent === '저장'); b.click(); b.click(); });
      await save(); await p.waitForTimeout(300);
      assert.equal((await writes(p, 'contact_events')).length, 0, '내용 없으면 저장 안 함');
      assert.match(await p.innerText('.panel-r'), /상담 내용을 적어주세요/);
      await p.fill('.panel-r textarea', '문자 보냄');
      await save(); await p.waitForTimeout(400);
      const w = await writes(p, 'contact_events');
      assert.equal(w.length, 1);
      assert.match(JSON.stringify(w), /"kind":"call"/); assert.match(JSON.stringify(w), /답장 · 문자 · 문자 보냄/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '문의함: 담당자 배정은 마스터만 (일반 관리자는 읽기 전용, 기록은 가능)',
    async run({ browser, base }) {
      const pa = await adminPage(browser, base, { data: { ...data, __rpc: { is_master: false } }, hash: '#inbox' });
      await pa.waitForSelector('#list tr'); await pa.locator('#list tr').first().click(); await pa.waitForSelector('.panel');
      await pa.waitForTimeout(300);
      assert.equal(await pa.locator('.panel-r select[aria-label="담당자"]').isDisabled(), true);
      assert.match(await pa.innerText('.panel-r'), /마스터만 변경/);
      assert.equal(await pa.locator('.panel-r .rec-top .btn').isDisabled(), false);
      assert.deepEqual(pa.errors, []); await pa.context().close();
      const pm = await adminPage(browser, base, { data, hash: '#inbox' });
      await pm.waitForSelector('#list tr'); await pm.locator('#list tr').first().click(); await pm.waitForSelector('.panel');
      assert.equal(await pm.locator('.panel-r select[aria-label="담당자"]').isDisabled(), false);
      assert.match(await pm.innerText('.panel-r'), /마스터 전용/);
      assert.deepEqual(pm.errors, []); await pm.context().close();
    },
  },
  {
    name: 'CRM 다시 열기: 처음·로고는 캘린더 · 마지막에 보던 메뉴에서 시작 · 링크 주소가 우선 · 뒤로 가기 · 마스터 메뉴는 기억 안 함 · 계정별',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '', data: { __rpc: { is_master: false } } }), ctx = p.context();
      const on = (pg = p) => pg.$$eval('[id^="pg-"]', (x) => x.filter((e) => !e.hidden).map((e) => e.id.slice(3)).join()), open = async (h = '') => { await p.goto('about:blank'); await p.goto(`${base}/admin.html${h}`); await p.waitForFunction(() => !document.getElementById('app')?.hidden); await p.waitForTimeout(400); return on(); };
      assert.equal(await on(), 'content', '처음엔 캘린더'); await p.locator('.mi[data-page="calendar"]').first().click(); await p.waitForTimeout(300); assert.equal(await open(), 'calendar'); await p.locator('#homeLink').click(); await p.waitForTimeout(300); assert.equal(await on(), 'content', '로고 = 캘린더');
      await p.locator('.mi[data-page="content"]').first().click(); await p.waitForTimeout(300); assert.equal(await open(), 'content'); assert.equal(new URL(p.url()).hash, '#content');
      await p.locator('.mi[data-page="clients"]').first().click(); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(300); assert.equal(await on(), 'content', '뒤로 가기');
      assert.equal(await open('#renew'), 'renew', '링크가 우선'); assert.equal(await open(), 'renew');
      await open('#settle'); assert.equal(await open(), 'renew', '마스터 메뉴는 기억 안 함');
      await p.evaluate(() => { const v = localStorage.getItem('crm-last-page:' + me); localStorage.clear(); localStorage.setItem('crm-last-page:other', v); }); assert.equal(await open(), 'content', '다른 계정 것은 안 씀');
      await p.evaluate(() => localStorage.setItem('crm-last-page:' + me, '없는메뉴')); assert.equal(await open(), 'content');
      assert.deepEqual(p.errors, []); await ctx.close();
    },
  },
  {
    name: '왼쪽 메뉴 접기: 접으면 아이콘만(이름은 마우스를 올리면) · 새로고침해도 그대로 · 접힌 채로 이동·검색 · 휴대폰엔 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#content', data: { __rpc: { is_master: false } } }), w = async () => Math.round((await p.locator('.sidebar').evaluate((e) => e.offsetWidth))), f = p.locator('#sideFold');
      assert.equal(await w(), 208); await f.click(); await p.waitForTimeout(400); assert.equal(await w(), 56); assert.equal(await f.getAttribute('aria-expanded'), 'false'); assert.equal(await p.locator('.mi[data-page="inbox"]').getAttribute('title'), '문의함');
      await p.reload(); await p.waitForTimeout(500); assert.equal(await w(), 56, '새로고침해도'); await p.locator('.mi[data-page="inbox"]').click(); await p.waitForTimeout(300); assert.ok(await p.locator('#pg-inbox').isVisible()); await p.locator('#cmdkBtn').click(); await p.locator('.cmdk-in input').waitFor(); await p.keyboard.press('Escape');
      await f.click(); await p.waitForTimeout(400); assert.equal(await w(), 208); await f.click(); await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(400); assert.ok(!(await f.isVisible())); assert.ok(await p.locator('.sb-logo .logo-l').isVisible()); assert.match(await p.locator('.mi[data-page="content"]').innerText(), /캘린더/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
