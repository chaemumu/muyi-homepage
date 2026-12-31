// ── 홈 화면 위젯 (아이폰 Scriptable · 갤럭시 앱): 내 토큰 만들기 + 설치 안내 ──
// DB: widget_tokens(해시만 저장) · RPC widget_token_create / widget_token_revoke_all — sql/20261231-widget-tokens.sql
// 일정 읽기: Edge Function widget-events (토큰 → 본인에게 보이는 캘린더 일정만, 읽기 전용)
// 화면: window.CRM_WIDGET.mount(container). admin.html의 sb·el·toast 사용
(function () {
  const css = `
.wg-card{padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.wg-card h2{font-size:16px;margin:0;color:var(--t1)}
.wg-card p,.wg-card li{font-size:14px;line-height:1.6;color:var(--t2);margin:0}
.wg-card ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
.wg-btns{display:flex;gap:8px;flex-wrap:wrap}
.wg-btns .btn{height:40px;padding:0 16px}
.wg-tok{font-family:ui-monospace,Menlo,monospace;font-size:13px;padding:10px 12px;border:1px dashed var(--line);border-radius:8px;background:var(--muted);color:var(--t1);overflow-wrap:anywhere}
.wg-src{width:100%;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.wg-warn{font-size:13px;color:var(--red)}
@media (max-width:700px){.wg-btns .btn{flex:1 1 100%;height:44px}}`;
  if (!document.getElementById('wg-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'wg-css', textContent: css }));


  const legacyCopy = (t) => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(a); a.focus(); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; };
  // 아이폰 Safari는 누른 직후(비동기 대기 없이)에만 복사를 허용 → 호출하는 쪽에서 미리 받아 둔 글을 바로 넘길 것
  const copy = (t) => { let p; try { p = navigator.clipboard && navigator.clipboard.writeText(t); } catch { p = null; } return p ? p.then(() => true, () => legacyCopy(t)) : Promise.resolve(legacyCopy(t)); };

  function mount(box) {
    let token = '', iosSrc = '';
    fetch('/assets/widget/muyi-widget.js?v=2').then((r) => r.text()).then((t) => { iosSrc = t; }).catch(() => {}); // 미리 받아 둠(복사는 누른 즉시 해야 아이폰이 허용)
    const tokBox = el('div', { className: 'card wg-card' });
    const drawTok = () => {
      if (!token) {
        tokBox.replaceChildren(el('h2', { text: '1. 내 위젯 코드 만들기' }),
          el('p', { text: '위젯이 내 일정을 읽을 때 쓰는 개인 코드입니다. 일정을 읽기만 하고, 나에게 보이는 일정만 나옵니다. 폰을 바꾸거나 잃어버리면 [모두 취소] 후 다시 만드세요.' }),
          el('div', { className: 'wg-btns' }, [
            el('button', { className: 'btn primary', text: '위젯 코드 만들기', onclick: async (e) => { e.currentTarget.disabled = true; const { data, error } = await sb.rpc('widget_token_create', { p_label: navigator.userAgent.slice(0, 40) }); if (error) { toast('실패: ' + error.message); e.currentTarget.disabled = false; return; } token = data; drawTok(); drawGuide(); } }),
            el('button', { className: 'btn', text: '내 코드 모두 취소', onclick: async () => { if (!confirm('만든 위젯 코드를 모두 취소할까요? 폰 위젯은 멈춥니다.')) return; const { error } = await sb.rpc('widget_token_revoke_all'); toast(error ? '실패: ' + error.message : '취소했습니다'); token = ''; drawTok(); drawGuide(); } }),
          ]));
        return;
      }
      tokBox.replaceChildren(el('h2', { text: '1. 내 위젯 코드' }), el('div', { className: 'wg-tok', text: token }),
        el('p', { className: 'wg-warn', text: '이 화면을 닫으면 다시 볼 수 없습니다. 남에게 보내지 마세요. (잃어버리면 새로 만들면 됩니다)' }),
        el('div', { className: 'wg-btns' }, [el('button', { className: 'btn', text: '코드만 복사 (갤럭시용)', onclick: async () => toast((await copy(token)) ? '복사했습니다' : '복사 실패 — 직접 선택해 복사하세요') })]));
    };
    const guide = el('div', { className: 'stack' });
    const drawGuide = () => {
      const manual = el('textarea', { className: 'fi wg-src', readOnly: true, hidden: true, rows: 6 });
      const iosBtn = el('button', { className: 'btn primary', text: '아이폰용 스크립트 복사', disabled: !token, onclick: () => {
        if (!iosSrc) { toast('스크립트를 불러오는 중입니다. 잠시 후 다시 눌러 주세요'); return; }
        const full = iosSrc.replace('__TOKEN__', token);
        copy(full).then((ok) => { toast(ok ? '스크립트를 복사했습니다 — Scriptable에 붙여넣으세요' : '자동 복사가 안 됩니다. 아래 글을 전체 선택해 복사하세요'); if (!ok) { manual.value = full; manual.hidden = false; manual.focus(); manual.select(); } });
      } });
      const apk = el('a', { className: 'btn', href: '/assets/widget/muyi-widget.apk', text: '갤럭시 앱(APK) 받기', download: 'muyi-widget.apk' });
      guide.replaceChildren(
        el('div', { className: 'card wg-card' }, [el('h2', { text: '2-A. 아이폰 (무료 앱 Scriptable)' }), el('p', { text: '크기는 작게(정사각형) · 중간 · 크게 3가지입니다. 같은 스크립트가 크기에 맞게 그립니다. 모양이 바뀌어도 다시 붙여넣을 필요가 없습니다. 위젯을 누르면 최신 일정으로 새로고침한 뒤 CRM 캘린더가 열립니다.' }),
          el('ol', {}, ['앱스토어에서 Scriptable(무료)을 설치합니다.', '아이폰 Safari에서 muyi.co.kr/admin 로그인 → 사이드바 [폰 위젯] → 위 [위젯 코드 만들기] → 이 화면의 [아이폰용 스크립트 복사]. (코드가 자동으로 들어 있음)', 'Scriptable을 열고 Library → All Scripts → 아래쪽 [+] 버튼 → 빈 화면(Untitled Script)을 길게 눌러 [붙여넣기].', '맨 위 "Untitled Script"를 눌러 이름을 "muyi 일정"으로 바꾸고, 아래 ▶를 눌러 일정 화면이 뜨면 왼쪽 위 X로 닫습니다.', '홈 화면 빈 곳을 길게 누르기 → 왼쪽 위 [편집] → [위젯 추가](iOS 17 이하는 왼쪽 위 +) → Scriptable → 크기 선택 → 위젯 추가.', '추가된 위젯을 길게 눌러 [위젯 편집] → Script를 "muyi 일정"으로 선택하면 끝. 위젯을 누르면 CRM 캘린더가 열립니다.'].map((t) => el('li', { text: t }))),
          el('div', { className: 'wg-btns' }, [iosBtn]), manual, el('p', { className: 'wg-warn', text: '※ 위의 [코드만 복사]는 갤럭시용입니다. 아이폰은 반드시 이 [아이폰용 스크립트 복사]를 쓰세요. (코드만 붙여넣으면 "Can\'t find variable: mw_" 오류가 납니다)' })]),
        el('div', { className: 'card wg-card' }, [el('h2', { text: '2-B. 갤럭시 (직접 설치 앱)' }),
          el('ol', {}, ['갤럭시 Chrome에서 muyi.co.kr/admin 로그인 → [폰 위젯]에서 [갤럭시 앱(APK) 받기]를 누르고, 받은 파일을 눌러 설치합니다. ("출처를 알 수 없는 앱 허용"을 한 번 켜야 합니다)', '설치된 "muyi 일정" 앱을 열고, [위젯 코드 만들기]의 [코드만 복사]로 복사한 코드를 붙여넣어 [저장]합니다.', '홈 화면을 길게 눌러 위젯 → "muyi 일정"을 추가합니다.', '크기는 작게(2x2)·중간(4x2)·크게(4x4) 중에서 고르세요. 약 15분마다 자동 갱신하고, 위젯을 누르면 새로고침한 뒤 CRM 캘린더가 열립니다.'].map((t) => el('li', { text: t }))),
          el('div', { className: 'wg-btns' }, [apk])]),
      );
    };
    box.replaceChildren(tokBox, guide);
    drawTok(); drawGuide();
  }
  window.CRM_WIDGET = { mount };
})();
