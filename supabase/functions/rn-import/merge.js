// 북마크 명단 합치기 (rn-import putRoster, 2026-11-30~)
// 예전: 그 회차 명단을 지우고 새로 넣음 → 완료 체크(done)·행 id가 사라지고, 인원이 같으면 '이미 저장됨'으로 끝나 새 글 링크가 안 들어감
// 지금: 같은 블로거(전화 > 블로그 아이디 > 이름)를 찾아 그 행을 고침 — 글 링크는 새 값이 있으면 덮어씀, 취소는 한 번 표시되면 유지, done 유지
//   새로 생긴 사람 = 추가 · 이번 명단에 없는 사람 = 기록(글 링크·완료·취소)이 있으면 남기고, 없으면 지움(예전처럼 교체)
// Deno(side-effect import)·Node(require) 둘 다 읽히게 globalThis.RN_MERGE에 붙인다
(function (root) {
  const blogId = (u) => { const m = String(u || '').match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/); return m ? m[1].toLowerCase() : null; };
  const digits = (p) => String(p || '').replace(/\D/g, '');
  // a(새 줄 {name, phone, blog}) ↔ b(DB 행 {name, phone, blog_url})
  function same(a, b) {
    const pa = digits(a.phone), pb = digits(b.phone);
    if (pa.length >= 9 && pb.length >= 9) return pa === pb;
    const ba = blogId(a.blog), bb = blogId(b.blog_url);
    if (ba && bb) return ba === bb;
    return !!(a.name && b.name && a.name === b.name);
  }
  const hasRecord = (o) => !!(o.post_url || o.done || o.cancelled);
  // cur = 이 회차의 지금 명단(DB 행, id 포함) · rows = 북마크 새 명단 · carry = 다른 회차에서 옮겨 오는 예전 명단(글 링크·취소만 가져옴)
  // → { updates: [{ id, patch }], inserts: [row], deletes: [id], kept: n, posts: n(새로 들어오거나 바뀐 글 링크), cancels: n(새 취소), changes: [문구] }
  function mergeRoster(cur, rows, carry = []) {
    const left = new Set(cur.map((o) => o.id)), out = { updates: [], inserts: [], deletes: [], kept: 0, posts: 0, cancels: 0, changes: [] };
    const label = (r) => r.nickname || r.name || r.phone || blogId(r.blog || r.blog_url) || '?';
    rows.forEach((r) => {
      const o = cur.find((x) => left.has(x.id) && same(r, x));
      const c = carry.find((x) => same(r, x));
      const post = r.post || o?.post_url || c?.post_url || null;
      const cancelled = !!(r.cancelled || o?.cancelled || c?.cancelled);
      const v = { nickname: r.nickname || o?.nickname || null, name: r.name || o?.name || null, phone: r.phone || o?.phone || null, blog_url: r.blog || o?.blog_url || null,
        post_url: post, note: r.note || o?.note || null, grade: r.grade || o?.grade || null, visits: r.visits ?? o?.visits ?? null, cancelled };
      if (post && post !== (o?.post_url || null)) { out.posts++; out.changes.push(`${label(r)} 글 ${o?.post_url ? '바뀜' : '추가'}`); }
      if (cancelled && !o?.cancelled) { out.cancels++; if (o) out.changes.push(`${label(r)} 취소`); }
      if (!o) { out.inserts.push(v); return; }
      left.delete(o.id);
      const patch = {}; Object.keys(v).forEach((k) => { if ((v[k] ?? null) !== (o[k] ?? null)) patch[k] = v[k]; });
      if (Object.keys(patch).length) out.updates.push({ id: o.id, patch });
    });
    cur.forEach((o) => { if (!left.has(o.id)) return; if (hasRecord(o)) out.kept++; else out.deletes.push(o.id); });
    return out;
  }
  root.RN_MERGE = { mergeRoster, same, blogId };
})(typeof globalThis !== 'undefined' ? globalThis : this);
