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
      assert.deepEqual(m.deletes, ['d'], '기록 없는 빠진 사람만 지움'); assert.equal(m.kept, 0);
    },
  },
  {
    name: '링크 없이 다시 눌러도 예전 링크 유지 · 빠진 사람도 기록 있으면 유지 · 새 사람 추가',
    run: async () => {
      const m = mergeRoster(cur, [
        { name: '이나', phone: '010-3333-4444', blog: 'https://blog.naver.com/bbb' },
        { name: '정마', phone: '010-1212-3434', blog: 'https://blog.naver.com/eee', cancelled: true },
      ]);
      assert.equal(m.updates.length, 0); assert.equal(m.posts, 0);
      assert.equal(m.inserts.length, 1); assert.equal(m.inserts[0].cancelled, true); assert.equal(m.cancels, 1);
      assert.deepEqual(m.deletes.sort(), ['d']); assert.equal(m.kept, 2, 'a(완료)·c(취소) 유지');
    },
  },
  {
    name: '전화 없으면 블로그 아이디로 맞춤 · 다른 회차에서 옮겨 온 글 링크·취소 가져옴',
    run: async () => {
      const m = mergeRoster([], [{ name: '새이름', blog: 'https://m.blog.naver.com/AAA' }], [{ name: '김가', phone: '', blog_url: 'https://blog.naver.com/aaa', post_url: 'https://blog.naver.com/aaa/5', cancelled: false }]);
      assert.equal(m.inserts[0].post_url, 'https://blog.naver.com/aaa/5');
    },
  },
];
