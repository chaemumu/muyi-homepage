// 계정 보관함(마스터 전용): 목록·검색·카테고리·보기(열람 RPC)·저장
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const ROWS = [
  { id: 'v1', category: '체험단', name: '리뷰노트', url: null, memo: '대표 계정', owner: '김동환' },
  { id: 'v2', category: '광고', name: '메타 비즈니스', url: null, memo: null, owner: null },
  { id: 'v3', category: '호스팅·개발', name: '카페24', url: null, memo: 'FTP 있음', owner: null },
];
const open = async (browser, base) => {
  const p = await adminPage(browser, base, { hash: '#vault', data: { vault_accounts: ROWS, __rpc: { vault_reveal: [{ username: 'u1', password: 'p1' }] } } });
  await p.waitForSelector('.vt-row'); return p;
};

module.exports = [
  {
    name: '계정 보관함: 목록 · 검색 · 카테고리 · 목록에는 비밀번호 없음',
    async run({ browser, base }) {
      const p = await open(browser, base);
      assert.equal((await p.$$('.vt-row')).length, 3);
      await p.fill('.vt-top .fi', '리뷰'); assert.equal((await p.$$('.vt-row')).length, 1);
      await p.fill('.vt-top .fi', 'ftp'); assert.match(await p.textContent('.vt-row'), /카페24/, '메모로도 검색');
      await p.fill('.vt-top .fi', ''); await p.click('.vt-cat:has-text("광고")'); assert.equal((await p.$$('.vt-row')).length, 1);
      assert.equal((await p.textContent('.card')).includes('p1'), false);
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '계정 보관함: 보기에서 아이디·비밀번호 확인 · 담당자 입력 저장 · 새 계정 추가',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.click('.vt-row .btn'); await p.waitForSelector('.vt-pm');
      assert.equal(await p.inputValue('.vt-pm input[placeholder="아이디"]'), 'u1'); assert.equal(await p.inputValue('.vt-pm input[placeholder="비밀번호"]'), 'p1');
      await p.fill('.vt-pm input[placeholder^="사용 담당자"]', '유기림'); await p.click('.vt-pm .btn.primary'); await p.waitForTimeout(400);
      let w = await writes(p, 'vault_accounts');
      assert.equal(w[0].op, 'update'); assert.equal(w[0].payload.owner, '유기림'); assert.equal(w[0].filt.id, 'v1');
      await p.waitForTimeout(500); await p.click('.vt-top .btn.primary');
      await p.fill('.vt-pm input[placeholder^="서비스"]', '신규'); await p.fill('.vt-pm input[placeholder="아이디"]', 'id9'); await p.fill('.vt-pm input[placeholder="비밀번호"]', 'pw9');
      await p.click('.vt-pm .btn.primary'); await p.waitForTimeout(400);
      w = await writes(p, 'vault_accounts');
      assert.ok(w.some((x) => x.op === 'insert' && x.payload.name === '신규' && x.payload.password === 'pw9'));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
