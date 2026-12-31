// 캘린더 (assets/crm-calendar.js): 추가 명단 마감 칩
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const ym = new Date().toISOString().slice(0, 8);
const AS = (name) => ({ __rpc: { is_master: false }, admins: [{ user_id: 'u1', name }] }); // 직원 계정: 이름 끝이 내 캘린더
module.exports = [
  {
    name: "마감 탭: 추가 명단 마감일에 '추가' 칩 (끌기 없음)",
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
        companies: [{ id: 'c1', name: '테스트 지점', stage: '결제', run_status: '진행 중' }],
        rounds: [{ id: 'x1', company_id: 'c1', recruit_on: ym + '05', round_no: 3, deadline: ym + '20', teams: 2, state: '추가' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('button', { hasText: /^마감/ }).first().click(); await p.waitForTimeout(1200);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => ({ t: c.innerText.replace(/\n/g, ' '), drag: c.draggable })));
      const x = chips.find((c) => /추가/.test(c.t));
      assert.ok(x, '추가 칩: ' + JSON.stringify(chips)); assert.match(x.t, /테스트 지점/); assert.equal(x.drag, false);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: "마감 탭: 모집일 없는 회차에 붙은 추가·보충 명단(recruit_on 없음)도 마감일에 칩",
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
        companies: [{ id: 'c1', name: '텍스트 지점', stage: '결제', run_status: '진행 중', recruit_days: [5] }],
        rounds: [{ id: 'x1', company_id: 'c1', recruit_on: null, cycle_on: null, round_no: 7, round_label: '7회차 보충', deadline: ym + '21', teams: 2, state: '추가' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('button', { hasText: /^마감/ }).first().click(); await p.waitForTimeout(1200);
      const d = await p.$$eval('.cal-day', (ds) => ds.filter((x) => x.querySelector('.cc.xtra')).map((x) => x.dataset.d + ':' + x.innerText.replace(/\n/g, ' ')));
      assert.equal(d.length, 1, JSON.stringify(d)); assert.match(d[0], new RegExp('^' + ym + '21:.*보충.*텍스트 지점'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 탭: 계약 회차 − 진행 회차 ≤ 1 → 회차 빨간색 · 재계약 임박 칸 · [확인 완료]로 끄기',
    async run({ browser, base }) {
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_round_total: 10, ...extra });
      // 날짜 고정: 오늘이 매월 5일 모집 전(1~4일)이면 '오늘까지 최근 모집 회차'가 없어 실패했음 (2026-12-01)
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [co('c1', '임박 지점'), co('c2', '여유 지점'), co('c3', '확인한 지점', { camp_renew_ack: 10 })],
        camp_tasks: ['c1', 'c2', 'c3'].map((id) => ({ company_id: id, cycle_on: ym + '05', step: '모집', due_on: ym + '05', label: id === 'c2' ? '5' : '9' })),
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const lb = await p.$$eval('.cc', (cs) => cs.map((c) => ({ t: c.innerText.replace(/\n/g, ' '), red: !!c.querySelector('.cc-lb.renew') })));
      const f = (n) => lb.find((c) => c.t.includes(n));
      assert.equal(f('임박 지점')?.red, true, JSON.stringify(lb)); assert.equal(f('여유 지점')?.red, false); assert.equal(f('확인한 지점')?.red, false);
      const soon = await p.$$eval('.hb-wrap > .card', (cs) => cs.map((c) => c.querySelector('h3').innerText + ':' + [...c.querySelectorAll('.hb-row b')].map((b) => b.innerText).join(',')));
      assert.deepEqual(soon, ['재계약:', '재계약 임박:임박 지점', '홀딩 · 모집 보류:']);
      assert.equal((await writes(p, 'camp_holds')).length, 0, '재계약 칸에 자동으로 넣지 않음');
      await p.locator('.cc', { hasText: '임박 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-ack');
      const order = await p.$$eval('.gv .ca-sec button', (bs) => bs.map((b) => b.innerText));
      assert.deepEqual(order.slice(-3), ['확인 완료', '선재계약', '가이드 복사']);
      await p.click('.rc-ack'); await p.waitForSelector('.rc-ack-memo');
      // 메모 확인 창: [취소]면 아무것도 저장 안 함
      await p.locator('.pm-layer').last().locator('button', { hasText: '취소' }).click(); await p.waitForTimeout(200);
      assert.equal((await writes(p, 'companies')).filter((w) => 'camp_renew_ack' in w.payload).length, 0);
      await p.click('.rc-ack'); await p.waitForSelector('.rc-ack-memo');
      await p.fill('.rc-ack-memo', '12월 말 통화 예정'); await p.click('.rc-ack-ok'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'companies')).some((w) => w.op === 'update' && w.payload.camp_renew_ack === 10 && w.filt.id === 'c1'));
      assert.ok((await writes(p, 'camp_holds')).some((w) => w.op === 'insert' && w.payload.kind === 'renew' && w.payload.company_id === 'c1' && w.payload.name === '임박 지점' && w.payload.note === '12월 말 통화 예정'), '재계약 칸으로 메모와 같이 옮김');
      assert.equal(await p.textContent('.rc-ack'), '✓ 확인 완료', '누른 뒤에도 버튼 유지(켜짐)');
      // 다시 누르면 확인 취소 → 빨간 표시·재계약 임박으로 되돌림 + 재계약 칸에서 뺌
      await p.click('.rc-ack'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'companies')).some((w) => w.op === 'update' && w.payload.camp_renew_ack === null && w.filt.id === 'c1'), '확인 취소 저장');
      assert.ok((await writes(p, 'camp_holds')).some((w) => w.op === 'delete' && w.filt.company_id === 'c1' && w.filt.kind === 'renew'));
      assert.equal(await p.textContent('.rc-ack'), '확인 완료');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      // 이미 확인한 지점도 팝업에 [✓ 확인 완료]가 보여 되살릴 수 있음
      await p.locator('.cc', { hasText: '확인한 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-ack.on');
      await p.click('.rc-ack.on'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'companies')).some((w) => w.op === 'update' && w.payload.camp_renew_ack === null && w.filt.id === 'c3'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '재계약 칸: 모집 팝업 [선재계약] 저장 → 계약일을 과거로 넣거나 바로 1회차로 갱신돼도 그 업체만 칸에서 빠짐',
    async run({ browser, base }) {
      for (const [done, on] of [[3, '2026-12-21'], [2, '2026-12-10']]) { // 아직 회차 남음 + 과거 계약일 · 회차 다 씀(저장 즉시 갱신)
        const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-21T10:00:00+09:00', data: {
          companies: [{ id: 'c1', name: '다쓴 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [18], camp_round_total: 3, camp_renew_ack: 3 }],
          camp_tasks: [{ id: 't1', company_id: 'c1', cycle_on: '2026-12-18', step: '모집', due_on: '2026-12-18', label: String(done + 1), skipped: false }],
          camp_holds: [{ id: 'h1', kind: 'renew', name: '다쓴 지점', company_id: 'c1', created_at: '2026-12-20T03:00:00Z' }, { id: 'h2', kind: 'renew', name: '다른 지점', company_id: 'zz', created_at: '2026-12-20T03:00:00Z' }, { id: 'h3', kind: 'hold', name: '다쓴 지점', company_id: 'c1', created_at: '2026-12-20T03:00:00Z' }],
        } });
        await p.waitForTimeout(800); await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(900);
        await p.locator('.cc-n', { hasText: '다쓴 지점' }).first().click(); await p.waitForTimeout(900);
        await p.click('.rc-pre'); await p.waitForTimeout(300);
        const pm = p.locator('.pm-layer').last(); await pm.locator('input[type=date]').fill(on); await pm.locator('.btn.primary').click(); await p.waitForTimeout(700);
        await p.locator('.pm-layer .pm-h .icon-btn').last().click(); await p.waitForTimeout(1200);
        const ids = (await writes(p, 'camp_holds')).filter((w) => w.op === 'delete').flatMap((w) => [w.filt.id].flat());
        assert.deepEqual([...new Set(ids)], ['h1'], `${done}회차 완료 · 계약일 ${on}: ${JSON.stringify(ids)}`);
        assert.deepEqual(p.errors, []); await p.context().close();
      }
    },
  },
  {
    name: '재계약 칸: 넣은 뒤 같은 업체(이름 같음 포함)에 계약 등록·선재계약 → 자동으로 빠짐 · 아니면 그대로',
    async run({ browser, base }) {
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_round_total: 10, ...extra });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [co('a', '계약한 지점'), co('b', '이름만 지점'), co('c', '선재 지점', { camp_renew_next: 12, camp_renew_next_on: ym + '15' }), co('d', '대기 지점')],
        contracts: [{ company_id: 'a', paid_at: ym + '12', period_months: 12, created_at: ym + '12T03:00:00Z' }, { company_id: 'b', paid_at: ym + '13', period_months: 6, created_at: ym + '13T03:00:00Z' },
          { company_id: 'd', paid_at: '2025-01-01', period_months: 12, created_at: '2025-01-01T00:00:00Z' }],
        camp_holds: [{ id: 'h1', kind: 'renew', name: '계약한 지점', company_id: 'a', created_at: ym + '10T00:00:00Z' }, { id: 'h2', kind: 'renew', name: '이름만  지점', company_id: null, created_at: ym + '10T00:00:00Z' },
          { id: 'h3', kind: 'renew', name: '선재 지점', company_id: 'c', created_at: ym + '10T00:00:00Z' }, { id: 'h4', kind: 'renew', name: '대기 지점', company_id: 'd', created_at: ym + '10T00:00:00Z' },
          { id: 'h5', kind: 'hold', name: '계약한 지점', company_id: 'a', created_at: ym + '10T00:00:00Z' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const del = (await writes(p, 'camp_holds')).filter((w) => w.op === 'delete');
      assert.ok(del.length >= 1, '자동 삭제'); del.forEach((d) => assert.deepEqual([...d.filt.id].sort(), ['h1', 'h2', 'h3'], JSON.stringify(del))); // (가짜 DB는 삭제를 저장 안 해서 보드를 다시 그릴 때마다 같은 삭제)
      const rows = await p.$$eval('.hb-wrap > .card', (cs) => cs.map((c) => c.querySelector('h3').innerText + ':' + [...c.querySelectorAll('.hb-row b')].map((b) => b.innerText).join(',')));
      assert.equal(rows[0], '재계약:대기 지점'); assert.equal(rows[2], '홀딩 · 모집 보류:계약한 지점', '홀딩 칸은 그대로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '팝업 바깥(어두운 배경)을 눌러도 안 닫힘 · ✕·Esc로만 닫힘',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [{ id: 'o1', name: '팝업 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5] }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      await p.locator('.cc', { hasText: '팝업 지점' }).locator('.cc-n').first().click(); await p.waitForSelector('.pm-layer');
      await p.mouse.click(5, 5); await p.waitForTimeout(300);
      assert.equal(await p.locator('.pm-layer').count(), 1, '바깥 클릭으로 안 닫힘');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      assert.equal(await p.locator('.pm-layer').count(), 0, 'Esc로 닫힘');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '계약 종료 업체: 매월 모집은 안 생김 · 직접 추가한 회차(보상 회차)만 (종료) 표시 · 재계약 임박 제외 · 두 번 클릭으로 추가(확인)',
    async run({ browser, base }) {
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_round_total: 10, ...extra });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [co('e1', '보상 지점', { run_status: '계약종료' }), co('e2', '끝난 지점', { run_status: '계약종료' })],
        camp_tasks: [{ company_id: 'e1', cycle_on: ym + '08', step: '모집', due_on: ym + '08', label: '10' }],
      } });
      p.on('dialog', (d) => d.accept());
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => ({ t: c.innerText.replace(/\n/g, ' '), red: !!c.querySelector('.cc-lb.renew') })));
      assert.equal(chips.length, 1, JSON.stringify(chips)); assert.match(chips[0].t, /보상 지점 \(종료\)/); assert.equal(chips[0].red, false, '계약 종료 = 재계약 임박 아님');
      assert.equal(await p.locator('.hb-soon .hb-row').count(), 0);
      // 계약 종료 업체 이름으로 두 번 클릭 추가 → 확인 → 그날 모집 회차 저장
      await p.locator(`.cal-day[data-d="${ym}12"]`).dblclick({ position: { x: 20, y: 60 } });
      await p.fill('.mk-in', '끝난 지점'); await p.press('.mk-in', 'Enter'); await p.waitForTimeout(800);
      assert.ok((await writes(p, 'camp_tasks')).some((w) => w.payload.company_id === 'e2' && w.payload.cycle_on === ym + '12' && w.payload.step === '모집'), '계약 종료 업체도 모집 추가');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '영구 지점 = 계약 상태와 무관하게 매월 모집 유지 · 지난 회차는 매월 모집일이 없어져도 그대로 (명단·일정 저장분)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [
          { id: 'y', name: '영구 지점', stage: '결제', run_status: '계약종료', service_type: '체험단 패키지', recruit_days: [4], camp_round_total: 0 },
          { id: 'n', name: '모집일 없앤 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [], camp_round_total: 10 },
        ],
        rounds: [{ id: 'r1', company_id: 'n', cycle_on: ym + '08', recruit_on: ym + '08', round_no: 3, state: '진행' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => c.closest('.cal-day')?.dataset.d + ' ' + c.innerText.replace(/\n/g, ' ')));
      assert.ok(chips.some((t) => t.startsWith(ym + '04') && t.includes('영구 지점') && !/종료/.test(t)), JSON.stringify(chips));
      assert.ok(chips.some((t) => t.startsWith(ym + '08') && t.includes('모집일 없앤 지점')), '명단 있는 지난 회차는 그대로 ' + JSON.stringify(chips));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '계약 회차를 다 쓰면 다음 매월 모집 안 생김 · 남은 회차 있으면 생김 · 선재계약·영구·직접 추가한 회차는 그대로',
    async run({ browser, base }) {
      const prev = (() => { const d = new Date(ym + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 8); })();
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [20], ...extra });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '05T10:00:00+09:00', data: {
        companies: [co('a', '다 쓴 지점', { camp_round_total: 13 }), co('b', '남은 지점', { camp_round_total: 14 }), co('c', '선재계약 지점', { camp_round_total: 13, camp_renew_next: 12, camp_renew_next_on: prev + '25' }),
          co('d', '영구 지점', { camp_round_total: 0 }), co('e', '보상 지점', { camp_round_total: 13 })],
        camp_tasks: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ company_id: id, cycle_on: prev + '20', step: '모집', due_on: prev + '20', label: '13', phase: '완' }))
          .concat([{ company_id: 'e', cycle_on: ym + '24', step: '모집', due_on: ym + '24' }]),
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1800);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => c.closest('.cal-day')?.dataset.d + ' ' + c.innerText.replace(/\n/g, ' ')));
      const on = (d, n) => chips.some((t) => t.startsWith(ym + d) && t.includes(n));
      assert.ok(!on('20', '다 쓴 지점'), '13/13 → 다음 모집 없음 ' + JSON.stringify(chips));
      assert.ok(on('20', '남은 지점'), '13/14 → 다음 모집 있음');
      assert.ok(on('20', '선재계약 지점'), '선재계약 → 새 계약으로 이어짐');
      assert.ok(on('20', '영구 지점'), '영구 = 계약 회차 없음');
      assert.ok(!on('20', '보상 지점') && on('24', '보상 지점'), '직접 추가한 보상 회차만');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 팀 수: 고르면 업체 기본으로도 저장 → 다음 달에도 유지 · 기본 없으면 지난달 값 표시',
    async run({ browser, base }) {
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], ...extra });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [co('t1', '팀 지점'), co('t2', '기본 지점', { camp_teams: 7 })],
        camp_tasks: [{ company_id: 't1', cycle_on: '2020-01-05', step: '모집', due_on: '2020-01-05', target: 6 }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      await p.locator('.cc', { hasText: '팀 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-teams'); await p.waitForTimeout(400);
      assert.equal(await p.$eval('.rc-teams', (s) => s.options[s.selectedIndex].text), '6팀 모집 ·기본', '예전 달 값이 기본으로 보임');
      await p.selectOption('.rc-teams', '4'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'camp_tasks')).some((x) => x.payload.company_id === 't1' && x.payload.target === 4));
      assert.ok((await writes(p, 'companies')).some((x) => x.op === 'update' && x.filt.id === 't1' && x.payload.camp_teams === 4), '업체 기본 저장');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.locator('.cc', { hasText: '기본 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-teams');
      assert.equal(await p.$eval('.rc-teams', (s) => s.options[s.selectedIndex].text), '7팀 모집 ·기본');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '선재계약: 새 계약을 결제 등록해도(계약 회차 자동) 지금 계약 회차 소진 시 1회차로 자동 갱신',
    async run({ browser, base }) {
      const co = { id: 'b', name: '결제등록 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_renew_next: 13, camp_renew_next_on: '2026-11-05' };
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-20T10:00:00+09:00', data: {
        companies: [co],
        contracts: [{ company_id: 'b', paid_at: '2025-10-11', period_months: 12 }, { company_id: 'b', paid_at: '2026-11-05', period_months: 13 }],
        camp_tasks: [{ company_id: 'b', cycle_on: '2026-10-05', step: '모집', due_on: '2026-10-05', label: '12', phase: '완' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      // (가짜 DB는 쓰기를 저장 안 해서 갱신 뒤 다시 그린 칩 번호는 여기서 안 봄 → 저장 내용으로 확인)
      const w = await writes(p);
      assert.ok(w.some((x) => x.table === 'camp_tasks' && x.payload.company_id === 'b' && x.payload.cycle_on === '2026-11-05' && x.payload.label === '1'), '자동 갱신 회차 저장');
      assert.ok(w.some((x) => x.table === 'companies' && x.op === 'update' && x.filt.id === 'b' && x.payload.camp_round_total === 13 && x.payload.camp_renew_next === null));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '선재계약: 있으면 빨간 표시·임박 칸 제외 · 회차 다 쓰면 자동 갱신 · 팝업에서 등록',
    async run({ browser, base }) {
      const co = (id, name, extra) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_round_total: 10, ...extra });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-20T10:00:00+09:00', data: {
        companies: [co('a', '선재 지점', { camp_renew_next: 10, camp_renew_next_on: '2026-11-10' }), co('b', '소진 지점', { camp_renew_next: 12, camp_renew_next_on: '2026-10-20' }), co('c', '임박 지점')],
        rounds: [{ id: 'r1', company_id: 'b', cycle_on: '2026-10-05', recruit_on: '2026-10-05', round_no: 10, state: '완료' }],
        camp_tasks: [{ company_id: 'a', cycle_on: '2026-11-05', step: '모집', due_on: '2026-11-05', label: '9' }, { company_id: 'c', cycle_on: '2026-11-05', step: '모집', due_on: '2026-11-05', label: '9' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const lb = await p.$$eval('.cc', (cs) => cs.map((c) => ({ t: c.innerText.replace(/\n/g, ' '), red: !!c.querySelector('.cc-lb.renew') })));
      const f = (n) => lb.find((c) => c.t.includes(n));
      assert.equal(f('선재 지점')?.red, false, JSON.stringify(lb)); assert.match(f('선재 지점').t, /9\/10\+10/);
      assert.match(f('소진 지점').t, /1\/12/, '소진 → 새 계약 1회차');
      assert.equal(f('임박 지점')?.red, true);
      const soon = await p.$$eval('.hb-soon .hb-row b', (bs) => bs.map((b) => b.innerText));
      assert.ok(soon.includes('임박 지점') && !soon.includes('선재 지점'), JSON.stringify(soon)); // (가짜 DB는 쓰기를 저장 안 해서 소진 지점 재계산은 여기서 안 봄)
      const w = await writes(p);
      assert.ok(w.some((x) => x.table === 'camp_tasks' && x.payload.company_id === 'b' && x.payload.cycle_on === '2026-11-05' && x.payload.label === '1'), '자동 갱신 회차 저장');
      assert.ok(w.some((x) => x.table === 'companies' && x.op === 'update' && x.filt.id === 'b' && x.payload.camp_round_total === 12 && x.payload.camp_renew_next === null));
      assert.ok(w.some((x) => x.table === 'companies' && x.filt.id === 'b' && /선재계약 적용/.test(x.payload.camp_memo || '')));
      // 임박 지점 팝업에서 선재계약 등록
      await p.locator('.cc', { hasText: '임박 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-ack'); await p.click('.rc-pre');
      const dlg = p.locator('.pm-layer').last();
      await dlg.locator('select').selectOption('10'); await dlg.locator('input[type=date]').fill('2026-11-18');
      await dlg.locator('button', { hasText: '저장' }).click(); await p.waitForTimeout(500);
      const w2 = await writes(p, 'companies');
      assert.ok(w2.some((x) => x.op === 'update' && x.filt.id === 'c' && x.payload.camp_renew_next === 10 && x.payload.camp_renew_next_on === '2026-11-18'));
      assert.ok(w2.some((x) => x.filt.id === 'c' && /11\/18 선재계약 \+10회/.test(x.payload.camp_memo || '')));
      assert.equal(await p.$('.rc-ack'), null);
      assert.equal(await p.textContent('.rc-pre'), '선재계약 +10');
      await p.selectOption('.rc-teams', '5'); await p.waitForTimeout(300);
      assert.ok((await writes(p, 'camp_tasks')).some((x) => x.payload.company_id === 'c' && x.payload.step === '모집' && x.payload.target === 5), '모집 팀 수 저장');
      assert.ok((await writes(p, 'rounds')).some((x) => x.payload.teams === 5 && x.filt.company_id === 'c'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '영구 지점(계약 회차 0): 계약 기간이 있어도 재계약 임박·빨간 표시 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
        companies: [{ id: 'y', name: '영구 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [4], camp_round_total: 0 }],
        contracts: [{ company_id: 'y', paid_at: '2022-12-27', period_months: 12 }],
        camp_tasks: [{ company_id: 'y', cycle_on: ym + '04', step: '모집', due_on: ym + '04', label: '45' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const c = await p.$eval('.cc', (x) => ({ t: x.querySelector('.cc-lb').innerText, red: !!x.querySelector('.cc-lb.renew') }));
      assert.deepEqual(c, { t: '45', red: false });
      assert.deepEqual(await p.$$eval('.hb-soon .hb-row', (r) => r.length), 0);
      await p.locator('.cc', { hasText: '영구 지점' }).locator('.cc-n').first().click(); await p.waitForSelector('.rc-pre');
      assert.equal(await p.$eval('.rc-row select:nth-of-type(2)', (s) => s.selectedOptions[0].text), '영구 (회차 계속)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '오늘 업무: 마감·2차마감 = 전날 달력분 (월요일 = 금·토·일)',
    async run({ browser, base }) {
      const co = (id) => ({ id, name: '지점' + id, stage: '결제', run_status: '진행 중' });
      const dl = (id, due, step = '마감') => ({ id: 't' + id + step, company_id: id, cycle_on: '2026-11-01', step, due_on: due });
      const data = {
        companies: ['A', 'B', 'C', 'D', 'E'].map(co),
        camp_tasks: [dl('A', '2026-11-26'), dl('B', '2026-11-27'), dl('C', '2026-11-29'), dl('D', '2026-11-28', '2차마감'), dl('E', '2026-11-30')],
      };
      const col = async (p) => { await p.waitForSelector('.td-col'); await p.waitForTimeout(600); return p.$$eval('.td-col', (cs) => { const c = cs.find((x) => /마감/.test(x.querySelector('h3').innerText)); return { h: c.querySelector('.td-h').innerText.replace(/\n/g, ' '), items: [...c.querySelectorAll('.td-item b')].map((b) => b.innerText.replace(/\n/g, ' ')) }; }); };
      // 금요일(11/27): 목요일 마감분만
      let p = await adminPage(browser, base, { hash: '#calendar', data, now: '2026-11-27T10:00:00+09:00' });
      let c = await col(p);
      assert.deepEqual(c.items, ['지점A'], JSON.stringify(c)); assert.match(c.h, /11\/26\(목\)분/);
      assert.deepEqual(p.errors, []); await p.context().close();
      // 월요일(11/30): 금·토·일 마감분 (월요일 당일 E는 다음날)
      p = await adminPage(browser, base, { hash: '#calendar', data, now: '2026-11-30T10:00:00+09:00' });
      c = await col(p);
      assert.deepEqual(c.items, ['11/27(금)지점B', '11/28(토)지점D', '11/29(일)지점C'], JSON.stringify(c)); assert.match(c.h, /11\/27~11\/29분/);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: false });
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 연동: 화면 밖 지난 모집 회차에 저장된 회차·모|완 → 이번 달 모집 칩도 같은 표시 (북마크로 새 회차 저장 전까지)',
    async run({ browser, base }) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2); const old = d.toISOString().slice(0, 8) + '05';
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
        companies: [{ id: 'c1', name: '연동 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5] }],
        camp_tasks: [{ company_id: 'c1', cycle_on: old, step: '모집', due_on: old, label: '12', phase: '완' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => c.innerText.replace(/\n/g, ' ')));
      assert.ok(chips.some((t) => /연동 지점/.test(t) && /\b12완/.test(t)), '이번 달 모집 = 저장된 12완 그대로: ' + JSON.stringify(chips));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 연동: 모집 팝업 회차·모|완 = 지금 회차에 저장 → 다음 달 칩도 같은 번호, 다음 달에서 바꿔도 지금 회차에',
    async run({ browser, base }) {
      const t = (id, cycle, label, x) => ({ id, company_id: 'c1', cycle_on: cycle, step: '모집', due_on: cycle, label, ...x });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-10T03:00:00Z', data: {
        companies: [{ id: 'c1', name: '연동 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5] }],
        camp_tasks: [t('t1', '2026-11-05', '3', { phase: '완' })],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      await p.locator('.cc', { hasText: '연동 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-sel'); await p.selectOption('.rc-sel >> nth=0', '7'); await p.waitForTimeout(600);
      const w = (await writes(p, 'camp_tasks')).filter((x) => x.op === 'upsert');
      assert.ok(w.some((x) => x.payload.cycle_on === '2026-11-05' && x.payload.label === '7'), JSON.stringify(w));
      await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.pm-layer').forEach((x) => x.remove()));
      await p.evaluate(() => window.__SB_DATA.camp_tasks.forEach((x) => { if (x.id === 't1') x.label = '7'; })); // 가짜 DB는 쓰기를 반영 안 함 → 직접 반영
      await p.locator('button[title="다음 달"]').first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cal-day', (ds) => ds.filter((x) => x.querySelector('.cc')).map((x) => x.dataset.d + ':' + x.innerText.replace(/\n/g, ' ')));
      assert.ok(chips.some((c) => /^2026-12-05:.*\b7완/.test(c)), '12월도 7완: ' + JSON.stringify(chips));
      await p.locator('.cal-day[data-d="2026-12-05"] .cc', { hasText: '연동 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-seg .mo'); await p.click('.rc-seg .mo'); await p.waitForTimeout(400);
      const up = (await writes(p, 'camp_tasks')).filter((x) => x.op === 'upsert').pop();
      assert.equal(up.payload.phase, '모'); assert.equal(up.payload.cycle_on, '2026-11-05', '12월 칩에서 바꿔도 지금 회차(11/5)에 저장'); assert.equal(up.payload.label, '7');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 칩 끌기: 같은 달 다른 날 → 매월 모집일 변경 + 회차 행(모|완·모집 팀·회차·명단)도 새 날짜로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-10T03:00:00Z', data: {
        companies: [{ id: 'c1', name: '끌기 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5, 20], camp_round_total: 10 }],
        camp_tasks: [{ id: 't1', company_id: 'c1', cycle_on: '2026-11-20', step: '모집', due_on: '2026-11-20', label: '4', phase: '모', target: 8 }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const drag = async (from, to) => p.evaluate(([f, t]) => {
        const chip = document.querySelector(`.cal-day[data-d="${f}"] .cc`), cell = document.querySelector(`.cal-day[data-d="${t}"]`), dt = new DataTransfer();
        chip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
        cell.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
        cell.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      }, [from, to]);
      await drag('2026-11-20', '2026-11-25'); await p.waitForTimeout(800);
      const w = await writes(p, 'camp_tasks'), co = await writes(p, 'companies'), rd = await writes(p, 'rounds');
      const mv = w.find((x) => x.op === 'update' && x.payload.cycle_on === '2026-11-25');
      assert.ok(mv, '회차 행 전체를 새 날짜로: ' + JSON.stringify(w));
      const up = w.find((x) => x.op === 'upsert');
      assert.equal(up.payload.cycle_on, '2026-11-25'); assert.equal(up.payload.phase, '모'); assert.equal(up.payload.target, 8); assert.equal(up.payload.label, '4');
      assert.deepEqual(co.find((x) => x.op === 'update').payload.recruit_days, [5, 25]);
      assert.ok(rd.some((x) => x.op === 'update' && x.payload.recruit_on === '2026-11-25'), '명단 회차 모집일도 같이');
      // 다른 달로 끌면 예전처럼 이번 회차 날짜만 (모집일 그대로)
      await p.evaluate(() => { window.__writes.length = 0; });
      await drag('2026-11-05', '2026-12-02'); await p.waitForTimeout(800);
      assert.ok(!(await writes(p, 'companies')).some((x) => x.payload.recruit_days), '다른 달 = 모집일 안 바꿈');
      assert.ok((await writes(p, 'camp_tasks')).some((x) => x.op === 'upsert' && x.payload.cycle_on === '2026-11-05' && x.payload.due_on === '2026-12-02'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 칩 회차·모|완 = 업체의 지금 회차 하나 (10·11·12월 같은 표시, 다른 달에서 바꿔도 지금 회차에 저장)',
    async run({ browser, base }) {
      const co = (id, name, x) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [30], ...x });
      const t = (c, cycle, label, x) => ({ company_id: c, cycle_on: cycle, step: '모집', due_on: cycle, label, ...x });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-20T10:00:00+09:00', data: {
        companies: [co('a', '완료 지점', { camp_round_total: 15 }), co('b', '모집 지점')],
        camp_tasks: [t('a', '2026-11-30', '13', { phase: '완' }), t('b', '2026-11-30', '7', { phase: '모' })],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const nos = async () => Object.fromEntries(await p.$$eval('.cc', (cs) => cs.map((c) => [c.querySelector('.cc-n')?.innerText.trim(), c.querySelector('.cc-lb')?.innerText.trim() || ''])));
      const prevM = () => p.locator('.cal-mbar .icon-btn').first().click(), nextM = () => p.locator('.cal-mbar .icon-btn').nth(1).click();
      const nov = await nos(); assert.equal(nov['완료 지점'], '13완/15', JSON.stringify(nov)); assert.equal(nov['모집 지점'], '7모');
      await nextM(); await p.waitForTimeout(1200);
      const dec = await nos(); assert.equal(dec['완료 지점'], '13완/15', '12월도 11월과 같음: ' + JSON.stringify(dec)); assert.equal(dec['모집 지점'], '7모');
      await prevM(); await prevM(); await p.waitForTimeout(1200);
      const oct = await nos(); assert.equal(oct['완료 지점'], '13완/15', '10월도 같음: ' + JSON.stringify(oct)); assert.equal(oct['모집 지점'], '7모');
      // 10월 칩에서 모|완을 바꾸면 지금 회차(11/30)에 저장
      await p.locator('.cc', { hasText: '모집 지점' }).locator('.cc-n').first().click(); await p.waitForTimeout(800);
      await p.locator('.rc-seg button.wan').click(); await p.waitForTimeout(600);
      const w = (await writes(p, 'camp_tasks')).filter((x) => x.op === 'upsert' && x.payload.phase === '완');
      assert.ok(w.length && w.every((x) => x.payload.cycle_on === '2026-11-30' && x.payload.label === '7'), JSON.stringify(w));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 칩: 직접 저장한 칩은 그 값 그대로 · 저장 없는 다음 달 칩은 칩 날짜가 가장 늦은 저장값 (옮긴 회차 포함)',
    async run({ browser, base }) {
      const t = (cycle, due, label, phase) => ({ company_id: 'k', cycle_on: cycle, step: '모집', due_on: due, label, phase });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-01T10:00:00+09:00', data: {
        companies: [{ id: 'k', name: '옮긴 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [30], camp_round_total: 7 }],
        camp_tasks: [t('2026-11-03', '2026-11-30', '2', '모'), t('2026-11-05', '2026-11-05', '3', '모'), { ...t('2026-11-30', '2026-11-30', '2', '모'), skipped: true }], // 실제 경복궁역점과 같은 모양
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const at = (d) => p.$$eval(`.cal-day[data-d="${d}"] .cc .cc-lb`, (xs) => xs.map((x) => x.innerText.trim()));
      await p.locator('.cal-mbar .icon-btn').first().click(); await p.waitForTimeout(1200);
      assert.deepEqual(await at('2026-11-30'), ['2모/7']); assert.deepEqual(await at('2026-11-05'), ['3모/7']);
      await p.locator('.cal-mbar .icon-btn').nth(1).click(); await p.waitForTimeout(1200);
      const dec = await at('2026-12-30'); assert.ok(dec.length && dec.every((x) => x === '2모/7'), '12월 = 11/30 칩과 같음: ' + JSON.stringify(dec));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '계약·콘텐츠 탭: 분리된 파일(crm-cal-*.js)이 불려와 그려짐 · 오류 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [{ id: 'c1', name: '계약 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', next_renew_due: ym + '25' }],
        content_items: [{ id: 'k1', title: '테스트 영상', channel: '유튜브', status: '기획', starts_on: ym + '10', ends_on: ym + '12' }],
      } });
      await p.waitForTimeout(800);
      await p.locator('.cal-seg button', { hasText: '계약' }).first().click(); await p.waitForTimeout(1200);
      assert.ok(await p.locator('.cg-seg button').count() >= 5, '계약 그룹 버튼');
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
      assert.ok(await p.locator('.cg-seg button').count() === 1, '쓴 색 하나 (전체는 사람 탭 쪽으로 옮김)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 일정 복사: 수정 창 [복사] → 같은 제목·채널·담당·링크·메모 · 상태는 기획 · 시작일 바꾸면 기간 길이 그대로 · 새 일정으로 등록(원본은 그대로)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: { ...AS('유기림'), 
        content_items: [{ id: 'k1', title: '브이로그 촬영', channel: '유튜브', status: '편집', starts_on: ym + '10', ends_on: ym + '12', link: 'https://drive/x', memo: '같은 장소' }],
      } });
      await p.waitForTimeout(800);
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
      await p.locator('.ct-bar', { hasText: '브이로그 촬영' }).first().click(); await p.waitForTimeout(400);
      await p.locator('.ct-copy').click(); await p.waitForTimeout(400);
      const pm = p.locator('.ct-pm');
      assert.match(await pm.innerText(), /복사/);
      assert.equal(await pm.locator('input.fi').first().inputValue(), '브이로그 촬영');
      await pm.locator('input[type=date]').first().fill(ym + '20'); await pm.locator('input[type=date]').first().dispatchEvent('input');
      assert.equal(await pm.locator('input[type=date]').nth(1).inputValue(), ym + '22', '기간 3일 유지');
      await pm.locator('.btn.primary').click(); await p.waitForTimeout(600);
      const w = await writes(p, 'content_items');
      const ins = w.filter((x) => x.op === 'insert');
      assert.equal(ins.length, 1, JSON.stringify(w));
      const r = Array.isArray(ins[0].payload) ? ins[0].payload[0] : ins[0].payload;
      assert.equal(r.title, '브이로그 촬영'); assert.equal(r.channel, '유튜브'); assert.equal(r.status, '기획');
      assert.equal(r.starts_on, ym + '20'); assert.equal(r.ends_on, ym + '22');
      assert.equal(r.link, 'https://drive/x'); assert.equal(r.memo, '같은 장소');
      assert.ok(!w.some((x) => x.op === 'update' || x.op === 'delete'), '원본은 그대로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 반복 일정: 매주 요일 · 매달 날짜(없는 달은 말일) · 종료일까지 하나씩 등록 · 기간 길이 유지 · 반복 없음은 1개',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2027-01-04T10:00:00+09:00', data: { ...AS('유기림'), content_items: [], crm_settings: [{ key: 'content_repeat', value: { old: ['o1', 'o2'] } }] } });
      await p.waitForTimeout(800);
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
      const pm = p.locator('.ct-pm'), chip = (t) => pm.locator('.ct-rep .chip', { hasText: new RegExp(`^${t}$`) });
      const open = async (title, s, e) => { await p.locator('button', { hasText: '+ 콘텐츠 추가' }).click(); await p.waitForTimeout(200); await pm.locator('input.fi').first().fill(title); await pm.locator('.ct-form input[type=date]').nth(0).fill(s); await pm.locator('.ct-form input[type=date]').nth(1).fill(e); };
      const save = async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(600); return (await writes(p, 'content_items')).filter((x) => x.op === 'insert').pop().payload; };
      // 매주 월(시작일 요일 자동) + 목, 2일짜리
      await open('주간 릴스', '2027-01-04', '2027-01-05'); await chip('매주').click(); await chip('목').click();
      await pm.locator('.ct-rep-e input').fill('2027-01-14');
      assert.match(await pm.locator('.ct-rep').last().innerText(), /총 4개/);
      let r = await save();
      assert.deepEqual(r.map((x) => [x.starts_on, x.ends_on]), [['2027-01-04', '2027-01-05'], ['2027-01-07', '2027-01-08'], ['2027-01-11', '2027-01-12'], ['2027-01-14', '2027-01-15']]);
      const up = (await writes(p, 'crm_settings')).filter((x) => x.op === 'upsert' && x.payload.key === 'content_repeat').pop().payload.value;
      assert.deepEqual(up.old, ['o1', 'o2'], '다른 묶음은 그대로'); assert.ok(Object.values(up).some((v) => v.length === 4));
      // 매달 15일·31일 → 2월은 28일
      await open('월간 리포트', '2027-01-31', '2027-01-31'); await chip('매달').click(); await chip('15').click();
      await pm.locator('.ct-rep-e input').fill('2027-04-30');
      r = await save();
      assert.deepEqual(r.map((x) => x.starts_on), ['2027-01-31', '2027-02-15', '2027-02-28', '2027-03-15', '2027-03-31', '2027-04-15', '2027-04-30']);
      // 반복 없음 = 예전처럼 한 개
      await open('한 번', '2027-01-06', '2027-01-06'); r = await save();
      assert.ok(!Array.isArray(r)); assert.equal(r.starts_on, '2027-01-06');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 반복 일정: 기존 일정 수정 창에서도 추가 · 원래 일정은 그대로 두고 오늘 이후 날짜만 새로(기획부터) · 한 묶음',
    async run({ browser, base }) {
      for (const [start, end, want] of [['2026-12-23', '2027-01-13', ['2026-12-30', '2027-01-06', '2027-01-13']], ['2026-12-02', '2027-01-06', ['2026-12-23', '2026-12-30', '2027-01-06']]]) {
        const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'),  content_items: [{ id: 'k1', title: '주간 릴스', channel: '인스타', status: '편집', starts_on: start, ends_on: start, memo: '메모' }] } });
        await p.waitForTimeout(800); await p.click('.mi[data-page="content"]'); await p.waitForTimeout(900);
        await p.locator('.ct-bar', { hasText: '주간 릴스' }).first().click(); await p.waitForTimeout(500);
        const pm = p.locator('.ct-pm');
        await pm.locator('.ct-rep .chip', { hasText: '매주' }).click(); await pm.locator('.ct-rep-e input').fill(end);
        assert.match(await pm.locator('.ct-rep').last().innerText(), /새로 3개/);
        await pm.locator('.btn.primary').click(); await p.waitForTimeout(700);
        const w = await writes(p, 'content_items'), up = w.filter((x) => x.op === 'update'), ins = w.filter((x) => x.op === 'insert');
        assert.equal(up.length, 1); assert.equal(up[0].payload.starts_on, start); assert.equal(up[0].payload.status, '편집');
        assert.equal(ins.length, 1); assert.deepEqual(ins[0].payload.map((x) => x.starts_on), want);
        assert.ok(ins[0].payload.every((x) => x.status === '기획' && x.memo === '메모' && x.ends_on === x.starts_on));
        const g = (await writes(p, 'crm_settings')).filter((x) => x.payload?.key === 'content_repeat').pop().payload.value.k1;
        assert.equal(g[0], 'k1'); assert.equal(g.length, 4);
        assert.deepEqual(p.errors, []); await p.context().close();
      }
    },
  },
  {
    name: '콘텐츠 반복 일정: 종료일 없음 → 6개월 앞까지 등록 + 규칙 저장 · 나중에 열면 모자란 만큼만 이어 만듦 · 이후 반복 모두 삭제하면 규칙도 지움',
    async run({ browser, base }) {
      const go = async (now, data) => { const p = await adminPage(browser, base, { hash: '#calendar', now, data: { ...AS('유기림'), ...data } }); await p.waitForTimeout(800); await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200); return p; };
      const openW = async (p) => (await writes(p, 'crm_settings')).filter((x) => x.payload?.key === 'content_repeat_open' || x.filt?.key === 'content_repeat_open');
      // 등록
      let p = await go('2026-12-21T10:00:00+09:00', { content_items: [{ id: 'k1', title: '주간 릴스', channel: '인스타', status: '편집', starts_on: '2026-12-23', ends_on: '2026-12-24', memo: 'm' }] });
      assert.equal((await writes(p, 'content_items')).length, 0);
      await p.locator('.ct-bar').first().click(); await p.waitForTimeout(500);
      await p.locator('.ct-rep .chip', { hasText: '매주' }).click(); await p.click('.ct-rep-open'); await p.waitForTimeout(200);
      assert.equal(await p.locator('.ct-rep input[type=date]').count(), 0); assert.match(await p.locator('.ct-rep').last().innerText(), /종료일 없이 계속/);
      await p.locator('.ct-pm .btn.primary').click(); await p.waitForTimeout(700);
      const ins = (await writes(p, 'content_items')).filter((x) => x.op === 'insert')[0].payload;
      assert.equal(ins[0].starts_on, '2026-12-30'); assert.equal(ins.at(-1).starts_on, '2027-06-16'); assert.equal(ins.length, 25);
      const rule = (await openW(p))[0].payload.value.k1;
      assert.deepEqual([rule.kind, rule.set, rule.until, rule.span, rule.row.title, rule.row.memo], ['매주', [3], '2027-06-21', 1, '주간 릴스', 'm']);
      assert.deepEqual(p.errors, []); await p.context().close();
      const its = [{ id: 'k1', title: '주간 릴스', channel: '인스타', status: '기획', starts_on: '2027-04-07', ends_on: '2027-04-08' }];
      const cs = (until) => [{ key: 'content_repeat', value: { k1: ['k1'] } }, { key: 'content_repeat_open', value: { k1: { ...rule, until } }, updated_at: '2026-12-21T00:00:00Z' }];
      // 넉넉하면 안 만듦
      p = await go('2027-04-01T10:00:00+09:00', { content_items: its, crm_settings: cs('2027-09-01') });
      assert.equal((await writes(p, 'content_items')).length, 0); await p.context().close();
      // 모자라면 만든 날 다음부터 한 번만
      p = await go('2027-04-01T10:00:00+09:00', { content_items: its, crm_settings: cs('2027-06-21') });
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(800);
      const more = (await writes(p, 'content_items')).filter((x) => x.op === 'insert');
      assert.equal(more.length, 1, '같은 구간은 한 번만'); assert.equal(more[0].payload[0].starts_on, '2027-06-23'); assert.equal(more[0].payload.at(-1).starts_on, '2027-09-22');
      assert.ok(more[0].payload.every((x) => x.status === '기획' && x.ends_on > x.starts_on && x.title === '주간 릴스'));
      assert.equal((await openW(p))[0].filt.updated_at, '2026-12-21T00:00:00Z', '먼저 바뀌었으면 안 만들게 조건을 걸어 저장');
      assert.deepEqual(p.errors, []); await p.context().close();
      // 삭제: 뒤 일정이 없어도 '이후 반복 모두'로 멈출 수 있음
      p = await go('2027-04-01T10:00:00+09:00', { content_items: its, crm_settings: cs('2027-09-01') });
      await p.locator('.ct-bar').first().click(); await p.waitForTimeout(500); assert.match(await p.locator('.ct-rep').first().innerText(), /종료일 없음/);
      await p.locator('.ct-pm button', { hasText: /^삭제$/ }).click(); await p.waitForTimeout(400); await p.click('.ct-del-all'); await p.waitForTimeout(500);
      assert.deepEqual((await openW(p))[0].payload.value, {}); assert.deepEqual((await writes(p, 'content_items')).map((x) => [x.op, x.filt.id]), [['delete', ['k1']]]);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 반복 일정 삭제: 이 일정만 / 이후 반복 모두 (앞선 일정은 남김)',
    async run({ browser, base }) {
      const it = (id, d) => ({ id, title: '주간 릴스', channel: '인스타', status: '기획', starts_on: ym + d, ends_on: ym + d });
      for (const [btn, want] of [['.ct-del-1', ['k2']], ['.ct-del-all', ['k2', 'k3']]]) {
        const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: { content_items: [it('k1', '05'), it('k2', '12'), it('k3', '19'), it('z', '26')], crm_settings: [{ key: 'content_repeat', value: { k1: ['k1', 'k2', 'k3'] } }] } });
        await p.waitForTimeout(800);
        await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
        await p.locator('.ct-grid .ct-bar').nth(1).click(); await p.waitForTimeout(300);
        await p.waitForTimeout(300); assert.deepEqual(await p.locator('.ct-rep .chip').allTextContents(), ['없음', '반복 중'], '이미 반복 묶음이면 끄기만'); assert.equal(await p.locator('.ct-rep .chip.on').innerText(), '반복 중');
        await p.locator('.ct-pm button', { hasText: /^삭제$/ }).click(); await p.waitForTimeout(400);
        await p.locator(btn).click(); await p.waitForTimeout(500);
        const d = (await writes(p, 'content_items')).filter((x) => x.op === 'delete');
        assert.equal(d.length, 1); assert.deepEqual(d[0].filt.id, want);
        assert.deepEqual(p.errors, []); await p.context().close();
      }
    },
  },
  {
    name: '체험단 도구 줄: [⚙ 설정]·[명단 변환] 버튼 없음 → 모집일 미설정·단계 간격·휴무일은 달력 맨 아래 [체험단 설정]에서 저장 · ⓘ 버튼 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-21T10:00:00+09:00', data: { companies: [{ id: 'n', name: '모집일없는집', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지' }] } });
      await p.waitForTimeout(800);
      for (const t of [/^오늘/, /^모집/]) {
        await p.locator('.cal-seg button', { hasText: t }).first().click(); await p.waitForTimeout(800);
        assert.doesNotMatch(await p.locator('.cal-tools').first().innerText(), /설정|명단 변환/);
      }
      assert.equal(await p.locator('.cal-info').count(), 0); await p.click('.cal-set'); await p.waitForTimeout(500);
      const pm = p.locator('.ci-pm');
      assert.match(await pm.innerText(), /모집일 미설정[\s\S]*모집일없는집[\s\S]*단계 간격 설정[\s\S]*휴무일 설정/);
      await pm.locator('summary', { hasText: '휴무일 설정' }).click(); await pm.locator('input[type=date]').fill('2027-02-10');
      await pm.locator('button', { hasText: '휴무일 추가' }).click(); await p.waitForTimeout(500);
      assert.deepEqual((await writes(p, 'crm_settings')).filter((x) => x.payload?.key === 'cal_offdays').pop().payload.value.off, ['2027-02-10']);
      await pm.locator('input[placeholder="예: 1, 16"]').fill('5'); await pm.locator('.cs-row button', { hasText: '저장' }).click(); await p.waitForTimeout(600);
      assert.deepEqual((await writes(p, 'companies')).pop().payload.recruit_days, [5]);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '연휴 마감: 자동 마감일이 공휴일·특별 휴무·연휴에 낀 주말이면 다음 근무일 · 평범한 주말·직접 넣은 날짜·12/24 전 발표는 그대로 · 발표 상세도 같은 날짜',
    async run({ browser, base }) {
      const mk = (id, ann, dl) => [{ id: id + 'a', company_id: id, cycle_on: ann.slice(0, 8) + '02', step: '발표', due_on: ann, skipped: false }, ...(dl ? [{ id: id + 'd', company_id: id, cycle_on: ann.slice(0, 8) + '02', step: '마감', due_on: dl, skipped: false }] : [])];
      const co = (id, name) => ({ id, name, stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [2] });
      const at = async (now, cos, tasks) => {
        const p = await adminPage(browser, base, { hash: '#calendar', now, data: { companies: cos, camp_tasks: tasks, crm_settings: [{ key: 'camp_start', value: '2026-11-01' }, { key: 'camp_offsets', value: { 발표: 7, 마감: 21, '2차마감': 7 } }, { key: 'cal_offdays', value: { off: ['2027-02-17'], work: [] } }] } });
        await p.waitForTimeout(800); await p.locator('.cal-seg button', { hasText: /^마감/ }).first().click(); await p.waitForTimeout(900);
        return [p, await p.$$eval('.cal-day', (cs) => Object.fromEntries(cs.flatMap((c) => [...c.querySelectorAll('.cc-n')].map((n) => [n.textContent, c.dataset.d]))))];
      };
      let [p, r] = await at('2027-02-01T10:00:00+09:00', [co('a', '설날집'), co('b', '주말집'), co('c', '수기집'), co('d', '특휴집')],
        [...mk('a', '2027-01-24'), ...mk('b', '2027-01-30'), ...mk('c', '2027-01-24', '2027-02-08'), ...mk('d', '2027-02-03')]);
      assert.equal(r['설날집'], '2027-02-10', '설날 2/7 → 연휴 뒤 첫 근무일'); assert.equal(r['주말집'], '2027-02-13', '평범한 토요일 그대로');
      assert.equal(r['수기집'], '2027-02-08', '직접 넣은 마감일 그대로'); assert.equal(r['특휴집'], '2027-02-18', '특별 휴무 2/17 → 2/18');
      assert.match(await p.locator('.cc-n', { hasText: '설날집' }).getAttribute('title'), /연휴라 0?2\/0?7에서 미룸/);
      await p.locator('.cc-n', { hasText: '설날집' }).click(); await p.waitForTimeout(1200);
      assert.match(await p.locator('.ca-tl').first().innerText(), /마감 0?2\/10/);
      assert.equal((await writes(p, 'camp_tasks')).length, 0, '날짜를 저장하지 않고 계산만');
      assert.deepEqual(p.errors, []); await p.context().close();
      [p, r] = await at('2026-12-23T10:00:00+09:00', [co('e', '성탄집')], mk('e', '2026-12-11'));
      assert.equal(r['성탄집'], '2026-12-25', '이미 발표한 회차는 그대로'); await p.context().close();
      [p, r] = await at('2027-02-01T10:00:00+09:00', [co('f', '낀주말집')], mk('f', '2027-02-14')); // 2/28(일) → 3/1 삼일절(월) 연휴 → 3/2
      assert.equal(r['낀주말집'], '2027-03-02'); await p.context().close();
    },
  },
  {
    name: '달력 일요일 시작(일~토) · 일요일·공휴일 숫자 빨간색(대체공휴일·노동절·제헌절 포함) · 토요일·평일은 그대로 (모집·계약·콘텐츠)',
    async run({ browser, base }) {
      for (const [now, red, plain] of [['2027-05-20', ['01', '02', '03', '05', '09', '13'], ['04', '08', '14']], ['2027-07-20', ['04', '17', '19'], ['16', '20', '24']]]) {
        const p = await adminPage(browser, base, { hash: '#calendar', now: now + 'T10:00:00+09:00', data: {} });
        await p.waitForTimeout(800);
        for (const tab of [/^모집/, '계약', '무이 콘텐츠']) {
          await (tab === '무이 콘텐츠' ? p.click('.mi[data-page="content"]') : p.locator('.cal-seg button', { hasText: tab }).first().click()); await p.waitForTimeout(900);
          const r = await p.evaluate(() => {
            const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--red)'; const RED = getComputedStyle(probe).color; probe.remove();
            const g = document.querySelector('.cal-grid, .ct-grid'), cells = [...g.querySelectorAll('.cal-day, .ct-day')];
            return { dow: [...g.querySelectorAll('.cal-dow')].map((x) => x.textContent).join(''), first: cells[0].dataset.d, n: cells.length,
              red: cells.filter((c) => !c.classList.contains('out') && getComputedStyle(c.querySelector('.dn b')).color === RED).map((c) => c.dataset.d.slice(8)) };
          });
          assert.equal(r.dow, '일월화수목금토'); assert.equal(r.n, 42); assert.equal(new Date(r.first + 'T00:00:00Z').getUTCDay(), 0, r.first);
          red.forEach((d) => assert.ok(r.red.includes(d), `${tab} ${now.slice(0, 7)}-${d} 빨간색 ${r.red}`));
          plain.forEach((d) => assert.ok(!r.red.includes(d), `${tab} ${d} 그대로 ${r.red}`));
        }
        assert.deepEqual(p.errors, []); await p.context().close();
      }
    },
  },
  {
    name: '캘린더 채원·동환·기림·지호: 예전 일정은 모두 기림(옮겨 적지 않음) · 새 일정은 내 캘린더에서만 · 칸 색은 보고 있는 캘린더에만 · 마지막에 본 캘린더 기억 · 종료일 없는 반복도 그 캘린더로',
    async run({ browser, base }) {
      const it = (id, title) => ({ id, title, status: '기획', starts_on: '2026-12-10', ends_on: '2026-12-10' });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: {
        content_items: [it('k1', '예전 일정'), it('k2', '지호 일정')], cal_marks: [{ cal: 'content', cat: '전체', day: '2026-12-10', filled: true, notes: [] }],
        crm_settings: [{ key: 'content_cal', value: { k2: '지호' }, updated_at: 'a' }, { key: 'content_repeat_open', value: { g1: { kind: '매주', set: [1], until: '2026-12-30', span: 0, cal: '동환', row: { title: '반복' } } }, updated_at: 'b' }],
      } });
      await p.waitForSelector('.ct-grid'); await p.waitForTimeout(900);
      const set = async () => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === 'content_cal');
      const grown = (await writes(p, 'content_items')).find((x) => x.op === 'insert').payload.length;
      const v0 = (await set()).pop().payload.value; assert.equal(Object.values(v0).filter((v) => v === '동환').length, grown); assert.equal(v0.k2, '지호');
      const tabs = () => p.$$eval('.ct-cals button', (bs) => bs.map((b) => b.textContent + (b.className === 'on' ? '*' : '')));
      const bars = () => p.$$eval('.ct-grid .ct-bar .tt', (bs) => bs.map((b) => b.innerText)), on = () => p.locator('.ct-day.mk-on').count();
      const go = async (k) => { await p.locator('.ct-cals button', { hasText: k }).click(); await p.waitForTimeout(800); };
      assert.deepEqual(await tabs(), ['전체', '채원', '동환', '기림*', '지호']); assert.deepEqual(await bars(), ['예전 일정']); assert.equal(await on(), 1);
      await go('지호'); assert.deepEqual(await bars(), ['지호 일정']); assert.equal(await on(), 0);
      await go('채원'); assert.deepEqual(await bars(), []);
      await p.locator('.ct-day[data-d="2026-12-15"]').click({ position: { x: 6, y: 6 } }); await p.waitForTimeout(700);
      assert.equal((await writes(p, 'cal_marks')).length, 0, '칸 클릭 색칠은 없앰');
      const n = (await set()).length;
      await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400); assert.match(await p.locator('.ct-pm h3').innerText(), /채원/);
      await p.locator('.ct-pm input').first().fill('채원 첫 일정'); await p.locator('.ct-pm .btn.primary').click(); await p.waitForTimeout(800);
      const w = await set(); assert.equal(w.length, n + 1); assert.equal(Object.values(w.pop().payload.value).filter((v) => v === '채원').length, 1);
      await p.click('.mi[data-page="calendar"]'); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(700);
      await p.click('.mi[data-page="content"]'); await p.waitForSelector('.ct-cals'); assert.deepEqual(await tabs(), ['전체', '채원*', '동환', '기림', '지호']);
      // 다른 사람 캘린더에서는 못 만듦 (버튼·두 번 클릭)
      await go('기림'); const m = (await set()).length;
      assert.ok(await p.locator('.cal-side .btn.primary').isDisabled()); await p.locator('.ct-day[data-d="2026-12-16"]').dblclick({ position: { x: 40, y: 60 } }); await p.waitForTimeout(400); assert.equal(await p.locator('.ct-pm').count(), 0); assert.match(await p.locator('body').innerText(), /내 캘린더\(채원\)에서만/);
      assert.equal((await set()).length, m);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '채원 캘린더 [모두에게]: 네 캘린더에 모두 보임 · 나만 보기 왼쪽 · 둘 중 하나만 · 다른 캘린더 등록 창엔 없음 · 끄면 채원에만',
    async run({ browser, base }) {
      const it = (id, title, d) => ({ id, title, status: '기획', starts_on: d, ends_on: d });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: {
        content_items: [it('k1', '기림 일정', '2026-12-10'), it('k2', '전체 회의', '2026-12-11'), it('k3', '채원 일정', '2026-12-14')],
        crm_settings: [{ key: 'content_cal', value: { k2: '모두', k3: '채원' }, updated_at: 'a' }],
      } });
      await p.waitForSelector('.ct-grid');
      const bars = () => p.$$eval('.ct-grid .ct-bar .tt', (bs) => bs.map((b) => b.innerText));
      const go = async (k) => { await p.locator('.ct-cals button', { hasText: k }).click(); await p.waitForTimeout(800); };
      const pm = p.locator('.ct-pm'), last = async () => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === 'content_cal').pop()?.payload.value;
      for (const [k, want] of [['채원', ['전체 회의', '채원 일정']], ['동환', ['전체 회의']], ['기림', ['기림 일정', '전체 회의']], ['지호', ['전체 회의']]]) { await go(k); assert.deepEqual(await bars(), want, k); }
      // 다른 캘린더에서 칸을 눌러도 모두에게 일정이 완료되지 않음 · 등록 창에 [모두에게] 없음
      await p.locator('.ct-day[data-d="2026-12-11"]').click({ position: { x: 6, y: 6 } }); await p.waitForTimeout(700);
      assert.equal((await writes(p, 'crm_settings')).filter((x) => x.payload?.key === 'content_done').length, 0);
      await go('기림'); await p.locator('.ct-bar', { hasText: '기림 일정' }).click(); await p.waitForTimeout(400); assert.equal(await pm.locator('.ct-all').count(), 0); await p.locator('.pm-h .icon-btn').last().click(); await p.waitForTimeout(500);
      await go('채원'); await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400);
      assert.deepEqual(await pm.locator('.ct-pub .chip').evaluateAll((b) => b.map((x) => x.textContent)), ['📢 모두에게', '🔒 나만 보기', '동환', '기림', '지호']);
      await pm.locator('.ct-priv').click(); await pm.locator('.ct-all').click();
      assert.ok(!(await pm.locator('.ct-priv.on').count()) && await pm.locator('.ct-all.on').count(), '하나만 켜짐');
      await pm.locator('input').first().fill('새 공지'); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      const v = await last(), nid = Object.keys(v).find((k) => /^new/.test(k)); assert.equal(v[nid], '모두'); assert.equal(v.k2, '모두'); assert.equal(v.k3, '채원');
      assert.equal((await writes(p, 'crm_settings')).filter((x) => x.payload?.key === 'content_private' || x.filt?.key === 'content_private').length, 0);
      await p.locator('.ct-bar', { hasText: '전체 회의' }).first().click(); await p.waitForTimeout(400); assert.ok(await pm.locator('.ct-all.on').count());
      await pm.locator('.ct-all').click(); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800); assert.equal((await last()).k2, '채원');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '채원 캘린더 [모두에게]는 대표(마스터) 계정에만 · 다른 직원은 보이기만 하고 공개 범위를 못 바꿈 · 수정해도 모두에게 유지 · 복사하면 보통 일정',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유채원'),
        content_items: [{ id: 'k2', title: '전체 회의', status: '기획', starts_on: '2026-12-11', ends_on: '2026-12-11' }], crm_settings: [{ key: 'content_cal', value: { k2: '모두' }, updated_at: 'a' }],
      } });
      await p.waitForSelector('.ct-grid'); await p.waitForTimeout(600);
      const pm = p.locator('.ct-pm'), cal = async () => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === 'content_cal');
      const open = async () => { await p.locator('.ct-bar', { hasText: '전체 회의' }).first().click(); await p.waitForTimeout(400); };
      await p.locator('.ct-cals button', { hasText: '채원' }).click(); await p.waitForTimeout(700); await open();
      assert.ok(await pm.locator('.ct-all.on').isDisabled()); assert.ok(await pm.locator('.ct-priv').isDisabled()); assert.equal(await pm.locator('.ct-to').count(), 0);
      await pm.locator('input').first().fill('전체 회의 2'); await pm.locator('.btn.primary').click(); await p.waitForTimeout(700); assert.equal((await cal()).length, 0);
      await open(); await pm.locator('.ct-copy').click(); await p.waitForTimeout(400); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      const v = (await cal()).pop().payload.value; assert.equal(v.k2, '모두'); assert.equal(v[Object.keys(v).find((k) => /^new/.test(k))], '채원');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 [공유하기]: 일정 하나를 여러 캘린더에 같이 보임(메모·날짜·상태·완료 동기화) · 색만 캘린더마다 따로 · 나만 보기와 하나만 · 내 캘린더에서만 빼기 · 새 반복도 공유',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { __rpc: { is_master: false },
        admins: [{ user_id: 'u1', name: '유기림' }], content_items: [{ id: 'k1', title: '촬영', status: '편집', starts_on: '2026-12-10', ends_on: '2026-12-11', memo: '메모1', owner: null }],
        crm_settings: ['content_cal', 'content_share', 'content_repeat', 'content_private', 'content_done'].map((key) => ({ key, value: {}, updated_at: key })).concat({ key: 'content_color', value: { k1: '#2563EB' }, updated_at: 'c' }),
      } });
      await p.waitForSelector('.ct-grid');
      const pm = p.locator('.ct-pm').first(), to = (k) => pm.locator('.ct-to', { hasText: k }), items = async () => (await writes(p, 'content_items'));
      const set = async (key) => (await writes(p, 'crm_settings')).filter((w) => w.filt?.key === key || w.payload?.key === key).pop()?.payload.value;
      const go = async (k) => { await p.locator('.ct-cals button', { hasText: k }).click(); await p.waitForTimeout(700); };
      const open = async () => { await p.locator('.ct-bar', { hasText: '촬영' }).first().click(); await p.waitForTimeout(400); }, save = async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(900); };
      const color = () => p.locator('.ct-bar', { hasText: '촬영' }).first().evaluate((b) => b.style.getPropertyValue('--c'));
      await open(); assert.deepEqual(await pm.locator('.ct-to').allTextContents(), ['채원', '동환', '지호']);
      await pm.locator('.ct-priv').click(); await to('동환').click(); assert.equal(await pm.locator('.ct-priv.on').count(), 0);
      await pm.locator('.ct-priv').click(); assert.equal(await pm.locator('.ct-to.on').count(), 0); await to('동환').click(); await to('지호').click(); await save();
      assert.deepEqual((await set('content_share')).k1, ['동환', '지호']); assert.equal((await items()).filter((w) => w.op === 'insert').length, 0, '복사본을 만들지 않음');
      await go('채원'); assert.equal(await p.locator('.ct-bar').count(), 0);
      // 동환: 같은 일정 · 상태도 보임 · 색은 처음엔 흰색(받은 사람이 고름)으로 따로 바뀜
      await go('동환'); assert.equal(await color(), '#FFFFFF'); await open();
      assert.equal(await pm.locator('textarea').inputValue(), '메모1');
      assert.deepEqual(await pm.locator('.ct-to').evaluateAll((b) => b.map((x) => x.textContent + (x.classList.contains('on') ? '*' : '') + (x.disabled ? '-' : ''))), ['채원', '기림*-', '지호*']); assert.ok(await pm.locator('.ct-priv').isDisabled());
      await pm.locator('.ct-col').first().click(); await pm.locator('textarea').fill('메모2'); await pm.locator('input[type=date]').nth(1).fill('2026-12-12'); await pm.locator('.ct-ok').click(); await save();
      const u = (await items()).pop(); assert.equal(u.op, 'update'); assert.equal(u.filt.id, 'k1'); assert.equal(u.payload.memo, '메모2'); assert.equal(u.payload.ends_on, '2026-12-12'); assert.ok((await set('content_done')).k1);
      assert.equal(await color(), '#E11D48'); for (const [k, v] of [['기림', '#2563EB'], ['지호', '#FFFFFF']]) { await go(k); assert.equal(await color(), v, k); }
      await go('기림'); await open(); await pm.locator('.ct-col').nth(3).click(); await save(); assert.equal(await color(), '#16A34A');
      await go('동환'); assert.equal(await color(), '#E11D48'); await go('지호'); assert.equal(await color(), '#FFFFFF');
      // 공유받은 캘린더에서만 빼기
      await open(); await pm.locator('.btn', { hasText: '삭제' }).click(); await p.waitForTimeout(300); await p.locator('.ct-un').click(); await p.waitForTimeout(800);
      assert.deepEqual((await set('content_share')).k1, ['동환']); assert.equal(await p.locator('.ct-bar').count(), 0); assert.equal((await items()).filter((w) => w.op === 'delete').length, 0);
      // 새 반복 일정도 만들 때 같이 공유 (한 묶음, 색은 따로)
      await go('기림'); await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400); await pm.locator('input').first().fill('주간 회의'); await to('채원').click();
      await pm.locator('.ct-rep .chip', { hasText: '매주' }).click(); await save();
      const ins = (await items()).filter((w) => w.op === 'insert'), sh = await set('content_share'), ids = Object.keys(sh).filter((k) => k !== 'k1');
      assert.equal(ins.length, 1); assert.equal(ids.length, ins[0].payload.length); assert.ok(ids.length > 5 && ids.every((k) => sh[k].join() === '채원')); const col = (await set('content_color')) || {}; assert.ok(ids.every((k) => !col[k + '@채원']), '받는 캘린더 색은 적지 않음(처음 흰색)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 공유하기 이름: 등록은 내 캘린더에서만 · 내 캘린더만 빼고 세 명 · 이미 공유된 것은 안 풀림',
    async run({ browser, base }) {
      await Promise.all([[true, '대표', '채원'], [false, '김동환', '동환'], [false, '유기림', '기림']].map(async ([master, name, own]) => {
        const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { __rpc: { is_master: master }, admins: [{ user_id: 'u1', name }], content_items: [{ id: 'k1', title: '촬영', status: '기획', starts_on: '2026-12-10', ends_on: '2026-12-10' }],
          crm_settings: [{ key: 'content_share', value: { k1: ['채원'] }, updated_at: 's' }] } });
        await p.waitForSelector('.ct-grid'); const pm = p.locator('.ct-pm').first(), CALS = ['채원', '동환', '기림', '지호'];
        for (const k of CALS) {
          await p.locator('.ct-cals button', { hasText: k }).click(); await p.waitForTimeout(500); if (k === '지호') { await p.locator('.ct-two button', { hasText: '캘린더' }).click(); await p.waitForTimeout(500); } if (k !== own) { assert.ok(await p.locator('.cal-side .btn.primary').isDisabled(), `${name} · ${k} 등록 막힘`); continue; } await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(300);
          assert.deepEqual(await pm.locator('.ct-to').allTextContents(), CALS.filter((c) => c !== k), `${name} · ${k}`); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
        }
        await p.locator('.ct-cals button', { hasText: '기림' }).click(); await p.waitForTimeout(500); await p.locator('.ct-bar', { hasText: '촬영' }).click(); await p.waitForTimeout(300);
        await pm.locator('.ct-to', { hasText: '지호' }).click(); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
        const v = (await writes(p, 'crm_settings')).filter((w) => w.filt?.key === 'content_share' || w.payload?.key === 'content_share').pop().payload.value; assert.deepEqual(v.k1, ['채원', '지호']);
        assert.deepEqual(p.errors, []); await p.context().close();
      }));
    },
  },
  {
    name: '캘린더 메모: 완료하면 맨 아래로 · 해제하면 다시 위로',
    async run({ browser, base }) {
      const it = (id, title) => ({ id, title, status: '기획', starts_on: '2000-01-01', ends_on: '2000-01-01', created_at: '2026-12-0' + id[1] });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { content_items: [it('n1', '끝냄'), it('n2', '가'), it('n3', '나')], crm_settings: [{ key: 'content_done', value: { n1: '2026-12-20' }, updated_at: 'a' }] } });
      await p.waitForSelector('.ct-grid'); const t = () => p.$$eval('.mm-t', (b) => b.map((x) => x.innerText)), ck = async (n) => { await p.locator('.mm-row', { hasText: n }).locator('.ck').click(); await p.waitForTimeout(700); };
      assert.deepEqual(await t(), ['가', '나', '끝냄']); await ck('가'); assert.deepEqual(await t(), ['나', '끝냄', '가']); await ck('끝냄'); assert.deepEqual(await t(), ['끝냄', '나', '가']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 윈도우 알림: 마감 1시간 전 · 16시에 남은 일 · 처음 볼 때 오늘 할 일 · 한 번씩만 · 내 것·공유받은 것만 · X 누를 때까지 유지 · 켜기 버튼',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title, s = D, e = s) => ({ id, title, status: '기획', starts_on: s, ends_on: e });
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }],
        content_items: [it('a', '종일'), it('b', '편집 마감'), it('c', '시작만'), it('d', '동환 것'), it('e', '공유받음', '2026-12-20', '2026-12-23'), it('f', '끝냄'), it('g', '남의 비밀'), it('h', '메모', '2000-01-01'), it('i', '내일', '2026-12-22'), it('j', '모두 일정')],
        crm_settings: Object.entries({ content_cal: { d: '동환', e: '채원', j: '모두' }, content_share: { e: ['기림'] }, content_time: { b: { s: '09:00', e: '15:00' }, c: { s: '18:00', e: '' }, f: { s: '15:00', e: '' } }, content_done: { f: D }, content_private: { g: 'u9' } }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); await p.waitForFunction(() => window.CRM_ALARM);
      await p.evaluate(() => { window.__n = []; window.Notification = class { constructor(title, o) { window.__n.push({ title, ...o }); } static permission = 'default'; static async requestPermission() { return (window.Notification.permission = 'granted'); } close() {} }; localStorage.removeItem('crm-alarm-sent'); localStorage.removeItem('crm-alarm-box'); });
      const got = async () => p.evaluate(() => window.__n.splice(0).map((n) => [n.title, n.body, n.requireInteraction])), at = async (t) => { await p.clock.setFixedTime(new Date(`${D}T${t}:00+09:00`)); await p.evaluate(() => window.CRM_ALARM.tick()); return got(); };
      await p.evaluate(() => window.CRM_ALARM.tick(true)); assert.deepEqual(await got(), [], '허용 전엔 윈도우 알림 안 뜸'); assert.equal(await p.locator('.al-c b').innerText(), '오늘 할 일 3개', '화면 카드는 허용 없이도'); await p.evaluate(() => { localStorage.removeItem('crm-alarm-sent'); localStorage.removeItem('crm-alarm-box'); return window.CRM_ALARM.tick(); }); await p.evaluate(() => localStorage.removeItem('crm-alarm-sent'));
      await p.locator('.ct-cals button.on').click(); await p.waitForTimeout(700); await p.locator('.ct-al').click(); await p.waitForTimeout(500); assert.ok(!(await p.locator('.ct-al').isVisible()));
      const on = await got(); assert.equal(on.length, 2); assert.equal(on[1][0], '오늘 할 일 3개'); for (const t of ['종일', '공유받음', '모두 일정']) assert.ok(on[1][1].includes(t), t); assert.ok(on.every((n) => n[2] === true), 'X 누를 때까지');
      assert.deepEqual(await at('13:59'), []); assert.deepEqual(await at('14:00'), [['마감 1시간 전 · 편집 마감', '오늘 15:00 마감', true]]); assert.deepEqual(await at('14:20'), [], '한 번만');
      await p.evaluate(() => { window.__SB_DATA.crm_settings.find((r) => r.key === 'content_done').value.a = '2026-12-21'; }); const ev = (await at('16:00')).filter((n) => !n[0].startsWith('체크리스트')); assert.equal(ev.length, 1); /* 끝 시간이 지난 일은 체크리스트 카드로 따로 뜸 */ assert.equal(ev[0][0], '오늘 남은 일 4개', '방금 완료한 것은 빠짐'); assert.ok(!/종일|끝냄|비밀|동환 것|내일|메모/.test(ev[0][1])); assert.deepEqual(await at('16:30'), []);
      assert.equal((await at('17:10'))[0][0], '마감 50분 전 · 시작만'); assert.deepEqual(await at('18:00'), [['시작 · 시작만', '오늘 18:00 시작', true]]);
      assert.equal((await writes(p)).length, 0, 'DB에 아무 것도 안 씀'); assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 화면 알림 카드: 켜지 않아도 뜸 · 새로고침해도 남음 · X로 닫힘 · 윈도우 알림과 같이 닫힘 · 누르면 캘린더 · 로그아웃·다음 날엔 사라짐',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title) => ({ id, title, status: '기획', starts_on: D, ends_on: D });
      const p = await adminPage(browser, base, { hash: '#inbox', now: D + 'T16:05:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [it('a', '정기 회의'), it('b', '편집')], crm_settings: [{ key: 'content_time', value: { b: { s: '16:30', e: '17:00' } }, updated_at: 'x' }] } });
      const c = p.locator('.al-c'); await c.first().waitFor(); assert.deepEqual((await c.locator('b').allTextContents()).sort(), ['마감 55분 전 · 편집', '오늘 남은 일 2개']);
      assert.match(await c.filter({ hasText: '남은 일' }).innerText(), /정기 회의/); await p.reload(); await c.first().waitFor(); assert.equal(await c.count(), 2, '새로고침해도 남음');
      await c.filter({ hasText: '마감' }).locator('.al-x').click(); assert.equal(await c.count(), 1); await p.waitForFunction(() => window.CRM_ALARM); await p.evaluate(() => window.CRM_ALARM.tick(true)); assert.equal(await c.count(), 1, '닫은 것은 다시 안 뜸');
      // 윈도우 알림과 같이 닫힘 (양쪽 방향)
      await p.evaluate(() => { window.__n = []; window.Notification = class { constructor(t) { this.t = t; window.__n.push(this); } static permission = 'granted'; close() { this.closed = true; } }; localStorage.removeItem('crm-alarm-sent'); localStorage.removeItem('crm-alarm-box'); return window.CRM_ALARM.tick(true); });
      assert.equal(await c.count(), 2); await c.filter({ hasText: '마감' }).locator('.al-x').click(); assert.deepEqual(await p.evaluate(() => window.__n.map((n) => [n.t.slice(0, 2), !!n.closed]).sort()), [['마감', true], ['오늘', false]], '카드 X → 윈도우 알림도');
      await p.evaluate(() => window.__n.find((n) => n.t.startsWith('오늘')).onclose()); assert.equal(await c.count(), 0, '윈도우 알림 X → 카드도');
      const again = () => p.evaluate(() => { localStorage.removeItem('crm-alarm-sent'); return window.CRM_ALARM.tick(true); });
      await again(); await c.filter({ hasText: '남은 일' }).locator('.al-t').click(); await p.waitForSelector('.ct-grid'); assert.equal(await c.count(), 1);
      await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => { const b = document.querySelector('.al-c').getBoundingClientRect(); return !document.elementFromPoint(b.left + 30, b.top + 20).closest('.al-c'); }), '일정 창이 열리면 카드는 뒤로'); await p.keyboard.press('Escape');
      await p.clock.setFixedTime(new Date('2026-12-22T09:00:00+09:00')); await p.evaluate(() => window.CRM_ALARM.tick()); assert.equal(await c.filter({ hasNotText: '체크리스트' }).count(), 0, '다음 날엔 사라짐 (전날 못 한 일은 체크리스트 카드로 남음)');
      await p.clock.setFixedTime(new Date(D + 'T16:05:00+09:00')); await again(); assert.ok(await c.count()); await p.evaluate(() => { me = null; return window.CRM_ALARM.tick(); }); assert.equal(await c.count(), 0, '로그아웃하면 사라짐');
      assert.equal((await writes(p)).length, 0); assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 끌어 옮기기: 막대가 마우스를 따라오고 원래 막대는 흐려짐 · 놓으면 사라짐 · 그냥 누르면 안 생김',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { content_items: [{ id: 'k1', title: '촬영', status: '기획', starts_on: '2026-12-08', ends_on: '2026-12-09' }] } });
      await p.waitForSelector('.ct-grid'); await p.waitForTimeout(300);
      const a = await p.locator('.ct-bar', { hasText: '촬영' }).boundingBox(), b = await p.locator('.ct-day[data-d="2026-12-17"]').boundingBox(), g = p.locator('body > .ct-bar.ghost');
      await p.mouse.move(a.x + 20, a.y + 8); await p.mouse.down(); assert.equal(await g.count(), 0);
      for (const [x, y] of [[a.x + 120, a.y + 60], [b.x + 40, b.y + b.height - 20]]) { await p.mouse.move(x, y, { steps: 5 }); const r = await g.evaluate((e) => ({ x: e.offsetParent, l: parseFloat(getComputedStyle(e).left), r: e.getBoundingClientRect() })); assert.ok(Math.abs(r.r.left - (x - 20)) < 6 && Math.abs(r.r.top - (y - 8)) < 6 && Math.abs(r.r.width - a.width) < 6, JSON.stringify([r, x, y, a])); }
      assert.equal(await p.locator('.ct-grid .ct-bar.lift').count(), 1); assert.equal(await p.locator('.ct-day.pick').count(), 2);
      await p.mouse.up(); await p.waitForTimeout(700); assert.equal(await g.count(), 0); assert.equal(await p.locator('.ct-bar.lift').count(), 0);
      assert.equal((await writes(p, 'content_items')).pop().payload.starts_on, '2026-12-17');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 [전체]: 사람 탭 맨 왼쪽 · 네 캘린더 일정을 같이 봄 · 새로 등록은 막힘(보기 전용) · 사람 탭으로 돌아오면 그 캘린더만 · 기억',
    async run({ browser, base }) {
      const T = '2026-12-29', it = (id, title) => ({ id, title, owner: 'u1', status: '기획', starts_on: T, ends_on: T });
      const p = await adminPage(browser, base, { hash: '#content', now: T + 'T10:00:00+09:00', data: { content_items: [it('a', '기림 일정'), it('b', '동환 일정'), it('c', '채원 일정')],
        crm_settings: [{ key: 'content_cal', value: { b: '동환', c: '채원' }, updated_at: 'a' }] } });
      await p.waitForSelector('.ct-grid'); const tabs = () => p.$$eval('.ct-cals button', (b) => b.map((x) => x.innerText)), bars = () => p.$$eval('.ct-grid .ct-bar .tt', (b) => b.map((x) => x.innerText).sort());
      assert.deepEqual(await tabs(), ['전체', '채원', '동환', '기림', '지호']); assert.deepEqual(await bars(), ['기림 일정']);
      await p.locator('.ct-cals button', { hasText: '전체' }).click(); await p.waitForTimeout(700);
      assert.deepEqual(await bars(), ['기림 일정', '동환 일정', '채원 일정']); assert.ok(await p.locator('.cal-side .btn.primary').isDisabled());
      await p.reload(); await p.waitForSelector('.ct-grid'); assert.equal(await p.locator('.ct-cals button.on').innerText(), '전체', '기억');
      await p.locator('.ct-cals button', { hasText: '동환' }).click(); await p.waitForTimeout(700); assert.deepEqual(await bars(), ['동환 일정']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 메모 [완료 N] 버튼: 완료한 메모만 보기 · 다시 누르면 전체 · 체크리스트 접기·기억 · 카드 이름',
    async run({ browser, base }) {
      const T = '2026-12-29', ND = '2000-01-01', it = (id, title, d = ND) => ({ id, title, owner: 'u1', status: '기획', starts_on: d, ends_on: d });
      const p = await adminPage(browser, base, { hash: '#content', now: T + 'T10:00:00+09:00', data: { content_items: [it('m1', '할 메모'), it('m2', '끝낸 메모'), it('e', '오늘 것', T)],
        crm_settings: [{ key: 'content_done', value: { m2: T }, updated_at: 'a' }] } });
      await p.waitForSelector('.ct-grid'); const mm = () => p.$$eval('.mm-t', (b) => b.map((x) => x.innerText));
      assert.deepEqual(await p.$$eval('.cal-side .cs-h h3', (h) => h.map((x) => x.innerText)), ['체크리스트', '메모']);
      assert.deepEqual(await mm(), ['할 메모', '끝낸 메모']);
      await p.locator('.mm-done').click(); await p.waitForTimeout(600); assert.deepEqual(await mm(), ['끝낸 메모']);
      await p.locator('.mm-done').click(); await p.waitForTimeout(600); assert.deepEqual(await mm(), ['할 메모', '끝낸 메모']);
      const fb = p.locator('.ck-hd'); assert.equal(await p.locator('.ck-fold').count(), 0, '접기 버튼 없음'); assert.equal(await fb.getAttribute('aria-expanded'), 'true'); await fb.click(); await p.waitForTimeout(300); assert.equal(await fb.getAttribute('aria-expanded'), 'false'); assert.ok(!(await p.locator('.ck-list').isVisible()));
      await p.reload(); await p.waitForSelector('.ct-grid'); assert.equal(await p.locator('.ck-hd').getAttribute('aria-expanded'), 'false', '접힘 기억');
      await p.locator('.ck-hd').click(); const off = await p.evaluate(() => { const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2], txt = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }; const done = document.querySelector('.mm-row.done'), ck = done.querySelector('.ck'), a = mid(ck.getBoundingClientRect()), b = mid(txt(ck)); return [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[1] - mid(txt(done.querySelector('.mm-t')))[1])]; }); assert.ok(off.every((v) => v < 1), '체크가 네모 가운데·글자와 같은 높이 ' + off);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 공유받은 일정: 받은 사람 캘린더에선 처음엔 흰색(색 고르기에 없는 색) · 받은 사람이 고른 색만 따로 · 보낸 사람 색은 그대로',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title) => ({ id, title, owner: 'u1', status: '기획', starts_on: D, ends_on: D });
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: true }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [it('c', '공유 일정'), it('d', '고른 일정'), it('e', '내 일정')],
        crm_settings: Object.entries({ content_share: { c: ['동환'], d: ['동환'] }, content_color: { c: '#2563EB', d: '#2563EB', 'd@동환': '#16A34A', e: '#E11D48' } }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid');
      const col = (t) => p.locator('.ct-bar', { hasText: t }).first().evaluate((b) => [b.style.getPropertyValue('--c').toUpperCase(), b.dataset.sh || '']);
      await p.locator('.ct-cals button', { hasText: '기림' }).click(); await p.waitForTimeout(600);
      assert.deepEqual(await col('공유 일정'), ['#2563EB', ''], '보낸 사람 캘린더는 자기 색'); assert.deepEqual(await col('내 일정'), ['#E11D48', '']);
      await p.locator('.ct-cals button', { hasText: '동환' }).click(); await p.waitForTimeout(600);
      assert.deepEqual(await col('공유 일정'), ['#FFFFFF', '1'], '받은 사람은 처음엔 흰색(9가지 색에 없음)'); assert.deepEqual(await col('고른 일정'), ['#16A34A', ''], '받은 사람이 고른 색');
      await p.close();
    },
  },
  {
    name: '캘린더 알림: 체크리스트 미완료(지난 일정·끝 시간 지난 것)는 🔔에서 [체크리스트] 카드로 따로 나옴',
    async run({ browser, base }) {
      const D = '2026-12-21', ND = '2000-01-01', it = (id, title, x = {}) => ({ id, title, owner: 'u1', status: '기획', starts_on: D, ends_on: D, ...x });
      const p = await adminPage(browser, base, { hash: '#inbox', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [it('a', '정기 회의'), it('p1', '지난 보고서', { starts_on: '2026-12-18', ends_on: '2026-12-18' }), it('p2', '끝난 일정', { starts_on: '2026-12-10', ends_on: '2026-12-11' }), it('p3', '이미 한 일', { starts_on: '2026-12-15', ends_on: '2026-12-15' }), it('m1', '메모 하나', { starts_on: ND, ends_on: ND })],
        crm_settings: [{ key: 'content_done', value: { p3: { by: 'u1' } }, updated_at: 'x' }] } });
            const c = p.locator('.al-c'); await c.first().waitFor(); assert.equal(await c.count(), 1, '팝업은 하나');
      const sec = c.locator('.al-s'); assert.equal(await sec.count(), 1, '체크리스트 구분이 그 안에 들어감'); assert.match(await sec.locator('b').innerText(), /체크리스트 · 미완료 2개/); const body = await sec.locator('span').innerText();
      assert.ok(body.includes('지난 보고서') && body.includes('끝난 일정'), body); assert.ok(!body.includes('이미 한 일') && !body.includes('메모 하나'), '완료·메모는 빠짐');
      await c.locator('.al-x').first().click(); await p.locator('#al-fab').waitFor(); assert.equal(await c.count(), 0);
      await p.locator('#al-fab').click(); await c.first().waitFor(); assert.equal(await c.count(), 1, '🔔도 팝업 하나'); assert.equal(await c.locator('> button > b').first().innerText(), '오늘 할 일 1개'); assert.equal(await c.locator('.al-s b').innerText(), '체크리스트 · 미완료 2개');
      await p.close();
    },
  },
  {
    name: '캘린더 다듬기: 알림 카드를 다 닫으면 🔔 다시 보기 버튼 · 메모 ✕는 한 번 더 확인 · 체크는 먼저 줄긋고 옮김 · 체크리스트는 줄을 눌러 접음 · 색 바 없음 · 잠금은 제목 옆',
    async run({ browser, base }) {
      const D = '2026-12-21', ND = '2000-01-01', it = (id, title, x = {}) => ({ id, title, owner: 'u1', status: '기획', starts_on: D, ends_on: D, ...x });
      const p = await adminPage(browser, base, { hash: '#inbox', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [it('a', '정기 회의'), it('b', '편집'), it('m1', '메모 하나', { starts_on: ND, ends_on: ND }), it('m2', '메모 둘', { starts_on: ND, ends_on: ND })],
        crm_settings: [{ key: 'content_private', value: { b: 'u1' }, updated_at: 'x' }] } });
      const c = p.locator('.al-c'); await c.first().waitFor(); assert.equal(await p.locator('#al-fab').count(), 0, '카드가 떠 있을 땐 버튼 없음');
      await c.locator('.al-x').first().click(); await p.locator('#al-fab').waitFor(); assert.equal(await c.count(), 0);
      await p.locator('#al-fab').click(); await c.first().waitFor(); assert.equal(await c.locator('b').first().innerText(), '오늘 할 일 2개'); assert.equal(await p.locator('#al-fab').count(), 0, '다시 뜨면 버튼은 숨음');
      await p.evaluate(() => showPage('content')); await p.waitForSelector('.ct-grid');
      assert.equal(await p.locator('.ck-row').first().evaluate((e) => getComputedStyle(e).borderLeftWidth), '0px', '체크리스트에 색 바 없음');
      assert.equal(await p.locator('.ck-row .ic').count(), 1, '잠금은 제목 옆'); assert.equal(await p.locator('.ck-row .ic').innerText(), '🔒'); assert.ok(!/🔒/.test(await p.locator('.ck-row small').allInnerTexts().then((a) => a.join(''))), '오른쪽 글에는 잠금 없음');
      await p.locator('.ck-hd').click(); assert.ok(!(await p.locator('.ck-list').isVisible()), '줄을 누르면 접힘'); await p.locator('.ck-hd').click(); assert.ok(await p.locator('.ck-list').isVisible());
      assert.ok(await p.locator('.ct-cals .cal-all').count() === 1, '전체 버튼은 따로 색');
      // 메모 ✕ = 한 번 더 확인 (취소하면 그대로, 삭제를 눌러야 지움)
      const row = p.locator('.mm-row', { hasText: '메모 하나' });
      await row.hover(); await row.locator('.mm-x').click(); assert.equal(await row.locator('.mm-q').innerText(), '삭제할까요?'); await row.locator('.mm-no').click(); assert.equal(await p.locator('.mm-row').count(), 2); assert.equal((await writes(p, 'content_items')).length, 0, '취소하면 안 지움');
      await row.hover(); await row.locator('.mm-x').click(); await row.locator('.mm-yes').click(); await p.waitForTimeout(600); const w = await writes(p, 'content_items'); assert.deepEqual([w.length, w[0].op], [1, 'delete']);
      // 체크: 바로 ✓ + 줄긋기, 잠시 뒤 아래로
      const r2 = p.locator('.mm-row', { hasText: '메모 둘' }); await r2.locator('.ck').click(); assert.equal(await r2.locator('.ck').innerText(), '✓'); assert.ok(await r2.evaluate((e) => e.classList.contains('done')));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 메모: 내 것만 보임(사람 탭과 상관없이) · 나만 보기 버튼 없음 · 새 메모는 만든 사람만 보게 저장',
    async run({ browser, base }) {
      const it = (id, title, owner) => ({ id, title, owner, status: '기획', starts_on: '2000-01-01', ends_on: '2000-01-01' });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { content_items: [it('n1', '내 메모', 'u1'), it('n2', '동료 메모', 'u2'), it('n3', '남의 비밀', 'u2'), it('n4', '공유 메모', 'u1')],
        crm_settings: [['content_private', { n3: 'u2' }], ['content_share', { n4: ['동환'] }]].map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const row = (t) => p.locator('.mm-row', { hasText: t }), set = async () => (await writes(p, 'crm_settings')).filter((w) => (w.filt?.key || w.payload?.key) === 'content_private').pop()?.payload.value;
      assert.deepEqual(await p.$$eval('.mm-t', (b) => b.map((x) => x.innerText)), ['내 메모', '공유 메모']); assert.equal(await p.locator('.mm-pv, .mm-pvn').count(), 0);
      const inp = p.locator('.mm-new textarea');
      await p.locator('.mm-card .cs-h').dblclick(); assert.ok(await inp.evaluate((e) => e === document.activeElement)); await inp.fill('비밀'); await inp.press('Enter'); await p.waitForTimeout(800);
      const v = await set(); assert.equal(Object.keys(v).filter((k) => /^new/.test(k) && v[k] === 'u1').length, 1, '새 메모 = 나만');
      await p.locator('.ct-cals button', { hasText: '동환' }).click(); await p.waitForTimeout(700); assert.ok((await p.$$eval('.mm-t', (b) => b.map((x) => x.innerText))).includes('내 메모'), '다른 사람 탭에서도 내 메모');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '지호 캘린더 두 달력: 지호에만 전환 버튼 · 예전 일정(지호)·공유받은 것·모두에게는 캘린더에만 · 일정·메모 따로 · 창에서 옮기기 · 알림은 둘 다',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title, d = '2026-12-10') => ({ id, title, owner: 'u1', status: '기획', starts_on: d, ends_on: d }), ND = '2000-01-01';
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '남지호' }],
        content_items: [it('a', '예전 일정'), it('b', '둘째 일정', D), it('c', '공유받음'), it('d', '첫 메모', ND), it('e', '둘째 메모', ND), it('f', '기림 것'), it('g', '옛 일정', D), it('h', '모두 일정'), it('i', '옛 메모', ND)],
        crm_settings: Object.entries({ content_cal: { a: '지호1', b: '지호2', d: '지호1', e: '지호2', g: '지호', h: '모두', i: '지호' }, content_share: { c: ['지호'] }, content_color: {} }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); await p.waitForFunction(() => window.CRM_ALARM);
      const two = p.locator('.ct-two button'), pm = p.locator('.ct-pm').first(), bars = () => p.$$eval('.ct-grid .ct-bar .tt', (b) => b.map((x) => x.innerText).sort()), mm = () => p.$$eval('.mm-t', (b) => b.map((x) => x.innerText));
      const go = async (l) => { await l.click(); await p.waitForTimeout(700); }, cal = async () => (await writes(p, 'crm_settings')).filter((w) => (w.filt?.key || w.payload?.key) === 'content_cal').pop()?.payload.value;
      for (const k of ['채원', '동환', '기림']) { await go(p.locator('.ct-cals button', { hasText: k })); assert.equal(await two.count(), 0, k); }
      await go(p.locator('.ct-cals button', { hasText: '지호' })); assert.deepEqual(await two.allTextContents(), ['체크리스트', '캘린더']); assert.equal(await p.locator('.ct-two button.on').innerText(), '캘린더'); await go(two.nth(0));
      assert.deepEqual(await bars(), ['예전 일정']); assert.deepEqual((await mm()).sort(), ['둘째 메모', '옛 메모', '첫 메모']); assert.equal(await p.locator('.ck-row').count(), 1);
      await go(two.nth(1)); assert.deepEqual(await bars(), ['공유받음', '둘째 일정', '모두 일정', '옛 일정']); assert.deepEqual((await mm()).sort(), ['둘째 메모', '옛 메모', '첫 메모']);
      await go(p.locator('.cal-mbar .icon-btn').last()); assert.ok(await p.locator('.ct-two-r .btn').isVisible()); assert.equal(await p.locator('.ct-two button.on').innerText(), '캘린더', '달을 넘겨도 그대로'); await go(p.locator('.ct-two-r .btn'));
      // 새 일정·메모는 지금 보는 달력에
      await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(300); assert.equal(await pm.locator('.ct-sub.on').innerText(), '캘린더'); await pm.locator('input').first().fill('새 일정'); await go(pm.locator('.btn.primary'));
      let v = await cal(); assert.equal(v[Object.keys(v).find((k) => /^new/.test(k))], '지호2');
      await p.locator('.mm-card .cs-h').dblclick(); await p.locator('.mm-new textarea').fill('메모'); await p.locator('.mm-new textarea').press('Enter'); await p.waitForTimeout(800); v = await cal(); assert.ok(Object.keys(v).filter((k) => /^new/.test(k)).every((k) => v[k] === '지호2'));
      // 내용만 고치면 달력은 그대로 · 창에서 옮기기
      const n = (await writes(p, 'crm_settings')).length; await p.locator('.ct-bar', { hasText: '둘째 일정' }).click(); await p.waitForTimeout(300); await pm.locator('textarea').fill('x'); await go(pm.locator('.btn.primary')); assert.equal((await writes(p, 'crm_settings')).length, n);
      await p.locator('.ct-bar', { hasText: '둘째 일정' }).click(); await p.waitForTimeout(300); await pm.locator('.ct-sub', { hasText: '체크리스트' }).click(); await go(pm.locator('.btn.primary')); assert.deepEqual([(await cal()).b, (await cal()).g], ['지호1', '지호'], '예전 값은 그대로');
      await p.locator('.ct-bar', { hasText: '공유받음' }).click(); await p.waitForTimeout(300); assert.equal(await pm.locator('.ct-sub').count(), 0); await p.keyboard.press('Escape');
      await p.evaluate(() => { window.__SB_DATA.crm_settings.find((r) => r.key === 'content_cal').value.b = '지호1'; window.__n = []; window.Notification = class { constructor(t, o) { window.__n.push(o.body); } static permission = 'granted'; }; localStorage.removeItem('crm-alarm-sent'); });
      await p.evaluate(() => window.CRM_ALARM.tick(true)); assert.match((await p.evaluate(() => window.__n)).join(), /둘째 일정[^]*옛 일정|옛 일정[^]*둘째 일정/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '지호 [체크리스트] 달력: 등록 창 = 색·체크리스트만 · Enter로 다음 줄 · 다 체크하면 완료 · 예전 일정은 원래 창 · [캘린더] 달력은 원래 창',
    async run({ browser, base }) {
      const it = (id, title, d, memo = null) => ({ id, title, memo, owner: 'u1', status: '기획', starts_on: d, ends_on: d });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('남지호'), content_items: [it('a', '예전 일정', '2026-12-10', '그냥 메모'), it('b', '하나 외 1', '2026-12-15', '[x] 하나\n[ ] 둘')],
        crm_settings: Object.entries({ content_cal: { a: '지호1', b: '지호1' }, content_done: {}, content_color: {} }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const go = async (l) => { await l.click(); await p.waitForTimeout(700); }, li = p.locator('.li-pm'), rows = li.locator('.li-in'), items = () => writes(p, 'content_items');
      const set = async (k) => (await writes(p, 'crm_settings')).filter((w) => (w.filt?.key || w.payload?.key) === k).pop()?.payload.value;
      await go(p.locator('.ct-cals button', { hasText: '지호' })); await go(p.locator('.ct-two button').nth(0)); assert.match(await p.locator('.ck-row', { hasText: '하나' }).innerText(), /1\/2/);
      // 새로 만들기: 두 번 누른 날짜
      await p.locator('.ct-day[data-d="2026-12-17"]').dblclick({ position: { x: 40, y: 80 } }); await p.waitForTimeout(400); assert.deepEqual(await li.locator('.lbl').allTextContents(), ['색', '체크리스트']); assert.equal(await li.locator('select, textarea, input[type=date], .ct-priv, .ct-to').count(), 0);
      await go(li.locator('.btn.primary')); assert.equal((await items()).length, 0, '빈 채로는 저장 안 함');
      await rows.first().fill('장보기'); await rows.first().press('Enter'); await p.keyboard.type('청소'); await p.keyboard.press('Enter'); assert.equal(await rows.count(), 3); await li.locator('.ct-col').first().click(); await go(li.locator('.btn.primary'));
      let w = (await items()).pop(); assert.deepEqual([w.op, w.payload.title, w.payload.memo, w.payload.starts_on, w.payload.ends_on], ['insert', '장보기 외 1', '[ ] 장보기\n[ ] 청소', '2026-12-17', '2026-12-17']);
      const id = Object.keys(await set('content_cal')).find((k) => /^new/.test(k)); assert.equal((await set('content_cal'))[id], '지호1'); assert.equal((await set('content_color'))[id], '#E11D48'); assert.equal(await set('content_done'), undefined);
      // 고치기: 다 체크 → 일정도 완료 · 바뀐 칸만 저장
      await go(p.locator('.ct-bar', { hasText: '하나' })); assert.equal(await li.locator('.li-row.done').count(), 1); await li.locator('.ck').nth(1).click(); await go(li.locator('.btn.primary'));
      w = (await items()).pop(); assert.deepEqual([w.op, w.payload, w.filt.id], ['update', { title: '하나 외 1', memo: '[x] 하나\n[x] 둘' }, 'b']); assert.deepEqual(await set('content_done'), { b: '2026-12-21' });
      // 예전 일정 · [캘린더] 달력은 원래 창
      await go(p.locator('.ct-bar', { hasText: '예전 일정' })); assert.equal(await li.count(), 0); assert.equal(await p.locator('.ct-pm textarea').inputValue(), '그냥 메모'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await go(p.locator('.ct-two button').nth(1)); await go(p.locator('.cal-side .btn.primary')); assert.equal(await li.count(), 0); assert.equal(await p.locator('.ct-pm .ct-tm').count(), 1);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 일정 창 메모칸: 긴 메모가 잘리지 않고 다 보임 · 적는 대로 늘어나고 줄이면 줄어듦 · 아래 저장 버튼은 그대로 (데스크톱·모바일)',
    async run({ browser, base }) {
      const D = '2026-12-10', long = Array.from({ length: 40 }, (_, i) => `메모 ${i + 1}번째 줄`).join('\n');
      await Promise.all([[1360, 800], [390, 700]].map(async ([width, height]) => {
        const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', viewport: { width, height }, data: { ...AS('유기림'), content_items: [{ id: 'a', title: '긴 메모', memo: long, status: '기획', starts_on: D, ends_on: D }] } });
        await p.waitForSelector('.ct-grid'); await p.locator('.ct-bar').first().click(); const t = p.locator('.ct-pm textarea'); await t.waitFor(); assert.deepEqual(await p.locator('.ct-pm .lbl').allTextContents(), ['제목', '색', '날짜', '반복', '시작', '끝', '시간', '메모', '공개 범위', '완료', '링크']);
        const gaps = await p.$$eval('.ct-pm .pm-b > *', (e) => e.map((x) => x.getBoundingClientRect()).filter((b) => b.height).map((b, i, a) => (i ? b.top - a[i - 1].bottom : 99))); assert.ok(gaps.every((g) => g >= 24), '단락 사이 간격 ' + gaps);
        // 왼쪽 줄 맞춤: 분류 글자 · 칸 안 글자 · 색 · 버튼 글자가 같은 세로선
        const xs = await p.evaluate(() => { const tx = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; }, q = (s) => document.querySelector('.ct-pm ' + s), inn = (e) => { const c = getComputedStyle(e), z = e.getBoundingClientRect().width / e.offsetWidth; return e.getBoundingClientRect().left + z * (parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft)); }; return [tx(q('.lbl')), inn(q('input')), inn(q('textarea')), q('.ct-col').getBoundingClientRect().left, tx(q('.ct-nd .chip')), tx(q('.ct-priv'))]; });
        assert.ok(Math.max(...xs) - Math.min(...xs) < 1, '왼쪽 줄 ' + xs); { const [a, b] = await Promise.all(['.ct-priv', '.ct-to'].map((q) => p.locator('.ct-pm ' + q).first().boundingBox())); assert.ok(Math.abs(a.y - b.y) < 2 && b.x > a.x, '공유할 캘린더는 나만 보기와 같은 줄'); } const at = (s, t) => p.locator('.ct-pm ' + s, { hasText: t }).first().boundingBox(); await at('.ct-rep .chip', '매주'); const dn = await at('.ct-nd .chip', '없음'), rn = await at('.ct-rep .chip', '없음'); assert.ok(rn.x > dn.x + dn.width && Math.abs(rn.y - dn.y) < 4, '반복은 날짜 옆');
        await p.locator('.ct-rep .chip', { hasText: '매주' }).click(); const wk = await at('.ct-rep-w .chip', '월'), de = await p.locator('.ct-form input[type=date]').first().boundingBox(); assert.ok(wk.y > de.y + de.height, '요일은 날짜 아래에 펼쳐짐');
        assert.ok(await p.evaluate(() => { const b = document.querySelector('.ct-pm .pm-b'); return b.scrollWidth <= b.clientWidth; })); await p.locator('.ct-rep .chip', { hasText: '없음' }).first().click(); assert.equal(await p.locator('.ct-rep-w').count(), 0);
        const box = (s) => p.locator(s).first().boundingBox(), pv = await box('.ct-pm .ct-priv'), okb = await box('.ct-pm .ct-ok'); assert.ok(okb.x > pv.x + pv.width && Math.abs(okb.y - pv.y) < 4, '완료는 공개 범위 오른쪽'); assert.equal(await p.locator('.ct-pm .ct-ok').innerText(), '✓'); assert.equal(await p.locator('.ct-pm .ct-ok').getAttribute('aria-label'), '완료');
        await p.locator('.ct-tm .chip', { hasText: '시간 설정' }).click(); // 시작·끝 옆에 시간 (모바일은 다음 줄) · 넘치지 않음
        const lay = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), d = [...document.querySelectorAll('.ct-form input[type=date]')].map((e) => e.getBoundingClientRect()), t = r('.ct-form .ct-tm'), b = document.querySelector('.ct-pm .pm-b'); return { side: t.left >= d[1].right, over: b.scrollWidth - b.clientWidth, w: d[0].width }; });
        assert.equal(lay.side, width > 720); assert.ok(lay.over <= 0 && lay.w > 110, JSON.stringify(lay)); await p.locator('.ct-tm .chip', { hasText: '없음' }).click();
        const m = () => t.evaluate((e) => ({ cut: e.scrollHeight - e.clientHeight, h: e.offsetHeight })), a = await m(); assert.ok(a.cut <= 1 && a.h > 700, JSON.stringify(a));
        assert.ok(await p.locator('.ct-pm .pm-f .btn.primary').evaluate((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), '저장 버튼이 화면 안에');
        await t.fill(long + '\n끝\n끝'); const b = await m(); assert.ok(b.cut <= 1 && b.h > a.h);
        await t.fill('짧게'); const c = await m(); assert.ok(c.cut <= 1 && c.h > 150 && c.h < 320, JSON.stringify(c));
        assert.deepEqual(p.errors, []); await p.context().close();
      }));
    },
  },
  {
    name: '캘린더 색 이름: 기림 캘린더의 색 줄에만 공식 일정·MUDI·외부일정·MUYI·MILIK·인스타그램 · 다른 색과 다른 캘린더는 그대로 · 막대와 일정 창에는 안 보임 · 색 이름 직접 붙이기',
    async run({ browser, base }) {
      const D = '2026-12-21', cs = { a: '#D97706', b: '#2563EB', c: '#C026D3', d: '#E11D48', e: '#2563EB', f: '#16A34A', g: '#7C3AED', h: '#71717A' }, it = (id, title) => ({ id, title, status: '기획', starts_on: D, ends_on: D });
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [...'abcdefgh'].map((k) => it(k, '일정' + k)), crm_settings: [['content_color', cs], ['content_cal', { e: '동환' }]].map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const row = () => p.$$eval('.ct-seg button:not(.cg-edit)', (b) => b.map((x) => x.textContent)), go = async (n) => { await p.locator('.ct-cals button', { hasText: n }).click(); await p.waitForTimeout(500); };
      await go('기림'); assert.deepEqual(await row(), ['공식 일정1', 'MUDI1', '외부일정1', 'MUYI1', 'MILIK1', '인스타그램1', '1']);
      assert.ok(!/공식 일정|외부일정|MUYI|MILIK|MUDI|인스타그램/.test(await p.locator('.ct-grid').innerText()), '막대에는 없음');
      await p.locator('.ct-bar', { hasText: '일정b' }).click(); await p.waitForSelector('.ct-pm .ct-cols'); assert.equal(await p.locator('.ct-pm .ct-col[title="파랑"]').count(), 1, '일정 창은 그대로'); await p.keyboard.press('Escape');
      await go('동환'); assert.deepEqual(await row(), ['1']);
      assert.equal((await writes(p)).length, 0, '여기까지 쓰기 없음');
      await p.locator('.cg-edit').click(); await p.waitForSelector('.cn-in'); assert.equal(await p.locator('.cn-in').first().getAttribute('placeholder'), '빨강'); await p.locator('.cn-in').nth(5).fill('회의'); await p.locator('.cn-save').click(); await p.waitForTimeout(800);
      const w = (await writes(p)).filter((x) => x.table === 'crm_settings'); assert.ok(w.length >= 1, '색 이름 저장'); const last = w[w.length - 1], val = (last.payload || {}).value || {}; assert.equal(val['동환']['#2563EB'], '회의');
      assert.equal(Object.keys(val).join(), '동환', '이 캘린더 것만 저장'); assert.ok(!p.errors.length, '오류 없음'); assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 축하: 오늘 체크리스트를 다 끝내는 순간 한 번 · 오늘 일이 남았거나 다른 날·메모·모두에게·새로고침이면 안 뜸 · 클릭 안 막음',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title, s, e = s) => ({ id, title, owner: 'u1', status: '기획', starts_on: s, ends_on: e });
      const open = async (done = {}) => { const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { ...AS('유기림'),
        content_items: [it('a', '오늘 하나', D), it('b', '걸친 일', '2026-12-20', '2026-12-23'), it('c', '지난 일', '2026-12-10'), it('d', '전체 공지', D), it('m', '메모 하나', '2000-01-01')],
        crm_settings: Object.entries({ content_cal: { d: '모두' }, content_done: done }).map(([key, value]) => ({ key, value, updated_at: key })) } }); await p.waitForSelector('.ck-row'); await p.waitForTimeout(400); return p; };
      const n = (p) => p.locator('.ck-cheer').count(), ck = async (p, t) => { await p.locator('.ck-row, .mm-row', { hasText: t }).locator('.ck').click(); await p.waitForTimeout(900); };
      const p = await open();
      await ck(p, '오늘 하나'); assert.equal(await n(p), 0, '오늘 걸친 일이 남음'); await ck(p, '걸친 일'); assert.equal(await n(p), 1, '다 끝냄 (지난 일·모두에게는 안 따짐)');
      assert.match(await p.locator('.ck-cheer').innerText(), /오늘 할 일 끝!/); assert.equal(await p.locator('.ck-cheer').evaluate((e) => getComputedStyle(e).pointerEvents), 'none');
      await p.locator('.ck-cheer').waitFor({ state: 'detached', timeout: 4000 });
      await ck(p, '지난 일'); assert.equal(await n(p), 0, '오늘 일이 아닌 것'); await ck(p, '메모 하나'); assert.equal(await n(p), 0, '메모');
      await ck(p, '오늘 하나'); assert.equal(await n(p), 0, '완료 풀기'); await ck(p, '오늘 하나'); assert.equal(await n(p), 1, '다시 다 끝내면 또'); await p.locator('.ck-cheer').waitFor({ state: 'detached', timeout: 4000 });
      // 일정 창의 ✓ 완료 + 저장으로 끝내도 뜸
      await ck(p, '오늘 하나'); await p.locator('.ct-bar', { hasText: '오늘 하나' }).first().click(); await p.locator('.ct-pm .ct-ok').click(); await p.locator('.ct-pm .btn.primary').click(); await p.locator('.ck-cheer').waitFor({ timeout: 3000 });
      assert.deepEqual(p.errors, []); await p.context().close();
      const q = await open({ a: D, b: D }); assert.equal(await n(q), 0, '이미 다 끝난 채로 열면 안 뜸'); await q.locator('.cal-all').click(); await q.waitForTimeout(700); assert.equal(await n(q), 0); assert.deepEqual(q.errors, []); await q.context().close();
    },
  },
  {
    name: '캘린더 등록 예외: 동환은 지호 [체크리스트]에 등록 가능(버튼·두 번 클릭) · 지호 [캘린더]·다른 사람 캘린더는 안 됨 · 기림은 지호 체크리스트에 못 함',
    async run({ browser, base }) {
      const run = async (name, ok) => {
        const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS(name), content_items: [], crm_settings: ['content_cal', 'content_color', 'content_done'].map((key) => ({ key, value: {}, updated_at: key })) } });
        await p.waitForSelector('.ct-grid'); const go = async (l) => { await l.click(); await p.waitForTimeout(500); }, tab = (n) => go(p.locator('.ct-cals button', { hasText: n })), add = p.locator('.cal-side .btn.primary'), li = p.locator('.li-pm');
        const dbl = async () => { await p.locator('.ct-day[data-d="2026-12-16"]').dblclick({ position: { x: 40, y: 60 } }); await p.waitForTimeout(400); };
        await tab('지호'); await go(p.locator('.ct-two button').nth(1)); assert.ok(await add.isDisabled(), name + ' → 지호 캘린더'); await dbl(); assert.equal(await p.locator('.ct-pm').count(), 0);
        await go(p.locator('.ct-two button').nth(0)); assert.equal(await add.isDisabled(), !ok, name + ' → 지호 체크리스트'); await dbl(); assert.equal(await li.count(), ok ? 1 : 0);
        if (ok) {
          await li.locator('.li-in').first().fill('부탁한 일'); await go(li.locator('.btn.primary'));
          const w = (await writes(p, 'content_items')).pop().payload; assert.deepEqual([w.title, w.memo, w.starts_on, w.owner], ['부탁한 일', '[ ] 부탁한 일', '2026-12-16', 'u1']);
          const c = (await writes(p, 'crm_settings')).filter((x) => (x.filt?.key || x.payload?.key) === 'content_cal').pop().payload.value; assert.deepEqual(Object.values(c), ['지호1']);
          await go(add); assert.equal(await li.count(), 1, '버튼으로도 열림'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        }
        await tab('채원'); assert.ok(await add.isDisabled()); await go(p.locator('.cal-all')); assert.ok(await add.isDisabled(), '전체는 보기만');
        assert.deepEqual(p.errors, []); await p.context().close();
      };
      await Promise.all([run('김동환', true), run('유기림', false)]);
    },
  },
  {
    name: '캘린더 스터디 메모: 모두에게 + 제목 스터디 + 분홍만 기본 양식 · 하나라도 다르면 없음 · 새 일정은 저장 · 있던 일정은 안 적으면 저장 안 함 · 지난 일정·적은 메모는 그대로',
    async run({ browser, base }) {
      const N = '[채원]\n\n[동환]\n\n[기림]\n\n[지호]', ST = N + '\n\n' + '-'.repeat(87) + '\n\n' + N, P = '#C026D3', it = (id, title, d, memo = null) => ({ id, title, memo, owner: 'u9', status: '기획', starts_on: d, ends_on: d });
      const items0 = [it('a', '스터디', '2026-12-23'), it('b', '스터디', '2026-12-16'), it('c', '스터디', '2026-12-24', '준비물'), it('d', '스터디', '2026-12-25'), it('e', '스터디', '2026-12-26'), it('f', '스터디 준비', '2026-12-22')];
      const set = { content_cal: { a: '모두', b: '모두', c: '모두', e: '모두', f: '모두' }, content_color: { a: P, b: P, c: P, d: P, e: '#16A34A', f: P }, content_done: {} };
      const go = async (who) => { const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...who, content_items: items0.map((x) => ({ ...x })), crm_settings: Object.entries(set).map(([key, value]) => ({ key, value, updated_at: key })) } }); await p.waitForSelector('.ct-bar');
        const pm = p.locator('.ct-pm'), mm = pm.locator('textarea'); return { p, pm, mm, items: () => writes(p, 'content_items'), save: async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(600); }, close: async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); },
          open: async (d) => { await p.locator(`.ct-bar[title*="${d}"]`).first().click(); await mm.waitFor(); return mm.inputValue(); } }; };
      const staff = async () => { const { p, pm, mm, items, save, close, open } = await go(AS('유기림'));
        assert.equal(await open('2026-12-23'), ST); assert.ok(await mm.evaluate((e) => e.scrollHeight <= e.clientHeight + 1), '다 보임'); await pm.locator('.ct-ok').click(); await save(); assert.ok(!(await items()).some((w) => w.payload && w.payload.memo), '적지 않으면 양식은 저장 안 함');
        await open('2026-12-23'); await mm.fill(ST.replace('[기림]', '[기림] 발표')); await save(); assert.equal((await items()).pop().payload.memo, ST.replace('[기림]', '[기림] 발표'));
        for (const [d, v, why] of [['2026-12-16', '', '지난 기록'], ['2026-12-24', '준비물', '적은 메모'], ['2026-12-25', '', '모두에게 아님'], ['2026-12-26', '', '다른 색'], ['2026-12-22', '', '제목이 다름']]) { assert.equal(await open(d), v, why); await close(); }
        assert.deepEqual(p.errors, []); await p.context().close(); };
      const boss = async () => { const { p, pm, mm, items, save } = await go({ __rpc: { is_master: true }, admins: [{ user_id: 'u1', name: '대표' }] }); await p.locator('.ct-cals button', { hasText: '채원' }).click(); await p.waitForTimeout(500);
        await p.locator('.cal-side .btn.primary').click(); await mm.waitFor(); const tt = pm.locator('input').first(), all = pm.locator('.ct-all'), pink = pm.locator('.ct-col[title="분홍"]'); await tt.fill('스터디'); await all.click(); assert.equal(await mm.inputValue(), '', '아직 분홍 아님'); await pink.click(); assert.equal(await mm.inputValue(), ST);
        await all.click(); assert.equal(await mm.inputValue(), '', '모두에게를 끄면 지움'); await mm.fill('내 메모'); await all.click(); assert.equal(await mm.inputValue(), '내 메모', '적은 메모는 안 덮음'); await all.click(); await mm.fill(''); await all.click(); await save();
        const w = (await items()).pop(); assert.deepEqual([w.op, [].concat(w.payload)[0].title, [].concat(w.payload)[0].memo], ['insert', '스터디', ST]); assert.deepEqual(p.errors, []); await p.context().close(); };
      await Promise.all([staff(), boss()]);
    },
  },
  {
    name: '캘린더 체크리스트 접기: 접고 펼치기 · 새로고침·다른 캘린더에서도 그대로 · 모두에게 일정은 달력에만',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title) => ({ id, title, status: '기획', starts_on: D, ends_on: D });
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T10:00:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }], content_items: [it('a', '내 일정'), it('b', '모두 일정'), it('c', '공유 일정')], crm_settings: [['content_cal', { b: '모두', c: '동환' }], ['content_share', { c: ['기림'] }]].map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const go = async (n) => { await p.locator('.ct-cals button', { hasText: n }).click(); await p.waitForTimeout(500); }, list = p.locator('.ck-list'), f = p.locator('.ck-hd');
      await go('기림'); assert.equal(await p.locator('.ct-grid .ct-bar').count(), 3); assert.deepEqual((await p.$$eval('.ck-row .nm .nt', (b) => b.map((x) => x.innerText))).sort(), ['공유 일정', '내 일정']); assert.equal(await p.locator('.ck-card .cs-h .n').innerText(), '0/2');
      assert.equal(await f.getAttribute('aria-expanded'), 'true'); const h = (await p.locator('.ck-card').boundingBox()).height; await f.click(); assert.ok(!(await list.isVisible())); assert.equal(await f.getAttribute('aria-expanded'), 'false'); assert.ok((await p.locator('.ck-card').boundingBox()).height < h - 60, '카드가 줄어듦');
      await go('동환'); assert.ok(!(await list.isVisible())); await p.reload(); await p.waitForSelector('.ct-grid'); assert.ok(!(await list.isVisible()), '새로고침해도'); await f.click(); assert.ok(await list.isVisible());
      await go('채원'); assert.equal(await p.locator('.ck-row').count(), 0); assert.equal(await p.locator('.ct-grid .ct-bar').count(), 1);
      assert.equal((await writes(p)).length, 0); assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 체크리스트 날짜: 여러 날 일정은 날짜 제목이 시작일 ~ 마감일 · 줄에는 중복 없음 · 완료하면 줄에 표시 · 같은 날 시작한 하루짜리와 따로',
    async run({ browser, base }) {
      const it = (id, title, s, e = s) => ({ id, title, status: '기획', starts_on: s, ends_on: e });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-29T10:00:00+09:00', data: { content_items: [it('a', '긴 일정', '2026-12-21', '2026-12-31'), it('b', '하루', '2026-12-30'), it('d', '같은 날 하루', '2026-12-21'), it('c', '끝낸 긴 일정', '2026-11-30', '2026-12-02')], crm_settings: [{ key: 'content_done', value: { c: '2026-12-02' }, updated_at: 'x' }] } });
      await p.waitForSelector('.ct-grid'); await p.locator('.ct-cals button', { hasText: '기림' }).click(); await p.waitForTimeout(500);
      const sub = (t) => p.locator('.ck-row', { has: p.locator('.nm', { hasText: new RegExp('^' + t + '$') }) }).locator('.ck-t small');
      assert.equal(await sub('긴 일정').count(), 0, '제목과 중복 안 함'); assert.deepEqual(await p.$$eval('.ck-list > *', (b) => b.map((e) => (e.querySelector('.nt') || e).innerText)), ['12/21 (월) ~ 12/31 (목)', '긴 일정', '12/21 (월) · 지난 일정', '같은 날 하루', '12/30 (수)', '하루', '완료', '끝낸 긴 일정']); assert.equal(await sub('끝낸 긴 일정').innerText(), '11/30~12/2'); assert.equal(await sub('하루').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 시작 알림: 시작 시간에 한 번 · 10분 넘게 늦으면 안 뜸 · 마감 알림과 겹치면 시작 하나만 · 완료·남의 것은 안 뜸 · 여러 날은 날마다 · 뒤에 있어도 정각에',
    async run({ browser, base }) {
      const D = '2026-12-21', it = (id, title, s = D, e = s) => ({ id, title, status: '기획', starts_on: s, ends_on: e });
      const time = { a: { s: '11:00', e: '12:00' }, b: { s: '13:00', e: '' }, c: { s: '11:00', e: '' }, d: { s: '11:00', e: '' }, e: { s: '11:00', e: '20:00' }, f: { s: '14:00', e: '18:00' }, g: { s: '14:30', e: '09:00' } };
      const p = await adminPage(browser, base, { hash: '#content', now: D + 'T09:30:00+09:00', data: { __rpc: { is_master: false }, admins: [{ user_id: 'u1', name: '유기림' }],
        content_items: [it('a', '회의'), it('b', '촬영'), it('c', '끝냄'), it('d', '동환 것'), it('e', '어제부터', '2026-12-20', '2026-12-22'), it('f', '편집'), it('g', '출장', D, '2026-12-23')],
        crm_settings: Object.entries({ content_cal: { d: '동환' }, content_time: time, content_done: { c: D } }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); await p.waitForFunction(() => window.CRM_ALARM);
      await p.evaluate(() => { window.__n = []; window.Notification = class { constructor(title, o) { window.__n.push({ title, ...o }); } static permission = 'granted'; close() {} }; });
      const c = p.locator('.al-c'), at = async (t) => { await p.clock.setFixedTime(new Date(`${D}T${t}:00+09:00`)); await p.evaluate(() => window.CRM_ALARM.tick()); return (await p.evaluate(() => window.__n.splice(0).map((n) => [n.title, n.body])).then((r) => r)).filter((n) => !n[0].startsWith('체크리스트')); }; /* 끝 시간 지난 일은 체크리스트 카드로 따로 뜸 */
      assert.deepEqual(await at('10:59'), []);
      assert.deepEqual((await at('11:00')).slice(1), [['시작 · 회의', '오늘 11:00 ~ 12:00'], ['시작 · 어제부터', '오늘 11:00 ~ 20:00']], '이틀째에도'); assert.deepEqual(await c.locator('b').allTextContents(), ['시작 · 회의', '시작 · 어제부터'], '한 일정에 카드 하나');
      assert.deepEqual(await at('11:05'), [], '한 번만'); await c.first().locator('.al-x').click(); await c.first().locator('.al-x').click(); assert.deepEqual(await at('11:08'), [], '닫은 것은 다시 안 뜸');
      assert.deepEqual(await at('12:00'), [['마감 1시간 전 · 촬영', '오늘 13:00 마감']]); assert.deepEqual(await at('13:10'), [['시작 · 촬영', '오늘 13:00 시작']], '10분까지는 늦게라도'); assert.equal(await c.filter({ hasNotText: '체크리스트' }).count(), 1);
      assert.deepEqual(await at('14:11'), [], '10분 넘으면 안 뜸'); assert.deepEqual(await at('14:30'), [['시작 · 출장', '오늘 14:30 시작']]);
      assert.deepEqual((await at('19:00')).filter((n) => /어제부터/.test(n[0])), [['오늘 종료 1시간 전 · 어제부터', '오늘 20:00까지 · 12/22 마감']]);
      // 다음 날(마지막 날) · 매 분 정각 신호(Worker)로 뜸
      await p.addInitScript(() => { window.Worker = class { constructor() { window.__w = this; } }; }); await p.clock.setFixedTime(new Date('2026-12-22T10:59:00+09:00')); await p.reload(); await p.waitForFunction(() => window.__w?.onmessage); await p.waitForTimeout(500);
      assert.ok(!/어제부터/.test((await c.allInnerTexts()).join())); await p.clock.setFixedTime(new Date('2026-12-22T11:00:00+09:00')); await p.evaluate(() => window.__w.onmessage()); await c.filter({ hasText: '시작 · 어제부터' }).waitFor({ timeout: 3000 });
      await p.clock.setFixedTime(new Date('2026-12-22T19:00:00+09:00')); await p.evaluate(() => window.__w.onmessage()); await c.filter({ hasText: '마감 1시간 전 · 어제부터' }).waitFor({ timeout: 3000 });
      assert.equal((await writes(p)).length, 0); assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 반복 끄기: [없음]으로 바꿔 저장 → 이후 반복만 지움(이 일정·지난·완료는 그대로) · 규칙도 지움 · 취소하면 그대로',
    async run({ browser, base }) {
      const it = (id, d) => ({ id, title: '주간 회의', status: '기획', starts_on: d, ends_on: d, owner: 'u1' }), ids = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'), content_items: [it('r1', '2026-12-08'), it('r2', '2026-12-15'), it('r3', '2026-12-22'), it('r4', '2026-12-29'), it('r5', '2027-01-05'), it('r6', '2027-01-12')],
        crm_settings: Object.entries({ content_repeat: { r1: ids, z: ['a', 'b'] }, content_repeat_open: { r1: { kind: '매주', set: [2], until: '2027-09-30', span: 0, row: { title: '주간 회의' } } }, content_done: { r5: '2026-12-20' } }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const pm = p.locator('.ct-pm').first(), chip = (t) => pm.locator('.ct-rep-on .chip', { hasText: t }), set = async (k) => (await writes(p, 'crm_settings')).filter((w) => (w.filt?.key || w.payload?.key) === k).pop()?.payload.value;
      await p.locator('.ct-bar').nth(2).click(); await chip('반복 중').waitFor(); assert.ok(await chip('반복 중').evaluate((b) => b.classList.contains('on')));
      await chip('없음').click(); assert.doesNotMatch(await pm.innerText(), /지워집니다/); await pm.locator('.btn.primary').click(); await p.locator('.ct-stop').waitFor(); assert.match(await p.locator('.ct-stop').innerText(), /2개 삭제/);
      await p.locator('.pm-layer').last().locator('.btn.ghost', { hasText: '취소' }).click(); await p.waitForTimeout(400); assert.equal((await writes(p)).length, 0, '취소하면 아무것도 안 바뀜');
      await pm.locator('.btn.primary').click(); await p.locator('.ct-stop').click(); await p.waitForTimeout(900);
      assert.deepEqual((await writes(p, 'content_items')).filter((w) => w.op === 'delete').map((w) => w.filt.id), [['r4', 'r6']]);
      assert.deepEqual(await set('content_repeat_open'), {}); assert.deepEqual(await set('content_repeat'), { r1: ['r1', 'r2', 'r5'], z: ['a', 'b'] }); assert.equal(await p.locator('.ct-pm').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 링크: 저장된 링크는 바로가기 · 제목이 있으면 제목만 · 추가할 때마다 새 입력칸 · 고치기·지우기 · 안전한 주소만 링크 · 안 바꾸면 그대로 저장',
    async run({ browser, base }) {
      const D = '2026-12-10', it = (id, title, link) => ({ id, title, link, status: '기획', starts_on: D, ends_on: D, owner: 'u1' });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'), content_items: [it('a', '하나', 'https://drive.google.com/x'), it('c', '여럿', 'https://drive.google.com/x\nwww.muyi.co.kr\nhttps://b.com/2\nhttps://c.com/3'), it('t', '제목', `촬영 기획안\t${base}/robots.txt\nhttps://b.com/2`), it('b', '글자', 'javascript:alert(1)')] } });
      await p.waitForSelector('.ct-grid'); const pm = p.locator('.ct-pm'), inp = pm.locator('.ct-lk-in input').last(), tt = pm.locator('.ct-lk-t'), open = async (t) => { await p.locator('.ct-bar', { hasText: t }).click(); await inp.waitFor(); }, save = async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(800); return (await writes(p, 'content_items')).pop().payload.link; };
      await open('하나'); const a = pm.locator('.ct-lk a'); assert.deepEqual([await a.getAttribute('href'), await a.getAttribute('target'), await a.getAttribute('rel')], ['https://drive.google.com/x', '_blank', 'noopener noreferrer']);
      await inp.fill('www.muyi.co.kr'); await inp.press('Enter'); assert.equal(await a.count(), 2); assert.equal(await a.nth(1).getAttribute('href'), 'https://www.muyi.co.kr/'); assert.equal(await inp.inputValue(), '');
      await inp.fill('https://b.com/2'); await pm.locator('.ct-lk-in button').click(); await inp.fill('https://c.com/3'); assert.equal(await save(), 'https://drive.google.com/x\nwww.muyi.co.kr\nhttps://b.com/2\nhttps://c.com/3', '적다 만 것도 같이 저장');
      await open('여럿'); assert.equal(await a.count(), 4); await pm.locator('.ct-lk').nth(1).locator('button', { hasText: '✕' }).click(); await pm.locator('.ct-lk').first().locator('button').first().click(); assert.equal(await inp.inputValue(), 'https://drive.google.com/x'); await inp.fill('https://a.com/1'); await inp.press('Enter'); assert.equal(await save(), 'https://a.com/1\nhttps://b.com/2\nhttps://c.com/3', '고친 링크는 제자리');
      // 제목: 제목만 보이고 누르면 주소로 · 고치기 · 제목만 바꿔도 저장
      await open('제목'); assert.deepEqual(await a.allInnerTexts(), ['촬영 기획안', 'b.com/2']); assert.equal(await a.first().getAttribute('href'), base + '/robots.txt'); const [pop] = await Promise.all([p.context().waitForEvent('page'), a.first().click()]); assert.equal(pop.url(), base + '/robots.txt'); await pop.close();
      await tt.fill('드라이브'); await tt.press('Enter'); assert.equal(await a.count(), 2, '주소 없이 제목만으론 추가 안 됨'); await inp.fill('https://d.com/4'); await inp.press('Enter'); assert.deepEqual(await a.allInnerTexts(), ['촬영 기획안', 'b.com/2', '드라이브']); assert.deepEqual([await tt.inputValue(), await inp.inputValue()], ['', '']);
      await pm.locator('.ct-lk').first().locator('button').first().click(); assert.deepEqual([await tt.inputValue(), await inp.inputValue()], ['촬영 기획안', base + '/robots.txt']); await tt.fill('최종 기획안'); assert.equal(await save(), `최종 기획안\t${base}/robots.txt\nhttps://b.com/2\n드라이브\thttps://d.com/4`);
      await open('글자'); assert.equal(await a.count(), 0, '주소가 아니면 글로만'); assert.equal(await pm.locator('.ct-lk').innerText().then((t) => t.includes('javascript')), true); assert.equal(await save(), 'javascript:alert(1)');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '공유받은 일정 표시: 색을 고르기 전엔 흰 바탕·파란 테두리(설명 글 없음) · 고르면 그 색 · 복사해도 흰색이 안 남음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'), content_items: [{ id: 'a', title: '촬영', status: '기획', starts_on: '2026-12-10', ends_on: '2026-12-10', owner: 'u2' }], crm_settings: Object.entries({ content_cal: { a: '동환' }, content_share: { a: ['기림'] }, content_color: {} }).map(([key, value]) => ({ key, value, updated_at: key })) } });
      await p.waitForSelector('.ct-grid'); const bar = p.locator('.ct-bar', { hasText: '촬영' }).first(), css = () => bar.evaluate((b) => { const c = getComputedStyle(b); return [c.backgroundColor, c.boxShadow]; });
      const [bg, sh] = await css(); assert.equal(bg, 'rgb(255, 255, 255)'); assert.match(sh, /37, 99, 235/);
      await bar.click(); await p.locator('.ct-pm .ct-col').first().waitFor(); assert.doesNotMatch(await p.locator('.ct-pm').innerText(), /골라 주세요/); assert.equal(await p.locator('.ct-pm .ct-col.on').count(), 0, '아직 고른 색 없음'); await p.locator('.ct-copy').click(); await p.waitForTimeout(400); await p.locator('.ct-pm .btn.primary').click(); await p.waitForTimeout(800);
      const col = async () => (await writes(p, 'crm_settings')).filter((w) => (w.filt?.key || w.payload?.key) === 'content_color').pop()?.payload.value; assert.ok(!Object.values((await col()) || {}).includes('#FFFFFF'));
      await p.locator('.ct-bar[data-sh]').click(); await p.locator('.ct-pm .ct-col').first().click(); await p.locator('.ct-pm .btn.primary').click(); await p.waitForTimeout(800); assert.equal((await col())['a@기림'], '#E11D48'); assert.equal(await p.locator('.ct-bar[data-sh]').count(), 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '체험단 화면: 오늘 업무 날짜 줄은 재계약·홀딩 아래 가운데 · 단계 달력 접기 버튼은 아이콘만',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림') } });
      await p.waitForSelector('.td-bar'); const box = (s) => p.locator(s).first().boundingBox(), [hb, bar, wrap, b] = await Promise.all(['.hb-wrap', '.td-bar', '.td-wrap', '.td-bar b'].map(box));
      assert.ok(bar.y >= hb.y + hb.height && wrap.y >= bar.y + bar.height); assert.ok(Math.abs(b.x + b.width / 2 - bar.x - bar.width / 2) < 2, '가운데'); assert.equal(await p.locator('.cal-tools .icon-btn').count(), 0);
      await p.locator('.td-bar .icon-btn').last().click(); await p.waitForTimeout(600); assert.match(await p.locator('.td-bar b').innerText(), /12\/22/); await p.locator('.td-bar .btn', { hasText: '오늘' }).click(); await p.waitForTimeout(600); assert.match(await p.locator('.td-bar b').innerText(), /오늘/);
      await p.locator('.cg-seg button', { hasText: '모집' }).first().click(); const f = p.locator('.cal-fold'); await f.waitFor(); assert.equal(await f.innerText(), '⤢'); assert.equal(await f.getAttribute('aria-label'), '전체 보기'); await f.click(); assert.equal(await f.innerText(), '⤡'); assert.ok(await p.locator('.cal-grid.expand').count());
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 시간: 기본 없음(저장 안 함) · 넣으면 막대에 시작 시간 · 이른 순 · 끝은 비워도 됨 · 없음으로 되돌리기 · 공유·복사·반복에도 같이',
    async run({ browser, base }) {
      const it = (id, title) => ({ id, title, status: '기획', starts_on: '2026-12-10', ends_on: '2026-12-10' });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'), 
        content_items: [it('k1', '저녁'), it('k2', '아침'), it('k3', '종일')],
        crm_settings: [['content_time', { k1: { s: '18:00', e: '19:30' }, k2: { s: '09:00', e: '' } }], ['content_share', { k1: ['동환'] }]].map(([key, value]) => ({ key, value, updated_at: key })),
      } });
      await p.waitForSelector('.ct-grid');
      const pm = p.locator('.ct-pm').first(), tm = pm.locator('.ct-tm input'), chip = (t) => pm.locator('.ct-tm .chip', { hasText: t }), bars = () => p.$$eval('.ct-grid .ct-bar .tt', (b) => b.map((x) => x.innerText));
      const time = async () => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === 'content_time').pop()?.payload.value;
      const open = async (t) => { await p.locator('.ct-bar', { hasText: t }).first().click(); await p.waitForTimeout(400); }, save = async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(800); };
      assert.deepEqual(await bars(), ['종일', '9시 아침', '18시 저녁']);
      await open('종일'); assert.equal(await tm.count(), 0); await save(); assert.equal(await time(), undefined, '시간 없으면 저장 안 함');
      await open('종일'); await chip('시간 설정').click(); await tm.nth(0).fill('14:00'); await tm.nth(1).fill('13:00'); await save(); assert.match(await pm.locator('.err').innerText(), /늦어야/);
      await tm.nth(1).fill('15:30'); await save(); assert.deepEqual((await time()).k3, { s: '14:00', e: '15:30' }); assert.deepEqual(await bars(), ['9시 아침', '14시 종일', '18시 저녁']);
      await open('아침'); await chip('없음').click(); await save(); assert.ok(!('k2' in (await time())));
      // 공유받은 캘린더에서 바꾸면 같이 바뀜 · 복사 · 반복
      await p.locator('.ct-cals button', { hasText: '동환' }).click(); await p.waitForTimeout(700); assert.deepEqual(await bars(), ['18시 저녁']);
      await open('저녁'); assert.equal(await tm.nth(1).inputValue(), '19:30'); await tm.nth(0).fill('17:00'); await save();
      await p.locator('.ct-cals button', { hasText: '기림' }).click(); await p.waitForTimeout(700); assert.ok((await bars()).includes('17시 저녁'));
      await open('저녁'); await pm.locator('.ct-copy').click(); await p.waitForTimeout(400); assert.equal(await tm.nth(0).inputValue(), '17:00');
      await pm.locator('.ct-rep .chip', { hasText: '매주' }).click(); await save();
      const n = (await writes(p, 'content_items')).filter((x) => x.op === 'insert').pop().payload.length, v = await time(); assert.ok(n > 3); assert.equal(Object.entries(v).filter(([k, t]) => /^new/.test(k) && t.s === '17:00' && t.e === '19:30').length, n);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 체크리스트·타임라인·메모: 날짜→시간 순 · 메모는 따로 된 박스에 바로 적기·고치기·체크·삭제 · 날짜 정하면 일정으로 · 이후 반복 삭제에 안 휩쓸림',
    async run({ browser, base }) {
      const it = (id, title, d, status = '촬영', e = d) => ({ id, title, status, starts_on: d, ends_on: e }), ND = '2000-01-01';
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: {
        content_items: [it('k1', '저녁', '2026-12-22'), it('k2', '아침', '2026-12-22'), it('k3', '긴 일', '2026-12-10', '편집', '2026-12-12'), it('n1', '언젠가', ND), it('n2', '지난달에 끝냄', ND)],
        crm_settings: [['content_time', { k1: { s: '18:00', e: '' }, k2: { s: '09:00', e: '10:00' } }], ['content_done', { n2: '2026-11-03' }], ['content_repeat', { n1: ['n1', 'k1', 'k2'] }]].map(([key, value]) => ({ key, value, updated_at: key })),
      } });
      await p.waitForSelector('.ct-grid');
      const names = () => p.$$eval('.ck-row .nm .nt', (b) => b.map((x) => x.innerText)), heads = (s) => p.$$eval(s, (b) => b.map((x) => x.innerText)), pm = p.locator('.ct-pm').first(), items = () => writes(p, 'content_items');
      assert.deepEqual(await names(), ['긴 일', '아침', '저녁']); assert.equal((await heads('.ck-d')).length, 2); assert.deepEqual(await heads('.mm-t'), ['언젠가']); assert.match((await heads('.cg-seg button'))[0], /3$/, '메모는 집계에 안 셈');
      assert.ok(!(await p.locator('.ct-grid').innerText()).includes('언젠가'));
      // 색 탭 = 타임라인
      const tab = async (i) => { await p.locator('.cg-seg button').nth(i).click(); await p.waitForTimeout(700); };
      await tab(0); assert.equal(await p.locator('.ct-grid').count(), 0); assert.deepEqual(await heads('.tl-c b'), ['긴 일', '아침', '저녁']); assert.match((await heads('.tl-c small'))[1], /09:00~10:00/); assert.equal((await names()).length, 3, '체크리스트는 전부');
      await tab(0); assert.equal(await p.locator('.ct-grid').count(), 1); // 같은 색을 다시 누르면 달력
      // 메모: 창 없이 바로 적기 (여러 줄 = 여러 개) · 고치기 · 체크
      const inp = p.locator('.mm-new textarea');
      assert.ok(!(await inp.isVisible())); await p.locator('.mm-card .cs-h').dblclick(); await inp.press('Escape'); assert.ok(!(await inp.isVisible()), 'Esc = 닫힘'); await p.locator('.mm-list').dblclick({ position: { x: 200, y: 58 } }); assert.ok(await inp.evaluate((e) => e === document.activeElement)); assert.equal(await pm.count(), 0);
      await inp.fill('아이디어'); await inp.press('Enter'); await p.waitForTimeout(800);
      let w = (await items()).pop(); assert.equal(w.op, 'insert'); assert.deepEqual(w.payload.map((r) => [r.title, r.starts_on, r.ends_on]), [['아이디어', ND, ND]]);
      assert.equal(await inp.inputValue(), ''); assert.ok(await inp.evaluate((e) => e === document.activeElement), '이어서 바로 적기');
      // 이모지(윈도우+.): 창 밖으로 초점이 가도 입력칸이 안 닫힘 · 그대로 저장
      await p.evaluate(() => { document.hasFocus = () => false; }); await inp.evaluate((e) => e.dispatchEvent(new FocusEvent('blur'))); assert.ok(await inp.isVisible()); await p.evaluate(() => { delete document.hasFocus; });
      await inp.focus(); await p.keyboard.insertText('🚨 급한 일'); await inp.press('Enter'); await p.waitForTimeout(800); assert.equal((await items()).pop().payload[0].title, '🚨 급한 일');
      await inp.fill('하나\n\n둘'); await inp.press('Enter'); await p.waitForTimeout(800); assert.deepEqual((await items()).pop().payload.map((r) => r.title), ['하나', '둘']);
      await inp.fill('적는 중'); await p.locator('.ck-row .ck').first().click(); await p.waitForTimeout(800); assert.equal(await inp.inputValue(), '적는 중', '다시 그려도 남음'); await inp.fill(''); await p.locator('.cal-card .ct-dows').click(); assert.ok(!(await inp.isVisible()), '비우고 벗어나면 닫힘');
      await p.locator('.mm-t', { hasText: '언젠가' }).click(); const ed = p.locator('.mm-row textarea'); await ed.fill('언젠가 꼭'); await ed.press('Enter'); await p.waitForTimeout(500);
      w = (await items()).pop(); assert.deepEqual([w.op, w.payload, w.filt.id], ['update', { title: '언젠가 꼭' }, 'n1']);
      // 아이콘: 앞에 붙고 · 바뀌고 · 같은 것을 누르면 빠짐 · 고칠 때도
      await p.locator('.mm-card .cs-h').dblclick(); const pick = async (w, n) => { if (!(await w.locator('.mm-es').first().isVisible())) await w.locator('.mm-eb').first().click(); await w.locator(`.mm-e[title="${n}"]`).first().click(); }, nw = p.locator('.mm-new'); assert.equal(await nw.locator('.mm-e').count(), 22); assert.ok(!(await nw.locator('.mm-es').isVisible()), '☺ 누르기 전엔 아이콘 목록이 안 보임'); await nw.locator('.mm-eb').click();
      const rows = await nw.locator('.mm-e').evaluateAll((b) => Object.values(b.reduce((m, x) => { const y = Math.round(x.getBoundingClientRect().top); m[y] = (m[y] || 0) + 1; return m; }, {}))); assert.deepEqual(rows, [11, 11], '두 줄에 딱 맞게'); assert.equal(await nw.locator('.mm-e').nth(10).getAttribute('title'), '하양 하트', '하얀 하트는 윗줄 끝');
      await inp.fill('세무서 가기'); await pick(nw, '관공서'); assert.equal(await inp.inputValue(), '🏛️ 세무서 가기'); await pick(nw, '파랑 하트'); assert.equal(await inp.inputValue(), '💙 세무서 가기'); await pick(nw, '파랑 하트'); assert.equal(await inp.inputValue(), '세무서 가기');
      await pick(nw, '전화'); assert.ok(await inp.evaluate((e) => e === document.activeElement)); await inp.press('Enter'); await p.waitForTimeout(800); assert.equal((await items()).pop().payload[0].title, '📞 세무서 가기'); await inp.press('Escape');
      await p.locator('.mm-t', { hasText: '언젠가' }).click(); await pick(p.locator('.mm-row'), '급한 일'); await ed.press('Enter'); await p.waitForTimeout(500); assert.match((await items()).pop().payload.title, /^🚨 언젠가/, '저장은 예전처럼 맨 앞'); { const r = p.locator('.mm-row', { hasText: '언젠가' }), ic = r.locator('.mm-ic'); assert.ok(!(await r.locator('.mm-t').innerText()).includes('🚨'), '글 앞에는 안 보임'); assert.equal(await ic.innerText(), '🚨'); const [a, b, c] = await Promise.all([r, ic, r.locator('.mm-bs')].map((l) => l.boundingBox())); assert.ok(b.x >= c.x + c.width - 1 && a.x + a.width - b.x - b.width < 20, '줄 오른쪽 끝'); }
      await p.locator('.ct-cals button.on').click(); await p.waitForTimeout(700); assert.equal(await p.locator('.mm-row', { hasText: '언젠가' }).locator('.mm-ic').getAttribute('title'), '급한 일', '커서를 대면 설명');
      const go = () => p.locator('.mm-row', { hasText: '언젠가' }).locator('.mm-go').click();
      // 날짜 없음 → 날짜 설정
      await go(); await p.waitForTimeout(500); assert.equal(await pm.locator('input[type=date]:visible, input[type=time]:visible, .ct-rep:visible').count(), 0); await pm.locator('.ct-nd .chip', { hasText: '날짜 설정' }).click();
      assert.equal(await pm.locator('input[type=date]').first().inputValue(), '2026-12-21'); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      w = (await items()).pop(); assert.equal(w.op, 'update'); assert.equal(w.payload.starts_on, '2026-12-21');
      // 날짜 있는 일정 → 없음: 시간도 지움
      await p.locator('.ck-t', { hasText: '아침' }).click(); await p.waitForTimeout(500); await pm.locator('.ct-nd .chip', { hasText: '없음' }).click(); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      assert.equal((await items()).pop().payload.starts_on, ND); assert.ok(!('k2' in (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === 'content_time').pop().payload.value));
      // 반복 묶음에 있던 날짜 없는 일정 삭제 = 그 일정만
      p.on('dialog', (d) => d.accept().catch(() => {}));
      if (!(await p.locator('.mm-row', { hasText: '언젠가' }).count())) throw new Error('메모 줄이 없음: ' + (await heads('.mm-t')).join());
      await go(); await p.waitForTimeout(500); await pm.locator('.btn.ghost', { hasText: '삭제' }).click(); await p.waitForTimeout(800);
      w = (await items()).pop(); assert.equal(w.op, 'delete'); assert.deepEqual(w.filt.id, ['n1']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 반복 일정 수정: 이 일정만 / 이후 반복 모두 물어봄 · 바뀐 칸만 · 지난 것·완료한 것은 그대로 · 종료일 없는 규칙도 · 완료만 바꾸면 안 물음 · 끌어 옮기기',
    async run({ browser, base }) {
      const it = (id, d, x = {}) => ({ id, title: '주간 회의', status: '기획', memo: id, starts_on: d, ends_on: d, ...x }), ids = ['k0', 'k1', 'k2', 'k3', 'k4'];
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', viewport: { width: 1360, height: 1300 }, data: {
        content_items: [it('k0', '2026-12-08'), it('k1', '2026-12-15'), it('k2', '2026-12-22'), it('k3', '2026-12-29'), it('k4', '2027-01-05'), it('z', '2026-12-23', { title: '따로' })],
        crm_settings: [['content_repeat', { k0: ids }], ['content_done', { k4: '2026-12-20' }], ['content_time', {}], ['content_color', {}], ['content_repeat_open', { k0: { kind: '매주', set: [2], until: '2027-12-31', span: 0, color: null, who: null, cal: '기림', share: null, none: false, time: null, row: { title: '주간 회의', memo: null } } }]].map(([key, value]) => ({ key, value, updated_at: key })),
      } });
      await p.waitForSelector('.ct-grid');
      const pm = p.locator('.ct-pm').first(), ask = p.locator('.ct-every'), items = async () => (await writes(p, 'content_items')).filter((x) => x.op === 'update'), set = async (k) => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === k).pop()?.payload.value;
      const open = async (n) => { await p.locator('.ck-row', { hasText: '주간 회의' }).nth(n).locator('.ck-t').click(); await p.waitForTimeout(500); }, save = async () => { await pm.locator('.btn.primary').click(); await p.waitForTimeout(700); };
      // 완료만 바꾸면 안 물음 (체크했다가 다시 해제)
      await open(2); await pm.locator('.ct-ok').click(); await save(); assert.equal(await ask.count(), 0); assert.equal((await items()).length, 1); await p.locator('.ck-row').last().locator('.ck').click(); await p.waitForTimeout(700);
      // 물음 창을 닫으면 저장 안 함 → 이 일정만
      await open(1); await pm.locator('input.fi').first().fill('팀 회의'); await save(); assert.match(await ask.innerText(), /3개/, 'k1 + 오늘 이후 k2·k3 (완료한 k4 제외)');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400); assert.equal((await items()).length, 1); assert.equal(await pm.count(), 1);
      await save(); await p.locator('.ct-one').click(); await p.waitForTimeout(800); let w = await items(); assert.equal(w.length, 2); assert.equal(w[1].filt.id, 'k1'); assert.equal(await set('content_repeat_open'), undefined);
      // 이후 모두: 제목·날짜(+1일)·시간
      await p.locator('.ck-row', { hasText: '회의' }).first().locator('.ck-t').click(); await p.waitForTimeout(500);
      await pm.locator('input.fi').first().fill('월간 회의'); await pm.locator('input[type=date]').first().fill('2026-12-09'); await pm.locator('input[type=date]').nth(1).fill('2026-12-09'); await pm.locator('.ct-tm .chip', { hasText: '시간 설정' }).click();
      await save(); await ask.click(); await p.waitForTimeout(1000);
      w = (await items()).slice(2); assert.deepEqual(w.map((x) => x.filt.id).sort(), ['k0', 'k2', 'k3']);
      assert.deepEqual(w.find((x) => x.filt.id === 'k3').payload, { title: '월간 회의', starts_on: '2026-12-30', ends_on: '2026-12-30' }, '메모는 안 바뀌었으니 안 건드림');
      assert.deepEqual(Object.keys(await set('content_time')).sort(), ['k0', 'k2', 'k3']);
      const r = (await set('content_repeat_open')).k0; assert.deepEqual([r.set, r.until, r.row.title, r.time.s], [[3], '2028-01-01', '월간 회의', '10:00']);
      // 끌어 옮기기도 물음 · 반복 아닌 일정은 안 물음
      const n = (await items()).length, drag = async (t, d) => { const a = await p.locator(`.ct-bar[title*="${t}"]`).first().boundingBox(), b = await p.locator(`.ct-day[data-d="${d}"]`).boundingBox(); await p.mouse.move(a.x + 20, a.y + 8); await p.mouse.down(); await p.mouse.move(b.x + 30, b.y + b.height - 12, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(700); };
      await drag('따로', '2026-12-24'); assert.equal(await ask.count(), 0); assert.equal((await items()).length, n + 1);
      await drag('2026-12-22', '2026-12-25'); assert.equal(await ask.count(), 1); await ask.click(); await p.waitForTimeout(900);
      assert.deepEqual((await items()).slice(n + 1).map((x) => [x.filt.id, x.payload.starts_on]).sort(), [['k2', '2026-12-25'], ['k3', '2027-01-01']]);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '캘린더 색 탭: 글씨 없이 이 달에 쓴 색만 · 누르면 그 색 타임라인 · 다시 누르면 달력 · 진행 상태는 어디에도 없음 · 저장된 상태값은 그대로',
    async run({ browser, base }) {
      const it = (id, title, status, d) => ({ id, title, status, starts_on: d, ends_on: d });
      const p = await adminPage(browser, base, { hash: '#content', now: '2026-12-21T10:00:00+09:00', data: { ...AS('유기림'),
        content_items: [it('k1', '영상 하나', '편집', '2026-12-10'), it('k2', '지호 일', '기획', '2026-12-11'), it('k3', '공지', '기획', '2026-12-14'), it('k4', '파란 일', '보류', '2026-12-15')],
        crm_settings: [['content_cal', { k2: '지호', k3: '모두' }], ['content_color', { k1: '#E11D48', k4: '#2563EB', k3: '#2563EB' }], ['content_done', {}]].map(([key, value]) => ({ key, value, updated_at: key })),
      } });
      await p.waitForSelector('.ct-grid');
      const seg = () => p.$$eval('.cg-seg button', (b) => b.map((x) => (x.dataset.c || '') + x.innerText.replace(/\s+/g, ''))), pm = p.locator('.ct-pm'), WORDS = /기획|촬영|편집|업로드|보류|진행 상태/;
      const go = async (k) => { await p.locator('.ct-cals button', { hasText: k }).click(); await p.waitForTimeout(700); }, dot = async (c) => { await p.locator(`.cg-seg button[data-c="${c}"]`).click(); await p.waitForTimeout(700); };
      assert.deepEqual(await seg(), ['#E11D48공식일정1', '#2563EBMUYI2']); assert.equal(await p.locator('.cg-seg button[data-c="#2563EB"]').getAttribute('aria-label'), 'MUYI');
      await dot('#2563EB'); assert.deepEqual(await p.$$eval('.tl-c b', (b) => b.map((x) => x.innerText)), ['공지', '파란 일']);
      await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400); assert.equal(await pm.locator('.ct-col.on').getAttribute('title'), '파랑', '색 탭에서 등록 = 그 색'); await p.locator('.pm-layer .pm-h .icon-btn').click(); await p.waitForTimeout(400);
      await dot('#2563EB'); assert.equal(await p.locator('.ct-grid').count(), 1);
      await dot('#E11D48');
      for (const k of ['채원', '동환', '지호', '기림']) {
        await go(k); assert.equal(await p.locator('.ct-grid').count(), 1, k); assert.doesNotMatch(await p.locator('#contentBody').innerText(), WORDS, k);
        if (k !== '기림') { assert.ok(await p.locator('.cal-side .btn.primary').isDisabled(), k); continue; } await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400); assert.doesNotMatch(await pm.innerText(), WORDS, k); await p.locator('.pm-layer .pm-h .icon-btn').click(); await p.waitForTimeout(400);
      }
      await p.locator('.ct-bar', { hasText: '영상 하나' }).first().click(); await p.waitForTimeout(400); assert.doesNotMatch(await pm.innerText(), WORDS);
      await pm.locator('.ct-ok').click(); await pm.locator('.btn.primary').click(); await p.waitForTimeout(700);
      assert.equal((await writes(p, 'content_items')).pop().payload.status, '편집', '저장된 상태값은 그대로'); assert.equal((await writes(p, 'crm_settings')).filter((x) => /nostatus/.test(x.payload?.key || x.filt?.key)).length, 0);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 탭: 채널 대신 색 고르기 · 색 탭 · 나만 보기는 만든 사람 화면에만 · 예전 채널 값은 그대로',
    async run({ browser, base }) {
      const it = (id, title, status, x = {}) => ({ id, title, channel: null, status, starts_on: '2026-12-10', ends_on: '2026-12-10', ...x });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-21T10:00:00+09:00', data: { __rpc: { is_master: false },
        content_items: [it('k1', '예전 유튜브', '편집', { channel: '유튜브', owner: 'zz' }), it('k2', '내 비밀', '기획', { starts_on: '2026-12-15', ends_on: '2026-12-15' }), it('k3', '남의 비밀', '기획'), it('k4', '끝난 것', '편집'), it('k5', '파란 것', '촬영')],
        admins: [{ user_id: 'u1', name: '유기림' }, { user_id: 'zz', name: '동료' }],
        crm_settings: [{ key: 'content_private', value: { k2: 'u1', k3: 'zz' }, updated_at: 'a' }, { key: 'content_color', value: { k5: '#2563EB' }, updated_at: 'b' }, { key: 'content_done', value: { k4: '2026-12-10' } }],
      } });
      await p.waitForTimeout(800); await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1000);
      const bars = () => p.$$eval('.ct-grid .ct-bar', (bs) => Object.fromEntries(bs.map((b) => [b.querySelector('.tt').innerText, b.style.getPropertyValue('--c')])));
      assert.deepEqual(await bars(), { '예전 유튜브': '#E11D48', '끝난 것': '#71717A', '파란 것': '#2563EB', '내 비밀': '#71717A' });
      assert.ok(!(await p.locator('#contentBody').innerText()).includes('남의 비밀'));
      assert.match(await p.locator('.ct-bar', { hasText: '내 비밀' }).first().innerText(), /🔒/);
      const seg = await p.$$eval('.cg-seg button', (bs) => bs.map((b) => (b.dataset.c || '') + b.innerText.replace(/\s+/g, '')));
      assert.deepEqual(seg, ['#E11D48공식일정1', '#2563EBMUYI1', '#71717A2'], '남의 비밀은 안 셈');
      const tab = async (c) => { await p.locator(`.cg-seg button[data-c="${c}"]`).click(); await p.waitForTimeout(700); };
      await tab('#E11D48'); assert.deepEqual(await p.$$eval('.tl-c b', (x) => x.map((e) => e.innerText)), ['예전 유튜브']);
      // 다른 사람 담당 일정은 숨기지 못함 · 채널 칸 없음 · 색 바꾸면 색만 저장하고 채널은 그대로
      await p.locator('.tl-c').first().click(); await p.waitForTimeout(400);
      const pm = p.locator('.ct-pm');
      assert.ok(await pm.locator('.ct-priv').isDisabled()); assert.ok(!/채널/.test(await pm.innerText()));
      await pm.locator('.ct-col[title="초록"]').click(); await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      const set = async (id) => (await writes(p, 'crm_settings')).filter((x) => x.filt?.key === id || x.payload?.key === id);
      assert.deepEqual((await set('content_color')).pop().payload.value, { k5: '#2563EB', k1: '#16A34A' });
      assert.equal((await writes(p, 'content_items')).pop().payload.channel, '유튜브'); assert.equal((await set('content_private')).length, 0);
      // 새 일정: 색 + 나만 보기 저장
      await p.locator('.cal-side .btn.primary').click(); await p.waitForTimeout(400);
      await pm.locator('input').first().fill('개인 촬영'); await pm.locator('.ct-col[title="보라"]').click(); await pm.locator('.ct-priv').click();
      assert.equal(await pm.locator('.ct-priv.on').count(), 1); assert.doesNotMatch(await pm.innerText(), /보이지 않습니다/, '공개 범위 설명 없음');
      await pm.locator('.btn.primary').click(); await p.waitForTimeout(800);
      const ins = (await writes(p, 'content_items')).filter((x) => x.op === 'insert'); assert.equal(ins.length, 1);
      assert.equal(ins[0].payload.status, '기획'); assert.equal(ins[0].payload.channel, null); assert.equal(ins[0].payload.owner, 'u1');
      const pv = (await set('content_private')).pop().payload.value, nid = Object.keys(pv).find((k) => /^new/.test(k));
      assert.deepEqual(pv, { k2: 'u1', k3: 'zz', [nid]: 'u1' }); assert.equal((await set('content_color')).pop().payload.value[nid], '#7C3AED');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 탭: 막대 색 = 채널 색 (유튜브 빨강 · 인스타 보라 · 채널 없음 회색) · 일정이 많아도 숨기지 않고 모두 펼침',
    async run({ browser, base }) {
      const it = (id, title, channel) => ({ id, title, channel, status: '기획', starts_on: ym + '10', ends_on: ym + '10' });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        content_items: [it('k1', '유튜브 영상', '유튜브'), it('k2', '인스타 피드', '인스타'), it('k3', '채널 없음', null), it('k4', '블로그 글', '블로그'), it('k5', '릴스', '숏폼·릴스'), it('k6', '여섯', null), it('k7', '일곱', null), it('k8', '여덟', null)],
      } });
      await p.waitForTimeout(800);
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
      const col = (sel) => p.$$eval(sel, (bs) => Object.fromEntries(bs.map((b) => [b.querySelector('.tt').innerText, b.style.getPropertyValue('--c')])));
      const bars = await col('.ct-grid .ct-bar');
      assert.equal(bars['유튜브 영상'], '#E11D48', JSON.stringify(bars)); assert.equal(bars['인스타 피드'], '#C026D3'); assert.equal(bars['채널 없음'], '#71717A'); assert.equal(bars['블로그 글'], '#16A34A');
      // 한 날에 몇 개든 막대가 다 보이고 겹치지 않음 (데스크톱·모바일)
      for (const w of [1360, 390]) {
        await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(300);
        const r = await p.evaluate(() => { const b = [...document.querySelectorAll('.ct-grid .ct-bar')], wk = b[0].closest('.ct-week').getBoundingClientRect(), t = b.map((x) => x.getBoundingClientRect()).sort((x, y) => x.top - y.top); return { n: b.length, more: document.querySelectorAll('.cal-more').length, inside: t.every((x) => x.height > 0 && x.bottom <= wk.bottom + 0.5), apart: t.every((x, i) => !i || x.top >= t[i - 1].bottom - 0.5) }; });
        assert.deepEqual(r, { n: 8, more: 0, inside: true, apart: true }, String(w));
      }
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '콘텐츠 탭: 완료 표시(✓) · 체크리스트로 일정마다 완료/해제 · 칸 클릭으로는 색칠·완료 안 됨 · 예전 상태값은 그대로',
    async run({ browser, base }) {
      const it = (id, title, status, s, e, channel = '유튜브') => ({ id, title, channel, status, starts_on: ym + s, ends_on: ym + e });
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        content_items: [it('k1', '편집 끝난 영상', '편집', '05', '06'), it('k2', '오늘 끝 카드', '기획', '10', '12', '인스타'), it('k3', '긴 작업', '촬영', '11', '14'), it('k4', '올린 글', '업로드 완료', '15', '15')],
        crm_settings: [{ key: 'content_done', value: { k1: ym + '06' }, updated_at: 'a' }],
      } });
      await p.waitForTimeout(800);
      await p.click('.mi[data-page="content"]'); await p.waitForTimeout(1200);
      const bar = (t) => p.locator('.ct-grid .ct-bar', { hasText: t }).first();
      assert.equal((await bar('편집 끝난 영상').locator('.st').innerText()).trim(), '✓');
      assert.ok(await bar('편집 끝난 영상').evaluate((b) => b.classList.contains('done')), '완료 = 흐리게');
      assert.ok(!(await bar('올린 글').evaluate((b) => b.classList.contains('done'))), '완료 아님');
      const side = await p.$$eval('.ck-row .nm .nt', (bs) => bs.map((b) => b.innerText));
      assert.deepEqual(side, ['오늘 끝 카드', '긴 작업', '올린 글', '편집 끝난 영상']); assert.equal(await p.locator('.cs-h .n').innerText(), '1/4');
      const dn = async () => (await writes(p, 'crm_settings')).filter((x) => (x.payload?.key || x.filt?.key) === 'content_done');
      // 칸 빈 곳 클릭 → 아무 것도 저장 안 함
      await p.locator('.ct-day[data-d="' + ym + '12"]').click({ position: { x: 6, y: 6 } }); await p.waitForTimeout(700);
      assert.equal((await dn()).length + (await writes(p, 'cal_marks')).length, 0);
      const row = (t) => p.locator('.ck-row', { hasText: t });
      await row('오늘 끝 카드').locator('.ck').click(); await p.waitForTimeout(700);
      assert.deepEqual((await dn()).pop().payload.value, { k1: ym + '06', k2: ym + '20' }); assert.ok(await row('오늘 끝 카드').evaluate((b) => b.classList.contains('done')));
      assert.deepEqual(await p.$$eval('.ck-list > .ck-end, .ck-list > .ck-end ~ .ck-row', (b) => b.map((x) => (x.querySelector('.nm') || x).innerText)), ['완료', '편집 끝난 영상', '오늘 끝 카드'], '완료 = 맨 아래 묶음');
      await row('오늘 끝 카드').locator('.ck').click(); await row('긴 작업').locator('.ck').click(); await p.waitForTimeout(1200); // 연달아 눌러도 둘 다 저장
      assert.deepEqual((await dn()).pop().payload.value, { k1: ym + '06', k3: ym + '20' });
      // 콘텐츠 창: [✓ 완료] 켜짐
      await bar('편집 끝난 영상').click(); await p.waitForTimeout(400);
      assert.ok(await p.locator('.ct-pm .ct-ok.on').count(), '완료 체크 켜져 있음');
      await p.locator('.ct-pm .ct-ok').click(); await p.locator('.ct-pm button', { hasText: '저장' }).click(); await p.waitForTimeout(800);
      assert.ok(!('k1' in (await dn()).pop().payload.value));
      assert.equal((await writes(p, 'content_items')).find((x) => x.op === 'update').payload.status, '편집', '단계는 그대로');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 칩 끌기: 저장값 없는 다음 달 칩(지금 회차 표시)을 끌어도 회차·모|완 그대로 → 옮긴 뒤에도 모든 달 같은 표시',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-01T10:00:00+09:00', data: {
        companies: [{ id: 'c1', name: '끌기 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [30], camp_round_total: 15 }],
        camp_tasks: [{ id: 't1', company_id: 'c1', cycle_on: '2026-11-30', step: '모집', due_on: '2026-11-30', label: '12', phase: '완' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const lb = (d) => p.$$eval(`.cal-day[data-d="${d}"] .cc .cc-lb`, (xs) => xs.map((x) => x.innerText.trim()));
      assert.deepEqual(await lb('2026-12-30'), ['12완/15']);
      await p.evaluate(([f, t]) => {
        const chip = document.querySelector(`.cal-day[data-d="${f}"] .cc`), cell = document.querySelector(`.cal-day[data-d="${t}"]`), dt = new DataTransfer();
        chip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
        cell.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
        cell.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      }, ['2026-12-30', '2026-12-20']); await p.waitForTimeout(1000);
      const up = (await writes(p, 'camp_tasks')).find((x) => x.op === 'upsert' && x.payload.cycle_on === '2026-12-20');
      assert.ok(up, JSON.stringify(await writes(p, 'camp_tasks')));
      assert.equal(up.payload.label, '12'); assert.equal(up.payload.phase, '완', '보이던 완 그대로 저장');
      // 가짜 DB에 쓰기 반영 → 다시 그리면 12/20 · 11/30 · 1월 모두 12완/15
      await p.evaluate(() => { const d = window.__SB_DATA; d.camp_tasks.push({ id: 't2', company_id: 'c1', cycle_on: '2026-12-20', step: '모집', due_on: null, label: '12', phase: '완' }); d.companies[0].recruit_days = [20]; });
      await p.locator('.cal-mbar .icon-btn').nth(1).click(); await p.waitForTimeout(1200); await p.locator('.cal-mbar .icon-btn').first().click(); await p.waitForTimeout(1200);
      assert.deepEqual(await lb('2026-12-20'), ['12완/15']);
      await p.locator('.cal-mbar .icon-btn').nth(1).click(); await p.waitForTimeout(1200);
      assert.deepEqual(await lb('2027-01-20'), ['12완/15'], '다음 달도 같음');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '발표·마감 칩도 모집 칩과 같은 회차 칩 (12완/15 · 같은 색) — 저장값 없는 다음 회차도 같은 값',
    async run({ browser, base }) {
      const k = (cycle, step, due, x) => ({ company_id: 'c1', cycle_on: cycle, step, due_on: due, ...x });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-12-01T10:00:00+09:00', data: {
        companies: [{ id: 'c1', name: '연동 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [30], camp_round_total: 15 }],
        camp_tasks: [k('2026-11-30', '모집', '2026-11-30', { label: '12', phase: '완' }), k('2026-11-30', '발표', '2026-12-04'), k('2026-11-30', '마감', '2026-12-18'), k('2026-12-30', '발표', '2026-12-31')],
      } });
      await p.waitForTimeout(1200);
      const lb = (d) => p.$$eval(`.cal-day[data-d="${d}"] .cc .cc-lb`, (xs) => xs.map((x) => x.innerText.trim() + '|' + x.className));
      await p.locator('.cal-seg button', { hasText: /^발표/ }).first().click(); await p.waitForTimeout(1500);
      const a1 = await lb('2026-12-04'), a2 = await lb('2026-12-31');
      assert.deepEqual(a1, ['12완/15|cc-lb wan'], JSON.stringify(a1)); assert.deepEqual(a2, ['12완/15|cc-lb wan'], '다음 회차 발표도 같은 값: ' + JSON.stringify(a2));
      await p.locator('.cal-seg button', { hasText: /^마감/ }).first().click(); await p.waitForTimeout(1500);
      assert.deepEqual(await lb('2026-12-18'), ['12완/15|cc-lb wan']);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '모집 팝업: 업체 메모 칸이 보이고 저장된 메모가 채워짐 (CRM_CAMP.memoSide 내보내기 유지)',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { hash: '#calendar', now: ym + '20T10:00:00+09:00', data: {
        companies: [{ id: 'c1', name: '메모 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5], camp_memo: '점주님 오후 연락', camp_dun_memo: '11/28 일주일 전 안내' }],
        camp_tasks: [{ company_id: 'c1', cycle_on: ym + '05', step: '모집', due_on: ym + '05', label: '3' }],
      } });
      await p.waitForTimeout(800);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1200);
      await p.locator('.cc', { hasText: '메모 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.memo-ta', { timeout: 5000 });
      assert.equal(await p.inputValue('.memo-ta >> nth=0'), '점주님 오후 연락');
      // 아래에 '재촉 문자 기록' 메모 (업체별 camp_dun_memo, 기존 메모와 따로 저장)
      assert.deepEqual(await p.$$eval('.memo-side b', (bs) => bs.map((b) => b.textContent)), ['업체 메모', '재촉 문자 기록']);
      assert.equal(await p.inputValue('textarea.memo-dun'), '11/28 일주일 전 안내');
      await p.fill('textarea.memo-dun', '12/1 내일 마감 안내'); await p.locator('textarea.memo-dun').blur(); await p.waitForTimeout(500);
      const w = (await writes(p, 'companies')).filter((x) => x.payload && 'camp_dun_memo' in x.payload);
      assert.ok(w.length && w[0].filt.id === 'c1' && w[0].payload.camp_dun_memo === '12/1 내일 마감 안내' && !('camp_memo' in w[0].payload), JSON.stringify(w));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
