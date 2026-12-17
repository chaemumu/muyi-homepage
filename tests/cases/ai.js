// AI 노출 화면 (assets/crm-ai.js): 엔진이 크레딧·한도로 건너뛰면 이유가 보여야 함 · 질문 1,000개(1,000줄 상한 넘김) · 질문 편집 1,000개 상한
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const WEEK = '2026-12-14';
const rowsFor = (engine, n, week = WEEK) => Array.from({ length: n }, (_, i) => ({
  id: `${engine}-${week}-${i}`, run_week: week, engine, model: 'm', q_group: i % 2 ? '지역' : '업종', question: `질문 ${i}`,
  mentioned: i % 10 === 0, rank: null, cited_urls: [`https://blog.naver.com/x${i % 3}`], answer: '답변', error: null,
}));

async function openAi(p) {
  await p.evaluate(async () => { await loadScript('/assets/crm-ai.js?v=3'); const box = document.createElement('div'); box.id = 'aiTest'; document.body.append(box); await window.CRM_AI.mount(box); });
  await p.waitForSelector('#aiTest .ai-tiles, #aiTest .ai-warn');
  await p.waitForTimeout(200);
}

module.exports = [
  {
    name: '크레딧 없어 건너뛴 엔진: 결과가 없어도 경고·타일에 이유 표시',
    async run({ browser, base }) {
      const status = {
        claude: { week: WEEK, state: 'skipped', reason: '크레딧·결제 한도 없음 — 충전 필요', at: '2026-12-16T05:00:00Z' },
        openai: { week: WEEK, state: 'skipped', reason: '크레딧·결제 한도 없음 — 충전 필요', at: '2026-12-16T05:00:00Z' },
        gemini: { week: WEEK, state: 'ok', ok: 20, fails: 0, total: 20, at: '2026-12-16T05:00:00Z' },
      };
      const p = await adminPage(browser, base, { data: { ai_visibility: rowsFor('gemini', 20), crm_settings: Object.entries(status).map(([k, value]) => ({ key: `ai_vis_status:${k}`, value })) } });
      await openAi(p);
      const r = await p.evaluate(() => ({ warn: document.querySelector('#aiTest .ai-warn')?.innerText || '', tiles: [...document.querySelectorAll('#aiTest .ai-tile')].slice(0, 3).map((t) => t.innerText) }));
      assert.match(r.warn, /Claude: 실행 못 함 · 크레딧/);
      assert.match(r.warn, /ChatGPT: 실행 못 함 · 크레딧/);
      assert.doesNotMatch(r.warn, /Gemini/);
      assert.match(r.tiles[0], /ChatGPT[\s\S]*실행 못 함/);
      assert.match(r.tiles[1], /Gemini[\s\S]*2\/20/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '결과가 전혀 없어도 건너뜀 이유가 보임',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { ai_visibility: [], crm_settings: [{ key: 'ai_vis_status:claude', value: { week: WEEK, state: 'skipped', reason: '크레딧·결제 한도 없음 — 충전 필요', at: '2026-12-16T05:00:00Z' } }] } });
      await openAi(p);
      const t = await p.$eval('#aiTest', (b) => b.innerText);
      assert.match(t, /Claude: 실행 못 함/); assert.match(t, /아직 결과가 없습니다/);
      await p.context().close();
    },
  },
  {
    name: '질문 1,000개 × 엔진 2: 1,000줄 상한 넘겨 전부 읽고, 표는 300줄까지 + 그룹·검색 필터',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { ai_visibility: [...rowsFor('claude', 1000), ...rowsFor('openai', 1000)], crm_settings: [] } });
      await openAi(p);
      let r = await p.evaluate(() => ({ tiles: [...document.querySelectorAll('#aiTest .ai-tile .v')].map((v) => v.textContent), rows: document.querySelectorAll('#aiTest .ai-tbl tbody tr').length, more: document.querySelector('#aiTest .ai-tbl')?.closest('.card').nextElementSibling?.textContent || '' }));
      assert.deepEqual(r.tiles.slice(0, 3), ['100/1000', '—', '100/1000']);
      assert.equal(r.rows, 300); assert.match(r.more, /1,000개 중 300개/);
      await p.fill('#aiTest input[placeholder="질문 검색"]', '질문 99');
      r = await p.evaluate(() => [...document.querySelectorAll('#aiTest .ai-tbl tbody tr td:nth-child(2)')].map((t) => t.textContent));
      assert.deepEqual(r.sort(), ['질문 99', '질문 990', '질문 991', '질문 992', '질문 993', '질문 994', '질문 995', '질문 996', '질문 997', '질문 998', '질문 999']);
      // 그룹 표: 업종·지역 각 500개
      const g = await p.$$eval('#aiTest .ai-grp tbody tr', (trs) => trs.map((t) => t.innerText.replace(/\s+/g, ' ')));
      assert.equal(g.length, 2); assert.match(g.join('|'), /업종 500/); assert.match(g.join('|'), /지역 500/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '질문 편집: 100개까지 저장(중복 제거), 101개는 막음',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: { ai_visibility: rowsFor('claude', 2), crm_settings: [{ key: 'ai_vis_questions', value: [] }] } });
      await openAi(p);
      await p.click('#aiTest button:has-text("질문 편집")');
      await p.waitForSelector('.ai-ta');
      const lines = (n) => Array.from({ length: n }, (_, i) => `업종 | 질문 ${i}`).join('\n');
      await p.fill('.ai-ta', lines(101));
      await p.click('.ai-f .btn.primary');
      await p.waitForTimeout(200);
      const qw = async () => (await writes(p, 'crm_settings')).filter((w) => w.payload?.key === 'ai_vis_questions');
      assert.equal((await qw()).length, 0);
      await p.fill('.ai-ta', lines(100) + '\n업종 | 질문 5');
      await p.click('.ai-f .btn.primary');
      await p.waitForTimeout(300);
      const w = await qw();
      assert.equal(w.length, 1); assert.equal(w[0].payload.value.length, 100);
      await p.context().close();
    },
  },
];
