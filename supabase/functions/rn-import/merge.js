// 북마크 명단 합치기 (rn-import putRoster, 2026-11-30~)
// 예전: 그 회차 명단을 지우고 새로 넣음 → 완료 체크(done)·행 id가 사라지고, 인원이 같으면 '이미 저장됨'으로 끝나 새 글 링크가 안 들어감
// 지금: 같은 블로거(전화 > 블로그 아이디 > 이름)를 찾아 그 행을 고침 — 글 링크는 새 값이 있으면 덮어씀, 취소는 한 번 표시되면 유지, done 유지
//   ⑤ 확인 체크(checked)는 같은 회차에선 건드리지 않음 · 다른 회차에서 옮길 땐 carry에서 가져옴 (2026-12-01~)
//   새로 생긴 사람 = 추가 · 이번 명단에 없는 사람 = 그대로 남김(지우지 않음)
// Deno(side-effect import)·Node(require) 둘 다 읽히게 globalThis.RN_MERGE에 붙인다
(function (root) {
  const blogId = (u) => { const m = String(u || '').match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/); return m ? m[1].toLowerCase() : null; };
  const digits = (p) => String(p || '').replace(/\D/g, '');
  // 빈칸 표시('ㅡ'·'.'·'-')는 이름·닉네임으로 안 봄
  const real = (v) => { const t = String(v ?? '').trim(); return t && !/^[\s.\-_~·ㅡ—–]+$/.test(t) ? t : null; };
  // a(새 줄 {nickname, name, phone, blog}) ↔ b(DB 행 {nickname, name, phone, blog_url}) → 3 전화 · 2 블로그 · 1 이름/닉네임 · 0 다름
  //   이름/닉네임은 서로 바꿔서도 비교 (2026-11-30: 예전 북마크가 닉네임을 이름 칸에 넣고 전화·블로그 없이 저장한 행 — 복호두 경복궁역점)
  function score(a, b) {
    const pa = digits(a.phone), pb = digits(b.phone);
    if (pa.length >= 9 && pb.length >= 9) return pa === pb ? 3 : 0;
    const ba = blogId(a.blog), bb = blogId(b.blog_url);
    if (ba && bb) return ba === bb ? 2 : 0;
    const an = [real(a.nickname), real(a.name)].filter(Boolean), bn = [real(b.nickname), real(b.name)].filter(Boolean);
    return an.some((x) => bn.includes(x)) ? 1 : 0;
  }
  const same = (a, b) => score(a, b) > 0;
  const best = (r, list) => { let o = null, s = 0; list.forEach((x) => { const v = score(r, x); if (v > s) { s = v; o = x; } }); return o; };
  // cur = 이 회차의 지금 명단(DB 행, id 포함) · rows = 북마크 새 명단 · carry = 다른 회차에서 옮겨 오는 예전 명단(글 링크·취소만 가져옴)
  // → { updates: [{ id, patch }], inserts: [row], deletes: [id], kept: n, posts: n(새로 들어오거나 바뀐 글 링크), cancels: n(새 취소), changes: [문구] }
  function mergeRoster(cur, rows, carry = [], opt = {}) {
    const left = new Set(cur.map((o) => o.id)), out = { updates: [], inserts: [], deletes: [], kept: 0, posts: 0, cancels: 0, changes: [] };
    const label = (r) => r.nickname || r.name || r.phone || blogId(r.blog || r.blog_url) || '?';
    rows.forEach((r) => {
      const o = best(r, cur.filter((x) => left.has(x.id)));
      const c = best(r, carry);
      const post = r.post || o?.post_url || c?.post_url || null;
      const cancelled = !!(r.cancelled || o?.cancelled || c?.cancelled);
      const v = { nickname: r.nickname || o?.nickname || null, name: r.name || o?.name || null, phone: r.phone || o?.phone || null, blog_url: r.blog || o?.blog_url || null,
        post_url: post, note: r.note || o?.note || null, grade: r.grade || o?.grade || null, visits: r.visits ?? o?.visits ?? null, cancelled };
      if (c?.checked && !o?.checked) v.checked = true; // ⑤ 확인 체크: 옮겨 오는 예전 명단에서 가져옴 (같은 회차 합치기는 checked를 안 건드려 그대로 유지)
      if (post && post !== (o?.post_url || null)) { out.posts++; out.changes.push(`${label(r)} 글 ${o?.post_url ? '바뀜' : '추가'}`); }
      if (cancelled && !o?.cancelled) { out.cancels++; if (o) out.changes.push(`${label(r)} 취소`); }
      if (!o) { out.inserts.push(v); return; }
      left.delete(o.id);
      const patch = {}; Object.keys(v).forEach((k) => { if ((v[k] ?? null) !== (o[k] ?? null)) patch[k] = v[k]; });
      if (Object.keys(patch).length) out.updates.push({ id: o.id, patch });
    });
    // 이번 명단에 없는 사람은 지우지 않음(2026-11-30~, 미작성 이력 보존 — 예전 텍스트 명단·리뷰노트 표 일부만 읽힌 경우도 안전)
    // opt.replace(2026-12-07~, 북마크 덮어쓰기 = 무조건 갱신): 이번 명단에 없는 사람은 지움 · 있는 사람은 기존 글 링크·확인 체크 유지
    cur.forEach((o) => { if (left.has(o.id)) { if (opt.replace) out.deletes.push(o.id); else out.kept++; } });
    return out;
  }
  // 새 명단 rows 중 roster(DB 행)에 이미 있는 사람 수 — 포스팅 링크를 긁으려고 북마크를 눌렀는데 그 명단이 이미 어느 회차에 있는지 찾는 데 씀 (2026-12-04~)
  function overlap(rows, roster) { return rows.filter((r) => roster.some((o) => same(r, o))).length; }
  // 회차별 명단(rounds: [{ round_no, n }]) 중 새 명단과 절반 이상 겹치는 회차 — 가장 많이 겹치는 것(같으면 높은 번호). 없으면 null
  function pickMatch(total, rounds) {
    const need = Math.max(1, Math.ceil(total / 2)); let best = null;
    rounds.forEach((r) => { if (r.n >= need && (!best || r.n > best.n || (r.n === best.n && r.round_no > best.round_no))) best = r; });
    return best;
  }
  root.RN_MERGE = { mergeRoster, same, score, blogId, overlap, pickMatch };
})(typeof globalThis !== 'undefined' ? globalThis : this);
