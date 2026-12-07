// 북마크 명단 합치기 (supabase/functions/rn-import/merge.js) — 다시 눌러도 글 링크·취소·완료 체크가 쌓임
const assert = require('node:assert/strict');
const path = require('path');
require(path.resolve(__dirname, '../../supabase/functions/rn-import/merge.js'));
const { mergeRoster } = globalThis.RN_MERGE;
const cur = [
  { id: 'a', nickname: 'A', name: '김가', phone: '010-1111-2222', blog_url: 'https://blog.naver.com/aaa', post_url: null, done: true, cancelled: false },
  { id: 'b', nickname: 'B', name: '이나', phone: '010-3333-4444', blog_url: 'https://blog.naver.com/bbb', post_url: 'https://blog.naver.com/bbb/1', done: false, cancelled: false },
  { id: 'c', nickname: 'C', name: '박다', phone: '010-5555-6666', blog_url: 'https://blog.naver.com/ccc', post_url: null, done: false, cancelled: true },
  { id: 'd', nickname: 'D', name: '최라', phone: '010-7777-8888', blog_url: 'https://blog.naver.com/ddd', post_url: null, done: false, cancelled: false },
];

module.exports = [
  {
    name: '덮어쓰기(replace): 새 명단에 없는 사람은 지움 · 있는 사람은 글 링크·확인 체크 유지 · 새 사람 추가',
    run: async () => {
      const m = mergeRoster(cur, [
        { name: '이나', phone: '010-3333-4444', blog: 'https://blog.naver.com/bbb' },
        { name: '정마', phone: '010-1212-3434', blog: 'https://blog.naver.com/eee' },
      ], [], { replace: true });
      assert.deepEqual(m.deletes.sort(), ['a', 'c', 'd']); assert.equal(m.kept, 0);
      assert.equal(m.inserts.length, 1); assert.equal(m.updates.length, 0, '이나의 기존 글 링크 유지');
    },
  },
  {
    name: '같은 사람 = 행 고침(삭제 없음) · 새 글 링크 덮어쓰기 · 완료 체크 유지',
    run: async () => {
      const m = mergeRoster(cur, [
        { name: '김가', phone: '010-1111-2222', blog: 'https://blog.naver.com/aaa', post: 'https://blog.naver.com/aaa/9' },
        { name: '이나', phone: '01033334444', blog: 'https://blog.naver.com/bbb', post: 'https://blog.naver.com/bbb/2' },
        { name: '박다', phone: '010-5555-6666', blog: 'https://blog.naver.com/ccc' },
      ]);
      assert.deepEqual(m.updates.find((u) => u.id === 'a').patch, { post_url: 'https://blog.naver.com/aaa/9' }, 'done은 건드리지 않음');
      assert.equal(m.updates.find((u) => u.id === 'b').patch.post_url, 'https://blog.naver.com/bbb/2', '새 링크가 이김');
      assert.equal(m.updates.find((u) => u.id === 'c'), undefined, '취소는 유지 (바뀐 것 없음)');
      assert.equal(m.posts, 2); assert.equal(m.inserts.length, 0);
      assert.deepEqual(m.deletes, [], '빠진 사람도 지우지 않음 (미작성 이력)'); assert.equal(m.kept, 1);
    },
  },
  {
    name: '링크 없이 다시 눌러도 예전 링크 유지 · 빠진 사람도 유지 · 새 사람 추가',
    run: async () => {
      const m = mergeRoster(cur, [
        { name: '이나', phone: '010-3333-4444', blog: 'https://blog.naver.com/bbb' },
        { name: '정마', phone: '010-1212-3434', blog: 'https://blog.naver.com/eee', cancelled: true },
      ]);
      assert.equal(m.updates.length, 0); assert.equal(m.posts, 0);
      assert.equal(m.inserts.length, 1); assert.equal(m.inserts[0].cancelled, true); assert.equal(m.cancels, 1);
      assert.deepEqual(m.deletes, []); assert.equal(m.kept, 3, 'a·c·d 모두 유지');
    },
  },
  {
    name: '전화 없으면 블로그 아이디로 맞춤 · 다른 회차에서 옮겨 온 글 링크·취소 가져옴',
    run: async () => {
      const m = mergeRoster([], [{ name: '새이름', blog: 'https://m.blog.naver.com/AAA' }], [{ name: '김가', phone: '', blog_url: 'https://blog.naver.com/aaa', post_url: 'https://blog.naver.com/aaa/5', cancelled: false }]);
      assert.equal(m.inserts[0].post_url, 'https://blog.naver.com/aaa/5');
    },
  },
  {
    name: '닉네임이 이름 칸에 든 예전 행(전화·블로그 없음)과 같은 사람 · 전화 일치 행이 있으면 그쪽 우선',
    run: async () => {
      const old = [
        { id: 'j', nickname: 'ㅡ', name: '김보법', phone: null, blog_url: null, post_url: null, done: false, cancelled: false },
        { id: 'k', nickname: '.', name: '민뚜', phone: null, blog_url: null, post_url: null, done: false, cancelled: false },
        { id: 'r', nickname: '민뚜', name: '김윤지', phone: '010-8816-0351', blog_url: 'https://blog.naver.com/yj11333', post_url: null, done: false, cancelled: false },
        { id: 'e', nickname: 'ㅡ', name: '.', phone: null, blog_url: null, post_url: null, done: false, cancelled: false },
      ];
      const m = mergeRoster(old, [
        { nickname: '김보법', name: '김지은', phone: '010-9132-6668', blog: 'https://blog.naver.com/wdwf_351', post: 'https://blog.naver.com/wdwf_351/1' },
        { nickname: '민뚜', name: '김윤지', phone: '010-8816-0351', blog: 'https://blog.naver.com/yj11333', post: 'https://blog.naver.com/yj11333/2' },
        { nickname: '하루씨', name: '한예린', phone: '010-7557-1736' },
      ]);
      const j = m.updates.find((u) => u.id === 'j');
      assert.ok(j, '김보법(닉네임) = 이름 칸 김보법 행'); assert.equal(j.patch.name, '김지은'); assert.equal(j.patch.nickname, '김보법'); assert.equal(j.patch.phone, '010-9132-6668');
      assert.ok(m.updates.find((u) => u.id === 'r'), '전화가 같은 행 우선'); assert.equal(m.updates.find((u) => u.id === 'k'), undefined);
      assert.equal(m.inserts.length, 1, '하루씨만 새로'); assert.equal(m.kept, 2, "'.'·빈칸 행은 아무와도 안 맞음");
    },
  },
  {
    name: '⑤ 확인 체크: 같은 회차 다시 눌러도 checked 안 건드림 · 다른 회차에서 옮기면 가져옴',
    run: async () => {
      const c2 = cur.map((o) => ({ ...o, checked: o.id === 'b' }));
      const m = mergeRoster(c2, [{ name: '이나', phone: '010-3333-4444', blog: 'https://blog.naver.com/bbb', post: 'https://blog.naver.com/bbb/3' }]);
      assert.ok(!('checked' in m.updates.find((u) => u.id === 'b').patch), 'checked 유지(패치에 없음)');
      const mv = mergeRoster([], [{ name: '이나', phone: '010-3333-4444' }], [{ name: '이나', phone: '010-3333-4444', checked: true }]);
      assert.equal(mv.inserts[0].checked, true);
    },
  },
  {
    name: '포스팅 긁기: 새 명단이 이미 있는 회차와 절반 이상 겹치면 그 회차로 (전회차 중복 방지)',
    run: async () => {
      const { overlap, pickMatch } = globalThis.RN_MERGE;
      const rows = [{ name: '김가', phone: '010-1111-2222' }, { name: '이나', phone: '010-3333-4444' }, { name: '정마', phone: '010-1212-3434' }];
      assert.equal(overlap(rows, cur), 2);
      assert.equal(pickMatch(3, [{ round_no: 9, n: 2 }, { round_no: 8, n: 0 }]).round_no, 9);
      assert.equal(pickMatch(3, [{ round_no: 9, n: 1 }]), null, '절반 미만은 새 회차 (실제 재참여 한두 명)');
      assert.equal(pickMatch(4, [{ round_no: 7, n: 3 }, { round_no: 8, n: 3 }]).round_no, 8, '같으면 높은 번호');
    },
  },
];
