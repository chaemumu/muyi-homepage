// 계정 보관함(마스터 전용): 목록·검색·카테고리·확인 필요 배지·복사(열람 RPC)·저장
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const old = new Date(Date.now() - 120 * 864e5).toLocaleDateString('sv-SE');
const now = new Date().toLocaleDateString('sv-SE');
const ROWS = [
  { id: 'v1', category: '체험단', name: '리뷰노트', url: 'https://www.reviewnote.co.kr/', memo: '대표 계정', owner: '김동환', verified_at: now },
  { id: 'v2', category: '광고', name: '메타 비즈니스', url: null, memo: null, owner: null, verified_at: old },
  { id: 'v3', category: '호스팅·개발', name: '카페24', url: null, memo: 'FTP 있음', owner: null, verified_at: null },
];
const open = async (browser, base, data = {}) => {
  const p = await adminPage(browser, base, { hash: '#vault', data: { vault_accounts: ROWS, __rpc: { vault_reveal: [{ username: 'u1', password: 'p1', extra: '[{"label":"FTP","value":"f1"}]' }] }, ...data } });
  await p.waitForSelector('.vt-row'); return p;
};

module.exports = [
  {
    name: '계정 보관함: 목록 · 검색 · 카테고리 · 확인 필요 배지',
    async run({ browser, base }) {
      const p = await open(browser, base);
      assert.equal((await p.$$('.vt-row')).length, 3);
      assert.equal((await p.$$('.vt-old')).length, 2, '120일 지난 것 + 확인일 없음');
      await p.fill('.vt-top .fi', '리뷰'); assert.equal((await p.$$('.vt-row')).length, 1);
      await p.fill('.vt-top .fi', 'ftp'); assert.match(await p.textContent('.vt-row'), /카페24/, '메모로도 검색');
      await p.fill('.vt-top .fi', ''); await p.click('.vt-cat:has-text("광고")'); assert.equal((await p.$$('.vt-row')).length, 1);
      assert.equal(await p.textContent('.vt-list').then((t) => t.includes('p1')), false, '목록에 비밀번호 안 나옴');
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
  {
    name: '계정 보관함: 추가 저장(암호화는 DB 트리거) · 확인 완료',
    async run({ browser, base }) {
      const p = await open(browser, base);
      await p.click('.vt-top .btn.primary');
      await p.fill('.vt-pm input[placeholder^="서비스"]', '신규'); await p.fill('.vt-pm input[placeholder="아이디"]', 'id9'); await p.fill('.vt-pm input[placeholder="비밀번호"]', 'pw9');
      await p.click('.vt-pm .btn.primary'); await p.waitForTimeout(400);
      const w = await writes(p, 'vault_accounts');
      assert.equal(w[0].op, 'insert'); assert.equal(w[0].payload.name, '신규'); assert.equal(w[0].payload.password, 'pw9');
      await p.click('.vt-row:first-child button:has-text("확인 완료")'); await p.waitForTimeout(400);
      assert.ok((await writes(p, 'vault_accounts')).some((x) => x.op === 'update' && x.payload.verified_at));
      assert.deepEqual(p.errors, []); await p.context().close();
    },
  },
];
