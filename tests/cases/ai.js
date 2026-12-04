// AI 노출(assets/crm-ai.js): 키 없는 엔진(ChatGPT·Gemini) = '키 미등록 · 꺼짐' 표시 · 키 상태를 모르면 예전 표시 유지
const assert = require('node:assert/strict');
const { adminPage } = require('../lib');

const WEEK = '2026-11-30';
const row = (engine, question, mentioned) => ({ run_week: WEEK, engine, model: 'm', q_group: '소상공인', question, mentioned, rank: null, cited_urls: [], answer: '답', error: null });
const DATA = { ai_visibility: [row('claude', '질문1', true), row('claude', '질문2', false)] };

// 함수 응답 바꿔 끼우기: status → keys, 실행 → 키 있는 엔진만
async function mountAi(p, keys) {
  return p.evaluate(async (k) => {
    const inv = (n, o) => {
      (window.__fn = window.__fn || []).push({ n, body: o && o.body });
      if (o?.body?.status) return k ? { data: { keys: k }, error: null } : { data: null, error: { message: 'no engine to run' } };
      const all = o.body.engine === 'all' ? Object.keys(k || {}) : [o.body.engine];
      const started = all.filter((e) => k && k[e]);
      return { data: { started, skipped: all.filter((e) => !started.includes(e)) }, error: null };
    };
    window.__aiInvoke = inv;
    await loadScript('/assets/crm-ai.js?v=2');
    sb.functions.invoke = async (n, o) => window.__aiInvoke(n, o);
    await window.CRM_AI.mount(document.getElementById('aiBody'));
    return [...document.querySelectorAll('#aiBody .ai-tile')].slice(0, 3).map((t) => [...t.children].map((c) => c.textContent).join(' '));
  }, keys);
}

module.exports = [
  {
    name: '키 없는 ChatGPT·Gemini = 키 미등록 · 꺼짐, Claude는 결과 그대로',
    async run({ browser, base }) {
      const p = await adminPage(browser, base, { data: DATA });
      const tiles = await mountAi(p, { claude: true, openai: false, gemini: false });
      assert.match(tiles[0], /ChatGPT.*키 미등록 · 꺼짐/); assert.match(tiles[1], /Gemini.*키 미등록 · 꺼짐/);
      assert.match(tiles[2], /Claude 1\/2 50% 언급/);
      const th = await p.$$eval('#aiBody th', (a) => a.map((x) => x.textContent));
      assert.deepEqual(th.slice(2), ['ChatGPT (꺼짐)', 'Gemini (꺼짐)', 'Claude']);
      // 지금 실행: 키 없는 엔진은 고를 수 없음
      await p.evaluate(() => document.querySelector('#aiBody .btn.primary').click()); // 화면 탭은 숨김 상태라 직접 클릭
      const opts = await p.$$eval('.ai-pm select option', (a) => a.map((o) => [o.value, o.disabled]));
      assert.deepEqual(opts, [['all', false], ['openai', true], ['gemini', true], ['claude', false]]);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '키를 등록하면 다시 켜짐 · 키 상태를 모르면(예전 함수) 예전 표시',
    async run({ browser, base }) {
      let p = await adminPage(browser, base, { data: DATA });
      let tiles = await mountAi(p, { claude: true, openai: true, gemini: true });
      assert.match(tiles[0], /ChatGPT — 이번 주 실행 안 함/); assert.doesNotMatch(tiles.join(), /꺼짐/);
      await p.context().close();
      p = await adminPage(browser, base, { data: DATA });
      tiles = await mountAi(p, null);
      assert.match(tiles[0], /이번 주 실행 안 함/); assert.doesNotMatch(tiles.join(), /꺼짐/);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
