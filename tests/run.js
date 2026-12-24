// 실행: node tests/run.js            (전체)
//       node tests/run.js camp       (파일 이름에 'camp'가 든 것만)
//       SHARD=1/4 node tests/run.js  (전체를 4묶음으로 나눈 첫째 — GitHub에서 동시에 돌림. 1/4~4/4를 합치면 전체)
// 각 cases/*.js 는 [{ name, run: async ({ browser, base }) => {} }] 를 내보낸다. 실패 = throw (node:assert)
const fs = require('fs');
const path = require('path');
const { chromium, serve } = require('./lib');

(async () => {
  const only = process.argv[2] || '';
  const files = fs.readdirSync(path.join(__dirname, 'cases')).filter((f) => f.endsWith('.js') && f.includes(only)).sort();
  const [k, n] = (process.env.SHARD || '1/1').split('/').map(Number);
  if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n)) { console.log('SHARD는 1/4처럼 적으세요'); process.exit(1); }
  const all = files.flatMap((f) => require(path.join(__dirname, 'cases', f)).map((t) => ({ f, t }))), mine = all.filter((_, i) => i % n === k - 1);
  if (!mine.length) { console.log('돌릴 테스트가 없습니다'); process.exit(1); }
  const srv = await serve();
  const browser = await chromium.launch();
  let pass = 0, fail = 0;
  for (const { f, t } of mine) {
    const t0 = Date.now();
    try { await t.run({ browser, base: srv.url }); pass++; console.log(`✓ ${f.replace('.js', '')} · ${t.name} (${Date.now() - t0}ms)`); }
    catch (e) { fail++; console.log(`✗ ${f.replace('.js', '')} · ${t.name}\n    ${String(e.message || e).split('\n').join('\n    ')}`); }
  }
  await browser.close(); srv.close();
  console.log(`\n${pass} 통과 · ${fail} 실패${n > 1 ? ` (묶음 ${k}/${n}, 전체 ${all.length}개)` : ''}`);
  process.exit(fail ? 1 : 0);
})();
