// '관리 담당' 삭제(2026-12-21, 대표 협의): 계약 업체 등록·결제/재계약 등록·업체 정보 수정 화면에 칸 없음 · 저장할 때 안 씀
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { adminPage } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [{ id: 'c1', name: '가나다식당', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', manager_owner: 'u1', manager_owner_name: '김동환' }],
  contracts: [{ id: 'k1', company_id: 'c1', kind: '신규계약', paid_at: '2026-06-01', amount_won: 1000000 }],
};
const writes = (p, t) => p.evaluate((t) => window.__writes.filter((x) => x.table === t), t);
const noManager = (rows) => rows.every((x) => !('manager_owner' in x.payload) && !('manager_owner_name' in x.payload));

module.exports = [
  {
    name: '관리 담당 없음: 계약 업체 등록 창 · 저장 값에도 없음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#clients' });
      const add = p.locator('button', { hasText: /^\+ 계약 업체 등록$/ });
      await add.waitFor({ timeout: 8000 }); await add.click();
      const box = p.locator('.pm', { hasText: '계약 업체 등록' });
      await box.locator('label', { hasText: '영업 담당' }).waitFor();
      assert.equal(await box.locator('label', { hasText: '관리 담당' }).count(), 0);
      await box.locator('input[placeholder="업체명 (네이버 링크로 자동)"]').fill('새 업체');
      await box.locator('label', { hasText: '대표 연락처' }).locator('input').fill('01012345678');
      await box.locator('input[placeholder*="naver"]').first().evaluate((i) => { i.value = 'https://naver.me/x'; });
      await box.locator('button', { hasText: /^저장하고 결제 등록/ }).click(); await p.waitForTimeout(600);
      const ins = (await writes(p, 'companies')).filter((x) => x.op === 'insert');
      assert.ok(ins.length && noManager(ins));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '관리 담당 없음: 재계약 등록 창 · 업체 정보 수정',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA, hash: '#calendar' });
      await p.evaluate(() => openCompanyPanel('c1'));
      await p.locator('.drawer button', { hasText: '재계약 등록' }).first().click();
      const box = p.locator('.pm', { hasText: '재계약 등록 · 가나다식당' });
      await box.waitFor();
      assert.equal(await box.locator('label', { hasText: '관리 담당' }).count(), 0);
      assert.ok(!/관리 담당/.test(await box.textContent()));
      await box.locator('label', { hasText: '결제금액' }).locator('input').fill('1584000');
      await box.locator('button', { hasText: /^재계약 등록$/ }).click(); await p.waitForTimeout(800);
      const up = (await writes(p, 'companies')).filter((x) => x.op === 'update');
      assert.ok(up.length && noManager(up));
      assert.ok(!(await writes(p, 'company_events')).some((x) => /관리 /.test(x.payload.body)));
      assert.equal(await p.locator('.drawer label', { hasText: '관리 담당' }).count(), 0, '업체 정보 수정에도 없음');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '관리 담당 없음: 캘린더 파일(crm-calendar · crm-cal-*)이 manager_owner 칸을 읽지 않음 (DB 칸 삭제 대비)',
    async run() {
      const dir = path.join(__dirname, '../../assets');
      const files = fs.readdirSync(dir).filter((f) => /^crm-cal(endar|-[a-z]+)\.js$/.test(f));
      assert.ok(files.length >= 5, files.join());
      assert.deepEqual(files.filter((f) => /manager_owner/.test(fs.readFileSync(path.join(dir, f), 'utf8'))), []);
    },
  },
  {
    name: '관리 담당 없음: Edge Function 소스(supabase/functions)가 manager_owner 칸을 읽지 않음 (DB 칸 삭제 대비)',
    async run() {
      const dir = path.join(__dirname, '../../supabase/functions');
      const files = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.(ts|js)$/.test(f));
      assert.ok(files.some((f) => /daily-digest/.test(f)), files.join());
      assert.deepEqual(files.filter((f) => /manager_owner/.test(fs.readFileSync(path.join(dir, f), 'utf8'))), []);
    },
  },
];
