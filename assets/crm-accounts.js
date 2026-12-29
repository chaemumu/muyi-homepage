// ── 계정 관리 (마스터 전용): 관리자 목록 · 비밀번호 재설정 메일 · 임시 비밀번호 지정 ──
// 서버: Edge Function `admin-users` (마스터 여부를 서버에서 다시 확인, service_role은 서버에만)
// 화면: window.CRM_ACCOUNTS.mount(container). admin.html의 sb·el·toast 사용
(function () {
  const css = `
.ac-card{padding:0}
.ac-card .tbl td{white-space:nowrap}
.ac-acts{display:flex;gap:6px;justify-content:flex-end}
.ac-role{font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;background:var(--muted);color:var(--t2)}
.ac-role.master{background:var(--brand);color:#fff}
.ac-dim{color:var(--t3);font-size:12px}
.ac-pm{width:420px;max-width:100%;background:var(--surface);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.2);display:flex;flex-direction:column}
.ac-pm .ac-h{padding:16px 18px;border-bottom:1px solid var(--line);font-weight:700;font-size:15px}
.ac-pm .ac-b{padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.ac-pm .ac-f{padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end}
.ac-pw{display:flex;gap:6px}.ac-pw .fi{flex:1;font-family:ui-monospace,Menlo,monospace;font-size:14px;letter-spacing:.5px}
.ac-err{color:var(--red);font-size:12px;min-height:16px}
.ac-tbl-wrap{overflow-x:auto}
.ac-tbl tbody tr{cursor:default}
.ac-tbl td:last-child{max-width:none;overflow:visible}
.ac-top{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
.ac-top .hint{flex:1;min-width:220px}
.ac-id{display:flex;align-items:center;gap:6px}.ac-id .fi{flex:1;min-width:0}.ac-id span{color:var(--t2);font-weight:700;white-space:nowrap}
.ac-lbl{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--t2)}
.ac-wait{font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;background:#FEF3C7;color:#92400E;margin-left:6px}
.ac-roles{display:flex;gap:8px}.ac-roles label{flex:1;display:flex;gap:6px;align-items:center;padding:9px 10px;border:1px solid var(--line);border-radius:8px;font-weight:600;color:var(--t1);cursor:pointer}
@media (max-width:700px){.ac-pm{width:100%}.ac-tbl tr>:nth-child(2),.ac-tbl tr>:nth-child(4){display:none}.ac-acts{flex-direction:column;align-items:flex-end;padding:6px 0}.ac-tbl td{height:auto}}`;
  if (!document.getElementById('ac-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'ac-css', textContent: css }));

  const call = async (body) => {
    const { data, error } = await sb.functions.invoke('admin-users', { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* 본문 없음 */ }
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  };
  const fmt = (t) => t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '로그인 기록 없음';
  // 헷갈리는 글자(0 O l 1 I) 제외한 임시 비밀번호 10자
  const genPw = () => { const A = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(10)); return Array.from(r, (x) => A[x % A.length]).join(''); };

  function modal(title, kids, foot) {
    const L = el('div', { className: 'pm-layer' },
      el('div', { className: 'ac-pm' }, [el('div', { className: 'ac-h', text: title }), el('div', { className: 'ac-b' }, kids), el('div', { className: 'ac-f' }, foot)]));
    const esc = (e) => { if (e.key === 'Escape') { L.remove(); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
    document.body.appendChild(L);
    return L;
  }

  function resetMail(u) {
    const err = el('div', { className: 'ac-err' });
    const send = el('button', { className: 'btn primary', text: '메일 보내기' });
    const L = modal(`${u.name} · 재설정 메일`, [
      el('div', { text: `${[...new Set([u.contact_email, u.email].filter(Boolean))].join(' · ')} 로 비밀번호 재설정 링크를 보냅니다.` }),
      el('div', { className: 'ac-dim', text: '로그인 이메일과 등록된 연락 메일 둘 다로 보냅니다(보내는 곳 noreply@muyi.co.kr). 안 보이면 스팸함도 확인하게 하세요. 받은 사람이 링크를 눌러 새 비밀번호를 정하고, 새 비밀번호로 다시 로그인합니다. 링크를 쓰기 전까지 지금 비밀번호는 그대로입니다. 같은 사람에게는 1분에 한 번만 보낼 수 있습니다.' }), err,
    ], [el('button', { className: 'btn', text: '취소', onclick: () => L.remove() }), send]);
    send.onclick = async () => {
      send.disabled = true; send.textContent = '보내는 중…'; err.textContent = '';
      try { const r = await call({ action: 'send_reset', user_id: u.user_id }); L.remove(); toast(`${u.name}님 재설정 메일 발송: ${(r.to || []).join(', ')}`); }
      catch (e) { err.textContent = e.message; send.disabled = false; send.textContent = '메일 보내기'; }
    };
  }

  function tempPw(u) {
    const input = el('input', { className: 'fi', value: genPw(), autocomplete: 'off', spellcheck: false });
    const err = el('div', { className: 'ac-err' });
    const save = el('button', { className: 'btn primary', text: '비밀번호 변경' });
    const L = modal(`${u.name} · 임시 비밀번호`, [
      el('div', { text: `${u.email} 계정의 비밀번호를 아래 값으로 바로 바꿉니다.` }),
      el('div', { className: 'ac-pw' }, [input,
        el('button', { className: 'btn', text: '새로 만들기', onclick: () => { input.value = genPw(); } }),
        el('button', { className: 'btn', text: '복사', onclick: () => navigator.clipboard.writeText(input.value).then(() => toast('복사했습니다'), () => toast('복사 실패: 직접 선택해 복사하세요')) })]),
      el('div', { className: 'ac-dim', text: '8자 이상. 바꾼 뒤 본인에게 전달하고, 로그인 후 재설정 메일로 직접 바꾸도록 안내하세요.' }), err,
    ], [el('button', { className: 'btn', text: '취소', onclick: () => L.remove() }), save]);
    save.onclick = async () => {
      const pw = input.value.trim();
      if (pw.length < 8) { err.textContent = '8자 이상 입력하세요'; return; }
      save.disabled = true; save.textContent = '변경 중…'; err.textContent = '';
      try {
        await call({ action: 'set_password', user_id: u.user_id, password: pw });
        navigator.clipboard?.writeText(pw).catch(() => {});
        L.remove(); toast(`${u.name}님 비밀번호를 바꿨습니다 (클립보드에 복사됨)`);
      } catch (e) { err.textContent = e.message; save.disabled = false; save.textContent = '비밀번호 변경'; }
    };
    setTimeout(() => input.select(), 0);
  }

  function invite(reload) {
    const local = el('input', { className: 'fi', placeholder: '아이디', autocomplete: 'off', spellcheck: false, inputMode: 'email', autocapitalize: 'none' });
    const name = el('input', { className: 'fi', placeholder: '이름', autocomplete: 'off', maxLength: 30 });
    const contact = el('input', { className: 'fi', type: 'email', placeholder: '선택 · 실제로 쓰는 메일 (예: gmail)', autocomplete: 'off' });
    const radios = ['admin', 'master'].map((v) => el('input', { type: 'radio', name: 'ac-role', value: v, checked: v === 'admin' }));
    const err = el('div', { className: 'ac-err' });
    const send = el('button', { className: 'btn primary', text: '초대 메일 보내기' });
    const L = modal('계정 생성 (초대)', [
      el('label', { className: 'ac-lbl' }, ['아이디', el('div', { className: 'ac-id' }, [local, el('span', { text: '@muyi.co.kr' })])]),
      el('label', { className: 'ac-lbl' }, ['이름', name]),
      el('div', { className: 'ac-lbl' }, ['권한', el('div', { className: 'ac-roles' }, [
        el('label', {}, [radios[0], '관리자']), el('label', {}, [radios[1], '마스터'])])]),
      el('label', { className: 'ac-lbl' }, ['연락 메일 (선택)', contact]),
      el('div', { className: 'ac-dim', text: '아이디는 @muyi.co.kr 로만 만들어집니다. 초대 메일(noreply@muyi.co.kr)의 링크에서 비밀번호를 두 번 입력하면 가입이 끝납니다. @muyi.co.kr 메일함이 없으면 연락 메일을 적으세요 — 두 곳 모두로 보냅니다. 마스터는 정산·계정 관리까지 쓸 수 있으니 꼭 필요한 사람에게만 주세요.' }), err,
    ], [el('button', { className: 'btn', text: '취소', onclick: () => L.remove() }), send]);
    send.onclick = async () => {
      const id = local.value.trim().toLowerCase(), nm = name.value.trim();
      if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(id)) { err.textContent = '아이디는 영문 소문자·숫자·. _ - 만, 2자 이상'; return; }
      if (!nm) { err.textContent = '이름을 입력하세요'; return; }
      const role = radios.find((r) => r.checked).value;
      send.disabled = true; send.textContent = '보내는 중…'; err.textContent = '';
      try {
        const r = await call({ action: 'invite', local: id, name: nm, role, contact_email: contact.value.trim() });
        L.remove(); toast(`${nm}님 초대 메일 발송: ${(r.to || []).join(', ')}`); reload();
      } catch (e) { err.textContent = e.message; send.disabled = false; send.textContent = '초대 메일 보내기'; }
    };
    setTimeout(() => local.focus(), 0);
  }

  async function mount(box) {
    box.replaceChildren(el('div', { className: 'hint', text: '불러오는 중…' }));
    let users;
    try { users = (await call({ action: 'list' })).users || []; }
    catch (e) { box.replaceChildren(el('div', { className: 'hint', text: '불러오지 못했습니다: ' + e.message })); return; }
    const cards = {}; try { (await sb.from('admins').select('*')).data?.forEach((a) => { cards[a.user_id] = a; }); } catch { /* 명함 칸 없음 */ }
    const cardBtn = (u) => el('button', { className: 'btn', text: cards[u.user_id]?.card_phone || cards[u.user_id]?.card_email ? '명함 수정' : '명함 입력', onclick: () => {
      const go = () => window.CRM_QUOTE.cardModal(cards[u.user_id] || { user_id: u.user_id, name: u.name }, () => mount(box));
      if (window.CRM_QUOTE) go(); else loadScript('/assets/crm-quote.js?v=1').then(go).catch(() => toast('명함 화면을 불러오지 못했습니다')); } });
    const rows = users.map((u) => el('tr', {}, [
      el('td', { className: 'name' }, [el('strong', { text: u.name || '-' }), u.confirmed ? null : el('span', { className: 'ac-wait', text: '가입 대기' })]),
      el('td', { text: u.email || '-' }),
      el('td', {}, el('span', { className: 'ac-role' + (u.role === 'master' ? ' master' : ''), text: u.role === 'master' ? '마스터' : '관리자' })),
      el('td', { className: 'ac-dim', text: fmt(u.last_sign_in_at) }),
      el('td', {}, el('div', { className: 'ac-acts' }, [
        cardBtn(u),
        el('button', { className: 'btn', text: '재설정 메일', onclick: () => resetMail(u) }),
        el('button', { className: 'btn', text: '임시 비밀번호', onclick: () => tempPw(u) }),
      ])),
    ]));
    box.replaceChildren(
      el('div', { className: 'ac-top' }, [
        el('div', { className: 'hint', text: '새 팀원: [계정 생성]으로 초대 메일을 보내세요. 비밀번호를 잊은 팀원: [재설정 메일]로 본인이 새로 정하게 하거나, 메일을 못 받는 경우 [임시 비밀번호]로 바로 바꿔 전달하세요. [가입 대기]는 초대 링크를 아직 안 쓴 계정이며 [재설정 메일]로 다시 보낼 수 있습니다.' }),
        el('button', { className: 'btn primary', text: '+ 계정 생성', onclick: () => invite(() => mount(box)) }),
      ]),
      el('div', { className: 'card ac-card' }, el('div', { className: 'ac-tbl-wrap' }, el('table', { className: 'tbl ac-tbl' }, [
        el('thead', {}, el('tr', {}, ['이름', '이메일', '권한', '마지막 로그인', ''].map((t) => el('th', { text: t })))),
        el('tbody', {}, rows),
      ]))),
    );
  }

  window.CRM_ACCOUNTS = { mount };
})();
