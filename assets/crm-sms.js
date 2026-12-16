// ── 문자 보내기 (알리고): 업체 목록·상세에서 열림. 발송은 Edge Function sms-send (수신거부·중복 제외, 광고 표기·야간 차단은 서버에서 강제) ──
// admin.html의 sb·el·me·toast 사용. window.CRM_SMS.open({ title, load: async () => [{ company_id, name, phone }] })
// 채널: 문자(sms-send) · 카카오 친구톡/알림톡(kakao-send — 연동 키·실발송 스위치 없으면 화면만 보이고 발송 불가). 알림톡 템플릿: crm_settings 'kakao_config'.tpls [{name, code, body}], 실발송 스위치: .enabled
// 템플릿: crm_settings 'sms_templates' [{name, body}] · 수신거부 문구: crm_settings 'sms_config'.optout · 기록: sms_logs / 수신거부: sms_optout
(function () {
  const digits = (s) => String(s ?? '').replace(/\D/g, '');
  const okPhone = (d) => /^01[016789]\d{7,8}$/.test(d);
  const bytes = (s) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 1 : 2), 0);
  const kstHour = () => Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false })) % 24;
  if (!document.getElementById('crm-sms-css')) {
    const st = document.createElement('style'); st.id = 'crm-sms-css';
    st.textContent = `
.sm-pm{width:min(980px,100%)!important}
.sm-body{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;padding:16px 20px 20px;overflow-y:auto;min-height:0;flex:1}
.sm-col{display:grid;gap:12px;align-content:start}
.sm-kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.sm-kpi div{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}
.sm-kpi small{display:block;font-size:11px;color:var(--t3)}
.sm-kpi b{font-size:20px;font-variant-numeric:tabular-nums}
.sm-kpi .bad b{color:var(--red)}
.sm-tpl{display:flex;gap:6px;flex-wrap:wrap}
.sm-tpl button{height:30px;padding:0 12px;border:1px solid var(--line);border-radius:15px;background:var(--surface);font-size:12px;font-weight:600;color:var(--t2)}
.sm-tpl button:hover{border-color:var(--accent);color:var(--accent)}
.sm-text{min-height:180px;font-family:inherit;line-height:1.55}
.sm-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--t3)}
.sm-bar .sp{margin-left:auto}
.sm-phone{position:relative;border-radius:28px;padding:14px;background:#111;box-shadow:0 14px 40px rgba(0,0,0,.2)}
.sm-screen{border-radius:18px;background:#EEF0F4;padding:16px 12px;min-height:420px;display:grid;align-content:start;gap:8px}
.sm-from{font-size:11px;color:#6B6B76;text-align:center}
.sm-bubble{justify-self:start;max-width:92%;background:#fff;border-radius:16px 16px 16px 4px;padding:10px 12px;font-size:13px;line-height:1.5;white-space:pre-wrap;word-break:break-word;color:#14141B;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.sm-type{justify-self:start;font-size:11px;font-weight:700;color:#6B6B76}
.sm-warn{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--amber) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--amber) 30%,var(--line));font-size:12px;color:var(--t2)}
.sm-warn img{width:44px;height:auto;flex:none}
.sm-ok{display:grid;justify-items:center;gap:8px;padding:30px;text-align:center}
.sm-ok img{width:130px}
.sm-ok b{font-size:18px}
.sm-ch{display:flex;gap:4px;padding:3px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);width:max-content;max-width:100%;flex-wrap:wrap}
.sm-ch button{height:32px;padding:0 14px;border:0;border-radius:8px;background:transparent;font-size:13px;font-weight:600;color:var(--t2)}
.sm-ch button.on{background:var(--surface);color:var(--accent);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.sm-note{padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);font-size:12px;line-height:1.5;color:var(--t2)}
.sm-row{display:flex;gap:6px;align-items:center}
.sm-row .fi{flex:1;min-width:0}
@media (max-width:900px){.sm-body{grid-template-columns:1fr}}
`;
    document.head.appendChild(st);
  }

  async function open({ title, load, text: preset, ad: adDefault = true }) {
    const L = el('div', { className: 'pm-layer' });
    const onKey = (e) => { if (e.key === 'Escape' && document.body.lastElementChild === L) close(); };
    const close = () => { document.removeEventListener('keydown', onKey); L.remove(); };
    document.addEventListener('keydown', onKey);
    const box = el('div', { className: 'pm sm-pm' }, [el('div', { className: 'pm-h' }, [el('h3', { text: `문자 보내기 · ${title}` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: close })]), el('div', { className: 'sm-body' }, el('div', { className: 'hint', text: '받는 사람 불러오는 중…' }))]);
    L.append(box); document.body.append(L);
    const body = box.querySelector('.sm-body');
    const [list, cfg, tpl, oo, kc] = await Promise.all([load(), sb.from('crm_settings').select('value').eq('key', 'sms_config').maybeSingle(), sb.from('crm_settings').select('value').eq('key', 'sms_templates').maybeSingle(), sb.from('sms_optout').select('phone'), sb.from('crm_settings').select('value').eq('key', 'kakao_config').maybeSingle()]);
    let ch = 'sms'; // 'sms' | 'friend'(친구톡·광고) | 'alimtalk'(알림톡·승인 템플릿)
    let kakaoTpls = Array.isArray(kc.data?.value?.tpls) ? kc.data.value.tpls : [];
    let tplCode = '';
    const K = { configured: false, enabled: false }; // 서버(kakao-send status)가 알려줌
    sb.functions.invoke('kakao-send', { body: { action: 'status' } }).then(({ data }) => { if (data) { K.configured = !!data.configured; K.enabled = !!data.enabled; paint(); } }).catch(() => {});
    const opt = new Set((oo.data || []).map((x) => x.phone));
    const C = { optout: cfg.data?.value?.optout || '', sign: cfg.data?.value?.sign || '무이(MUYI)' };
    let templates = Array.isArray(tpl.data?.value) ? tpl.data.value : [];
    const seen = new Set();
    const valid = [], bad = { nophone: 0, dup: 0, opt: 0 };
    list.forEach((t) => { const d = digits(t.phone); if (!okPhone(d)) { bad.nophone++; return; } if (seen.has(d)) { bad.dup++; return; } if (opt.has(d)) { bad.opt++; return; } seen.add(d); valid.push({ ...t, phone: d }); });

    const text = el('textarea', { className: 'fi sm-text', value: preset ?? templates[0]?.body ?? '', placeholder: '내용 — #{업체명} 은 업체마다 자동으로 바뀝니다' });
    const ad = el('input', { type: 'checkbox', checked: adDefault });
    const isAd = () => ch === 'friend' || (ch === 'sms' && ad.checked);
    const optIn = el('input', { className: 'fi', value: C.optout, placeholder: '무료거부 080-000-0000' });
    const testIn = el('input', { className: 'fi', type: 'tel', placeholder: '내 번호로 테스트 (010-…)' });
    const meter = el('span');
    const preview = el('div', { className: 'sm-bubble' }), ptype = el('div', { className: 'sm-type' });
    const compose = (name) => { const t = text.value.trim().replaceAll('#{업체명}', name || '사장님'); return isAd() ? `(광고) ${t}\n\n${optIn.value.trim()}` : t; };
    const night = () => { const h = kstHour(); return h >= 21 || h < 8; };
    const warn = el('div', { className: 'sm-warn' });
    const codeIn = el('input', { className: 'fi', placeholder: '알림톡 템플릿 코드 (알리고 승인 코드)' });
    codeIn.addEventListener('input', () => { tplCode = codeIn.value; paint(); });
    const codeRow = el('div', { className: 'sm-row' }, [codeIn]);
    const note = el('div', { className: 'sm-note' });
    const chBox = el('div', { className: 'sm-ch' });
    const paint = () => {
      const kk = ch !== 'sms', m = compose(valid[0]?.name || '업체명'), b = bytes(m);
      ad.checked = ch === 'friend' ? true : ch === 'alimtalk' ? false : ad.checked; ad.disabled = kk;
      preview.textContent = m; ptype.textContent = kk ? `${ch === 'friend' ? '카카오 친구톡 (광고)' : '카카오 알림톡'} · ${m.length.toLocaleString()}자 / 1,000자` : `${b > 90 ? 'LMS 장문' : 'SMS 단문'} · ${b.toLocaleString()} / ${b > 90 ? '2,000' : '90'} byte`;
      meter.textContent = kk ? `${m.length.toLocaleString()}자` : `${b.toLocaleString()} byte · ${b > 90 ? 'LMS' : 'SMS'}`;
      const ready = !kk || K.configured, live = !kk || K.enabled;
      const issues = [isAd() && (!optIn.value.trim() || /000-0000/.test(optIn.value)) && '광고 메시지에는 080 무료수신거부 번호가 꼭 필요해요', isAd() && night() && '지금은 밤 9시~아침 8시라 광고 메시지를 보낼 수 없어요', !kk && b > 2000 && '2,000byte를 넘었어요', kk && m.length > 1000 && '1,000자를 넘었어요', ch === 'alimtalk' && !tplCode.trim() && '승인된 알림톡 템플릿 코드를 넣어주세요'].filter(Boolean);
      warn.hidden = !issues.length; warn.replaceChildren(el('img', { src: '/assets/brand/muyi-char-cry.webp', alt: '' }), el('div', { text: issues.join(' · ') }));
      note.hidden = !kk; note.textContent = !kk ? '' : !ready ? '카카오 연동 전이에요. 알리고 카카오 발신 프로필 키(KAKAO_SENDER_KEY)가 등록되면 발송할 수 있어요. 지금은 화면만 미리 볼 수 있어요.' : !live ? '카카오 실발송은 꺼져 있어요(DB 정리 후 켜기). 테스트 발송(내 번호 1건)만 가능해요.' : ch === 'friend' ? '친구톡은 채널을 추가한 친구에게만 도착하고, 광고라 (광고) 표기·080 수신거부가 자동으로 붙어요.' : '알림톡은 카카오 승인 템플릿과 내용이 같아야 보내져요. 광고 문구는 넣을 수 없어요.';
      send.disabled = !!issues.length || !valid.length || !text.value.trim() || !ready || !live;
      test.disabled = !ready;
      send.textContent = `${valid.length.toLocaleString()}명에게 보내기`;
      chBox.replaceChildren(...[['sms', '문자'], ['friend', '카카오 친구톡'], ['alimtalk', '카카오 알림톡']].map(([k, t]) => el('button', { type: 'button', className: ch === k ? 'on' : '', text: t, onclick: () => { ch = k; paintTpl(); paint(); } })));
      codeRow.hidden = ch !== 'alimtalk';
    };
    [text, optIn].forEach((x) => x.addEventListener('input', paint)); ad.onchange = paint;
    const tplBox = el('div', { className: 'sm-tpl' });
    const paintTpl = () => ch === 'alimtalk'
      ? tplBox.replaceChildren(...kakaoTpls.map((t) => el('button', { type: 'button', text: t.name, onclick: () => { text.value = t.body; tplCode = t.code; codeIn.value = t.code; paint(); } })),
        el('button', { type: 'button', text: '+ 지금 내용 알림톡 템플릿으로 저장', onclick: async () => { const n = prompt('템플릿 이름'); if (!n || !tplCode.trim()) { if (n) toast('템플릿 코드를 먼저 넣어주세요'); return; } kakaoTpls = [...kakaoTpls.filter((x) => x.name !== n), { name: n, code: tplCode.trim(), body: text.value }]; const { error } = await sb.from('crm_settings').upsert({ key: 'kakao_config', value: { ...(kc.data?.value || {}), tpls: kakaoTpls }, updated_at: new Date().toISOString() }); toast(error ? '저장 실패: ' + error.message : '알림톡 템플릿 저장'); paintTpl(); } }))
      : tplBox.replaceChildren(...templates.map((t) => el('button', { type: 'button', text: t.name, onclick: () => { text.value = t.body; paint(); } })),
      el('button', { type: 'button', text: '+ 지금 내용 템플릿으로 저장', onclick: async () => { const n = prompt('템플릿 이름'); if (!n) return; templates = [...templates.filter((x) => x.name !== n), { name: n, body: text.value }]; const { error } = await sb.from('crm_settings').upsert({ key: 'sms_templates', value: templates, updated_at: new Date().toISOString() }); toast(error ? '저장 실패: ' + error.message : '템플릿 저장'); paintTpl(); } }));
    paintTpl();
    const insertName = el('button', { className: 'btn sm', type: 'button', text: '#{업체명} 넣기', onclick: () => { const p = text.selectionStart ?? text.value.length; text.setRangeText('#{업체명}', p, text.selectionEnd ?? p, 'end'); text.focus(); paint(); } });
    const saveOpt = el('button', { className: 'btn sm', type: 'button', text: '저장', onclick: async () => { const { error } = await sb.from('crm_settings').upsert({ key: 'sms_config', value: { ...C, optout: optIn.value.trim() }, updated_at: new Date().toISOString() }); toast(error ? '저장 실패: ' + error.message : '수신거부 문구 저장'); } });
    const call = async (payload) => { const { data, error } = await sb.functions.invoke(ch === 'sms' ? 'sms-send' : 'kakao-send', { body: ch === 'sms' ? payload : { ...payload, mode: ch, tpl_code: tplCode.trim() } }); if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch {} throw new Error(m); } return data; };
    const test = el('button', { className: 'btn sm', type: 'button', text: '테스트 발송', onclick: async () => {
      if (!okPhone(digits(testIn.value))) { toast('테스트 받을 휴대폰 번호를 넣어주세요'); return; }
      test.disabled = true; try { const r = await call({ action: 'send', text: text.value, ad: ad.checked, test_phone: testIn.value, targets: valid.slice(0, 1) }); toast(r.sent ? (ch === 'sms' ? '테스트 문자 보냄' : '테스트 카톡 보냄') : '테스트 실패: ' + (r.errors || []).join(', ')); } catch (e) { toast('테스트 실패: ' + e.message); } paint();
    } });
    const send = el('button', { className: 'btn primary lg', type: 'button', onclick: async () => {
      if (!confirm(`${valid.length.toLocaleString()}명에게 ${ch === 'sms' ? '문자' : ch === 'friend' ? '카카오 친구톡' : '카카오 알림톡'}을 보냅니다.\n\n${isAd() ? '(광고) 표기와 수신거부 문구가 붙습니다.' : '광고가 아닌 안내 메시지로 보냅니다. 영업·홍보 내용이면 광고를 켜 주세요.'}\n\n보낼까요?`)) return;
      send.disabled = true; send.textContent = '보내는 중…';
      try {
        const r = await call({ action: 'send', text: text.value, ad: ad.checked, targets: valid });
        body.replaceChildren(el('div', { className: 'sm-ok', style: 'grid-column:1/-1' }, [el('img', { src: r.failed ? '/assets/brand/muyi-char-cry.webp' : '/assets/brand/muyi-char-idea.webp', alt: '' }), el('b', { text: `${r.sent.toLocaleString()}건 발송${r.failed ? ` · 실패 ${r.failed}건` : ''}` }), el('span', { className: 'ca-hint', text: [r.skipped ? `제외 ${r.skipped}건 (수신거부·중복·번호 오류)` : '', ...(r.errors || [])].filter(Boolean).join(' · ') || '보낸 내용은 문자 발송 기록에 남습니다.' }), el('button', { className: 'btn', type: 'button', text: '닫기', onclick: close })]));
      } catch (e) { toast('발송 실패: ' + e.message); paint(); }
    } });
    const optAdd = el('input', { className: 'fi', type: 'tel', placeholder: '수신거부 번호 추가 (010-…)' });
    const optBtn = el('button', { className: 'btn sm', type: 'button', text: '추가', onclick: async () => { const d = digits(optAdd.value); if (!okPhone(d)) { toast('휴대폰 번호를 확인해주세요'); return; } const { error } = await sb.from('sms_optout').upsert({ phone: d, created_by: me }); if (error) { toast('저장 실패: ' + error.message); return; } toast('수신거부 등록 — 앞으로 이 번호는 자동 제외됩니다'); optAdd.value = ''; } });
    body.replaceChildren(
      el('div', { className: 'sm-col' }, [
        chBox,
        el('div', { className: 'sm-kpi' }, [el('div', {}, [el('small', { text: '보낼 사람' }), el('b', { text: valid.length.toLocaleString() })]), el('div', { className: bad.nophone ? 'bad' : '' }, [el('small', { text: '번호 없음·유선' }), el('b', { text: bad.nophone })]), el('div', {}, [el('small', { text: '수신거부·중복 제외' }), el('b', { text: bad.opt + bad.dup })])]),
        el('div', {}, [el('span', { className: 'lbl', text: '템플릿' }), tplBox]),
        text,
        codeRow,
        note,
        el('div', { className: 'sm-bar' }, [insertName, el('label', { className: 'sm-row' }, [ad, '광고 (영업·홍보 문자면 켜기)']), el('span', { className: 'sp' }), meter]),
        el('label', {}, [el('span', { className: 'lbl', text: '무료 수신거부 문구 (광고 문자 끝에 자동으로 붙음)' }), el('div', { className: 'sm-row' }, [optIn, saveOpt])]),
        warn,
        el('div', { className: 'sm-row' }, [testIn, test]),
        el('div', { className: 'sm-row' }, [optAdd, optBtn]),
        el('div', { className: 'sm-row' }, [el('span', { className: 'ca-hint', text: '광고 문자는 (광고) 표기 · 080 수신거부 · 밤 9시~아침 8시 금지가 자동 적용됩니다.' }), el('span', { className: 'sp' }), send]),
      ]),
      el('div', { className: 'sm-col' }, [el('div', { className: 'sm-phone' }, el('div', { className: 'sm-screen' }, [el('div', { className: 'sm-from', text: `${C.sign} · 미리보기 (${valid[0]?.name || '업체명'})` }), preview, ptype]))]),
    );
    paint();
  }
  window.CRM_SMS = { open };
})();
