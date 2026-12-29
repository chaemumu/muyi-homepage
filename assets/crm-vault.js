// ── 계정 보관함 (마스터 전용): 외부 서비스 아이디·비밀번호 암호화 보관 + 검색 + 복사 ──
// DB: vault_accounts(아이디·비밀번호·추가 항목은 'enc:' 암호문) · vault_reveal(id) RPC(마스터만, 열람 기록) — sql/20261229-vault.sql
// 화면: window.CRM_VAULT.mount(container). admin.html의 sb·el·toast 사용
(function () {
  const css = `
.vt-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.vt-top .fi{flex:1;min-width:200px;height:40px;font-size:15px}
.vt-cats{display:flex;gap:6px;flex-wrap:wrap}
.vt-cat{height:32px;padding:0 12px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--t2);font-size:13px;font-weight:600;cursor:pointer}
.vt-cat.on{background:var(--accent);border-color:var(--accent);color:#fff}
.vt-list{display:flex;flex-direction:column}
.vt-row{display:grid;grid-template-columns:minmax(0,1.4fr) auto;gap:8px 14px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line)}
.vt-row:last-child{border-bottom:0}
.vt-name{font-size:15px;font-weight:700;color:var(--t1);display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.vt-sub{font-size:12.5px;color:var(--t3);margin-top:3px;overflow-wrap:anywhere}
.vt-tag{font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;background:var(--muted);color:var(--t2)}
.vt-old{background:#FEF3C7;color:#92400E}
.vt-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.vt-acts .btn{text-decoration:none;display:inline-flex;align-items:center;height:34px;padding:0 11px;font-size:13px}
.vt-pm{width:480px;max-width:100%;max-height:92vh;background:var(--surface);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.2);display:flex;flex-direction:column}
.vt-pm .h{padding:16px 18px;border-bottom:1px solid var(--line);font-weight:700;font-size:15px}
.vt-pm .b{padding:16px 18px;display:flex;flex-direction:column;gap:10px;overflow:auto}
.vt-pm .f{padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end}
.vt-l{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--t2)}
.vt-l .fi,.vt-l textarea{font-size:14px;font-weight:400}
.vt-x{display:grid;grid-template-columns:1fr 1.4fr auto;gap:6px}
.vt-err{color:var(--red);font-size:12px;min-height:16px}
.vt-empty{padding:28px 16px;text-align:center;color:var(--t3);font-size:14px}
@media (max-width:700px){.vt-row{grid-template-columns:1fr}.vt-acts{justify-content:flex-start}.vt-acts .btn{height:40px;flex:1 1 auto}.vt-pm{width:100%}.vt-x{grid-template-columns:1fr}}`;
  if (!document.getElementById('vt-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'vt-css', textContent: css }));

  const CATS = ['체험단', 'CPA·접수', '광고', '배포·기자단', 'SNS·카카오', '호스팅·개발', '업무도구', '기타'];
  const STALE_DAYS = 90;
  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const daysSince = (d) => d ? Math.floor((Date.now() - new Date(d + 'T00:00:00+09:00').getTime()) / 864e5) : null;
  const copy = (txt, what) => navigator.clipboard.writeText(txt).then(() => toast(what + ' 복사했습니다'), () => toast('복사 실패: 직접 선택해 복사하세요'));

  async function reveal(id) {
    const { data, error } = await sb.rpc('vault_reveal', { p_id: id });
    if (error) throw new Error(error.message);
    const r = Array.isArray(data) ? data[0] : data;
    let extra = []; try { extra = JSON.parse(r?.extra || '[]'); } catch { /* 형식 깨짐 */ }
    return { username: r?.username || '', password: r?.password || '', extra };
  }

  function modal(title, kids, foot) {
    const L = el('div', { className: 'pm-layer' }, el('div', { className: 'vt-pm' }, [el('div', { className: 'h', text: title }), el('div', { className: 'b' }, kids), el('div', { className: 'f' }, foot)]));
    const esc = (e) => { if (e.key === 'Escape') { L.remove(); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
    document.body.appendChild(L);
    return L;
  }

  async function editor(row, cats, reload) {
    const isNew = !row;
    let sec = { username: '', password: '', extra: [] };
    if (!isNew) { try { sec = await reveal(row.id); } catch (e) { toast('불러오지 못했습니다: ' + e.message); return; } }
    const f = (ph, v, extra = {}) => el('input', { className: 'fi', placeholder: ph, value: v || '', autocomplete: 'off', spellcheck: false, ...extra });
    const name = f('서비스 이름 (예: 리뷰노트)', row?.name), url = f('사이트 링크', row?.url, { type: 'url' });
    const user = f('아이디', sec.username), pw = f('비밀번호', sec.password), owner = f('사용 담당자 (선택)', row?.owner);
    const cat = el('select', { className: 'fi' }, cats.map((c) => el('option', { value: c, text: c, selected: c === (row?.category || cats[0]) })));
    const memo = el('textarea', { className: 'fi', rows: 3, placeholder: '메모 (예: QR 로그인 가능, 카톡으로 진행)', value: row?.memo || '' });
    const xbox = el('div', { className: 'b', style: 'padding:0' });
    const addX = (x = { label: '', value: '' }) => {
      const l = f('항목 (예: FTP 비밀번호)', x.label), v = f('값', x.value); const r = el('div', { className: 'vt-x' }, [l, v, el('button', { className: 'btn', type: 'button', text: '삭제', onclick: () => r.remove() })]);
      r._get = () => ({ label: l.value.trim(), value: v.value.trim() }); xbox.append(r);
    };
    sec.extra.forEach(addX);
    const err = el('div', { className: 'vt-err' }), save = el('button', { className: 'btn primary', text: '저장' });
    const L = modal(isNew ? '계정 추가' : '계정 수정', [
      el('label', { className: 'vt-l' }, ['서비스', name]), el('label', { className: 'vt-l' }, ['카테고리', cat]), el('label', { className: 'vt-l' }, ['사이트 링크', url]),
      el('label', { className: 'vt-l' }, ['아이디', user]), el('label', { className: 'vt-l' }, ['비밀번호', pw]),
      el('div', { className: 'vt-l' }, ['추가 항목 (FTP·DB 등, 암호화됨)', xbox, el('button', { className: 'btn', type: 'button', text: '+ 항목 추가', onclick: () => addX() })]),
      el('label', { className: 'vt-l' }, ['사용 담당자', owner]), el('label', { className: 'vt-l' }, ['메모', memo]),
      el('div', { className: 'ac-dim', text: '아이디·비밀번호·추가 항목은 암호화되어 저장되고, 볼 때마다 열람 기록이 남습니다.' }), err,
    ], [el('button', { className: 'btn', text: '취소', onclick: () => L.remove() }), save]);
    save.onclick = async () => {
      if (!name.value.trim()) { err.textContent = '서비스 이름을 입력하세요'; return; }
      const ex = [...xbox.children].map((r) => r._get()).filter((x) => x.label || x.value);
      const body = { name: name.value.trim(), category: cat.value, url: url.value.trim() || null, username: user.value.trim() || null, password: pw.value || null,
        extra: ex.length ? JSON.stringify(ex) : null, owner: owner.value.trim() || null, memo: memo.value.trim() || null };
      if (isNew) body.verified_at = today();
      save.disabled = true; save.textContent = '저장 중…'; err.textContent = '';
      const { error } = isNew ? await sb.from('vault_accounts').insert(body) : await sb.from('vault_accounts').update(body).eq('id', row.id);
      if (error) { err.textContent = '저장 실패: ' + error.message; save.disabled = false; save.textContent = '저장'; return; }
      L.remove(); toast('저장했습니다'); reload();
    };
    setTimeout(() => name.focus(), 0);
  }

  async function mount(box) {
    box.replaceChildren(el('div', { className: 'hint', text: '불러오는 중…' }));
    const { data, error } = await sb.from('vault_accounts').select('id,category,name,url,memo,owner,verified_at,created_at').order('name').limit(1000);
    if (error) { box.replaceChildren(el('div', { className: 'hint', text: '불러오지 못했습니다: ' + error.message + ' (sql/20261229-vault.sql 실행 여부 확인)' })); return; }
    const rows = data || [];
    const cats = [...new Set([...CATS, ...rows.map((r) => r.category)])];
    let q = '', cur = '전체';
    const search = el('input', { className: 'fi', type: 'search', placeholder: '서비스·메모·담당자 검색', autocomplete: 'off' });
    const chips = el('div', { className: 'vt-cats' });
    const list = el('div', { className: 'card vt-list' });
    const reload = () => mount(box);
    const draw = () => {
      chips.replaceChildren(...['전체', ...cats].map((c) => el('button', { className: 'vt-cat' + (c === cur ? ' on' : ''), text: c === '전체' ? `전체 ${rows.length}` : `${c} ${rows.filter((r) => r.category === c).length}`, onclick: () => { cur = c; draw(); } })));
      const t = q.trim().toLowerCase();
      const hit = rows.filter((r) => (cur === '전체' || r.category === cur) && (!t || [r.name, r.category, r.memo, r.owner, r.url].some((x) => (x || '').toLowerCase().includes(t))));
      list.replaceChildren(...(hit.length ? hit.map(rowEl) : [el('div', { className: 'vt-empty', text: rows.length ? '검색 결과가 없습니다' : '아직 등록된 계정이 없습니다. [+ 계정 추가]로 노션 계정을 옮겨 주세요.' })]));
    };
    const rowEl = (r) => {
      const age = daysSince(r.verified_at), old = age == null || age > STALE_DAYS;
      const secret = (key, what) => async () => { try { const s = await reveal(r.id); if (!s[key]) { toast(what + ' 값이 비어 있습니다'); return; } copy(s[key], what); } catch (e) { toast('열람 실패: ' + e.message); } };
      return el('div', { className: 'vt-row' }, [
        el('div', {}, [
          el('div', { className: 'vt-name' }, [r.name, el('span', { className: 'vt-tag', text: r.category }), old ? el('span', { className: 'vt-tag vt-old', text: age == null ? '확인 필요 · 확인일 없음' : `확인 필요 · ${age}일 전` }) : null]),
          el('div', { className: 'vt-sub', text: [r.owner && `담당 ${r.owner}`, r.memo, r.verified_at && `확인 ${r.verified_at}`].filter(Boolean).join(' · ') || ' ' }),
        ]),
        el('div', { className: 'vt-acts' }, [
          el('button', { className: 'btn', text: '아이디 복사', onclick: secret('username', '아이디') }),
          el('button', { className: 'btn', text: '비밀번호 복사', onclick: secret('password', '비밀번호') }),
          r.url ? el('a', { className: 'btn', text: '사이트 열기', href: r.url, target: '_blank', rel: 'noopener noreferrer' }) : null,
          el('button', { className: 'btn', text: '보기·수정', onclick: () => editor(r, cats, reload) }),
          el('button', { className: 'btn', text: '확인 완료', onclick: async () => { const { error: e } = await sb.from('vault_accounts').update({ verified_at: today() }).eq('id', r.id); if (e) toast('저장 실패: ' + e.message); else { toast('확인일을 오늘로 바꿨습니다'); reload(); } } }),
        ]),
      ]);
    };
    search.oninput = () => { q = search.value; draw(); };
    box.replaceChildren(
      el('div', { className: 'vt-top' }, [search, el('button', { className: 'btn primary', text: '+ 계정 추가', onclick: () => editor(null, cats, reload) })]),
      chips, list,
      el('div', { className: 'hint', text: `아이디·비밀번호는 암호화되어 저장되고 목록에는 나오지 않습니다. 복사·보기 때마다 열람 기록이 남습니다. 로그인 확인 후 ${STALE_DAYS}일이 지나면 [확인 필요]가 붙습니다.` }),
    );
    draw();
  }

  window.CRM_VAULT = { mount };
})();
