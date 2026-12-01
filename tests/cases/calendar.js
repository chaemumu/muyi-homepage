// 캘린더 (assets/crm-calendar.js): 추가 명단 마감 칩
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const ym = new Date().toISOString().slice(0, 8);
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
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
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
      await p.click('.rc-ack'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'companies')).some((w) => w.op === 'update' && w.payload.camp_renew_ack === 10 && w.filt.id === 'c1'));
      assert.equal(await p.$('.rc-ack'), null);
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
    name: '오늘 업무: 단계 달력 완료 표시(cal_marks)가 같은 날짜 업체 줄·칸에 같은 색 · 칸 클릭 = 보여주는 날짜 전부 완료',
    async run({ browser, base }) {
      const co = (id) => ({ id, name: '지점' + id, stage: '결제', run_status: '진행 중' });
      const t = (id, due, step) => ({ id: 't' + id + step, company_id: id, cycle_on: '2026-11-01', step, due_on: due });
      const mk = (cat, day) => ({ cal: 'camp', cat, day, filled: true, notes: [] });
      const data = {
        companies: ['A', 'B', 'C', 'D'].map(co),
        camp_tasks: [t('A', '2026-11-27', '마감'), t('B', '2026-11-28', '2차마감'), t('C', '2026-11-29', '마감'), t('D', '2026-11-30', '발표')],
        cal_marks: [mk('마감', '2026-11-27'), mk('2차마감', '2026-11-28')],
      };
      const p = await adminPage(browser, base, { hash: '#calendar', data, now: '2026-11-30T10:00:00+09:00' });
      await p.waitForSelector('.td-col'); await p.waitForTimeout(600);
      const s = await p.$$eval('.td-col', (cs) => cs.map((c) => ({ h: c.querySelector('h3').innerText, on: c.querySelector('.td-body').classList.contains('mk-on'), done: [...c.querySelectorAll('.td-item.td-done b')].map((b) => b.innerText.replace(/\s+/g, ' ')) })));
      const dlc = s.find((c) => /마감/.test(c.h)), ann = s.find((c) => c.h === '발표');
      // 마감 달력 11/27 · 2차마감 달력 11/28 완료 → 그 줄만 색, 11/29는 아직 → 칸 전체는 아님
      assert.deepEqual(dlc.done, ['11/27(금)지점A', '11/28(토)지점B'], JSON.stringify(s)); assert.equal(dlc.on, false);
      assert.deepEqual(ann.done, []); assert.equal(ann.on, false);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: false });
      // 마감 칸 빈 곳 클릭 → 아직 안 된 날짜(마감 11/28·11/29)만 저장 (같은 cal_marks 행 = 달력에도 색)
      const box = (await p.$$('.td-col .td-body'))[2]; const b = await box.boundingBox();
      await box.click({ position: { x: b.width / 2, y: b.height - 10 } }); await p.waitForTimeout(600);
      const w = (await writes(p, 'cal_marks')).filter((x) => x.op === 'upsert').map((x) => `${x.payload.cat}|${x.payload.day}|${x.payload.filled}`).sort();
      assert.deepEqual(w, ['마감|2026-11-28|true', '마감|2026-11-29|true'], JSON.stringify(w));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 연동: 화면 밖 지난 모집 회차 label이 기준점 → 이번 달 모집·마감 칩 같은 번호',
    async run({ browser, base }) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2); const old = d.toISOString().slice(0, 8) + '05';
      const p = await adminPage(browser, base, { hash: '#calendar', data: {
        companies: [{ id: 'c1', name: '연동 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5] }],
        camp_tasks: [{ company_id: 'c1', cycle_on: old, step: '모집', due_on: old, label: '12', phase: '완' }],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cc', (cs) => cs.map((c) => c.innerText.replace(/\n/g, ' ')));
      assert.ok(chips.some((t) => /연동 지점/.test(t) && /\b14\b/.test(t)), '이번 달 모집 = 12 + 2 = 14: ' + JSON.stringify(chips));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '회차 연동: 모집 팝업에서 회차를 바꾸면 뒤 달에 굳어 있던 번호를 지워 다음 달·다다음 달도 +1씩 · 모|완 저장은 번호를 굳히지 않음',
    async run({ browser, base }) {
      const t = (id, cycle, label, x) => ({ id, company_id: 'c1', cycle_on: cycle, step: '모집', due_on: cycle, label, ...x });
      const p = await adminPage(browser, base, { hash: '#calendar', now: '2026-11-10T03:00:00Z', data: {
        companies: [{ id: 'c1', name: '연동 지점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', recruit_days: [5] }],
        camp_tasks: [t('t1', '2026-11-05', '3', { phase: '완' }), t('t2', '2026-12-05', '3'), t('t3', '2027-01-05', '-')],
      } });
      await p.waitForTimeout(1200);
      await p.locator('.cal-seg button', { hasText: /^모집/ }).first().click(); await p.waitForTimeout(1500);
      await p.locator('.cc', { hasText: '연동 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-sel'); await p.selectOption('.rc-sel >> nth=0', '7'); await p.waitForTimeout(600);
      const w = await writes(p, 'camp_tasks');
      const clr = w.find((x) => x.op === 'update' && x.payload.label === null);
      assert.ok(clr, '뒤 회차 label 지움: ' + JSON.stringify(w));
      assert.deepEqual(clr.filt.id || clr.filt, clr.filt.id ? ['t2'] : clr.filt, JSON.stringify(clr));
      // 다음 달 팝업에서 '완'만 눌러도 label은 그대로(비어 있음)
      await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.pm-layer').forEach((x) => x.remove()));
      await p.evaluate(() => window.__SB_DATA.camp_tasks.forEach((x) => { if (x.id === 't1') x.label = '7'; if (x.id === 't2') x.label = null; })); // 가짜 DB는 쓰기를 반영 안 함 → 직접 반영
      await p.locator('button[title="다음 달"]').first().click(); await p.waitForTimeout(1500);
      const chips = await p.$$eval('.cal-day', (ds) => ds.filter((x) => x.querySelector('.cc')).map((x) => x.dataset.d + ':' + x.innerText.replace(/\n/g, ' ')));
      assert.ok(chips.some((c) => /^2026-12-05:.*\b8\b/.test(c)), '12월 = 7 + 1 = 8: ' + JSON.stringify(chips));
      await p.locator('.cal-day[data-d="2026-12-05"] .cc', { hasText: '연동 지점' }).locator('.cc-n').first().click();
      await p.waitForSelector('.rc-seg .wan'); await p.click('.rc-seg .wan'); await p.waitForTimeout(400);
      const up = (await writes(p, 'camp_tasks')).filter((x) => x.op === 'upsert').pop();
      assert.equal(up.payload.phase, '완'); assert.equal(up.payload.label, null, '자동 회차를 label로 굳히지 않음');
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
];
