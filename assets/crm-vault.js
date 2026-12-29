// ── 계정 보관함 (마스터 전용): 외부 서비스 아이디·비밀번호 암호화 보관 + 검색 ──
// DB: vault_accounts(아이디·비밀번호는 'enc:' 암호문) · vault_reveal(id) RPC(마스터만, 열람 기록) — sql/20261229-vault.sql
// 화면: window.CRM_VAULT.mount(container). admin.html의 sb·el·toast 사용
(function () {
  const css = `
.vt-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.vt-top .fi{flex:1;min-width:200px;height:40px;font-size:15px}
.vt-cats{display:flex;gap:6px;flex-wrap:wrap}
.vt-cat{height:32px;padding:0 12px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--t2);font-size:13px;font-weight:600;cursor:pointer}
.vt-cat.on{background:var(--accent);border-color:var(--accent);color:#fff}
.vt-row{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--line)}
.vt-row:last-child{border-bottom:0}
.vt-name{font-size:15px;font-weight:700;color:var(--t1);display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.vt-sub{font-size:12.5px;color:var(--t3);margin-top:3px;overflow-wrap:anywhere}
.vt-tag{font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;background:var(--muted);color:var(--t2)}
.vt-row .btn{height:36px;padding:0 14px;flex:none}
.vt-pm{width:440px;max-width:100%;max-height:92vh;background:var(--surface);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.2);display:flex;flex-direction:column}
.vt-pm .h{padding:16px 18px;border-bottom:1px solid var(--line);font-weight:700;font-size:15px}
.vt-pm .b{padding:16px 18px;display:flex;flex-direction:column;gap:10px;overflow:auto}
.vt-pm .f{padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end}
.vt-l{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--t2)}
.vt-l .fi,.vt-l textarea{font-size:14px;font-weight:400}
.vt-err{color:var(--red);font-size:12px;min-height:16px}
.vt-empty{padding:28px 16px;text-align:center;color:var(--t3);font-size:14px}
@media (max-width:700px){.vt-pm{width:100%}.vt-row .btn{height:40px}}`;
  if (!document.getElementById('vt-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'vt-css', textContent: css }));

  const CATS = ['체험단', 'CPA·접수', '광고', '배포·기자단', 'SNS·카카오', '호스팅·개발', '업무도구', '기타'];

  async function reveal(id) {
    const { data, error } = await sb.rpc('vault_reveal', { p_id: id });
    if (error) throw new Error(error.message);
    const r = Array.isArray(data) ? data[0] : data;
    return { username: r?.username || '', password: r?.password || '' };
  }

  function modal(title, kids, foot) {
    const L = el('div', { className: 'pm-layer' }, el('div', { className: 'vt-pm' }, [el('div', { className: 'h', text: title }), el('div', { className: 'b' }, kids), el('div', { className: 'f' }, foot)]));
    const esc = (e) => { if (e.key === 'Escape') { L.remove(); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
    document.body.appendChild(L);
    return L;
  }

  // 보기 = 수정 화면 (열 때 아이디·비밀번호를 복호화해 채움 → 열람 기록 1건)
  async function editor(row, cats, reload) {
    const isNew = !row;
    let sec = { username: '', password: '' };
    if (!isNew) { try { sec = await reveal(row.id); } catch (e) { toast('불러오지 못했습니다: ' + e.message); return; } }
    const f = (ph, v, extra = {}) => el('input', { className: 'fi', placeholder: ph, value: v || '', autocomplete: 'off', spellcheck: false, ...extra });
    const name = f('서비스 이름 (예: 리뷰노트)', row?.name), url = f('사이트 링크 (선택)', row?.url);
    const user = f('아이디', sec.username), pw = f('비밀번호', sec.password), owner = f('사용 담당자 (선택)', row?.owner);
    const cat = el('select', { className: 'fi' }, cats.map((c) => el('option', { value: c, text: c, selected: c === (row?.category || cats[0]) })));
    const memo = el('textarea', { className: 'fi', rows: 2, placeholder: '메모 (선택)', value: row?.memo || '' });
    const err = el('div', { className: 'vt-err' }), save = el('button', { className: 'btn primary', text: '저장' });
    const both = el('button', { className: 'btn', text: '아이디·비밀번호 복사', onclick: () => navigator.clipboard.writeText(`${user.value}\n${pw.value}`).then(() => toast('복사했습니다'), () => toast('복사 실패: 직접 선택해 복사하세요')) });
    const L = modal(isNew ? '계정 추가' : row.name, [
      el('label', { className: 'vt-l' }, ['서비스', name]), el('label', { className: 'vt-l' }, ['카테고리', cat]),
      el('label', { className: 'vt-l' }, ['아이디', user]), el('label', { className: 'vt-l' }, ['비밀번호', pw]),
      el('label', { className: 'vt-l' }, ['사이트 링크', url]), el('label', { className: 'vt-l' }, ['사용 담당자', owner]), el('label', { className: 'vt-l' }, ['메모', memo]), err,
    ], [isNew ? null : both, el('button', { className: 'btn', text: '닫기', onclick: () => L.remove() }), save]);
    save.onclick = async () => {
      if (!name.value.trim()) { err.textContent = '서비스 이름을 입력하세요'; return; }
      const body = { name: name.value.trim(), category: cat.value, url: url.value.trim() || null, username: user.value.trim() || null, password: pw.value || null,
        owner: owner.value.trim() || null, memo: memo.value.trim() || null };
      save.disabled = true; save.textContent = '저장 중…'; err.textContent = '';
      const { error } = isNew ? await sb.from('vault_accounts').insert(body) : await sb.from('vault_accounts').update(body).eq('id', row.id);
      if (error) { err.textContent = '저장 실패: ' + error.message; save.disabled = false; save.textContent = '저장'; return; }
      L.remove(); toast('저장했습니다'); reload();
    };
    setTimeout(() => name.focus(), 0);
  }

  async function mount(box) {
    box.replaceChildren(el('div', { className: 'hint', text: '불러오는 중…' }));
    const { data, error } = await sb.from('vault_accounts').select('id,category,name,url,memo,owner').order('name').limit(1000);
    if (error) { box.replaceChildren(el('div', { className: 'hint', text: '불러오지 못했습니다: ' + error.message + ' (sql/20261229-vault.sql 실행 여부 확인)' })); return; }
    const rows = data || [];
    const cats = [...new Set([...CATS, ...rows.map((r) => r.category)])];
    let q = '', cur = '전체';
    const search = el('input', { className: 'fi', type: 'search', placeholder: '서비스·메모·담당자 검색', autocomplete: 'off' });
    const chips = el('div', { className: 'vt-cats' });
    const list = el('div', { className: 'card' });
    const reload = () => mount(box);
    const rowEl = (r) => el('div', { className: 'vt-row' }, [
      el('div', {}, [el('div', { className: 'vt-name' }, [r.name, el('span', { className: 'vt-tag', text: r.category })]),
        el('div', { className: 'vt-sub', text: [r.owner && `담당 ${r.owner}`, r.memo].filter(Boolean).join(' · ') || ' ' })]),
      el('button', { className: 'btn', text: '보기', onclick: () => editor(r, cats, reload) }),
    ]);
    const draw = () => {
      chips.replaceChildren(...['전체', ...cats].map((c) => el('button', { className: 'vt-cat' + (c === cur ? ' on' : ''), text: c === '전체' ? `전체 ${rows.length}` : `${c} ${rows.filter((r) => r.category === c).length}`, onclick: () => { cur = c; draw(); } })));
      const t = q.trim().toLowerCase();
      const hit = rows.filter((r) => (cur === '전체' || r.category === cur) && (!t || [r.name, r.category, r.memo, r.owner, r.url].some((x) => (x || '').toLowerCase().includes(t))));
      list.replaceChildren(...(hit.length ? hit.map(rowEl) : [el('div', { className: 'vt-empty', text: rows.length ? '검색 결과가 없습니다' : '아직 등록된 계정이 없습니다. [+ 계정 추가]로 등록하세요.' })]));
    };
    search.oninput = () => { q = search.value; draw(); };
    box.replaceChildren(
      el('div', { className: 'vt-top' }, [search, el('button', { className: 'btn primary', text: '+ 계정 추가', onclick: () => editor(null, cats, reload) })]),
      chips, list,
      el('div', { className: 'hint', text: '아이디·비밀번호는 암호화되어 저장되고, [보기]를 열 때마다 열람 기록이 남습니다.' }),
    );
    draw();
  }

  window.CRM_VAULT = { mount };
})();
