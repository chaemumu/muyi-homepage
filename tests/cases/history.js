// 업체 변경 이력: 정보 수정 시 '칸: 이전 → 새 값' 기록 + 상세에서 타임라인(날짜별 · 종류 필터)
const assert = require('node:assert/strict');
const { adminPage, writes } = require('../lib');

const DATA = {
  admins: [{ user_id: 'u1', name: '김동환', email: 'a@muyi.co.kr', role: 'master' }],
  companies: [{ id: 'c1', name: '테스트점', stage: '결제', run_status: '진행 중', service_type: '체험단 패키지', name_key: 'x', address: '수원시 영통구' }],
  company_events: [
    { id: 'e1', company_id: 'c1', actor: 'u1', kind: 'system', body: '정보 수정\n주소: 서울 → 수원시 영통구', created_at: '2026-12-05T01:00:00Z' },
    { id: 'e2', company_id: 'c1', actor: 'u1', kind: 'system', body: '재계약 등록: 1,584,000원 · 12개월 · 개인 카드', created_at: '2026-12-06T01:00:00Z' },
    { id: 'e3', company_id: 'c1', actor: 'u1', kind: 'note', body: '통화함', created_at: '2026-12-06T02:00:00Z' },
  ],
};

module.exports = [{
  name: '변경 이력: 타임라인 표시 · 필터 · 정보 수정 시 이전→새 값 기록',
  async run({ browser, base }) {
    const p = await adminPage(browser, base, { data: DATA, hash: '#co-c1' });
    await p.waitForSelector('.hist-list', { timeout: 8000 });
    assert.equal(await p.locator('.hist-it').count(), 2, '메모(note)는 타임라인에 안 들어감');
    assert.match(await p.textContent('.hist-d'), /주소.*서울.*수원시 영통구/);
    await p.locator('.hist-chip', { hasText: '결제·계약' }).click();
    assert.equal(await p.locator('.hist-it').count(), 1);
    await p.locator('.hist-chip', { hasText: '전체' }).click();
    await p.fill('.dr-grid input.fi >> nth=0', '새이름점');
    await p.locator('.actions .btn.primary').click(); await p.waitForTimeout(400);
    const w = (await writes(p, 'company_events')).filter((x) => x.op === 'insert');
    assert.match(w[0].payload.body, /^정보 수정\n업체명: 테스트점 → 새이름점/);
    assert.deepEqual(p.errors, []); await p.context().close();
  },
}];
