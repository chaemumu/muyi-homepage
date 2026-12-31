// ── 체험단 발표 도우미: ① 명단(리뷰노트 엑셀 → TXT 양식 · 네이버 닉네임 · AI 특이사항) ② 점주 안내 멘트 ③ 일정 이미지 + 구글 캘린더 ④ 블로거 가이드 ──
// admin.html의 sb·el·me·toast·todayKst 사용. window.CRM_CAMP.open({ co, cycle, cfg }) / .pick(events, cfg)
// 저장: rounds(company_id, cycle_on, round_no, teams, review_weeks, deadline) + roster(nickname, name, phone, blog_url, note, ...)
// 브랜드 공통 블로거 가이드: crm_settings 'guide_brand:<브랜드>' · 지점 특이사항: guidelines(kind '체험단') 최신
(function () {
  const XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const DOWK = ['일', '월', '화', '수', '목', '금', '토'];
  const STEP_C = { 모집: '#3B6FC4', 발표: '#B7791F', 체험: '#3F9A76', 마감: '#D9572B', '2차마감': '#A23E62' }; // 차분한 톤, 색상(파랑·황토·초록·주황·자주)으로 구분
  const LOGO = '/assets/brand/muyi-logo-tagline.png';
  let logoImg = null; const logoReady = new Promise((ok) => { const i = new Image(); i.onload = () => { logoImg = i; ok(); }; i.onerror = () => ok(); i.src = LOGO; });
  const pad = (n) => String(n).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
  const mdw = (s) => `${md(s)}(${DOWK[parse(s).getDay()]})`;
  const kstShort = (t) => { const d = new Date(new Date(t).getTime() + 9 * 3600e3), y = d.getUTCFullYear(); return `${y !== new Date().getFullYear() ? y + '. ' : ''}${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const kmd = (s) => `${+s.slice(5, 7)}월 ${+s.slice(8)}일`;
  const blogId = (u) => { const m = String(u || '').match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/); return m ? m[1] : null; };
  // Supabase는 한 번에 최대 1,000줄 → 끝까지 1,000줄씩 이어 읽기 (mk = 새 쿼리를 만드는 함수, order로 순서 고정)
  const PAGE = 1000;
  const fetchAll = async (mk) => { const out = []; for (let from = 0; ; from += PAGE) { const { data, error } = await mk().range(from, from + PAGE - 1); if (error || !data) return out; out.push(...data); if (data.length < PAGE) return out; } };
  const fetchIn = async (ids, mk) => { const out = []; for (let i = 0; i < ids.length; i += 150) out.push(...await fetchAll(() => mk(ids.slice(i, i + 150)))); return out; };
  const brandOf = (co) => (co.brand || String(co.name || '').split(/\s+/)[0] || '').trim();
  const loadLib = (src) => new Promise((ok, ng) => { if (window.XLSX) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ng(new Error('엑셀 라이브러리를 불러오지 못했습니다')); document.head.appendChild(s); });
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} 복사됨`); } catch { toast('복사 실패 — 직접 선택해서 복사하세요'); } };
  // ── 리뷰노트 북마크 (1개로 전부): 리뷰노트에 로그인된 브라우저에서 누르면 선정 명단(취소 포함)·마감일을 읽어 복사 ──
  //  · 체험단 진행(캠페인) 화면(주소에 캠페인 번호)에서만 동작 → 그 캠페인 명단만. 다른 화면이면 안내만 (2026-11-20~)
  //  · 리뷰노트 계정은 저장하지 않음 (그 브라우저 로그인으로 리뷰노트 자체 API 호출)
  //  · bm 12(2026-12-09~): 리뷰노트가 CSP로 외부 저장 요청을 막아 북마크는 복사만 함 → CRM 발표 상세 ① 명단에 붙여넣으면 CRM이 rn-import로 저장(rnSave)
  //  · 이 함수는 리뷰노트 페이지 안에서 실행되므로 바깥 변수를 쓰지 않는다
  function rnGrab() {
    (async () => {
      const box = (() => { let b = document.getElementById('muyi-rn'); if (!b) { b = document.createElement('div'); b.id = 'muyi-rn'; b.style.cssText = 'position:fixed;z-index:2147483647;right:16px;top:16px;width:380px;max-height:80vh;overflow:auto;padding:16px;border-radius:12px;background:#1E10C7;color:#fff;font:13px/1.55 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.3)'; document.body.appendChild(b); } return b; })();
      const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const say = (h) => { box.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><b>MUYI · 리뷰노트 명단</b><button data-x style="border:0;background:none;color:#fff;cursor:pointer;font-size:16px">✕</button></div>' + h; box.querySelector('[data-x]').onclick = () => box.remove(); };
      try {
        if (!/reviewnote/.test(location.hostname)) { say('리뷰노트(reviewnote.co.kr)에서 눌러주세요.'); return; }
        const tok = (() => { for (const st of [localStorage, sessionStorage]) for (let i = 0; i < st.length; i++) { const k = st.key(i), v = st.getItem(k) || ''; if (!/token|auth|jwt|session/i.test(k)) continue; try { const j = JSON.parse(v); const t = j && (j.accessToken || j.token || j.access_token || (j.state && (j.state.accessToken || j.state.token))); if (typeof t === 'string') return t; } catch (e) {} if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(v)) return v; } return null; })();
        const get = async (u) => { let r = await fetch(u, { credentials: 'include', headers: { Accept: 'application/json' } }); if ((r.status === 401 || r.status === 403) && tok) r = await fetch(u, { credentials: 'include', headers: { Accept: 'application/json', Authorization: 'Bearer ' + tok } }); if (!r.ok) throw new Error(r.status === 401 ? '리뷰노트 로그인이 필요합니다' : '리뷰노트 응답 ' + r.status); return r.json(); };
        const arr = (x) => Array.isArray(x) ? x : x && typeof x === 'object' ? (['objects', 'data', 'items', 'list', 'applies', 'selectedApplies', 'results', 'rows', 'campaigns'].map((k) => x[k]).find(Array.isArray) || Object.values(x).map(arr).find((a) => a && a.length) || []) : [];
        const titleOf = (c) => c && (c.title || c.name || c.campaignName || (c.campaign && (c.campaign.title || c.campaign.name))) || '';
        const dates = (o, out = [], d = 0) => { if (o && typeof o === 'object' && d < 3) Object.values(o).forEach((v) => { if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) out.push(v.slice(0, 10)); else dates(v, out, d + 1); }); return out; };
        // 캠페인 찾기 (2026-11-24~): 주소의 숫자가 API 캠페인 번호와 다를 수 있어서, 내 캠페인 목록(advertiserCampaigns)에서
        //  ① 주소 숫자와 같은 id ② 화면 글자에 제목이 들어 있는 캠페인 순으로 찾고, 그 캠페인 id로 선정 명단을 가져온다
        const nums = [...new Set((location.pathname + location.search + location.hash).match(/\d{4,}/g) || [])];
        const nm = (t) => String(t || '').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
        const kd = (v) => { if (/T\d{2}:\d{2}/.test(v)) { const d = new Date(v); if (!isNaN(d)) return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10); } return v.slice(0, 10); };
        const dmap = (o, pre = '', out = {}, d = 0) => { if (o && typeof o === 'object' && d < 3) for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) out[pre + k] = kd(v); else if (v && typeof v === 'object' && !Array.isArray(v)) dmap(v, pre + k + '.', out, d + 1); } return out; };
        // 화면 표에서 선정 명단 읽기 (2026-11-25~): 리뷰노트 '선정자 목록' 주소가 막히거나(400 등) 비어 있을 때.
        //  '체험단 진행 상세' 표(이름·연락처·계정URL·링크주소) — 표에 '선정하기/선정취소' 버튼이 있으면(모집 단계) '선정취소'가 붙은 줄 = 선정된 사람만
        const CXL = /취소|포기|cancel|drop|withdraw|give_?up/i; // 취소 상태 글자
        const domRows = () => {
          const tx = (e) => (e ? e.innerText || e.textContent || '' : '').replace(/\s+/g, ' ').trim();
          for (const t of document.querySelectorAll('table')) {
            const hs = [...t.querySelectorAll('thead th, thead td')].map(tx); const H = hs.length ? hs : [...(t.querySelector('tr')?.children || [])].map(tx);
            const ix = (re) => H.findIndex((h) => re.test(h));
            const iName = ix(/^이름|성함|닉네임/), iPhone = ix(/연락처|전화/), iBlog = ix(/계정|URL|블로그/i), iPost = ix(/링크\s*주소|리뷰\s*링크|포스팅/), iAddr = ix(/주소/), iVisit = ix(/방문/), iGrade = ix(/등급/);
            if (iName < 0 && iBlog < 0) continue;
            const trs = [...t.querySelectorAll('tbody tr')].filter((tr) => tr.children.length >= 3);
            const hasSel = trs.some((tr) => /선정(하기|취소)/.test(tx(tr)));
            const out = [];
            for (const tr of trs) {
              const td = [...tr.children], cell = (i) => (i >= 0 ? td[i] : null);
              // 취소한 사람(2026-11-27~): 버튼이 아닌 칸에 '취소/포기' 상태 글자가 있으면 명단에 남기고 취소로 표시
              const off = td.some((c) => !c.querySelector('button') && CXL.test(tx(c)) && !/선정\s*취소/.test(tx(c)) && tx(c).length <= 12);
              if (!off && hasSel && ![...tr.querySelectorAll('button,a,span')].some((b) => /선정\s*취소/.test(tx(b)))) continue; // 모집 단계: 선정된 사람만
              const hrefs = [...tr.querySelectorAll('a[href]')].map((a) => a.href);
              const blog = (cell(iBlog)?.querySelector('a[href]')?.href) || hrefs.find((h) => /blog\.naver\.com|instagram|youtube|tistory/.test(h) && !/\/\d{6,}|logNo=/.test(h)) || '';
              const post = (cell(iPost)?.querySelector('a[href]')?.href) || hrefs.find((h) => /blog\.naver\.com\/[^/?#]+\/\d{6,}|logNo=\d+/.test(h)) || '';
              const phone = tx(cell(iPhone)) || (tx(tr).match(/0\d{1,2}-?\d{3,4}-?\d{4}/) || [])[0] || '';
              const r = { name: tx(cell(iName)), phone, blogUrl: blog, reviewUrl: post && post !== blog ? post : '', address: tx(cell(iAddr)), dailyVisit: tx(cell(iVisit)), grade: tx(cell(iGrade)), __dom: true, ...(off ? { __cancel: true } : {}) };
              if (r.name || r.phone || r.blogUrl) out.push(r);
            }
            if (out.length) return out;
          }
          return [];
        };
        say('캠페인 찾는 중…');
        const all = [], errs = [];
        // ① 주소 숫자 = 캠페인 번호인 화면(/users/campaigns/completed/1081407 등, 리뷰노트 자체가 /api/campaign?id=N · /api/campaign/N/selectedApplies 호출) → 바로 사용
        let hit = null, det0 = null;
        for (const n0 of nums) { try { const j = await get('/api/campaign?id=' + n0); const d = j && (j.data || j.campaign || j); if (d && typeof d === 'object' && (titleOf(d) || d.id)) { hit = { id: n0, title: titleOf(d), raw: {} }; det0 = d; break; } } catch (e) { if (/로그인/.test(e.message)) throw e; errs.push(n0 + ' ' + e.message); } }
        if (!hit) for (let page = 0; page < 15; page++) {
          let objs = [];
          try { objs = arr(await get('/api/v2/campaigns/advertiserCampaigns?page=' + page)); } catch (e) { if (/로그인/.test(e.message)) throw e; errs.push('목록 ' + e.message); break; }
          if (!objs.length) break;
          objs.forEach((c) => { const id = c.id || c.campaignId || (c.campaign && c.campaign.id); if (id) all.push({ id: String(id), title: titleOf(c), raw: c }); });
          if (all.some((c) => nums.includes(c.id))) break;
        }
        if (!hit) hit = all.find((c) => nums.includes(c.id));
        if (!hit) { const pg = nm((document.title || '') + ' ' + (document.body.innerText || '').slice(0, 4000)); hit = all.filter((c) => nm(c.title).length >= 4 && pg.includes(nm(c.title))).sort((a, b) => nm(b.title).length - nm(a.title).length)[0]; }
        if (!hit && nums.length) for (const n0 of nums) { try { const rs = arr(await get('/api/campaign/' + n0 + '/selectedApplies')); if (rs.length) { hit = { id: n0, title: document.title, raw: {} }; break; } } catch (e) { if (/로그인/.test(e.message)) throw e; errs.push(n0 + ' ' + e.message); } }
        if (!hit && nums.length && domRows().length) hit = { id: nums[0], title: document.querySelector('h1,h2,h3')?.innerText || document.title, raw: {} }; // 화면 표에 명단이 있으면 주소 번호로 진행
        if (!hit) {
          // 못 찾으면 최근 캠페인에서 고르기
          const recent = all.slice(0, 12);
          say('이 화면의 캠페인을 찾지 못했습니다. 아래에서 골라주세요.' + (errs.length ? `<br><small style="opacity:.7">${esc(errs.slice(0, 3).join(' · '))}</small>` : '') + '<div style="display:flex;flex-direction:column;gap:4px;margin-top:8px">' + recent.map((c, i) => `<button data-p="${i}" style="text-align:left;border:0;border-radius:6px;padding:6px 8px;cursor:pointer">${esc(c.title || '캠페인 ' + c.id)}</button>`).join('') + '</div>');
          hit = await new Promise((ok) => box.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => ok(recent[+b.dataset.p])));
        }
        // 선정인원 / 가능인원 : a/b — 아직 다 안 뽑았으면 한 번 확인
        const selCnt = (document.body.innerText.match(/선정\s*인원\s*\/\s*가능\s*인원\s*[:：]?\s*(\d+)\s*\/\s*(\d+)/) || []);
        const dom0 = domRows(), domCx = dom0.filter((r) => r.__cancel); // 진행 상세 표: 취소한 사람은 줄이 그어지고 링크주소 칸에 '취소' (2026-12-24 실제 화면 확인)
        if (selCnt[1] && +selCnt[1] + domCx.length < +selCnt[2] && !confirm(`아직 선정 중입니다 (선정 ${selCnt[1]} / 가능 ${selCnt[2]}).\n지금 선정된 ${selCnt[1]}명만 가져올까요?`)) { box.remove(); return; }
        say('선정 명단 가져오는 중…');
        const c0 = det0 ? null : await get('/api/campaign?id=' + hit.id).catch(() => null);
        const det = det0 || (c0 && (c0.data || c0.campaign || c0));
        // 마감일 = 리뷰노트 화면 [일정 확인] 창에 적힌 날짜 그대로 (2026-11-25~ — 계산값·캠페인 기본값이 실제와 달라 틀리던 문제)
        //  창을 열어 글자를 읽고 닫음: 모집(시작~끝) · 발표 · '마감'이 붙은 줄 = 리뷰 마감. 창에서 읽으면 그 날짜만 보냄(다른 날짜 칸과 섞이지 않게)
        say('일정 확인 중…');
        const sched = await (async () => {
          const tx = (e) => (e ? e.innerText || e.textContent || '' : '');
          const btn = [...document.querySelectorAll('button,a,[role=button]')].find((b) => /일정\s*확인/.test(tx(b)) && !box.contains(b)); if (!btn) return null;
          // 창 찾기: 누른 뒤 새로 보이거나 글자가 바뀐 '떠 있는' 칸(fixed/absolute·dialog·modal) 중 '마감'과 날짜가 있는 가장 큰 것
          const D1 = /\d{1,2}\s*[.\-/월]\s*\d{1,2}/;
          const floats = () => [...document.querySelectorAll('body *')].filter((e) => { if (box.contains(e)) return false; const r = e.getClientRects(); if (!r.length) return false; const cs = getComputedStyle(e); return cs.position === 'fixed' || cs.position === 'absolute' || e.getAttribute('role') === 'dialog' || /modal|popup|dialog|sheet/i.test(e.className && e.className.baseVal === undefined ? e.className : ''); });
          const before = new Map(floats().map((e) => [e, tx(e)]));
          btn.click();
          let dlg = null;
          for (let k = 0; k < 25 && !dlg; k++) { await new Promise((ok) => setTimeout(ok, 120)); const ch = floats().filter((e) => before.get(e) !== tx(e) && /마감/.test(tx(e)) && D1.test(tx(e))); const nd = (e) => (tx(e).match(/\d{1,2}\s*[.\-/월]\s*\d{1,2}/g) || []).length;
            dlg = ch.filter((e) => nd(e) >= 2).sort((a, b) => tx(a).length - tx(b).length)[0] || ch.sort((a, b) => tx(a).length - tx(b).length)[0] || null; } // 날짜 2개 이상 든 가장 작은 칸 = 일정 창 본문 (페이지 전체를 감싼 칸은 제외되도록)
          if (!dlg) return null;
          const text = tx(dlg);
          const close = [...dlg.querySelectorAll('button,[role=button],[aria-label]')].find((b) => /닫기|확인|close|×|✕|^x$/i.test((tx(b) || b.getAttribute('aria-label') || '').trim()));
          if (close) close.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          const yNow = new Date().getFullYear(), iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const dts = (l) => [...l.matchAll(/(?:(20\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/g)].map((m) => ({ y: m[1] ? +m[1] : null, m: +m[2], d: +m[3] })).filter((v) => v.m >= 1 && v.m <= 12 && v.d >= 1 && v.d <= 31);
          const out = {}; let carry = '', lastY = null;
          const put = (k, v) => { if (!out[k] && v) out[k] = iso(v.y || lastY || yNow, v.m, v.d); };
          for (const raw of text.split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
            const ds = dts(raw); const lab = (carry + ' ' + raw.replace(/[\d.\-/~()년월일:\s(월화수목금토일)]+/g, ' ')).trim();
            if (!ds.length) { carry = raw; continue; }
            ds.forEach((v) => { if (v.y) lastY = v.y; });
            if (/마감/.test(lab) && !/모집|신청/.test(lab)) put('reviewEndAt', ds[ds.length - 1]);
            else if (/모집|신청/.test(lab)) { put('applyStartAt', ds[0]); put('applyEndAt', ds[ds.length - 1]); }
            else if (/발표|선정/.test(lab)) put('announceAt', ds[0]);
            else if (/체험|리뷰|등록/.test(lab) && ds.length > 1) put('reviewEndAt', ds[ds.length - 1]); // '체험&리뷰 기간 a ~ b' = b가 마감 (마감 줄이 따로 없을 때)
            carry = '';
          }
          return Object.keys(out).length ? out : null;
        })().catch(() => null);
        const list = [{ id: hit.id, title: hit.title || titleOf(det) || document.title, dates: sched || { ...dmap(hit.raw), ...dmap(det || {}) }, sched: !!sched }];
        let n = 0; const camps = [];
        for (const c of list) {
          say(`선정 명단 가져오는 중… ${++n}/${list.length}<br><small>${esc(c.title)}</small>`);
          try {
            let rows = []; try { rows = arr(await get('/api/campaign/' + c.id + '/selectedApplies')); } catch (e) { if (/로그인/.test(e.message)) throw e; errs.push('선정자 목록 ' + e.message); }
            if (!rows.length) { rows = domRows(); if (rows.length) errs.push(`화면 표에서 ${rows.length}명 읽음`); } // 주소가 막히면 화면 표에서
            // 취소한 블로거도 같이 (계약 종료 때 취소팀 계산용): 취소 목록 주소 후보를 차례로 시도, '취소/cancel' 상태인 행만 추가
            const keyOf = (r) => String(r.id || r.applyId || r.applicationId || JSON.stringify(r).slice(0, 160));
            const seen = new Set(rows.map(keyOf));
            //  2026-11-27~: 리뷰노트 화면이 이미 불러온 이 캠페인 주소(취소자 탭을 열었으면 그 목록)도 시도 + 상태 칸이 취소·포기인 행만
            const isCx = (r) => Object.entries(r || {}).some(([k, v]) => /status|state|상태/i.test(k) && CXL.test(String(v))) || /"(?:status|state)[^"]*":"[^"]*(?:CANCEL|취소|포기|DROP|GIVE)/i.test(JSON.stringify(r));
            const seenUrl = performance.getEntriesByType('resource').map((x) => x.name).filter((u) => u.includes('/api/') && u.includes(String(c.id)) && !/selectedApplies|\.(js|css|png|jpe?g|webp|svg)(\?|$)/i.test(u)).map((u) => u.replace(location.origin, ''));
            let nCx = 0;
            for (const u of [...new Set([...['cancelApplies', 'canceledApplies', 'cancelledApplies', 'applies?status=CANCEL', 'applies?status=CANCELED', 'applies'].map((x) => '/api/campaign/' + c.id + '/' + x), ...seenUrl])].slice(0, 14)) {
              try { arr(await get(u)).filter(isCx).forEach((r) => { const k = keyOf(r); if (!seen.has(k)) { seen.add(k); rows.push({ ...r, __cancel: true }); nCx++; } }); } catch (e) { if (/로그인/.test(e.message)) throw e; }
            }
            // bm 13(2026-12-24~): 선정자 목록을 주소로 잘 받아도 화면 표의 '취소'를 항상 같이 읽음 (선정자 목록엔 취소한 사람이 빠져 있음). 같은 사람(전화 뒤 8자리)이면 취소로만 표시
            if (!rows.some((r) => r.__dom)) for (const d of domCx) {
              const ph = d.phone.replace(/\D/g, '').slice(-8), same = ph.length === 8 && rows.find((r) => JSON.stringify(r).replace(/[-\s]/g, '').includes(ph));
              if (same) same.__cancel = true; else rows.push(d);
            }
            nCx = rows.filter((r) => r.__cancel).length;
            if (!nCx && !dom0.length) errs.push('취소 인원 못 찾음');
            if (rows.length) camps.push({ ...c, rows, nCx });
          } catch (e) { if (/로그인/.test(e.message)) throw e; errs.push('명단 ' + e.message); }
        }
        if (!camps.length) { say('이 캠페인에 선정된 블로거가 없습니다.' + (errs.length ? `<br><small style="opacity:.7">${esc(errs.slice(0, 3).join(' · '))}</small>` : '')); return; }
        // bm 12 (2026-12-09~): 리뷰노트가 외부 주소로 보내는 걸 막음(CSP connect-src) → 북마크는 읽어서 복사만.
        //  CRM 발표 상세 ① 명단에서 회차·[새 회차|추가 명단|보충 명단]을 고르고 붙여넣으면 CRM이 저장(마감일이 다르면 마감 칩도 고침)
        const c = camps[0], dl = c.dates && c.dates.reviewEndAt;
        const text = 'MUYI-RN:' + JSON.stringify({ bm: 13, id: c.id, title: c.title, dates: c.dates, sched: c.sched, nCx: c.nCx, rows: c.rows });
        const cp = async () => { try { await navigator.clipboard.writeText(text); return true; } catch (e) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;opacity:0'; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove(); return ok; } };
        say(`<div style="margin:6px 0 10px"><b>${esc(c.title)}</b><div>선정 ${c.rows.length - c.nCx}명${c.nCx ? ` · 취소 ${c.nCx}명 같이 복사` : ''}</div>`
          + (c.nCx ? '' : `<div style="font-size:12px;opacity:.9">${dom0.length ? '취소한 사람 없음' : '취소 인원을 확인하지 못함 — 선정 명단 표가 보이는 체험단 진행 상세 화면에서 다시 눌러주세요'}</div>`)
          + `<div>리뷰노트 마감일 <b data-dl>${dl ? esc(dl) : '못 찾음'}</b>${dl ? `<small style="opacity:.7"> (${c.sched ? '일정 확인 창' : '캠페인 정보'})</small>` : ''}</div></div>`
          + '<button data-cp style="width:100%;border:0;border-radius:8px;padding:10px;font:inherit;font-weight:800;cursor:pointer;background:#fff;color:#1E10C7">명단 복사</button>'
          + '<div style="font-size:12px;opacity:.9;margin-top:8px">CRM 발표 상세 ① 명단에서 회차와 [새 회차·추가 명단·보충 명단]을 고르고 붙여넣기(Ctrl+V) 하세요. 마감일이 CRM과 다르면 저장할 때 마감 칩을 고칩니다.</div>'
          + (errs.length ? `<small style="display:block;opacity:.6;margin-top:6px">${esc(errs.slice(0, 3).join(' · '))}</small>` : ''));
        const b = box.querySelector('[data-cp]'), done = (ok) => { b.textContent = ok ? '복사됨 ✓ — CRM에 붙여넣으세요' : '명단 복사 (한 번 더 눌러주세요)'; };
        b.onclick = async () => done(await cp());
        cp().then((ok) => { if (ok) done(true); });
      } catch (e) { say('<div style="margin-top:6px">' + esc(e.message) + '</div><small style="opacity:.8">리뷰노트에 로그인된 상태인지 확인해주세요.</small>'); }
    })();
  }
  const RN_FN = 'https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/rn-import';
  const RN_BM = 13; // 북마크 버전 (rn-import는 bm<11이면 '다시 설치' 안내)
  const rnBookmark = () => 'javascript:' + encodeURIComponent('(' + rnGrab.toString() + ')()');
  // 개인 키: DB에는 sha256만 (rn_keys). bm 12부터는 북마크가 아니라 CRM이 rn-import를 부를 때 씀 — 이 탭에서 한 번 만들어 재사용(rnKey)
  async function rnNewKey() {
    const key = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from('rn_keys').upsert({ user_id: user.id, key_hash: hash, created_at: new Date().toISOString(), last_used_at: null });
    if (error) throw error;
    return key;
  }
  let rnKeyP = null;
  const rnKey = () => (rnKeyP = rnKeyP || rnNewKey().catch((e) => { rnKeyP = null; throw e; }));
  // CRM → rn-import (북마크가 보내던 요청 그대로, 브라우저 주소만 CRM). 키가 바뀌었으면(다른 탭에서 새로 만듦) 한 번 새로 만들어 다시
  async function rnSend(campaigns, preview) {
    for (let t = 0; t < 2; t++) {
      const r = await fetch(RN_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: await rnKey(), bm: RN_BM, campaigns, preview: !!preview }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 && !t) { rnKeyP = null; continue; }
      if (!r.ok) throw new Error(j.error || 'CRM 응답 ' + r.status);
      return j.results || [];
    }
  }
  // 같은 사람 판단 (rn-import merge.js score와 같은 규칙: 3 전화 · 2 블로그 아이디 · 1 이름/닉네임 · 0 다름) — 저장 전 미리 계산·중복 제거용 (2026-12-09~)
  const rnReal = (v) => { const t = String(v ?? '').trim(); return t && !/^[\s.\-_~·ㅡ—–]+$/.test(t) ? t : null; };
  function rnScore(a, b) {
    const d = (p) => String(p || '').replace(/\D/g, ''), pa = d(a.phone), pb = d(b.phone);
    if (pa.length >= 9 && pb.length >= 9) return pa === pb ? 3 : 0;
    const ba = (blogId(a.blog) || '').toLowerCase(), bb = (blogId(b.blog) || '').toLowerCase();
    if (ba && bb) return ba === bb ? 2 : 0;
    const an = [rnReal(a.nickname), rnReal(a.name)].filter(Boolean), bn = [rnReal(b.nickname), rnReal(b.name)].filter(Boolean);
    return an.some((x) => bn.includes(x)) ? 1 : 0;
  }
  const rnBest = (r, list) => { let o = null, s = 0; list.forEach((x) => { const v = rnScore(r, x); if (v > s) { s = v; o = x; } }); return o; };
  // 붙여넣은 명단 안의 같은 사람(선정 목록·취소 목록에 id가 달라 두 번 들어온 경우 등)을 한 줄로 — 한 번이라도 취소면 취소
  function rnDedupe(raw) {
    const out = [], norm = [];
    raw.forEach((r) => { const n = rnRows([r])[0]; if (!n) return; const i = norm.findIndex((x) => rnScore(n, x) > 0);
      if (i < 0) { out.push(r); norm.push(n); return; }
      if (n.off && !norm[i].off) { out[i] = { ...out[i], __cancel: true }; norm[i].off = true; } });
    return { rows: out, norm, dup: raw.length - out.length };
  }
  // 리뷰노트 응답 → 명단 행. 칸 이름이 바뀌어도 값 모양으로 찾는다 (이름·연락처·블로그·신청메시지·등급·방문수)
  function rnRows(rows) {
    const flat = (o, pre = '', out = {}, d = 0) => { if (o && typeof o === 'object' && d < 4) for (const [k, v] of Object.entries(o)) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '.', out, d + 1); else out[pre + k] = v; } return out; };
    const str = (v) => (v == null ? '' : String(v)).trim();
    return rows.map((r) => {
      const f = Object.entries(flat(r)).map(([k, v]) => [k, str(v)]).filter(([, v]) => v);
      const by = (re, test) => (f.find(([k, v]) => re.test(k) && (!test || test(v))) || [])[1] || '';
      const phone = (f.find(([, v]) => /^0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}$/.test(v)) || [])[1] || by(/phone|mobile|tel|연락/i);
      const blog = (f.find(([, v]) => /blog\.naver\.com|m\.blog\.naver/.test(v)) || [])[1] || by(/blog|channel|sns|url|link/i, (v) => /^https?:/.test(v));
      const name = by(/(^|\.)(realName|userName|name|이름|성함)$/i, (v) => !/^https?:/.test(v)) || by(/name/i, (v) => !/^https?:|campaign/i.test(v));
      const msg = f.filter(([k]) => /message|msg|comment|content|reason|introduce|신청/i.test(k)).map(([, v]) => v).sort((a, b) => b.length - a.length)[0] || '';
      const grade = by(/grade|level|rank|등급/i);
      const visits = Number(by(/visit|daily|today|방문/i).replace(/[^\d]/g, '')) || null;
      const off = !!r.__cancel || /취소|포기|cancel|drop|withdraw|give_?up/i.test(f.filter(([k]) => /status|state|상태/i.test(k)).map(([, v]) => v).join(' '));
      return { blog, name, phone: window.fmtPhone ? window.fmtPhone(phone) || '' : phone, msg, grade, visits, area: by(/address|addr|area|주소/i), score: by(/score|점수/i), nickname: by(/nick/i), note: '', post: by(/review.*url|post.*url|reviewUrl|postUrl/i, (v) => /^https?:/.test(v)), off };
    }).filter((r) => r.name || r.blog || r.phone);
  }
  // 발표일은 따로 정해짐(달력에서 고름) → 넘어오면 그 날짜, 마감은 넘어온 날짜 또는 발표 + (마감−발표) 간격
  const period = (cycle, cfg, o = {}) => { const ann = o.announce || addDays(cycle, cfg.off.발표 || 0), dl = o.deadline || (cfg.dlOf ? cfg.dlOf(ann) : addDays(ann, (cfg.off.마감 || 0) - (cfg.off.발표 || 0))); return { recruitFrom: cycle, recruitTo: ann, announce: ann, reviewFrom: addDays(ann, 1), reviewTo: addDays(dl, -1), deadline: dl }; };

  if (!document.getElementById('crm-camp-css')) {
    const st = document.createElement('style'); st.id = 'crm-camp-css';
    st.textContent = `
.ca-pm{width:min(1040px,100%)!important}
.ca-rdsel{width:auto!important;height:30px;font-size:12px;font-weight:700;color:var(--accent);border-color:color-mix(in srgb,var(--accent) 30%,var(--line))}
.ca-sname{width:auto!important;max-width:200px;height:28px;font-size:12px}
.btn.danger{color:var(--red)!important}
.btn.danger:hover{background:rgba(220,38,38,.08)}
.ca-info{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.ca-info .wide{grid-column:span 2}
@media (max-width:720px){.ca-info{grid-template-columns:1fr}.ca-info .wide{grid-column:auto}}
.ca-head{display:grid;gap:10px;padding:16px 20px;border-bottom:1px solid var(--line)}
.ca-title{display:flex;align-items:center;gap:10px}
.ca-title h3{font-size:18px;font-weight:800;letter-spacing:-.02em;margin-right:auto}
.ca-title .rd{font-size:12px;font-weight:700;color:#fff;background:var(--accent);border-radius:10px;padding:2px 9px}
.ca-tl{display:flex;flex-wrap:wrap;gap:6px}
.ca-tl span{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:4px 10px;border-radius:14px;background:color-mix(in srgb,var(--c) 10%,var(--surface));color:color-mix(in srgb,var(--c) 75%,var(--t1));border:1px solid color-mix(in srgb,var(--c) 25%,var(--line))}
.ca-tl span i{width:7px;height:7px;border-radius:50%;background:var(--c)}
.ca-steps{display:flex;gap:4px;padding:0 20px;border-bottom:1px solid var(--line);overflow-x:auto}
.ca-steps button{height:42px;padding:0 14px;border:0;background:none;font-weight:700;font-size:13px;color:var(--t3);border-bottom:2px solid transparent;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
.ca-steps button .no{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:11px;background:var(--muted);color:var(--t2)}
.ca-steps button.on{color:var(--t1);border-bottom-color:var(--accent)}
.ca-steps button.on .no{background:var(--accent);color:#fff}
.ca-steps button.ok .no{background:var(--green);color:#fff}
.ca-body{padding:16px 20px 20px;display:grid;gap:14px;overflow-y:auto;min-height:0;flex:1}
.ca-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.ca-drop{display:grid;place-items:center;gap:6px;padding:22px;border:2px dashed var(--line-strong);border-radius:12px;background:var(--surface-2);text-align:center;cursor:pointer;color:var(--t2);font-size:13px}
.ca-drop:hover,.ca-drop.over{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 5%,var(--surface))}
.ca-drop b{font-size:15px;color:var(--t1)}
.ca-tbl{width:100%;border-collapse:collapse;font-size:12px}
.ca-tbl th{position:sticky;top:0;background:var(--muted);text-align:left;font-weight:600;color:var(--t3);padding:7px 8px;border-bottom:1px solid var(--line-strong)}
.ca-tbl td{padding:6px 8px;border-bottom:1px solid var(--line-2);vertical-align:middle}
.ca-tbl tr.off td{opacity:.45;text-decoration:line-through}
.ca-tbl .nick input{width:110px;height:28px}
.ca-tbl .note input{width:100%;min-width:180px;height:28px}
.ca-tbl .cmsg{color:var(--t3);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ca-tbl .num{text-align:right;font-variant-numeric:tabular-nums}
.ca-scroll{max-height:340px;overflow:auto;border:1px solid var(--line);border-radius:10px}
.ca-out{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.ca-box textarea{width:100%;min-height:220px;font-family:inherit;font-size:13px;line-height:1.55}
.ca-out textarea{width:100%;min-height:320px;font-family:inherit;font-size:13px;line-height:1.55;white-space:pre}
.ca-box{display:grid;gap:8px}
.ca-box .bar{display:flex;align-items:center;gap:8px}
.ca-box .bar b{font-size:13px;margin-right:auto}
.ca-img{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
.ca-img canvas{width:100%;height:auto;border-radius:12px;border:1px solid var(--line);box-shadow:0 8px 24px rgba(0,0,0,.08)}
.ca-links{display:grid;gap:10px}
.ca-link{display:grid;gap:6px;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}
.ca-link b{font-size:13px}
.ca-link small{color:var(--t3);font-size:11px}
.ca-link .acts{display:flex;gap:6px}
.ca-hint{font-size:12px;color:var(--t3)}
.ca-prog{height:4px;border-radius:2px;background:var(--muted);overflow:hidden}
.ca-prog i{display:block;height:100%;background:var(--accent);transition:width .3s}
.ca-pick{display:grid;gap:6px}
.ca-st{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:10px;white-space:nowrap}
.ca-st.ok{background:color-mix(in srgb,#10B981 15%,var(--surface));color:#047857}
.ca-st.no{background:color-mix(in srgb,#E11D48 12%,var(--surface));color:#BE123C}
.ca-st.off{background:var(--muted);color:var(--t3)}
.ca-st.skip{background:color-mix(in srgb,#64748B 18%,var(--surface));color:var(--t2)}
.ca-st.no,.ca-st.skip{cursor:pointer;user-select:none}
.ca-empty{display:grid;justify-items:center;gap:8px;padding:28px 16px;text-align:center}
.ca-empty img{width:120px;height:auto}
.ca-empty b{font-size:16px}
.ca-empty span{font-size:13px;color:var(--t3);max-width:420px}
.ca-tbl a{color:var(--accent);font-weight:600}
.ca-pick button{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);text-align:left;cursor:pointer}
.ca-pick button:hover{border-color:var(--accent)}
.ca-pick button b{font-size:14px}
.ca-pick button span{margin-left:auto;font-size:12px;color:var(--t3)}
.ca-rn{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ca-rn-t{font-size:12px;color:var(--t3);white-space:nowrap}
.ca-rn .ca-paste{flex:1;min-width:240px;height:34px;border-style:dashed}
.ca-row .ca-rn{flex-wrap:nowrap}.ca-row .ca-rn .ca-paste{min-width:0;height:38px}.ca-row .ca-rn .btn{height:38px;white-space:nowrap}
.rn-pm{width:min(640px,100%)!important;height:auto!important}
.rn-how ol{margin:0;padding-left:20px;display:grid;gap:10px}
.rn-how li b{display:block;font-size:13.5px}
.rn-how li small{display:block;color:var(--t3);font-size:12px;line-height:1.5}
.rn-drag{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px;border:1px dashed var(--line-strong);border-radius:12px;background:var(--surface-2)}
.rn-bm{display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:18px;background:var(--accent);color:#fff!important;font-weight:800;text-decoration:none;cursor:grab}
.rn-drag span{font-size:12.5px;color:var(--t2)}
.rn-how .bar{display:flex;justify-content:flex-end}
.ca-pm{--ph:min(860px,calc(var(--vh,100vh) - 32px));height:var(--ph)}
.ca-body{scrollbar-gutter:stable;overflow-anchor:none}
.ca-panel{display:grid;gap:12px;align-content:start;min-width:0}
.ca-panel[hidden]{display:none}
.ca-foot{display:flex;align-items:center;gap:8px;padding:12px 20px;border-top:1px solid var(--line);background:var(--surface);border-radius:0 0 14px 14px;min-height:60px}
.ca-foot .sp{flex:1}
.ca-cnt{font-size:13px;white-space:nowrap}
.ca-row{grid-template-columns:minmax(150px,210px) 84px 104px minmax(0,1fr);align-items:end}
.ca-f{display:grid;gap:4px;min-width:0}
.ca-drop.mini{padding:0 14px;height:38px;border-width:1px;border-style:dashed;grid-auto-flow:column;justify-content:start;font-size:12px}
.ca-drop.mini b{font-size:13px;font-weight:600;color:var(--t2)}
.ca-drop.mini span{display:none}
.ca-det summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--t2);padding:4px 0}
.ca-txtrow{display:flex;gap:10px;align-items:flex-start}.ca-txtrow[hidden]{display:none}.ca-txtrow>.btn{flex:none}.ca-txtrow>.ca-det{flex:1;min-width:0}
.ca-xl{display:grid;gap:8px;margin-top:6px;padding-top:10px;border-top:2px dashed color-mix(in srgb,var(--accent) 45%,var(--line))}.ca-xl[hidden]{display:none}
.ca-xg{border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line));border-radius:8px;overflow:hidden}.ca-xg.sup{border-color:color-mix(in srgb,#D9572B 45%,var(--line))}
.ca-xr{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;padding:8px 10px;background:color-mix(in srgb,var(--accent) 7%,var(--surface));font-size:12px}.ca-xg.sup .ca-xr{background:color-mix(in srgb,#D9572B 8%,var(--surface))}.ca-xg.sup .ra-xt{background:#C2410C}.ca-xr .sp{flex:1}
.ca-xg .ca-tbl{margin:0}.ca-xg .ca-tbl td{padding:5px 10px;font-size:12.5px}
.ca-xf{display:grid;grid-template-columns:auto 1fr;gap:8px 10px;align-items:center}.ca-xf .lbl{font-size:12px;color:var(--t3)}
textarea.ca-txt{width:100%;min-height:200px;margin-top:8px;font-family:inherit;font-size:12px;line-height:1.5;white-space:pre}
.ca-two{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:18px;align-items:start}
.ca-col{display:flex;flex-direction:column;gap:10px;min-width:0}
.ca-sec{display:flex;align-items:center;gap:8px;min-height:30px}
.ca-sec b{font-size:13px;margin-right:auto}
.ca-sec .ca-when{font-size:11px;color:var(--t3);white-space:nowrap}
.ca-sec b:has(+.ca-when){margin-right:0}
.ca-sec .ca-when{margin-right:auto}
.ca-hpm{width:min(720px,100%)!important;height:auto!important;max-height:calc(var(--vh,100vh) - 32px)}
.ca-hpm .ca-body{align-content:start;grid-auto-rows:max-content}.ca-old{align-content:start;display:grid;gap:6px;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}
.ca-old pre{margin:0;font-weight:400;max-height:180px;overflow:auto;white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.55;color:var(--t2)}
textarea.ca-msg{width:100%;height:calc(var(--ph) - 300px);min-height:260px;resize:none;font-family:inherit;font-size:13px;line-height:1.6;white-space:pre-wrap}
textarea.ca-g{width:100%;min-height:220px;font-family:inherit;font-size:13px;line-height:1.55}
textarea.ca-g.sm{min-height:100px}
.ca-rep{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
.ca-ck{grid-template-columns:minmax(0,1fr)}.ca-ck td.ca-ok{text-align:center}.ca-ck td>a{white-space:nowrap}.ca-ck .ca-sec{flex-wrap:wrap}
@media (max-width:720px){.ca-rep{grid-template-columns:minmax(0,1fr)}}
.ca-send{display:flex;gap:12px;align-items:center;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2)}
.ca-send>div{display:grid;gap:4px;justify-items:start;min-width:0}
.ca-send b{font-size:13px}
.ca-send small{font-size:12px;color:var(--t3);line-height:1.45}
.ca-send.ca-v{display:grid;gap:8px;justify-items:start;align-content:start}
.ca-imgp>.ca-col,.ca-two>.ca-col{align-self:start}
.ca-send .acts{display:flex;gap:6px;flex-wrap:wrap}
.ca-thumb{width:80px;aspect-ratio:1080/1350;object-fit:cover;border-radius:8px;border:1px solid var(--line);cursor:copy;flex:none;background:#fff}
.ca-ico{width:80px;display:grid;place-items:center;font-size:24px;flex:none}
.ca-imgp{grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}
.ca-imgbox{display:grid;place-items:center;background:var(--surface-2);border-radius:12px;padding:12px}
.ca-big{height:calc(var(--ph) - 270px);max-width:100%;aspect-ratio:1080/1350;object-fit:contain;border-radius:10px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.1)}
.ca-tbl .cphone{white-space:nowrap}
.ca-ver{padding:8px 10px;border-radius:10px;background:var(--accent-50)}.ca-ver>b{white-space:nowrap}.ca-ver .ca-sname{flex:1 1 0;min-width:84px}.ca-ver .ca-when{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}.ca-ver .btn{flex:none}
@media (max-width:600px){.ca-ver{flex-wrap:wrap;gap:6px}.ca-ver .ca-sname{flex:1 1 56px;min-width:56px}.ca-ver .btn{padding-left:9px;padding-right:9px}.ca-ver .ca-when{order:9;flex:1 0 100%}}
.ca-ver>b{margin-right:0!important}
.ca-kw{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);font-size:13px}
.ca-kw span{display:inline-flex;gap:6px;align-items:baseline}.ca-kw b{font-size:11px;font-weight:800;color:var(--accent);background:var(--accent-50);border-radius:5px;padding:1px 6px}
.ca-kw .btn{margin-left:auto}
.fx-memo{min-height:60px!important}
.fx-man{min-height:110px!important}
.rt-pm{width:min(1100px,100%)!important}
.rt-pm2{width:min(640px,100%)!important}
.rn-sv{display:grid;gap:10px;align-content:start}.rn-sv-t{display:flex;flex-direction:column;gap:2px}.rn-sv-t span{font-size:12.5px;color:var(--t2)}
.rn-sv-m{display:flex;gap:6px;flex-wrap:wrap}.rn-sv-m .btn{flex:1;min-width:120px}.rn-sv .ca-hint.warn{color:#DC2626;font-weight:700}.rn-sv-p{color:var(--t2)!important;font-weight:600}
.gv-pm{width:min(1000px,100%)!important}
.rt-in{min-height:420px!important;font:12px/1.5 ui-monospace,monospace}
.rt-pv{display:flex;flex-direction:column;gap:6px;max-height:460px;overflow:auto}
.rt-r{border:1px solid var(--line);border-radius:8px;padding:6px 10px}
.rt-r summary{cursor:pointer}
.rt-r.off{opacity:.55}
.fx-pm{--ph:auto;height:auto!important;max-height:calc(var(--vh,100vh) - 32px)}
.pm-layer.has-memo{display:flex;align-items:center;justify-content:center;gap:12px}
.pm-layer.has-memo>.pm{flex:0 1 auto;min-width:0}
.memo-side{flex:none;width:260px;align-self:center;max-height:min(520px,calc(var(--vh,100vh) - 32px));display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:14px;background:var(--surface);box-shadow:0 20px 60px rgba(0,0,0,.25)}
.memo-side .ca-sec{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.memo-side .ca-sec b{font-size:13px}
.memo-box{flex:none;display:flex;flex-direction:column;gap:8px}
.memo-box+.memo-box{padding-top:10px;border-top:1px solid var(--line,rgba(128,128,128,.25))}
.memo-ta{flex:none;height:150px;resize:vertical;font-size:13px;line-height:1.55}
.memo-ta.memo-dun{height:110px}
@media (max-width:900px){.pm-layer.has-memo{flex-direction:column;align-items:stretch;gap:0}.pm-layer.has-memo>.pm{width:100%!important;max-width:100%;height:auto!important;flex:1 1 auto;min-height:0;max-height:none}.memo-side{width:auto;border-radius:0;box-shadow:none;border-top:1px solid var(--line);max-height:300px;overflow:auto}.memo-ta,.memo-ta.memo-dun{height:80px}}
.ca-hist{display:inline-block;margin-left:4px;padding:0 5px;border-radius:4px;background:color-mix(in srgb,var(--accent,#4A50D6) 10%,var(--surface));color:var(--accent,#4A50D6);font-size:10.5px;font-weight:800;white-space:nowrap;cursor:help;vertical-align:middle}
.ca-tbl td.nick .ca-hist{display:table;margin:3px 0 0}
.ca-hist.bad{background:color-mix(in srgb,#DC2626 14%,var(--surface));color:#DC2626}
.ca-dup{display:inline-block;margin-left:4px;padding:0 5px;border-radius:4px;background:color-mix(in srgb,#D9572B 14%,var(--surface));color:#C2410C;font-size:10.5px;font-weight:800;white-space:nowrap;cursor:help;vertical-align:middle}
.ca-tbl td.nick{white-space:nowrap}.ca-tbl td.nick .fi{display:inline-block;width:calc(100% - 52px);min-width:80px}
.ra-pm{width:min(860px,100%)!important}.ra-pm .ca-body{align-content:start}
.ra-list{display:flex;flex-direction:column;gap:14px}
.ra-g{border:1px solid var(--line);border-radius:10px;overflow:hidden}
.ra-g.cur{border-color:var(--accent)}
.ra-o .ra-h{background:color-mix(in srgb,#D9572B 10%,var(--surface-2))}.ra-co{font-weight:700;white-space:nowrap}
.ra-h{display:flex;align-items:center;gap:10px;padding:8px 12px;background:var(--surface-2);font-size:13px}.ra-h span{color:var(--t3);font-size:12px}.ra-h .btn{margin-left:auto}
.ra-g .ca-tbl{margin:0}.ra-g .ca-tbl td{padding:6px 12px}
.ra-x{border-top:2px dashed color-mix(in srgb,var(--accent) 45%,var(--line))}
.ra-xh{display:flex;align-items:center;gap:10px;padding:7px 12px;background:color-mix(in srgb,var(--accent) 7%,var(--surface));font-size:12px}.ra-xh span{color:var(--t2,var(--t3))}.ra-xh .btn{margin-left:auto}
.ca-xbadge{display:inline-block;padding:3px 10px;border-radius:999px;background:var(--accent);color:#fff;font-size:13px;font-weight:800;white-space:nowrap}.ca-xbadge.sup{background:#C2410C}
.ra-xt{display:inline-block;padding:2px 8px;border-radius:999px;background:var(--accent);color:#fff;font-size:12px;font-weight:800;white-space:nowrap}
.ra-x.sup{border-top-color:color-mix(in srgb,#D9572B 55%,var(--line))}.ra-x.sup .ra-xh{background:color-mix(in srgb,#D9572B 8%,var(--surface))}.ra-x.sup .ra-xt{background:#C2410C}
@media (max-width:600px){.ra-h,.ra-xh{flex-wrap:wrap;gap:4px 8px}}
.rc-guide .gv{margin-top:12px;display:flex;flex-direction:column;gap:8px}
.gv .ca-sec{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.gv .ca-sec .fi{width:auto;min-width:0;max-width:100%;height:32px}.gv-out{width:100%;box-sizing:border-box}.gv .sp{flex:1}
.gv-out{height:280px;font-size:12.5px;background:var(--surface-2)}
.fx-rsn{display:flex;flex-wrap:wrap;gap:6px}
.fx-chip{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.fx-hist{display:grid;gap:8px;max-height:280px;overflow:auto}
.fx-item{display:grid;gap:4px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);font-size:12.5px}
.fx-item small{color:var(--t3)}
.fx-item.done{opacity:.6}
.fx-post{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}
.fx-post .lbl{margin:0}
.fx-post-a{flex:1 1 200px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--accent);font-size:12.5px}
.fx-post .btn{text-decoration:none}
.fx-post-none{color:var(--t3);font-size:12.5px}
.fx-item .fx-post-a{display:block;flex:none}
.fx-item .acts{display:flex;gap:6px;justify-content:flex-end}
@media (max-width:900px){.ca-row{grid-template-columns:1fr 1fr 1fr}.ca-row .grow{grid-column:1/-1}.ca-out,.ca-img,.ca-two,.ca-imgp{grid-template-columns:1fr}.ca-big{height:auto;width:100%}textarea.ca-msg{height:360px}.ca-pm{height:auto}}
`;
    document.head.appendChild(st);
  }

  function layer(kids) {
    // 바깥 클릭으로 닫지 않음 (글자를 끌어 선택하다 창 밖에서 놓으면 닫히던 문제) — ✕ 또는 Esc(입력 중이 아닐 때)
    const L = el('div', { className: 'pm-layer' }, el('div', { className: 'pm ca-pm' }, kids));
    const onKey = (e) => { if (e.key !== 'Escape' || document.body.lastElementChild !== L) return; if (e.isTrusted && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { document.activeElement.blur(); return; } close(); };
    const close = () => { document.removeEventListener('keydown', onKey); L.remove(); };
    document.addEventListener('keydown', onKey); document.body.append(L);
    return { L, close };
  }

  // 리뷰노트 북마크 설치 안내 (bm 12~: 키 없음 — 북마크는 복사만, 저장은 CRM이 함)
  function rnInstall() {
    const href = rnBookmark();
    const a = el('a', { className: 'rn-bm', href, text: '📋 리뷰노트 → MUYI', title: '이 버튼을 북마크바로 끌어다 놓으세요', onclick: (e) => { e.preventDefault(); toast('여기서 누르는 게 아니라, 북마크바로 끌어다 놓으세요'); } });
    const holder = el('div', { className: 'rn-drag' }, [a, el('span', { text: '← 이 버튼을 마우스로 잡아 북마크바에 놓으세요 (북마크는 이것 하나면 됩니다)' }), el('button', { className: 'btn sm', type: 'button', text: '주소 복사', onclick: () => copy(href, '북마크 주소') })]);
    const step = (t, sub) => el('li', {}, [el('b', { text: t }), sub ? el('small', { text: sub }) : null].filter(Boolean));
    const P = layer([el('div', { className: 'pm-h' }, [el('h3', { text: '리뷰노트 명단 복사 → CRM 붙여넣기 · 북마크 설치' }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })]),
      el('div', { className: 'ca-body rn-how' }, [
        holder,
        el('div', { className: 'ca-hint', text: '⚠ 2026-12-09 이전에 만든 북마크는 리뷰노트가 막아 저장이 안 됩니다. 북마크바의 예전 "리뷰노트 → MUYI"를 지우고 위 버튼으로 다시 설치하세요.' }),
        el('ol', {}, [
          step('북마크바 켜기', '크롬: Ctrl + Shift + B (맥 ⌘ + Shift + B)'),
          step('위 파란 버튼을 북마크바로 끌어다 놓기 (딱 1개)', '끌기가 안 되면 [주소 복사] → 북마크바 우클릭 → 페이지 추가 → 이름 "리뷰노트 → MUYI", URL에 붙여넣기'),
          step('리뷰노트에 로그인한 상태에서, 체험단 진행(캠페인) 화면을 열고 북마크 누르기', '그 캠페인의 선정 명단(취소한 사람 포함)과 리뷰노트 마감일을 읽어 [명단 복사] 합니다'),
          step('CRM 발표 상세 ① 명단에서 붙여넣기 (Ctrl+V)', '회차와 [새 회차·추가 명단·보충 명단]을 고르고 [저장] — 마감일이 CRM과 다르면 마감 칩을 리뷰노트 날짜로 고칩니다'),
          step('같은 회차에 다시 붙여넣으면 새 명단으로 갱신', '빠진 사람은 지우고, 있던 사람의 확인 체크·글 링크는 그대로 둡니다 (같은 사람이 두 번 들어가지 않음)'),
        ]),
        el('div', { className: 'ca-hint', text: '리뷰노트 아이디·비밀번호는 저장하지 않습니다. 저장 기록은 본인 이름으로 남습니다.' }),
      ])]);
    P.L.firstChild.classList.add('rn-pm');
  }
  // 업체 고르기 (달력 우상단 [명단 변환])
  // 캠페인 제목 ↔ 업체 맞추기: 공백·기호 빼고 업체명이 제목에 들어 있으면 강하게, 지점명만 맞으면 약하게
  const norm = (t) => String(t || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
  const matchScore = (co, title) => { const T = norm(title), n = norm(co.name), br = norm(String(co.name || '').replace(co.brand || String(co.name).split(/\s+/)[0], '')); if (!T || !n) return 0; if (T.includes(n)) return 3; if (br.length >= 2 && T.includes(br) && (!co.brand || T.includes(norm(co.brand)))) return 2; if (br.length >= 2 && T.includes(br)) return 1; return 0; };
  function pick(events, cfg, rn) {
    const list = events.slice().sort((a, b) => (rn ? matchScore(b.co, rn.title) - matchScore(a.co, rn.title) : 0) || String(a.due || '9').localeCompare(String(b.due || '9')) || a.co.name.localeCompare(b.co.name));
    if (rn) { // 같은 업체 여러 회차면 오늘과 가장 가까운 발표 회차로
      const today = todayKst(), far = (e) => e.due ? Math.abs(parse(e.due) - parse(today)) : 9e15;
      const top = list.filter((e) => matchScore(e.co, rn.title) === 3);
      if (top.length && new Set(top.map((e) => e.co.id)).size === 1) { const e = top.sort((a, b) => far(a) - far(b))[0]; open({ co: e.co, cycle: e.cycle, cfg, announce: e.due, deadline: e.dl, rn }); return; }
    }
    const q = el('input', { className: 'fi', type: 'search', placeholder: '업체명 검색' });
    const box = el('div', { className: 'ca-pick' });
    const paint = () => { const s = q.value.trim(); box.replaceChildren(...(list.filter((e) => !s || e.co.name.includes(s)).slice(0, 60).map((e) => el('button', { type: 'button', onclick: () => { P.close(); open({ co: e.co, cycle: e.cycle, cfg, announce: e.due, deadline: e.dl, rn }); } }, [el('b', { text: e.co.name }), el('span', { text: `${e.due ? '발표 ' + mdw(e.due) : '발표일 미정'}${e.done ? ' · 완료' : ''}` })]))) || []); if (!box.childElementCount) box.append(el('div', { className: 'ca-hint', text: '이 달에 발표할 업체가 없습니다.' })); };
    q.oninput = paint;
    const P = layer([el('div', { className: 'pm-h' }, [el('h3', { text: rn ? `어느 업체 명단인가요? · ${rn.title || '캠페인 ' + rn.id}` : '명단 변환 · 업체 선택' }), rn ? null : el('button', { className: 'btn sm', type: 'button', text: '예전 명단 텍스트 넣기', title: '모든 계약 업체(종료 포함)에서 골라 예전 명단 텍스트를 회차별로 저장', onclick: () => { P.close(); txtPick(); } }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })].filter(Boolean)), el('div', { className: 'ca-body' }, [rn ? el('div', { className: 'ca-hint', text: `리뷰노트 명단 ${rn.rows.length}명 — 업체를 고르면 바로 채워집니다 (제목이 비슷한 업체가 위에)` }) : null, q, box].filter(Boolean))]);
    paint(); q.focus();
  }

  // 블로거 가이드 글: 업체 정보 + 키워드 + 확인 사항(지점 특이사항 → 브랜드 공통) — 상세 ④ 탭과 모집 팝업 보기 공통
  function composeGuide({ co, address, info, storeGuide, brandGuide }) {
    const st = String(storeGuide || '').trim();
    // 지점 특이사항이 없으면 '☆ 지점별 특이사항~' 자리 표시를 빼고 브랜드 공통만 (2026-11-25~) · '~확인 사항' 머리는 표시 안 함 (2026-11-27~)
    const chk = brandGuide && brandGuide.includes('☆ 지점별 특이사항~')
      ? (st ? brandGuide.replace('☆ 지점별 특이사항~', `☆ 지점별 특이사항~\n${st}`) : brandGuide.replace(/[ \t]*☆ 지점별 특이사항~[ \t]*\n?/, ''))
      : [st, brandGuide].filter(Boolean).join('\n\n');
    return [
      `안녕하세요 블로거님, 무이(MUYI) 선정 명단 공유드립니다😊`,
      `선정 업체 참고사항 발송해 드립니다!`, '',
      `업체명\t\t: ${co.name}`,
      `업체 주소\t\t: ${address || ''}`,
      `예약 번호\t\t: ${co.store_phone || co.phone || ''}`,
      `체험 금액\t\t: ${info.price || ''}`, '',
      `필수 키워드 : ${info.must || ''}`,
      `선택 키워드 : ${info.opt || ''}`, '',
      chk,
    ].join('\n').trimEnd();
  }
  // 저장된 가이드 버전 삭제 (2026-12-01~): 그 이름의 guidelines 행 전부 삭제. 브랜드 공통(crm_settings guide_brand:*)·업체 현재 금액·키워드는 건드리지 않음
  async function delGuideVersion(co, t) {
    const { data, error } = await sb.from('guidelines').select('id,fields').eq('company_id', co.id).eq('kind', '체험단').limit(1000);
    if (error) return { error };
    const ids = (data || []).filter((g) => (g.fields?.title || '기본') === t).map((g) => g.id);
    if (!ids.length) return { error: null, n: 0 };
    const r = await sb.from('guidelines').delete().in('id', ids);
    return { error: r.error, n: ids.length };
  }
  // 모집 팝업용 가이드 보기: 저장된 버전을 고르면 그 버전 가이드 전체 + 드롭다운 '＋ 가이드 추가' (2026-11-25~)
  //  추가 = 발표 상세 ④ [버전 저장]과 같은 형식(guidelines 체험단 행: body=지점 특이사항, fields={title, price, must, opt, brand}) → 발표 상세 ④ 버전 목록에 그대로 나옴
  async function guideView(co, opt = {}) {
    const box = el('div', { className: 'gv' });
    const load = async (pick) => {
      const [gl, gb, ex] = await Promise.all([
        sb.from('guidelines').select('body,fields,created_at').eq('company_id', co.id).eq('kind', '체험단').order('created_at', { ascending: false }).limit(200),
        sb.from('crm_settings').select('value').eq('key', 'guide_brand:' + brandOf(co)).maybeSingle(),
        sb.from('companies').select('address,camp_info,phone,store_phone').eq('id', co.id).maybeSingle(),
      ]);
      const vers = new Map(); (gl.data || []).forEach((g) => { const t = g.fields?.title || '기본'; if (!vers.has(t)) vers.set(t, g); });
      const c = { ...co, ...(ex.data || {}) }, base = { price: '', must: '', opt: '', ...(ex.data?.camp_info || {}) }, brand0 = typeof gb.data?.value === 'string' ? gb.data.value : '';
      const cur = (t) => { const g = vers.get(t), f = g?.fields || {}; return { title: g ? t : '', price: f.price ?? base.price, must: f.must ?? base.must, opt: f.opt ?? base.opt, store: g?.body || '', brand: f.brand ?? brand0 }; };
      const out = el('textarea', { className: 'fi ca-msg gv-out', readOnly: true });
      const sel = el('select', { className: 'fi', title: '저장된 가이드 버전 · 맨 아래 ＋ 가이드 추가' }, [
        ...(vers.size ? [...vers.keys()].map((t) => el('option', { value: t, text: t, selected: t === pick })) : [el('option', { value: '', text: '저장된 버전 없음 (현재 정보)' })]),
        el('option', { value: '__add', text: '＋ 가이드 추가' })]);
      let last = sel.value;
      const paint = () => { const v = cur(sel.value); out.value = composeGuide({ co: c, address: c.address, info: v, storeGuide: v.store, brandGuide: v.brand }); };
      sel.onchange = () => { if (sel.value === '__add') { sel.value = last; edit(cur(last)); return; } last = sel.value; paint(); };
      // 가이드 추가 창: 지금 고른 버전 내용을 채워서 시작 → 이름 + 금액·키워드·특이사항·브랜드 공통 → 미리보기 → 저장
      const edit = (v0) => {
        const f = { title: el('input', { className: 'fi', placeholder: '버전 이름 (예: 기본, 주말 예약 불가, 크리스마스)' }), price: el('input', { className: 'fi', value: v0.price || '', placeholder: '체험 금액 (예: 5만원 상당)' }),
          must: el('input', { className: 'fi', value: v0.must || '', placeholder: '필수 키워드' }), opt: el('input', { className: 'fi', value: v0.opt || '', placeholder: '선택 키워드' }),
          store: el('textarea', { className: 'fi ca-g sm', value: v0.store || '', placeholder: '지점 특이사항 (이 지점만)' }), brand: el('textarea', { className: 'fi ca-g sm', value: v0.brand || '', placeholder: `${brandOf(co)} 브랜드 공통 확인 사항` }) };
        const pv = el('textarea', { className: 'fi ca-msg gv-out', readOnly: true });
        const val = () => ({ price: f.price.value.trim(), must: f.must.value.trim(), opt: f.opt.value.trim(), store: f.store.value.trim(), brand: f.brand.value.trim() });
        const re = () => { const v = val(); pv.value = composeGuide({ co: c, address: c.address, info: v, storeGuide: v.store, brandGuide: v.brand }); };
        Object.values(f).forEach((x) => { x.oninput = re; }); re();
        const lab = (t, x) => el('label', { className: 'ca-f' }, [el('span', { className: 'lbl', text: t }), x]);
        const save = el('button', { className: 'btn primary', type: 'button', text: '가이드 저장', onclick: async () => {
          const t = f.title.value.trim(); if (!t) { toast('버전 이름을 넣어주세요'); f.title.focus(); return; }
          if (vers.has(t) && !confirm(`'${t}' 버전이 이미 있습니다. 새 내용으로 저장할까요? (이전 내용은 보관)`)) return;
          const v = val(); save.disabled = true;
          const { error } = await sb.from('guidelines').insert({ company_id: co.id, kind: '체험단', body: v.store, fields: { title: t, price: v.price, must: v.must, opt: v.opt, brand: v.brand }, created_by: me });
          if (error) { toast('저장 실패: ' + error.message); save.disabled = false; return; }
          // 발표 상세 ④와 같게: 업체 금액·키워드 현재본 + 브랜드 공통 현재본도 갱신
          await sb.from('companies').update({ camp_info: { ...(ex.data?.camp_info || {}), price: v.price, must: v.must, opt: v.opt } }).eq('id', co.id);
          if (v.brand !== brand0) await sb.from('crm_settings').upsert({ key: 'guide_brand:' + brandOf(co), value: v.brand, updated_at: new Date().toISOString(), updated_by: me });
          toast(`가이드 '${t}' 저장 — 발표 상세 ④ 블로거 가이드에서도 바로 씀`); E.close(); load(t);
        } });
        const E = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 블로거 가이드 추가` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => E.close() })]),
          el('div', { className: 'ca-body ca-two' }, [el('div', { className: 'ca-col' }, [lab('버전 이름', f.title), lab('체험 금액', f.price), lab('필수 키워드', f.must), lab('선택 키워드', f.opt), lab('지점 특이사항', f.store), lab('브랜드 공통', f.brand)]),
            el('div', { className: 'ca-col' }, [el('b', { text: '미리보기' }), pv])]),
          el('div', { className: 'ca-foot' }, [el('span', { className: 'ca-hint', text: `'${v0.title || '현재 정보'}' 내용으로 채워 시작 · 저장하면 발표 상세 ④에도 같은 버전` }), el('span', { className: 'sp' }), save])]);
        E.L.firstChild.classList.add('gv-pm'); f.title.focus();
      };
      paint();
      box.replaceChildren(el('div', { className: 'ca-sec' }, [el('b', { text: '블로거 가이드' }), sel, el('span', { className: 'sp' }), opt.before && !opt.before.dataset.gone ? opt.before : null, vers.has(sel.value) ? el('button', { className: 'btn sm ghost danger', type: 'button', text: '버전 삭제', title: '이 버전만 삭제 (브랜드 공통 가이드는 그대로)', onclick: async () => {
        const t = sel.value; if (!confirm(`'${t}' 버전을 삭제할까요?\n이 업체에 저장된 이 버전 가이드만 지워지고, ${brandOf(co)} 브랜드 공통 가이드는 그대로 남습니다. 되돌릴 수 없습니다.`)) return;
        const r = await delGuideVersion(co, t); if (r.error) { toast('삭제 실패: ' + r.error.message); return; } toast(`'${t}' 버전 삭제`); load();
      } }) : null, el('button', { className: 'btn sm', type: 'button', text: '가이드 복사', onclick: () => copy(out.value, '가이드') })].filter(Boolean)), out);
    };
    await load();
    return box;
  }
  // 업체 메모 (업체 전체 1개씩): 캘린더의 모든 팝업 옆에 같은 메모 — 입력하면 자동 저장
  //  ① 업체 메모 = companies.camp_memo · ② 재촉 문자 기록 = companies.camp_dun_memo (둘 다 업체별, 같은 방식)
  const MEMOS = [
    { col: 'camp_memo', title: '업체 메모', ph: '이 업체 메모 (모든 회차·팝업 공통)\n예: 사장님 오전 통화 X, 주차 2대', cls: '' },
    { col: 'camp_dun_memo', title: '재촉 문자 기록', ph: '재촉 문자 보낸 기록 (업체별)\n예: 11/28 일주일 전 안내 · 12/1 내일 마감 안내', cls: ' memo-dun' },
  ];
  async function memoSide(layerEl, co) {
    if (!layerEl?.isConnected || layerEl.querySelector('.memo-side')) return;
    const cols = MEMOS.flatMap((m) => [m.col, m.col + '_at', m.col + '_by']).join(',');
    const { data } = await sb.from('companies').select(cols).eq('id', co.id).maybeSingle();
    if (!layerEl.isConnected) return;
    const box = (m, i) => {
      const ta = el('textarea', { className: 'fi memo-ta' + m.cls, value: data?.[m.col] || '', placeholder: m.ph });
      const st = el('small', { className: 'ca-when' });
      const when = (at, by) => { st.textContent = at ? `수정 ${kstShort(at)}${by && admins[by] ? ' · ' + admins[by] : ''}` : '아직 기록 없음'; };
      when(data?.[m.col + '_at'], data?.[m.col + '_by']);
      let t = null, last = ta.value;
      const save = async () => { clearTimeout(t); const v = ta.value.trim(); if (v === last.trim()) return; const at = new Date().toISOString();
        const { error } = await sb.from('companies').update({ [m.col]: v || null, [m.col + '_at']: at, [m.col + '_by']: me }).eq('id', co.id);
        if (error) { st.textContent = '저장 실패: ' + error.message; return; } last = ta.value; when(at, me); };
      ta.oninput = () => { st.textContent = '입력 중…'; clearTimeout(t); t = setTimeout(save, 900); };
      ta.onblur = save;
      return el('div', { className: 'memo-box' + m.cls }, [el('div', { className: 'ca-sec' }, [el('b', { text: m.title }), i === 0 ? el('small', { className: 'ca-when', text: co.name }) : null].filter(Boolean)), ta, st]);
    };
    layerEl.classList.add('has-memo');
    layerEl.append(el('aside', { className: 'memo-side', onclick: (e) => e.stopPropagation() }, MEMOS.map(box)));
  }
  // 전체 회차 명단: 이 업체 모든 회차(rounds) 명단 + 검색(닉네임·이름·전화·블로그)
  async function rosterAll(co, { cycle } = {}) {
    const { data: rds0 } = await sb.from('rounds').select('id,cycle_on,recruit_on,round_no,round_label,import_key,rn_campaign_id,state,deadline,created_at').eq('company_id', co.id).order('cycle_on', { ascending: false, nullsFirst: false }).limit(200);
    // 추가·보충 명단(state '추가', 2026-11-27~): 따로 회차로 안 세우고 그 회차 명단 아래 구분선 + '추가 명단 · 마감 M/D'
    const isX = (r) => r.state === '추가';
    // 모집일 있는 회차(최근 순) 다음에, 텍스트로 넣은 옛 회차(나중 계약·회차 순)
    const rds = (rds0 || []).filter((r) => !isX(r)).sort((a, b) => (a.cycle_on || b.cycle_on) ? String(b.cycle_on || '').localeCompare(String(a.cycle_on || '')) : String(b.import_key || '').localeCompare(String(a.import_key || '')));
    const xrs = (rds0 || []).filter(isX).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const ids = [...rds, ...xrs].map((r) => r.id);
    const ros = ids.length ? ((await sb.from('roster').select('round_id,nickname,name,phone,blog_url,post_url,cancelled,done').in('round_id', ids).order('created_at').limit(3000)).data || []) : [];
    const rowsOf = (r) => ros.filter((x) => x.round_id === r.id);
    // 추가 명단의 부모 = 같은 회차 번호 + 모집일(recruit_on) 회차 → 없으면 같은 회차 번호 → 없으면 따로 한 묶음
    const parentOf = (x) => rds.find((r) => r.round_no === x.round_no && r.cycle_on && r.cycle_on === x.recruit_on) || rds.find((r) => r.round_no && r.round_no === x.round_no && r.cycle_on) || null;
    const xsOf = new Map(); const orphans = [];
    xrs.forEach((x) => { if (!rowsOf(x).length) return; const pr = parentOf(x); if (pr) { if (!xsOf.has(pr.id)) xsOf.set(pr.id, []); xsOf.get(pr.id).push(x); } else orphans.push(x); });
    const groups = [...rds.map((r) => ({ r, rows: rowsOf(r), xs: (xsOf.get(r.id) || []).map((x) => ({ x, rows: rowsOf(x) })) })), ...orphans.map((x) => ({ r: x, rows: [], xs: [{ x, rows: rowsOf(x) }], orphan: true }))].filter((g) => g.rows.length || g.xs.length);
    const xName = (x) => /보충/.test(x.round_label || '') ? '보충' : '추가';
    // 같은 브랜드 다른 지점 명단 (2026-11-25~): 검색 시 같이 보여주고, 이 업체 블로거 옆에 '다른 지점 N'
    const others = await brandOthers(co).catch(() => []);
    const digits = (v) => String(v || '').replace(/\D/g, '');
    const keysOf = (x) => [blogId(x.blog_url) && 'b:' + blogId(x.blog_url), digits(x.phone).length >= 10 && 'p:' + digits(x.phone)].filter(Boolean);
    const oKey = new Map(); others.forEach((o) => keysOf(o).forEach((k) => { if (!oKey.has(k)) oKey.set(k, new Set()); oKey.get(k).add(o); }));
    const oOf = (x) => { const m = new Set(); keysOf(x).forEach((k) => (oKey.get(k) || []).forEach((o) => m.add(o))); return [...m]; };
    const oTxt = (o) => `· ${o.co}${o.round ? ' ' + o.round : ''}${o.cycle_on ? ' (모집 ' + md(o.cycle_on) + ')' : ''}`;
    const oBadge = (x) => { const l = oOf(x); return l.length ? el('span', { className: 'ca-dup', text: `다른 지점 ${new Set(l.map((o) => o.co)).size}`, title: '같은 브랜드 다른 지점에서 선정된 블로거\n' + l.map(oTxt).join('\n') }) : null; };
    const q = el('input', { className: 'fi', type: 'search', placeholder: `이름 · 닉네임 · 전화 · 블로그 검색 (${brandOf(co)} 다른 지점 포함)` });
    const cnt = el('b', { className: 'ca-cnt' });
    const box = el('div', { className: 'ra-list' });
    const nrm = (v) => String(v || '').toLowerCase().replace(/[\s-]/g, '');
    const paint = () => {
      const k = nrm(q.value); let n = 0;
      const hit = (rs) => rs.filter((x) => !k || [x.nickname, x.name, x.phone, x.blog_url].some((v) => nrm(v).includes(k)));
      const tbl = (rows) => el('table', { className: 'ca-tbl' }, el('tbody', {}, rows.map((x) => el('tr', { className: x.cancelled ? 'off' : '' }, [el('td', { className: 'nick' }, [x.nickname || '', oBadge(x)].filter(Boolean)), el('td', { text: x.name || '' }), el('td', { className: 'cphone', text: x.phone || '' }),
        el('td', {}, x.blog_url ? el('a', { href: x.blog_url, target: '_blank', rel: 'noopener', text: blogId(x.blog_url) || '블로그' }) : ''), el('td', {}, x.post_url ? el('a', { href: x.post_url, target: '_blank', rel: 'noopener', text: '글 보기' }) : x.cancelled ? '취소' : (x.done ? '완료' : ''))]))));
      box.replaceChildren(...groups.map((g) => {
        const rows = hit(g.rows), xs = g.xs.map((e) => ({ ...e, hit: hit(e.rows) })).filter((e) => e.hit.length);
        n += rows.length + xs.reduce((a, e) => a + e.hit.length, 0); if (!rows.length && !xs.length) return null;
        // 추가·보충 명단: 구분선 + '추가 명단 · 마감 M/D' (마감일이 회차와 달라서 따로 표시)
        const xBlocks = xs.map((e) => { const XN = xName(e.x); return el('div', { className: 'ra-x' + (XN === '보충' ? ' sup' : '') }, [
          el('div', { className: 'ra-xh' }, [el('b', { className: 'ra-xt', text: `${XN} 명단` }), el('span', { text: `마감 ${e.x.deadline ? mdw(e.x.deadline) : '—'} · ${e.rows.filter((x) => !x.cancelled).length}명${e.x.rn_campaign_id ? ' · 북마크' : ''}` }),
            el('button', { className: 'btn sm ghost', type: 'button', text: '번호 복사', onclick: () => copy(e.hit.filter((x) => !x.cancelled && x.phone).map((x) => x.phone).join(', '), `${e.x.round_no || ''}회차 ${XN} 명단 번호`) })]),
          tbl(e.hit)]); });
        const r = g.r, title = g.orphan ? (r.round_no ? `${r.round_no}회차` : '회차 없음') : r.round_label && /재계약|회차|^\d+-\d+$/.test(r.round_label) ? r.round_label : r.round_no ? `${r.round_no}회차` : '회차 없음';
        return el('div', { className: 'ra-g' + (r.cycle_on && r.cycle_on === cycle ? ' cur' : '') }, [
          el('div', { className: 'ra-h' }, [el('b', { text: title }), el('span', { text: g.orphan ? '추가·보충 명단만 있음' : `${r.cycle_on ? '모집 ' + md(r.cycle_on) : '모집일 없음'} · ${g.rows.filter((x) => !x.cancelled).length}명${g.xs.length ? ` + ${g.xs.map((e) => xName(e.x) + ' ' + e.rows.filter((x) => !x.cancelled).length).join(' · ')}명` : ''}${r.cycle_on && r.cycle_on === cycle ? ' · 지금 연 회차' : ''}${r.deadline ? ' · 마감 ' + md(r.deadline) : ''}` }),
            g.orphan ? null : el('button', { className: 'btn sm ghost', type: 'button', text: '번호 복사', onclick: () => copy(rows.filter((x) => !x.cancelled && x.phone).map((x) => x.phone).join(', '), `${r.round_no || ''}회차 번호`) })].filter(Boolean)),
          rows.length ? tbl(rows) : null, ...xBlocks,
        ].filter(Boolean));
      }).filter(Boolean));
      const oRows = k ? others.filter((x) => [x.nickname, x.name, x.phone, x.blog_url].some((v) => nrm(v).includes(k))) : [];
      if (oRows.length) box.append(el('div', { className: 'ra-g ra-o' }, [
        el('div', { className: 'ra-h' }, [el('b', { text: `${brandOf(co)} 다른 지점` }), el('span', { text: `검색 ${oRows.length}명 · 같은 브랜드 다른 지점에서 선정` })]),
        el('table', { className: 'ca-tbl' }, el('tbody', {}, oRows.slice(0, 300).map((x) => el('tr', { className: x.cancelled ? 'off' : '' }, [el('td', { className: 'ra-co', text: `${x.co}${x.round ? ' · ' + x.round : ''}` }), el('td', { className: 'nick', text: x.nickname || '' }), el('td', { text: x.name || '' }), el('td', { className: 'cphone', text: x.phone || '' }),
          el('td', {}, x.blog_url ? el('a', { href: x.blog_url, target: '_blank', rel: 'noopener', text: blogId(x.blog_url) || '블로그' }) : x.cancelled ? '취소' : '')])))),
      ]));
      if (!box.childElementCount) box.append(empty('idea', groups.length ? '검색 결과가 없어요' : '저장된 명단이 없어요', groups.length ? '' : '발표 상세 ① 명단에서 저장하면 회차별로 쌓입니다.'));
      cnt.textContent = `${groups.filter((g) => !g.orphan).length}개 회차 · ${k ? '검색 ' + n + '명' + (oRows.length ? ` + 다른 지점 ${oRows.length}명` : '') : '전체 ' + ros.length + '명'}`;
    };
    q.oninput = paint;
    const txtBtn = el('button', { className: 'btn sm', type: 'button', text: '명단 텍스트 넣기', title: '예전 명단 텍스트(회차별)를 붙여넣어 한 번에 저장', onclick: () => { L.close(); rosterText(co, { cycle }); } });
    const L = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 전체 회차 명단` }), txtBtn, el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => L.close() })]), el('div', { className: 'ca-body' }, [el('div', { className: 'ca-sec' }, [q, cnt]), box])]);
    L.L.firstChild.classList.add('ra-pm');
    paint(); q.focus();
  }
  // ── 예전 명단 텍스트 → 회차별 명단 (2026-11-25~). 업체 하나의 텍스트 파일 = 모든 회차:
  //  'N회차' 줄 = 회차 시작 · 회차 번호가 다시 작아지면(재계약 후 1회차) 새 계약 · 블로거 = 닉네임 / 이름 / 전화 / 블로그 링크(+ 글 링크) 줄
  //  저장 = rounds(cycle_on 없음, round_label '3회차'·'재계약 1회차', import_key 'txt:계약:회차') + roster. 이미 넣은 회차(import_key 같음)는 건너뜀
  const isUrl = (x) => /^https?:\/\//.test(x);
  const isPostUrl = (x) => /blog\.naver\.com\/[^/?#]+\/\d{6,}|logNo=\d+/.test(x);
  const isPhone = (x) => /^0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}$/.test(x);
  // 회차 머리: '------1-----'(하이픈 사이 번호) 또는 'N회차' 줄 · 머리 바로 아래 날짜 줄 = 그 회차 마감일
  //  '재계약' 줄(또는 번호가 다시 작아짐) = 새 계약 → 1회차부터 다시. 이름: 지난 계약 회차 = 'N-계약차수'(1-1, 2-1 …) · 마지막 계약 = 'N회차' (2026-11-25~)
  // 줄 정리: 보이지 않는 문자 제거 + 하이픈 비슷한 문자(－ – — ― ─ ━ ㅡ = ~ _) 허용 + '-----' / '1' / '-----' 처럼 세 줄로 된 머리도 한 줄로 (2026-11-25~)
  const DASH = '[-－‐‑‒–—―─━ㅡ=~_]';
  const reHdr = new RegExp(`^${DASH}{2,}\\s*(\\d{1,3})\\s*(?:회차|회|차)?\\s*(.*?)\\s*${DASH}{2,}\\s*(.*)$`), reDashOnly = new RegExp(`^${DASH}{3,}$`), reHdr2 = new RegExp(`^${DASH}{2,}\\s*(\\d{1,3})\\s*(?:회차|회|차)?\\s*(.*)$|^(\\d{1,3})\\s*(?:회차|회|차)?\\s*(.*?)\\s*${DASH}{2,}$`);
  const linesOf = (txt) => {
    const L = String(txt || '').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\u00a0/g, ' ').split(/\r?\n/).flatMap((l) => { if (!l.includes('\t')) return [l]; const c = l.split('\t').map((x) => x.trim()).filter(Boolean); return c.some((x) => isPhone(x) || isUrl(x)) ? c : c.slice(0, 1); }).map((l) => l.trim()); // 엑셀 칸(탭): 전화·링크가 있으면 칸마다 줄로, 아니면 첫 칸만(뒤 '미제출' 등 상태 버림)
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const nx = (j) => { while (j < L.length && !L[j]) j++; return j; };
      if (reDashOnly.test(L[i])) { const j = nx(i + 1), m = (L[j] || '').match(/^(\d{1,3})\s*(?:회차|회|차)?$/); if (m) { const k = nx(j + 1); out.push(`--${m[1]}--`); i = reDashOnly.test(L[k] || '') ? k : j; continue; } }
      out.push(L[i]);
    }
    return out;
  };
  const hdrOf = (y) => { const m = y.match(reHdr); if (m) { const rest = `${m[2] || ''} ${m[3] || ''}`.trim(); return { no: +m[1], renew: /재계약/.test(rest), date: rest ? mdOf(rest) : null }; }
    const h2 = !isUrl(y) && y.length <= 40 && y.match(reHdr2); if (h2) { const no = +(h2[1] || h2[3]), rest = h2[2] || h2[4] || ''; if (!/\d{3,}/.test(rest)) return { no, renew: /재계약/.test(rest), date: rest ? mdOf(rest) : null }; } // 한쪽에만 하이픈 ('------1', '1회차-----')
    const n = !isUrl(y) && !isPhone(y) && y.length <= 40 && y.match(/(\d+)\s*회차/); return n ? { no: +n[1], renew: /재계약/.test(y) } : null; };
  // 날짜 {Y?, mo, d} — 연도 없는 날짜는 회차 순서로 연도를 정함(마지막 회차부터 거꾸로, 뒤 회차보다 늦지 않게 · 맨 끝은 오늘+60일 이내)
  const mdOf = (y) => {
    if (isUrl(y) || isPhone(y) || y.length > 40) return null;
    const m = y.match(/(?:(20\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/); if (!m) return null;
    const mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { Y: m[1] ? +m[1] : null, mo, d };
  };
  const dateOf = (y) => (/마감|^\D{0,6}\d/.test(y) ? mdOf(y) : null);
  const isoOf = (Y, v) => `${Y}-${String(v.mo).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
  const META = /^(몇\s*팀|팀\s*수|모집\s*(인원|팀)|리뷰\s*기간|체험\s*기간|인원)\s*[:：]/; // 회차 정보 줄 (명단 아님)
  function parseRosterText(txt) {
    const out = [], warn = []; let contract = 1, last = 0, R0 = null, cur = null;
    const flush = () => { if (cur && (cur.nickname || cur.phone || cur.blog_url)) R0.rows.push(cur); cur = null; };
    for (const raw of linesOf(txt)) {
      const y = raw.trim(); if (!y) continue;
      const h = hdrOf(y);
      if (h) { if (R0) flush(); if (h.renew && R0) { contract++; last = 0; } else if (h.renew && !R0) contract = 2; else if (R0 && h.no <= last) contract++;
        last = h.no; R0 = { contract, no: h.no, rows: [], deadline: h.date || null }; out.push(R0); continue; }
      const x = y.replace(/^[-*•·]\s*/, '');
      if (/재계약/.test(x) && x.length <= 20) { if (R0) { flush(); contract++; last = 0; } else contract = 2; continue; } // '재계약' 구분 줄 → 다음부터 1회차
      if (!R0) { warn.push(x); continue; }
      if (META.test(x)) continue;
      if (/마감/.test(x) && mdOf(x)) { if (!R0.deadline) R0.deadline = mdOf(x); continue; } // '리뷰노트 마감일 ~ 12월 26일' = 그 회차 마감일
      if (!R0.rows.length && !cur && !R0.deadline) { const d = dateOf(x); if (d) { R0.deadline = d; continue; } } // 회차 머리 바로 아래 날짜 = 마감일
      if (isUrl(x)) {
        const prev = R0.rows[R0.rows.length - 1];
        if (isPostUrl(x) && !cur && prev && !prev.post_url) { prev.post_url = x; continue; }
        cur = cur || {}; if (isPostUrl(x) && cur.blog_url) cur.post_url = x; else cur.blog_url = x; flush(); continue;
      }
      if (isPhone(x)) { cur = cur || {}; if (cur.phone) { flush(); cur = {}; } cur.phone = x.replace(/[\s.]/g, '-'); continue; }
      cur = cur || {}; if (cur.phone || (cur.nickname && cur.name)) { flush(); cur = {}; }
      if (!cur.nickname) cur.nickname = x; else cur.name = x;
    }
    if (R0) flush();
    let cap = addDays(todayKst(), 60);
    for (let i = out.length - 1; i >= 0; i--) { const v = out[i].deadline; if (!v) continue; let Y = v.Y || +cap.slice(0, 4); if (!v.Y) while (isoOf(Y, v) > cap) Y--; out[i].deadline = isoOf(Y, v); if (out[i].deadline < cap) cap = out[i].deadline; }
    const maxC = Math.max(1, ...out.map((r) => r.contract));
    out.forEach((r) => { r.last = r.contract === maxC; r.label = r.last ? `${r.no}회차` : `${r.no}-${r.contract}`; r.key = `txt:${String(r.contract).padStart(2, '0')}:${String(r.no).padStart(3, '0')}`; });
    return { rounds: out.filter((r) => r.rows.length), empty: out.filter((r) => !r.rows.length), warn, contracts: maxC };
  }
  const hasHdr = (t) => linesOf(t).some((l) => hdrOf(l));
  // 텍스트 회차 저장(공통): rounds(모집일 없음, round_label·deadline, import_key txt:업체id:계약:회차) + roster. 이미 있는 회차(같은 import_key)는 건너뜀
  //  replace: true = 이 업체의 텍스트 회차(모집일 없음)를 모두 지우고 새로 넣음(덮어쓰기, 2026-11-25~ 발표 상세 [텍스트로 넣기])
  async function saveTxtRounds(co, rounds, { replace = false } = {}) {
    if (replace) {
      // 전체 재입력 = 리셋 (2026-12-07~): 텍스트 회차뿐 아니라 북마크로 저장한 회차·추가/보충 명단까지 이 업체 명단을 모두 비움 (회차 행·달력은 그대로)
      const { data: all, error: e0 } = await sb.from('rounds').select('id,cycle_on,state,import_key').eq('company_id', co.id).limit(1000); if (e0) throw new Error('기존 회차 읽기 실패: ' + e0.message);
      const drop = (all || []).filter((r) => r.state === '추가' || (!r.cycle_on && String(r.import_key || '').startsWith(`txt:${co.id}:`))).map((r) => r.id), keep = (all || []).filter((r) => !drop.includes(r.id)).map((r) => r.id);
      for (let i = 0; i < drop.length; i += 100) { const { error } = await sb.from('rounds').delete().in('id', drop.slice(i, i + 100)); if (error) throw new Error('기존 회차 지우기 실패: ' + error.message); }
      for (let i = 0; i < keep.length; i += 100) { const { error } = await sb.from('roster').delete().in('round_id', keep.slice(i, i + 100)); if (error) throw new Error('기존 명단 지우기 실패: ' + error.message); }
      if (keep.length) await sb.from('rounds').update({ rn_campaign_id: null }).in('id', keep).not('rn_campaign_id', 'is', null);
    }
    const { data: have } = replace ? { data: [] } : await sb.from('rounds').select('import_key').eq('company_id', co.id).like('import_key', `txt:${co.id}:%`);
    const had = new Set((have || []).map((r) => r.import_key)); let n = 0, m = 0, skip = 0;
    for (const r of rounds) {
      const key = `txt:${co.id}:${r.key.slice(4)}`; if (had.has(key)) { skip++; continue; }
      const { data: rd, error } = await sb.from('rounds').insert({ company_id: co.id, round_no: r.no, round_label: r.label, state: '완료', teams: r.rows.length, deadline: r.deadline || null, import_key: key, memo: '명단 텍스트로 넣음' }).select('id').single();
      if (error) throw new Error(`${r.label}: ${error.message} (${n}개 회차까지 저장됨)`);
      const { error: e2 } = await sb.from('roster').insert(r.rows.map((x) => ({ round_id: rd.id, nickname: x.nickname || null, name: x.name || null, phone: x.phone || null, blog_url: x.blog_url || null, post_url: x.post_url || null, done: !!x.post_url })));
      if (e2) throw new Error(`${r.label} 명단: ${e2.message}`); had.add(key); n++; m += r.rows.length;
    }
    return { n, m, skip };
  }
  // 예전 명단 텍스트 넣기 — 업체 고르기 (계약 업체 전체, 종료 포함): 넣은 회차 수 표시
  async function txtPick() {
    const [{ data: cos }, { data: rk }] = await Promise.all([sb.from('companies').select('id,name,brand,run_status').eq('stage', '결제').order('name').limit(3000), fetchAll(() => sb.from('rounds').select('company_id').like('import_key', 'txt:%').order('id')).then((data) => ({ data }))]);
    const done = new Map(); (rk || []).forEach((r) => done.set(r.company_id, (done.get(r.company_id) || 0) + 1));
    const q = el('input', { className: 'fi', type: 'search', placeholder: '업체명 검색' }), box = el('div', { className: 'ca-pick' });
    const paint = () => { const k = q.value.trim(); box.replaceChildren(...(cos || []).filter((c) => !k || c.name.includes(k)).slice(0, 80).map((c) => el('button', { type: 'button', onclick: () => { P.close(); rosterText(c); } }, [el('b', { text: c.name }), el('span', { text: ` ${c.run_status || ''}${done.get(c.id) ? ' · 텍스트 ' + done.get(c.id) + '개 회차 넣음' : ''}` })]))); };
    q.oninput = paint;
    const P = layer([el('div', { className: 'pm-h' }, [el('h3', { text: '예전 명단 텍스트 넣기 · 업체 선택' }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })]), el('div', { className: 'ca-body' }, [q, box])]);
    paint(); q.focus();
  }
  async function rosterText(co, { cycle } = {}) {
    const { data: have } = await sb.from('rounds').select('import_key').eq('company_id', co.id).like('import_key', `txt:${co.id}:%`); // import_key는 전체에서 유일 → 업체 id 포함
    const had = new Set((have || []).map((r) => r.import_key));
    const ta = el('textarea', { className: 'fi ca-g rt-in', placeholder: '명단 텍스트 파일 내용을 그대로 붙여넣으세요\n\n1회차\n닉네임\n이름\n010-0000-0000\nhttps://blog.naver.com/아이디\n…\n\n재계약\n1회차\n…' });
    const pv = el('div', { className: 'rt-pv' }), sum = el('b', { className: 'ca-cnt' });
    let P0 = { rounds: [] };
    const paint = () => {
      P0 = parseRosterText(ta.value); P0.rounds.forEach((r) => { r.key = `txt:${co.id}:${r.key.slice(4)}`; });
      sum.textContent = P0.rounds.length ? `${P0.rounds.length}개 회차 · ${P0.rounds.reduce((a, r) => a + r.rows.length, 0)}명 (기존 텍스트 명단은 교체)` : '';
      pv.replaceChildren(...(P0.rounds.length ? P0.rounds.map((r) => el('details', { className: 'rt-r' }, [
        el('summary', {}, [el('b', { text: r.label }), el('span', { text: ` ${r.rows.length}명` + (r.deadline ? ` · 마감 ${md(r.deadline)}` : '') + (r.rows.some((x) => !x.phone) ? ` · 전화 없는 ${r.rows.filter((x) => !x.phone).length}명` : '') })]),
        el('table', { className: 'ca-tbl' }, el('tbody', {}, r.rows.map((x) => el('tr', {}, [el('td', { className: 'nick', text: x.nickname || '' }), el('td', { text: x.name || '' }), el('td', { className: 'cphone', text: x.phone || '—' }), el('td', { text: x.blog_url ? blogId(x.blog_url) || x.blog_url : '' }), el('td', { text: x.post_url ? '글 ✓' : '' })])))),
      ])) : [el('div', { className: 'ca-hint', text: ta.value.trim() ? "'N회차' 줄을 찾지 못했습니다. 회차마다 '1회차'처럼 적힌 줄이 있어야 합니다." : '붙여넣으면 여기서 회차별로 나눠 보여줍니다.' })]),
        ...(P0.empty.length ? [el('div', { className: 'ca-hint', text: `명단이 없는 회차: ${P0.empty.map((r) => r.label).join(', ')}` })] : []),
        ...(P0.warn.length ? [el('div', { className: 'ca-hint', text: `첫 회차 위 내용 ${P0.warn.length}줄은 건너뜀` })] : []));
    };
    ta.oninput = paint;
    const save = async (b) => {
      if (!P0.rounds.length) { toast('넣을 회차가 없습니다'); return; }
      // 2026-12-04~: 전체 재입력 = 이 업체의 기존 텍스트 명단을 모두 지우고 붙여넣은 내용으로 교체 (이미 넣은 회차 건너뛰기 없음)
      if (had.size && !confirm(`${co.name}의 기존 텍스트 명단 ${had.size}개 회차를 모두 지우고\n붙여넣은 ${P0.rounds.length}개 회차로 교체할까요?\n(북마크로 저장한 회차·추가/보충 명단도 모두 비웁니다)`)) return;
      b.disabled = true;
      try { const { n, m } = await saveTxtRounds(co, P0.rounds, { replace: true }); toast(`${co.name} ${n}개 회차 · ${m}명 저장`); P.close(); rosterAll(co, { cycle }); }
      catch (e) { toast('저장 실패: ' + e.message); paint(); b.disabled = false; }
    };
    const sv = el('button', { className: 'btn primary', type: 'button', text: '회차별로 저장' }); sv.onclick = () => save(sv);
    const P = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 명단 텍스트 넣기` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })]),
      el('div', { className: 'ca-body ca-two' }, [el('div', { className: 'ca-col' }, [el('div', { className: 'ca-hint', text: "텍스트 파일 내용을 그대로 붙여넣기 → 오른쪽에서 회차별로 확인 → 저장. '------1-----' 또는 'N회차' 줄 = 회차, 바로 아래 날짜 = 마감일. '재계약' 줄부터 다시 1회차(지난 계약 회차는 1-1, 2-1 …). 이미 넣은 회차는 건너뜀" }), ta]),
        el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '미리보기' }), sum]), pv])]),
      el('div', { className: 'ca-foot' }, [el('span', { className: 'sp' }), sv])]);
    P.L.firstChild.classList.add('rt-pm');
    paint(); ta.focus();
  }
  // 같은 브랜드 판정 (2026-12-01~): 브랜드 칸이 있으면 그 값, 없으면 첫 단어가 다른 업체의 브랜드 칸과 같을 때만 같은 브랜드. 그 외(예: '카페 ○○')는 단독 업체 = 자기 안에서만 비교
  function sameBrandSet(co, cos) {
    const br = brandOf(co), known = new Set((cos || []).map((c) => String(c.brand || '').trim()).filter(Boolean));
    const key = (c) => { const b = String(c.brand || '').trim(); if (b) return b; const w = String(c.name || '').split(/\s+/)[0] || ''; return known.has(w) ? w : ''; };
    const k = key(co) || (known.has(br) ? br : '');
    return (cos || []).filter((c) => c.id === co.id || (k && key(c) === k));
  }
  // 같은 브랜드 다른 지점(이 업체 제외) 명단 전체 → [{ co, round, cycle_on, nickname, name, phone, blog_url, cancelled }]
  async function brandOthers(co) {
    const br = brandOf(co); if (!br) return [];
    const { data: cos } = await sb.from('companies').select('id,name,brand').eq('stage', '결제').limit(3000);
    const mine = sameBrandSet(co, cos).filter((c) => c.id !== co.id);
    const cIds = mine.map((c) => c.id); if (!cIds.length) return [];
    const rds = await fetchIn(cIds, (ids) => sb.from('rounds').select('id,company_id,round_no,round_label,cycle_on').in('company_id', ids).order('id'));
    const rIds = rds.map((r) => r.id); if (!rIds.length) return [];
    const ros = await fetchIn(rIds, (ids) => sb.from('roster').select('round_id,nickname,name,phone,blog_url,cancelled').in('round_id', ids).order('id'));
    const rBy = new Map(rds.map((r) => [r.id, r])), cBy = new Map(mine.map((c) => [c.id, c]));
    return ros.map((x) => { const r = rBy.get(x.round_id) || {}; const lb = r.round_label && /재계약|회차|^\d+-\d+$/.test(r.round_label) ? r.round_label : r.round_no ? `${r.round_no}회차` : ''; return { ...x, co: cBy.get(r.company_id)?.name || '', round: lb, cycle_on: r.cycle_on }; });
  }
  // 같은 브랜드 전체 지점 명단에서 같은 블로그(블로그 아이디) 찾기 → Map(blogId → [{ name, round_no, cycle_on }])
  async function brandDups(co, exceptRound) {
    if (!brandOf(co)) return new Map();
    const { data: cos } = await sb.from('companies').select('id,name,brand').eq('stage', '결제').limit(3000);
    const mine = sameBrandSet(co, cos);
    const cIds = mine.map((c) => c.id); if (!cIds.length) return new Map();
    const rds = await fetchIn(cIds, (ids) => sb.from('rounds').select('id,company_id,round_no,cycle_on').in('company_id', ids).order('id'));
    const rIds = rds.filter((r) => r.id !== exceptRound).map((r) => r.id); if (!rIds.length) return new Map();
    const ros = await fetchIn(rIds, (ids) => sb.from('roster').select('round_id,blog_url').in('round_id', ids).order('id'));
    const rBy = new Map(rds.map((r) => [r.id, r])), cBy = new Map(mine.map((c) => [c.id, c])), out = new Map();
    ros.forEach((x) => { const id = blogId(x.blog_url); if (!id) return; const r = rBy.get(x.round_id); if (!out.has(id)) out.set(id, []); out.get(id).push({ name: cBy.get(r.company_id)?.name || '', round_no: r.round_no, cycle_on: r.cycle_on }); });
    return out;
  }
  async function open({ co, cycle, cfg, announce, deadline, rn, extra, rno, rnoNone, xid }) {
    // xid = 추가·보충 명단(rounds state '추가') 보기 (2026-11-30~): 그 명단·그 마감일로 점주 안내·체크리스트·재촉 문자를 따로
    const xr = xid ? (await sb.from('rounds').select('*').eq('id', xid).maybeSingle()).data : null;
    const XN = xr ? (/보충/.test(xr.round_label || '') ? '보충' : '추가') : '';
    const p = period(cycle, cfg, { announce, deadline: xr?.deadline || deadline });
    const [rd, gl, gb] = await Promise.all([
      sb.from('rounds').select('*').eq('company_id', co.id).eq('cycle_on', cycle).maybeSingle(),
      sb.from('guidelines').select('body,fields,created_at,created_by').eq('company_id', co.id).eq('kind', '체험단').order('created_at', { ascending: false }).limit(200),
      sb.from('crm_settings').select('value,updated_at,updated_by').eq('key', 'guide_brand:' + brandOf(co)).maybeSingle(),
    ]);
    // 이 회차(모집일)에 저장된 명단만 보여준다. 북마크 명단이 다른 모집일에 붙어 있으면 [북마크 명단 불러오기]로 직접 고름 (자동으로 가까운 것 불러오던 기능 삭제 — 다른 회차 명단이 뜨던 원인)
    let round = xr || rd.data, moved = null;
    const today = todayKst();
    const [ros, exQ, lbQ, nsQ] = await Promise.all([
      round ? sb.from('roster').select('*').eq('round_id', round.id).order('created_at').then((r) => r.data || []) : Promise.resolve([]),
      sb.from('companies').select('address,camp_round_done,camp_round_cycle,camp_info,phone,store_phone').eq('id', co.id).maybeSingle(),
      sb.from('camp_tasks').select('label,target').eq('company_id', co.id).eq('cycle_on', cycle).eq('step', '모집').maybeSingle(),
      sb.from('crm_settings').select('value').eq('key', 'camp_noshow').maybeSingle(),
    ]);
    const lbNo = /^\d+$/.test(lbQ.data?.label || '') ? +lbQ.data.label : null;
    const ex = exQ.data || {};
    // 회차 = 모집 달력과 같은 번호 (달력에서 넘겨받음). 메시지(점주 안내·완료 보고·일정표·캘린더)도 같은 번호 (2026-12-24~, 예전엔 +1)
    const roundNo0 = lbNo || (rnoNone ? null : rno) || round?.round_no || (ex.camp_round_cycle === cycle ? ex.camp_round_done : null) || null;
    const info = { price: '', must: '', opt: '', ...(ex.camp_info || {}) };
    // 지점 특이사항: 이름을 붙여 여러 개 (guidelines.fields.title). 이름별 최신이 현재 내용
    const notes = new Map(); (gl.data || []).forEach((g) => { const t = g.fields?.title || '기본'; if (!notes.has(t)) notes.set(t, g); });
    const S = {
      roundNo: roundNo0, teams: round?.teams || lbQ.data?.target || co.camp_teams || 10, // 모집 팝업 '모집 팀'(camp_tasks 모집 target) weeks: round?.review_weeks || 4,
      rows: ros.map((r) => ({ id: r.id, nickname: r.nickname || '', name: r.name || '', phone: r.phone || '', blog: r.blog_url || '', post: r.post_url || '', note: r.note || '', grade: r.grade || '', visits: r.visits, msg: '', off: r.cancelled, done: !!r.done, chk: !!r.checked })),
      tab: ros.length ? 'owner' : 'list', saved: !!ros.length, view: xr ? { no: xr.round_no, row: xr, x: xr.id } : null, ownerEdited: false, imgDirty: true, dup: new Map(), hist: new Map(),
      storeTitle: (gl.data?.[0]?.fields?.title) || '기본', storeGuide: gl.data?.[0]?.body || '', brandGuide: typeof gb.data?.value === 'string' ? gb.data.value : '',
    };
    const mno = () => (S.roundNo ? `${S.roundNo}회차 ` : ''); // 메시지 회차 = 화면 회차 그대로 (회차 없음이면 글자도 뺌)
    const live = () => S.rows.filter((r) => !r.off);
    // 같은 브랜드 다른 지점·회차에도 있는 블로거 (블로그 아이디 기준)
    const dupB = (r) => { const l = S.dup.get(blogId(r.blog)); return l?.length ? el('span', { className: 'ca-dup', text: `중복 ${l.length}`, title: '같은 브랜드에서 이미 선정된 블로거\n' + l.map((x) => `· ${x.name} ${x.round_no ? x.round_no + '회차' : ''}${x.cycle_on ? ' (모집 ' + md(x.cycle_on) + ')' : ''}`).join('\n') }) : null; };
    // 블로거 이력 (2026-11-30~): 전체 업체 명단에서 같은 블로그 아이디의 선정·작성·미작성·취소 (RPC blogger_history, 이 회차 제외). 미작성·취소가 있으면 빨간색
    const histAsked = new Set();
    const loadHist = () => {
      const ids = [...new Set(S.rows.map((r) => (blogId(r.blog) || '').toLowerCase()).filter((id) => id && !histAsked.has(id)))];
      if (!ids.length) return; ids.forEach((id) => histAsked.add(id));
      sb.rpc('blogger_history', { p_ids: ids, p_except: S.view?.row?.id || round?.id || null }).then(({ data }) => {
        if (!Array.isArray(data) || !data.length) return; data.forEach((h) => h?.blog_id && S.hist.set(h.blog_id, h));
        if (!P.L.isConnected) return; paintRows(); try { paintCheck(); } catch { /* 아직 탭 준비 전 */ }
      }).catch(() => {});
    };
    const histB = (r) => {
      const h = S.hist.get((blogId(r.blog) || '').toLowerCase()); if (!h || !h.picked) return null;
      const bad = (h.missed || 0) + (h.cancelled || 0);
      const text = bad ? `이력 ${h.picked} · ${[h.missed && `미작성 ${h.missed}`, h.cancelled && `취소 ${h.cancelled}`].filter(Boolean).join(' · ')}` : `이력 ${h.picked} · 작성 ${h.posted}`;
      const recent = (h.recent || []).slice(0, 8).map((x) => `· ${x.st} ${x.co}${x.round ? ' ' + (/^\d+$/.test(x.round) ? x.round + '회차' : x.round) : ''}${x.on ? ' (' + md(x.on) + ')' : ''}`);
      return el('span', { className: 'ca-hist' + (bad ? ' bad' : ''), text, title: `다른 회차·업체 체험단 이력 (블로그 아이디 기준)\n선정 ${h.picked} · 작성 ${h.posted} · 미작성 ${h.missed} · 취소 ${h.cancelled}${h.open ? ' · 진행 중 ' + h.open : ''}${recent.length ? '\n' + recent.join('\n') : ''}` });
    };
    const complete = (r) => !!(r.done || r.post); // 완료 = 체크했거나 글 링크가 있음
    // 미체험 (2026-12-15~): 기간 안에 체험을 못 한 블로거 — ⑤ '미완료'를 두 번 클릭해 전환. 재촉 문자·미완료 수에서 빠짐
    //   저장: crm_settings 'camp_noshow' = { 회차(rounds) id: [블로그 아이디 또는 번호] } — 명단을 다시 저장해도(행 id가 바뀌어도) 유지
    let NS = nsQ?.data?.value && typeof nsQ.data.value === 'object' ? nsQ.data.value : {};
    const curRid = () => (S.view ? S.view.row?.id : round?.id) || null;
    const nsKey = (r) => ((blogId(r.blog) || r.phone || r.name || '') + '').toLowerCase();
    const noShow = (r) => !r.off && !complete(r) && !!curRid() && (NS[curRid()] || []).includes(nsKey(r));
    const setNoShow = async (r, on) => {
      const rid = curRid(), k = nsKey(r); if (!rid || !k) { toast('명단을 먼저 저장하세요 (명단 탭)'); return false; }
      const { data } = await sb.from('crm_settings').select('value').eq('key', 'camp_noshow').maybeSingle(); // 저장 직전에 다시 읽어 다른 사람 표시를 덮지 않음
      const cur = data?.value && typeof data.value === 'object' ? data.value : {};
      const set = new Set(cur[rid] || []); if (on) set.add(k); else set.delete(k);
      if (set.size) cur[rid] = [...set]; else delete cur[rid];
      const { error } = await sb.from('crm_settings').upsert({ key: 'camp_noshow', value: cur, updated_at: new Date().toISOString() });
      if (error) { toast('저장 실패: ' + error.message); return false; } NS = cur; return true;
    };
    const phonesOf = (list) => list.map((r) => r.phone).filter(Boolean).join(', ');
    const chip = (k, t) => { const s = el('span', {}, [el('i'), t]); s.style.setProperty('--c', STEP_C[k]); return s; };
    const opts = (from, sel, fmt) => Array.from({ length: Math.max(21, (sel || 0) + 1) - from }, (_, i) => el('option', { value: from + i, text: fmt(from + i), selected: from + i === sel }));
    const rnoOpts = () => [el('option', { value: '', text: '회차 없음', selected: !S.roundNo }), ...opts(1, S.roundNo, (n) => `${n}회차`)];
    // 우상단 회차 = 지금 진행 중인 이 회차의 번호 설정 (② 점주 안내 등 메시지도 같은 번호). 이동은 하지 않음 — 다른 회차로 이동은 명단 탭 '회차 명단' (2026-11-25~ 분리)
    async function setRound(v) {
      const n = v ? +v : null;
      S.roundNo = n; rdBadge.replaceChildren(...rnoOpts()); F.no.replaceChildren(...rlOpts());
      if (S.ownerEdited) ownerT.value = ownerT.value.replace(/(?:\d+회차 )?((?:추가|보충) 명단 )?마감일은/, (m0, g) => `${mno()}${g || ''}마감일은`);
      changed(); try { paintCheck(); } catch { /* 아직 탭 준비 전 */ }
      const lb = n ? String(n) : '-';
      const { data: t } = await sb.from('camp_tasks').select('id').eq('company_id', co.id).eq('cycle_on', cycle).eq('step', '모집').maybeSingle();
      const r1 = await (t ? sb.from('camp_tasks').update({ label: lb }).eq('id', t.id) : sb.from('camp_tasks').insert({ company_id: co.id, cycle_on: cycle, step: '모집', due_on: cycle, label: lb }));
      if (r1.error) { toast('회차 저장 실패: ' + r1.error.message); return; }
      lbQ.data = { label: lb };
      await window.CRM_CALENDAR?.clearLater?.(co.id, cycle); // 뒤 회차에 굳은 번호 지움 → 다음 달부터 이 회차 기준 +1
      if (n && round?.id && !moved && !S.view) await sb.from('rounds').update({ round_no: n, round_label: lb }).eq('id', round.id); // 불러온 행은 [저장] 때 이 회차로 옮김
      if (n && (!ex.camp_round_cycle || ex.camp_round_cycle <= cycle)) { await sb.from('companies').update({ camp_round_done: n, camp_round_cycle: cycle }).eq('id', co.id); ex.camp_round_done = n; ex.camp_round_cycle = cycle; } // 다음 회차 자동 번호의 기준점
      window.CRM_CALENDAR?.refresh?.();
      toast(n ? `${n}회차로 저장` : '회차 없음');
    }
    const rdBadge = el('select', { className: 'fi ca-rdsel', title: '진행 중인 회차 설정 (모집 달력과 같은 번호) · 점주 안내 등 메시지도 같은 회차 · 다른 회차로 이동은 명단 탭 \'회차 명단\'' }, rnoOpts());
    rdBadge.onchange = () => setRound(rdBadge.value);
    const allBtn = el('button', { className: 'btn sm', type: 'button', text: '전체 회차 명단', title: '이 업체의 모든 회차 명단 (이름·전화·블로그 검색)', onclick: () => rosterAll(co, { cycle }) });
    const head = el('div', { className: 'ca-head' }, [
      el('div', { className: 'ca-title' }, [el('h3', { text: co.name }), rdBadge, xr && el('span', { className: 'ca-xbadge' + (XN === '보충' ? ' sup' : ''), text: `${XN} 명단 · 마감 ${mdw(p.deadline)}` }), el('div', { className: 'ca-extra' }, [allBtn, ...(extra || [])]), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })].filter(Boolean)),
      el('div', { className: 'ca-tl' }, [chip('모집', `모집 ${mdw(p.recruitFrom)} ~ ${mdw(p.recruitTo)}`), chip('발표', `발표 ${mdw(p.announce)}`), chip('체험', `체험+리뷰 ${mdw(p.reviewFrom)} ~ ${mdw(p.reviewTo)}`), chip('마감', `마감 ${mdw(p.deadline)} ♥`)]),
    ]);

    // ── 내보낼 글 ──
    const person = (r) => [(r.nickname || r.name) + (r.off ? ' (취소)' : ''), r.name, r.phone, r.blog];
    const rosterTxt = () => S.rows.flatMap((r) => [...person(r), '']).join('\n').trimEnd();
    const ownerMsg = () => [
      `안녕하세요 사장님, 무이(MUYI) 선정 명단 공유드립니다😊`,
      `${mno()}${XN ? XN + ' 명단 ' : ''}마감일은 [ ${kmd(p.deadline)}] 입니다.`, '',
      ...live().flatMap((r) => [...person(r), '']),
    ].join('\n').trimEnd();
    // 블로거 가이드 (샘플): 업체 정보 + 키워드 + 확인 사항(지점 특이사항 → 브랜드 공통)
    // 업체 주소·예약 번호는 ④ 가이드 탭 입력칸 값 (2026-11-26~, 고치면 메시지에 바로 · 칸을 벗어나면 업체 정보에도 저장)
    const G = { addr: ex.address || '', tel: ex.store_phone || ex.phone || co.store_phone || co.phone || '' };
    const guideTxt = () => composeGuide({ co: { ...co, store_phone: G.tel, phone: G.tel }, address: G.addr, info, storeGuide: S.storeGuide, brandGuide: S.brandGuide });
    // 구글 캘린더: 체험+리뷰 시작 ~ 마감일까지 한 일정 (설명에 기간·마감 모두)
    const gcalUrl = () => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`[무이 체험단] ${co.name} 체험·리뷰 (마감 ${md(p.deadline)})`)}&dates=${p.reviewFrom.replace(/-/g, '')}/${addDays(p.deadline, 1).replace(/-/g, '')}&details=${encodeURIComponent([`${co.name} ${mno()}체험단`, `· 체험+리뷰 기간: ${mdw(p.reviewFrom)} ~ ${mdw(p.reviewTo)}`, `· 리뷰 마감: ${mdw(p.deadline)} ♥`, `· 선정 블로거 ${live().length || S.teams}명`, '', '마감일에 무이가 등록 현황을 확인해 드립니다.'].join('\n'))}`;

    async function saveRoster() {
      // 회차 명단에서 고른 다른 회차(모집일 없는 예전 회차) 보기 중 → 그 회차 행에 저장 (이 모집일 회차·달력은 안 건드림)
      if (S.view) {
        let r = S.view.row;
        if (!r) { const { data, error } = await sb.from('rounds').insert({ company_id: co.id, round_no: S.view.no, round_label: `${S.view.no}회차`, state: '완료', teams: S.rows.length || null, import_key: `txt:${co.id}:01:${String(S.view.no).padStart(3, '0')}`, memo: '명단 탭에서 넣음' }).select().single(); if (error) throw error; r = data; S.view.row = r; }
        const { error: e1 } = await sb.from('roster').delete().eq('round_id', r.id); if (e1) throw e1;
        if (S.rows.length) { const { data: ins, error: e2 } = await sb.from('roster').insert(S.rows.map((x) => ({ round_id: r.id, nickname: x.nickname || null, name: x.name || null, phone: x.phone || null, blog_url: x.blog || null, post_url: x.post || null, note: x.note || null, grade: x.grade || null, visits: x.visits ?? null, cancelled: !!x.off, done: !!x.done, checked: !!x.chk }))).select('id'); if (e2) throw e2; (ins || []).forEach((d, i) => { if (S.rows[i]) S.rows[i].id = d.id; }); }
        S.saved = true; loadRL(); return;
      }
      const row = { company_id: co.id, cycle_on: cycle, round_no: S.roundNo || null, round_label: /재계약/.test(round?.round_label || '') && round?.round_no === S.roundNo ? round.round_label : S.roundNo ? String(S.roundNo) : null, teams: S.teams, review_weeks: S.weeks, recruit_on: cycle, deadline: p.deadline, state: '진행' };
      let r = round;
      if (moved && rd.data && rd.data.id !== r?.id) await sb.from('rounds').delete().eq('id', rd.data.id); // 이 회차의 빈 회차 행 → 불러온 북마크 명단으로 대체
      if (r) { const { data, error } = await sb.from('rounds').update(row).eq('id', r.id).select().single(); if (error) throw error; r = data; moved = null; } // cycle_on도 이 회차로 (북마크 명단 연결)
      else { const { data, error } = await sb.from('rounds').insert(row).select().single(); if (error) throw error; r = data; }
      round = r;
      const { error: e1 } = await sb.from('roster').delete().eq('round_id', r.id); if (e1) throw e1;
      if (S.rows.length) {
        const { data: ins, error: e2 } = await sb.from('roster').insert(S.rows.map((x) => ({ round_id: r.id, nickname: x.nickname || null, name: x.name || null, phone: x.phone || null, blog_url: x.blog || null, post_url: x.post || null, note: x.note || null, grade: x.grade || null, visits: x.visits ?? null, cancelled: !!x.off, done: !!x.done, checked: !!x.chk }))).select('id');
        if (e2) throw e2; (ins || []).forEach((d, i) => { if (S.rows[i]) S.rows[i].id = d.id; });
      }
      S.saved = true;
      // 모집 달력 칩에도 이 회차 번호 (회차 없음 '-'으로 정해둔 건 그대로)
      if (S.roundNo && lbQ.data?.label !== String(S.roundNo)) {
        const lb = String(S.roundNo), { data: t } = await sb.from('camp_tasks').select('id').eq('company_id', co.id).eq('cycle_on', cycle).eq('step', '모집').maybeSingle();
        await (t ? sb.from('camp_tasks').update({ label: lb }).eq('id', t.id) : sb.from('camp_tasks').insert({ company_id: co.id, cycle_on: cycle, step: '모집', due_on: cycle, label: lb })).then(() => {}, () => {});
        lbQ.data = { label: lb }; await window.CRM_CALENDAR?.clearLater?.(co.id, cycle);
      }
    }

    // ── 이미지: 캔버스 → <img>(길게 눌러/우클릭 복사 가능) + 클립보드 복사 ──
    const cv = el('canvas', { width: 1080, height: 1350 });
    const imgs = [];
    let blobP = null;
    const refreshImg = () => { if (!S.imgDirty) return; S.imgDirty = false; draw(cv); const u = cv.toDataURL('image/png'); imgs.forEach((i) => { i.src = u; }); blobP = new Promise((ok) => cv.toBlob(ok, 'image/png')); };
    logoReady.then(() => { S.imgDirty = true; if (imgs.some((i) => i.isConnected)) refreshImg(); });
    const imgEl = (cls) => { const i = el('img', { className: cls, alt: `${co.name} 일정표` }); imgs.push(i); return i; };
    const copyImg = async () => {
      refreshImg();
      try {
        if (!window.ClipboardItem) throw 0;
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobP })]);
        toast('일정표 복사됨 — 카톡 대화창에 Ctrl+V');
      } catch { toast('복사가 막혀 있어요 — 이미지를 우클릭(폰은 길게 눌러) [이미지 복사]를 눌러 주세요'); }
    };

    // ── 탭 패널: 한 번만 만들고 보이기/숨기기 (전환 시 화면 이동·재계산 없음) ──
    const TABS = [['list', '명단'], ['owner', '점주 안내'], ['image', '일정표 · 캘린더'], ['guide', '블로거 가이드'], ['check', '명단 체크리스트'], ['remind', '재촉 문자']];
    const stepsEl = el('div', { className: 'ca-steps', role: 'tablist' });
    const body = el('div', { className: 'ca-body' });
    const foot = el('div', { className: 'ca-foot' });
    const panels = {}, foots = {};

    // ① 명단
    const num = (v, min = 1) => Math.max(min, Number(v) || min);
    // 명단 탭 '회차 명단' (2026-11-25~): 전체 회차(1~N)를 드롭다운 — 고르면 그 회차로 이동
    //  모집일 회차가 있으면 그 회차 상세 · 예전 텍스트 회차면 그 명단 보기 · 명단이 없는 회차는 이동만(빈 명단, 여기서 넣으면 그 회차로 저장)
    //  보기 중 [저장] = 그 회차 행(모집일 없음)에만 저장, 이 모집일 회차·달력은 그대로. '이 회차' = 돌아가기. 회차 번호 지정은 우상단
    const RL = { rs: [], xs: [], cnt: new Map(), cyc: new Map() };
    // 이 회차에 붙은 추가·보충 명단: recruit_on = 이 모집일 · recruit_on 없으면 마감일이 이 모집일 ~ +45일 (loadExtras와 같은 기준)
    const isMineX = (x) => x.recruit_on ? x.recruit_on === cycle : !!x.deadline && x.deadline >= cycle && x.deadline < addDays(cycle, 45);
    const rlName = (r) => r.round_label && /재계약|^\d+-\d+$/.test(r.round_label) ? r.round_label : r.round_no ? `${r.round_no}회차` : '회차 없음';
    const ctr = (r) => +((String(r.import_key || '').match(/:(\d{2}):\d{3}$/) || [])[1] || 0);
    const lastC = () => Math.max(1, ...RL.rs.filter((r) => !r.cycle_on).map(ctr));
    const txtOf = (n) => RL.rs.filter((r) => !r.cycle_on && r.round_no === n && ctr(r) === lastC())[0];
    const datedOf = (n) => RL.rs.filter((r) => r.cycle_on && r.cycle_on !== cycle && r.round_no === n).sort((a, b) => String(b.cycle_on).localeCompare(String(a.cycle_on)))[0];
    const rlOpts = () => {
      const nums = RL.rs.map((r) => r.round_no || 0).concat([...RL.cyc.keys()]);
      const max = Math.max(20, S.roundNo || 0, ...nums);
      const cur = el('option', { value: 'cur', text: `이 회차${S.roundNo ? ' · ' + S.roundNo + '회차' : ''} (모집 ${md(cycle)})${RL.xs.length ? ' 본 명단' : ''}${S.view ? (S.view.x ? ` · ${RL.cnt.get(rd.data?.id) || 0}명` : '') : ' · ' + S.rows.length + '명'}`, selected: !S.view || (S.view.cur && !S.view.x) });
      // 추가·보충 명단 = 회차 번호는 그대로, 드롭다운에 따로 (마감일이 달라 안내 문자도 따로) (2026-11-30~)
      const out = [cur, ...RL.xs.map((x) => { const xn = /보충/.test(x.round_label || '') ? '보충' : '추가'; return el('option', { value: 'x:' + x.id, text: `${x.round_no || S.roundNo || ''}회차 ${xn} 명단 · 마감 ${x.deadline ? md(x.deadline) : '—'} · ${RL.cnt.get(x.id) || 0}명`, selected: S.view?.x === x.id }); })];
      for (let n = 1; n <= max; n++) {
        if (n === S.roundNo && (!S.view || S.view.x || S.view.cur)) continue;
        const d = datedOf(n), t = txtOf(n), c = RL.cyc.get(n);
        const k = d && RL.cnt.get(d.id) ? ` · 모집 ${md(d.cycle_on)} · ${RL.cnt.get(d.id)}명` : t && RL.cnt.get(t.id) ? ` · 예전 텍스트 · ${RL.cnt.get(t.id)}명` : (d || c) ? ` · 모집 ${md((d || {}).cycle_on || c)} · 명단 없음` : ' · 명단 없음';
        out.push(el('option', { value: 'n:' + n, text: `${n}회차${k}`, selected: S.view?.no === n && !S.view.id }));
      }
      RL.rs.filter((r) => !r.cycle_on && ctr(r) && ctr(r) !== lastC() && RL.cnt.get(r.id)).sort((a, b) => String(b.import_key).localeCompare(String(a.import_key)))
        .forEach((r) => out.push(el('option', { value: 'id:' + r.id, text: `${rlName(r)} · 지난 계약 · ${RL.cnt.get(r.id)}명`, selected: S.view?.id === r.id })));
      return out;
    };
    async function loadRL() {
      const [{ data: rs }, { data: tk }] = await Promise.all([sb.from('rounds').select('id,round_no,round_label,cycle_on,recruit_on,deadline,created_at,import_key,teams,state').eq('company_id', co.id).limit(400), sb.from('camp_tasks').select('cycle_on,label').eq('company_id', co.id).eq('step', '모집').not('label', 'is', null).limit(400)]);
      RL.rs = (rs || []).filter((r) => r.state !== '추가'); RL.xs = (rs || []).filter((x) => x.state === '추가' && isMineX(x)).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))); RL.cnt = new Map(); RL.cyc = new Map();
      (tk || []).forEach((t) => { if (/^\d+$/.test(t.label) && t.cycle_on !== cycle) { const n = +t.label; if (!RL.cyc.has(n) || t.cycle_on > RL.cyc.get(n)) RL.cyc.set(n, t.cycle_on); } });
      const ids = [...RL.rs, ...RL.xs].map((r) => r.id);
      (await fetchIn(ids, (part) => sb.from('roster').select('round_id').in('round_id', part).order('id'))).forEach((x) => RL.cnt.set(x.round_id, (RL.cnt.get(x.round_id) || 0) + 1));
      F.no.replaceChildren(...rlOpts());
      autoTxt();
    }
    const F = { no: el('select', { className: 'fi', title: '회차를 고르면 그 회차 명단으로 이동 (회차 번호 지정은 우상단)' }), teams: el('input', { className: 'fi', type: 'number', min: 1, value: S.teams }), weeks: el('input', { className: 'fi', type: 'number', min: 1, value: S.weeks }) };
    const openCycle = async (cy, n, xid) => {
      const { data: ts } = await sb.from('camp_tasks').select('step,due_on').eq('company_id', co.id).eq('cycle_on', cy).in('step', ['발표', '마감']);
      const due = (st) => (ts || []).find((t) => t.step === st)?.due_on || undefined;
      P.close(); open({ co, cycle: cy, cfg, announce: due('발표'), deadline: due('마감'), rno: n || undefined, extra, xid });
    };
    // 다른 회차 보기: 그 회차 명단만 (없으면 빈 명단)
    const viewRound = async (row, n, { cur = false } = {}) => {
      if (S.rows.length && !S.saved && !S.view && !cur && !confirm('저장하지 않은 명단이 있습니다. 다른 회차로 이동할까요?')) { F.no.replaceChildren(...rlOpts()); return; }
      const ro = row ? ((await sb.from('roster').select('*').eq('round_id', row.id).order('created_at')).data || []) : [];
      S.view = { no: row?.round_no || n, id: row && ctr(row) !== lastC() ? row.id : null, row: row || null, cur };
      S.rows = ro.map((x) => ({ id: x.id, nickname: x.nickname || '', name: x.name || '', phone: x.phone || '', blog: x.blog_url || '', post: x.post_url || '', note: x.note || '', grade: x.grade || '', visits: x.visits, msg: '', off: x.cancelled, done: !!x.done, chk: !!x.checked }));
      S.saved = true; S.ownerEdited = false; paintRows(); paintSteps(); go('list'); F.no.replaceChildren(...rlOpts());
      status.textContent = cur ? `${rlName(row)} 명단 (텍스트로 넣은 명단) — 고쳐서 [저장]하면 그 명단에 저장` : `${row ? rlName(row) : n + '회차'} 명단 보기 — ${S.rows.length ? S.rows.length + '명' : '명단 없음 · [텍스트로 넣기]나 엑셀로 넣고 [저장]하면 이 회차 명단으로 저장'} · '이 회차'를 고르면 돌아감`;
    };
    F.no.onchange = async () => {
      const v = F.no.value;
      if (v === 'cur') { if (S.view?.cur) { viewRound(S.view.row, S.view.no, { cur: true }); return; } if (S.view) openCycle(cycle, S.roundNo); return; }
      if (v.startsWith('x:')) { openCycle(cycle, S.roundNo, v.slice(2)); return; }
      if (v.startsWith('id:')) { const r = RL.rs.find((x) => x.id === v.slice(3)); if (r) viewRound(r); return; }
      const n = +v.slice(2), d = datedOf(n), t = txtOf(n), c = RL.cyc.get(n);
      if (d && RL.cnt.get(d.id)) return openCycle(d.cycle_on, n); // 그 모집일 회차 상세
      if (t && RL.cnt.get(t.id)) return viewRound(t);             // 예전 텍스트 명단
      if (d || c) return openCycle((d || {}).cycle_on || c, n);   // 명단 없는 모집일 회차 → 이동만
      viewRound(t || null, n);                                     // 모집일도 명단도 없는 회차 → 빈 명단
    };
    // 팝업을 열었는데 이 모집일 회차에 명단이 없고, 같은 번호 회차 명단이 텍스트 회차(모집일 없음)에만 있으면 바로 보여줌 (2026-11-30~, 드롭다운을 한 번 옮겨야 보이던 문제)
    let autoDone = !!ros.length || !!xr || !!rn;
    function autoTxt() { if (autoDone || S.rows.length || !S.roundNo) return; autoDone = true; const t = txtOf(S.roundNo); if (t && RL.cnt.get(t.id)) viewRound(t, S.roundNo, { cur: true }).then(() => go('owner')); }
    loadRL();
    F.teams.oninput = () => { S.teams = num(F.teams.value); changed(); }; F.weeks.oninput = () => { S.weeks = num(F.weeks.value); changed(); };
    const file = el('input', { type: 'file', accept: '.xlsx,.xls,.csv', hidden: true });
    const prog = el('div', { className: 'ca-prog', hidden: true }, el('i'));
    const status = el('div', { className: 'ca-hint' });
    // 엑셀 끌어다 놓기 칸은 없앰(2026-11-25~) — 명단은 리뷰노트 북마크 붙여넣기 · [텍스트로 넣기]로
    file.onchange = () => { if (file.files[0]) ingest(file.files[0]); file.value = ''; };
    const tbody = el('tbody');
    const txt = el('textarea', { className: 'fi ca-txt', readOnly: true });
    const cnt = el('b', { className: 'ca-cnt' });
    const tableWrap = el('div', { className: 'ca-scroll' }, el('table', { className: 'ca-tbl' }, [el('thead', {}, el('tr', {}, ['', '#', '닉네임', '이름', '연락처', '일 방문', '특이사항', '신청메시지'].map((h) => el('th', { text: h })))), tbody]));
    const listEmpty = empty('idea', '명단을 붙여넣거나 [텍스트로 넣기]로 넣으면 명단이 바로 만들어져요', '만든 명단은 점주 안내 멘트에 자동으로 들어갑니다.');
    const paintRows = () => {
      loadHist(); // 새 명단이 들어오면 그 블로거 이력도 불러옴
      tbody.replaceChildren(...S.rows.map((r, i) => {
        const nk = el('input', { className: 'fi', value: r.nickname, placeholder: '닉네임' }); nk.oninput = () => { r.nickname = nk.value; changed(); };
        const nt = el('input', { className: 'fi', value: r.note, placeholder: '특이사항' }); nt.oninput = () => { r.note = nt.value; changed(); };
        const on = el('input', { type: 'checkbox', checked: !r.off, title: '선정 (끄면 취소)' }); on.onchange = () => { r.off = !on.checked; on.closest('tr').classList.toggle('off', r.off); changed(); };
        return el('tr', { className: r.off ? 'off' : '' }, [el('td', {}, on), el('td', { className: 'num', text: i + 1 }), el('td', { className: 'nick' }, [nk, dupB(r), histB(r)].filter(Boolean)), el('td', { text: r.name }), el('td', { className: 'cphone', text: r.phone }), el('td', { className: 'num', text: r.visits ?? '' }), el('td', { className: 'note' }, nt), el('td', { className: 'cmsg', text: r.msg, title: r.msg })]);
      }));
      const has = !!S.rows.length;
      tableWrap.hidden = !has; txtRow.hidden = !has; listEmpty.hidden = has;
      changed();
    };
    // 명단이 바뀌면 TXT·점주 멘트·이미지·캘린더가 같이 따라간다 (점주 멘트를 직접 고쳤으면 유지)
    const changed = () => {
      txt.value = rosterTxt();
      cnt.textContent = S.rows.length ? `선정 ${live().length}명${S.rows.length - live().length ? ` · 취소 ${S.rows.length - live().length}` : ''} / 모집 ${S.teams}팀` : '명단 없음';
      if (!S.ownerEdited) ownerT.value = ownerMsg();
      ownerHint.hidden = !!S.rows.length;
      guideOut.value = guideTxt();
      S.imgDirty = true; if (S.tab === 'image' || S.tab === 'owner') refreshImg();
    };
    // 확인 체크 유지: 명단을 새로 넣어도 같은 블로거(전화 > 블로그 아이디 > 이름·닉네임)면 체크를 가져옴 (2026-12-01~)
    const keepChk = (prev, rows) => {
      const ph = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 9 ? d : ''; }, bid = (u) => (blogId(u) || '').toLowerCase();
      const on = prev.filter((o) => o.chk); if (!on.length) return;
      rows.forEach((r) => { if (on.some((o) => (ph(r.phone) && ph(o.phone)) ? ph(r.phone) === ph(o.phone) : (bid(r.blog) && bid(o.blog)) ? bid(r.blog) === bid(o.blog) : [r.nickname, r.name].filter(Boolean).some((x) => x === o.nickname || x === o.name))) r.chk = true; });
    };
    async function ingest(f) {
      const prevRows = S.rows;
      status.textContent = f.rn ? `리뷰노트 명단 읽는 중… (${f.rn.title || '캠페인 ' + f.rn.id})` : '엑셀 읽는 중…'; prog.hidden = false; prog.firstChild.style.width = '15%';
      try {
        if (f.rn) { S.rows = rnRows(f.rn.rows); if (!S.rows.length) throw new Error('붙여넣은 명단에서 이름·연락처·블로그를 찾지 못했습니다'); }
        else {
        await loadLib(XLSX_SRC);
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
        const pk = (o, ...ks) => { for (const k of ks) { const hit = Object.keys(o).find((h) => h.replace(/\s/g, '') === k.replace(/\s/g, '')); if (hit && String(o[hit]).trim()) return String(o[hit]).trim(); } return ''; };
        S.rows = raw.map((o) => ({ blog: pk(o, '계정url', '블로그', 'url'), name: pk(o, '이름', '성함'), phone: pk(o, '연락처', '전화번호'), msg: pk(o, '신청메시지', '신청 메시지'), grade: pk(o, '등급'), visits: Number(pk(o, '일 방문', '일방문').replace(/[^\d]/g, '')) || null, area: pk(o, '주소'), score: pk(o, '노출점수'), nickname: '', note: '', post: '', off: false, done: false })).filter((r) => r.name || r.blog);
        if (!S.rows.length) throw new Error('명단을 찾지 못했습니다 (이름·계정url 칸 확인)');
        }
        keepChk(prevRows, S.rows);
        S.ownerEdited = false; S.saved = false; paintSteps();
        paintRows(); prog.firstChild.style.width = '35%'; status.textContent = `${S.rows.length}명 읽음 · 네이버 닉네임 가져오는 중…`;
        const ids = [...new Set(S.rows.map((r) => blogId(r.blog)).filter(Boolean))];
        const nk = await sb.functions.invoke('camp-assist', { body: { action: 'nick', ids } });
        if (!nk.error) S.rows.forEach((r) => { const id = blogId(r.blog); if (id && nk.data.nick[id]) r.nickname = nk.data.nick[id]; });
        paintRows(); prog.firstChild.style.width = '65%'; status.textContent = 'AI가 신청메시지에서 특이사항 정리 중…';
        const nt = await sb.functions.invoke('camp-assist', { body: { action: 'notes', company: co.name, rows: S.rows.map((r, i) => ({ i, msg: r.msg, grade: r.grade, visits: r.visits, area: r.area, score: r.score })) } });
        if (!nt.error) S.rows.forEach((r, i) => { if (nt.data.notes[i]) r.note = nt.data.notes[i]; });
        paintRows(); prog.firstChild.style.width = '100%';
        status.textContent = `${S.rows.length}명 · 닉네임 ${S.rows.filter((r) => r.nickname).length}명${nk.error ? ' (닉네임 실패 — 직접 입력)' : ''} · 특이사항 ${S.rows.filter((r) => r.note).length}건${nt.error ? ' (AI 실패 — 직접 입력)' : ''} — 점주 안내에도 들어갔어요. 확인 후 저장하세요.`;
        setTimeout(() => { prog.hidden = true; }, 800);
      } catch (e) { status.textContent = '실패: ' + e.message; prog.hidden = true; }
    }
    const lab = (t, x) => el('label', { className: 'ca-f' }, [el('span', { className: 'lbl', text: t }), x]);
    const txtWrap = el('details', { className: 'ca-det' }, [el('summary', { text: '관리팀 TXT 미리보기' }), txt]);
    // ── 추가 명단 (2026-11-26~): 회차를 새로 만들지 않고 '맨 마지막으로 진행된 회차'(명단 있는 가장 큰 회차)에 명단만 추가 ──
    //  rounds 행 state '추가'(cycle_on 없음 · recruit_on = 그 회차 모집일 · round_no 같음 · deadline = 북마크 일정 마감일) + roster
    //  달력: 그 마감일에 '추가' 마감 칩 (crm-calendar campEvents) · 북마크 회차 드롭다운 '＋ 추가 명단 생성'과 같은 저장 형식
    const lastRound = () => {
      const ok = RL.rs.filter((r) => r.state !== '추가' && r.round_no && RL.cnt.get(r.id) && (r.cycle_on || !ctr(r) || ctr(r) === lastC()));
      const n = Math.max(0, ...ok.map((r) => r.round_no)); if (!n) return null;
      return ok.filter((r) => r.round_no === n).sort((a, b) => String(b.cycle_on || '').localeCompare(String(a.cycle_on || '')))[0];
    };
    const xList = el('div', { className: 'ca-xl', hidden: true });
    async function loadExtras() {
      // 붙인 회차가 텍스트 회차(모집일 없음)라 recruit_on이 비어 있는 추가·보충 명단도: 마감일이 이 모집일 ~ +45일이면 이 회차에 표시 (2026-11-27~)
      const { data } = await sb.from('rounds').select('id,recruit_on,round_no,round_label,deadline,teams,rn_campaign_id,created_at').eq('company_id', co.id).eq('state', '추가').order('created_at');
      const xs = (data || []).filter((x) => isMineX(x) && x.id !== xr?.id); xList.hidden = !xs.length; if (!xs.length) { xList.replaceChildren(); return; }
      const ros = (await sb.from('roster').select('round_id,nickname,name,phone,blog_url,cancelled').in('round_id', xs.map((x) => x.id)).order('created_at')).data || [];
      xList.replaceChildren(el('b', { text: xs.some((x) => /보충/.test(x.round_label || '')) ? '추가 · 보충 명단' : '추가 명단' }), ...xs.map((x) => {
        const XN = /보충/.test(x.round_label || '') ? '보충' : '추가', rs = ros.filter((r) => r.round_id === x.id), t = rs.flatMap((r) => [(r.nickname || r.name) + (r.cancelled ? ' (취소)' : ''), r.name, r.phone, r.blog_url, '']).join('\n').trimEnd();
        // 명단도 바로 보이게: 머리(구분선 + 'N회차 추가 명단 · 마감') 아래 블로거 표 (2026-11-27~)
        const tb = rs.length ? el('table', { className: 'ca-tbl' }, el('tbody', {}, rs.map((r) => el('tr', { className: r.cancelled ? 'off' : '' }, [el('td', { className: 'nick', text: r.nickname || '' }), el('td', { text: r.name || '' }), el('td', { className: 'cphone', text: r.phone || '' }),
          el('td', {}, r.blog_url ? el('a', { href: r.blog_url, target: '_blank', rel: 'noopener', text: blogId(r.blog_url) || '블로그' }) : ''), el('td', { text: r.cancelled ? '취소' : '' })])))) : null;
        return el('div', { className: 'ca-xg' + (XN === '보충' ? ' sup' : '') }, [el('div', { className: 'ca-xr' }, [el('b', { className: 'ra-xt', text: `${x.round_no}회차 ${XN} 명단` }), el('span', { text: `마감 ${x.deadline ? mdw(x.deadline) : '—'} · ${rs.filter((r) => !r.cancelled).length}명${x.rn_campaign_id ? ' · 북마크' : ''}` }), el('span', { className: 'sp' }),
          el('button', { className: 'btn sm', type: 'button', text: '열기', title: '이 명단만 따로 (마감일·점주 안내·재촉 문자)', onclick: () => openCycle(cycle, S.roundNo, x.id) }),
          el('button', { className: 'btn sm ghost', type: 'button', text: 'TXT 복사', onclick: () => copy(t, XN + ' 명단') }),
          el('button', { className: 'btn sm ghost', type: 'button', text: '번호 복사', onclick: () => copy(rs.filter((r) => !r.cancelled && r.phone).map((r) => r.phone).join(', '), XN + ' 명단 번호') }),
          el('button', { className: 'btn sm ghost', type: 'button', text: '삭제', onclick: async () => { if (!confirm(`${x.round_no}회차 ${XN} 명단 ${rs.length}명을 삭제할까요?`)) return; const { error } = await sb.from('rounds').delete().eq('id', x.id); if (error) { toast('삭제 실패: ' + error.message); return; } toast(XN + ' 명단 삭제'); loadExtras(); loadRL(); } })]), tb].filter(Boolean));
      }));
    }
    function extraIn() {
      const base = lastRound();
      if (!base) { toast('명단이 저장된 회차가 없습니다 — 먼저 이 회차 명단을 [저장]하세요'); return; }
      const ta = el('textarea', { className: 'fi ca-g rt-in', placeholder: '추가 명단 붙여넣기 (리뷰노트 북마크 명단 또는 텍스트)\n\n닉네임\n이름\n010-0000-0000\nhttps://blog.naver.com/아이디\n…' });
      const dl = el('input', { className: 'fi', type: 'date' });
      const info = el('div', { className: 'ca-hint' });
      let rows = [];
      const parse = () => {
        const v = ta.value.trim(); rows = [];
        if (/^MUYI-RN:/.test(v)) { try { const rn = JSON.parse(v.slice(8)); rows = rnRows(rn.rows || []).map((r) => ({ nickname: r.nickname || '', name: r.name || '', phone: r.phone || '', blog_url: r.blog || '', post_url: r.post || '', visits: r.visits ?? null, grade: r.grade || '' })); const d = rn.dates?.reviewEndAt; if (d && !dl.value) dl.value = d; } catch { info.textContent = '붙여넣은 북마크 명단을 읽지 못했습니다'; return; } }
        else if (v) rows = (parseRosterText('------1-----\n' + v).rounds[0]?.rows || []).map((x) => ({ nickname: x.nickname || '', name: x.name || '', phone: x.phone || '', blog_url: x.blog_url || '', post_url: x.post_url || '' }));
        info.textContent = rows.length ? `${rows.length}명 · ${rows.slice(0, 4).map((x) => x.nickname || x.name).join(', ')}${rows.length > 4 ? ' …' : ''}` : v ? '닉네임 / 이름 / 전화 / 블로그 줄을 찾지 못했습니다' : '';
      };
      ta.oninput = parse;
      const ok = el('button', { className: 'btn primary', type: 'button', text: '추가 명단 저장', onclick: async () => {
        if (!rows.length) { toast('명단을 붙여넣어 주세요'); return; }
        if (!dl.value) { toast('마감일을 넣어주세요 (북마크 일정의 마감일)'); dl.focus(); return; }
        ok.disabled = true;
        try {
          const { data: r, error } = await sb.from('rounds').insert({ company_id: co.id, cycle_on: null, recruit_on: base.cycle_on || cycle, round_no: base.round_no, round_label: `${base.round_no}회차 추가`, state: '추가', teams: rows.length, deadline: dl.value, import_key: `add:${co.id}:${Date.now()}`, memo: '추가 명단 (명단 탭)' }).select('id').single();
          if (error) throw error;
          const ids = [...new Set(rows.filter((x) => !x.nickname).map((x) => blogId(x.blog_url)).filter(Boolean))];
          if (ids.length) { const nk = await sb.functions.invoke('camp-assist', { body: { action: 'nick', ids } }); if (!nk.error) rows.forEach((x) => { const id = blogId(x.blog_url); if (!x.nickname && id && nk.data.nick[id]) x.nickname = nk.data.nick[id]; }); }
          const { error: e2 } = await sb.from('roster').insert(rows.map((x) => ({ round_id: r.id, nickname: x.nickname || null, name: x.name || null, phone: x.phone || null, blog_url: x.blog_url || null, post_url: x.post_url || null, grade: x.grade || null, visits: x.visits ?? null, cancelled: false, done: !!x.post_url })));
          if (e2) { await sb.from('rounds').delete().eq('id', r.id); throw e2; }
          M.close(); loadExtras(); loadRL();
          toast(`${base.round_no}회차에 추가 명단 ${rows.length}명 · 마감 ${md(dl.value)}${base.cycle_on && base.cycle_on !== cycle ? ` (모집 ${md(base.cycle_on)} 회차 상세에 표시)` : ''}`);
        } catch (e) { toast('저장 실패: ' + e.message); ok.disabled = false; }
      } });
      const M = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 추가명단 생성` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => M.close() })]),
        el('div', { className: 'ca-body' }, [
          el('div', { className: 'ca-hint', text: `회차는 새로 만들지 않고 맨 마지막으로 진행된 ${base.round_no}회차${base.cycle_on ? ` (모집 ${md(base.cycle_on)})` : ''}에 명단만 추가합니다. 마감일은 북마크한 일정의 마감일로 따로 생깁니다.` }),
          el('div', { className: 'ca-xf' }, [el('span', { className: 'lbl', text: '마감일' }), dl]), ta, info]),
        el('div', { className: 'ca-foot' }, [el('span', { className: 'ca-hint', text: '북마크 명단(MUYI-RN:)을 붙여넣으면 일정의 마감일이 자동으로 들어갑니다' }), el('span', { className: 'sp' }), ok])]);
      M.L.firstChild.classList.add('rt-pm'); ta.focus();
    }
    const xBtn = el('button', { className: 'btn sm', type: 'button', text: '추가명단 생성', title: '회차 추가 없이 맨 마지막 회차에 명단 추가 · 마감일은 북마크 일정대로', onclick: () => extraIn() });
    const txtRow = el('div', { className: 'ca-txtrow' }, [xBtn, txtWrap]);
    loadExtras();
    // 리뷰노트 북마크로 복사한 명단 붙여넣기 (이 창이 열려 있으면 어디서든 Ctrl+V)
    const takePaste = (txt) => { if (!/^MUYI-RN:/.test(txt || '')) return false; try { const rn = JSON.parse(txt.slice(8)); rnSave(rn); return true; } catch { toast('붙여넣은 내용을 읽지 못했습니다 — 북마크를 다시 눌러 복사해주세요'); return true; } };
    // 북마크로 복사한 명단 저장 (bm 12, 2026-12-09~): 회차와 [새 회차|추가 명단|보충 명단]을 고르고 [저장] → rn-import(북마크와 같은 서버 규칙)
    //  · 같은 회차에 다시 저장 = 새 명단으로 갱신(없는 사람은 지움, 있는 사람의 확인 체크·글 링크 유지 — rn-import v21)
    //  · 리뷰노트 마감일이 CRM과 다르면 저장 때 마감 칩을 리뷰노트 날짜로(rn-import) · 취소한 사람은 '취소'로 저장
    async function rnSave(rn) {
      const DD = rnDedupe(rn.rows || []), rows = DD.rows, nCx = DD.norm.filter((r) => r.off).length, dl = rn.dates?.reviewEndAt || null;
      if (!rows.length) { toast('붙여넣은 명단이 비어 있습니다 — 북마크를 다시 눌러 복사해주세요'); return; }
      const camp = { id: rn.id, title: rn.title, dates: rn.dates || {}, sched: rn.sched, rows };
      const body = el('div', { className: 'ca-body rn-sv' }, el('div', { className: 'ca-hint', text: '이 업체의 회차 확인 중…' }));
      const ok = el('button', { className: 'btn primary', type: 'button', text: '저장', disabled: true });
      const only = el('button', { className: 'btn ghost', type: 'button', text: '이 화면에만 불러오기', title: '저장하지 않고 ① 명단 표에만 넣기 (예전 방식 — [저장]은 이 회차로)', onclick: () => { M.close(); ingest({ rn: camp }); } });
      const M = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 리뷰노트 명단 저장` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => M.close() })]),
        body, el('div', { className: 'ca-foot' }, [only, el('span', { className: 'sp' }), ok])]);
      M.L.firstChild.classList.add('rn-pm');
      let r0;
      try { [r0] = await rnSend([{ ...camp, company_id: co.id }], true); } catch (e) { r0 = { status: 'error', msg: e.message }; }
      if (!r0 || r0.status !== 'confirm') { body.replaceChildren(el('div', { className: 'ca-hint', text: `회차 확인 실패: ${r0?.msg || '응답 없음'} — [이 화면에만 불러오기]로 넣을 수 있습니다` })); return; }
      // 이 업체의 회차·명단 (저장 전 계산·다른 회차 겹침 확인용, 읽기만)
      const RS = await fetchAll(() => sb.from('rounds').select('id,round_no,round_label,state,rn_campaign_id,cycle_on').eq('company_id', co.id).order('id'));
      const RO = RS.length ? await fetchIn(RS.map((x) => x.id), (ids) => sb.from('roster').select('id,round_id,nickname,name,phone,blog_url,checked,cancelled').in('round_id', ids).order('id')) : [];
      const roOf = (id) => RO.filter((x) => x.round_id === id).map((x) => ({ ...x, blog: x.blog_url }));
      const rName = (x) => x.state === '추가' ? (x.round_label || `${x.round_no}회차 추가`) : `${x.round_no}회차`;
      const target = (m, n) => m === 'new' ? RS.filter((x) => x.state !== '추가' && x.round_no === n).sort((a, b) => roOf(b.id).length - roOf(a.id).length)[0] || null
        : RS.find((x) => x.state === '추가' && String(x.rn_campaign_id || '') === String(rn.id)) || null;
      const plan = (m, n) => {
        const t = target(m, n), cur = t ? roOf(t.id) : [], left = new Set(cur.map((x) => x.id)); let same = 0, keep = 0;
        DD.norm.forEach((r) => { const o2 = rnBest(r, cur.filter((x) => left.has(x.id))); if (o2) { left.delete(o2.id); same++; if (o2.checked) keep++; } });
        const gone = m === 'new' ? cur.filter((x) => left.has(x.id)) : [];
        const after = m === 'new' ? DD.norm.length : cur.length + DD.norm.length - same;
        const over = RS.filter((x) => x.id !== t?.id).map((x) => ({ x, k: roOf(x.id).filter((o3) => DD.norm.some((r) => rnScore(r, o3) > 0)).length })).filter((v) => v.k >= Math.max(1, Math.ceil(DD.norm.length / 2))).sort((a, b) => b.k - a.k)[0];
        return { t, now: cur.length, after, same, add: DD.norm.length - same, gone: gone.length, lost: gone.filter((x) => x.checked).length, keep, over };
      };
      const planEl = el('div', { className: 'ca-hint rn-sv-p' }), overEl = el('div', { className: 'ca-hint warn' });
      let mode = r0.saved_extra ? (r0.saved_sup ? 'sup' : 'extra') : 'new';
      const def = S.roundNo || r0.match?.no || r0.saved_no || r0.next || '';
      const max = Math.max(20, (r0.next || 0) + 5, S.roundNo || 0, ...(r0.have || []));
      const sel = el('select', { className: 'fi' }, [el('option', { value: '', text: '회차 선택' }), ...Array.from({ length: max }, (_, k) => k + 1).map((n) => el('option', { value: n, selected: n === +def, text: `${n}회차${(r0.have || []).includes(n) ? ' · 명단 있음' : ''}${n === S.roundNo ? ' · 이 화면' : ''}` }))]);
      const modes = el('div', { className: 'rn-sv-m' });
      const dlInfo = el('div', { className: 'ca-hint' });
      const paint = () => {
        modes.replaceChildren(...[['new', '새 회차', true], ['extra', r0.last ? `추가 명단 (${r0.last}회차)` : '추가 명단', !!r0.last], ['sup', r0.last ? `보충 명단 (${r0.last}회차)` : '보충 명단', !!r0.last]].map(([k, t, on]) =>
          el('button', { className: `btn rn-m-${k}` + (mode === k ? ' primary' : ''), type: 'button', text: t, disabled: !on, onclick: () => { mode = k; paint(); } })));
        sel.hidden = mode !== 'new';
        const cur = mode === 'new' && +sel.value === S.roundNo && !xr ? p.deadline : null;
        dlInfo.textContent = !dl ? (mode === 'extra' ? '⚠ 리뷰노트 마감일을 못 찾아 추가 명단을 만들 수 없습니다 (리뷰노트 [일정 확인] 확인)' : '리뷰노트 마감일을 못 찾음 — CRM 마감일 그대로')
          : mode !== 'new' ? `마감 ${mdw(dl)} (리뷰노트) — ${mode === 'sup' ? '보충' : '추가'} 명단 마감 칩으로 따로 생깁니다`
          : cur && cur !== dl ? `⚑ 마감일 다름: CRM ${mdw(cur)} → 리뷰노트 ${mdw(dl)} — 저장하면 마감 칩을 리뷰노트 날짜로 옮깁니다` : `마감 ${mdw(dl)} (리뷰노트${cur ? ' · CRM과 같음' : ''})`;
        dlInfo.classList.toggle('warn', !!(cur && dl && cur !== dl));
        const n = Math.floor(Number(sel.value)), pl = mode === 'new' && !(n > 0) ? null : plan(mode, n);
        planEl.textContent = !pl ? '' : `저장 후 ${pl.after}명 (지금 ${pl.now}명)` + (pl.now ? ` · 같은 사람 ${pl.same} · 새로 ${pl.add}${pl.gone ? ` · 지움 ${pl.gone}` : ''}${pl.keep ? ` · 확인 체크 유지 ${pl.keep}` : ''}${pl.lost ? ` · ⚠ 확인 체크 사라짐 ${pl.lost}` : ''}` : ' · 새 명단');
        planEl.classList.toggle('warn', !!pl && (pl.lost > 0 || (pl.now > 0 && pl.add > pl.same)));
        overEl.textContent = pl?.over ? `⚠ 이 명단은 이미 ${rName(pl.over.x)} 명단과 ${pl.over.k}/${DD.norm.length}명 같습니다 — 회차가 맞는지 확인하세요 (그대로 저장하면 같은 사람이 두 회차에 생김)` : '';
        overEl.hidden = !pl?.over;
      };
      sel.onchange = paint; paint();
      body.replaceChildren(...[
        el('div', { className: 'rn-sv-t' }, [el('b', { text: rn.title || '캠페인 ' + rn.id }), el('span', { text: `선정 ${rows.length - nCx}명${nCx ? ` · 취소 ${nCx}명(명단에 취소로 표시)` : ' · 취소 인원 없음'}` })]),
        modes, el('label', { className: 'ca-xf' }, [el('span', { className: 'lbl', text: '회차' }), sel]), dlInfo, planEl, overEl,
        DD.dup ? el('div', { className: 'ca-hint', text: `붙여넣은 명단 안의 같은 사람 ${DD.dup}명은 한 번만 저장합니다` }) : null,
        !(rn.bm >= 13) && !nCx ? el('div', { className: 'ca-hint warn rn-old', text: '⚠ 예전 북마크로 복사한 명단입니다 — 취소한 사람이 빠졌을 수 있어요. 북마크를 다시 설치한 뒤 복사해 주세요' }) : null,
        r0.msg ? el('div', { className: 'ca-hint', text: r0.msg }) : null,
        el('div', { className: 'ca-hint', text: '이미 명단이 있는 회차에 저장하면 새 명단으로 갱신합니다 — 빠진 사람은 지우고, 있던 사람의 확인 체크·글 링크는 그대로 둡니다.' }),
      ].filter(Boolean));
      ok.disabled = false;
      ok.onclick = async () => {
        const sup = mode === 'sup', x = mode !== 'new', n = x ? 0 : Math.floor(Number(sel.value)), XN = sup ? '보충 명단' : '추가 명단';
        if (!x && !(n > 0)) { toast('저장할 회차를 골라주세요'); sel.focus(); return; }
        if (mode === 'extra' && !dl) { toast('리뷰노트 마감일이 없어 추가 명단을 만들 수 없습니다'); return; }
        const pl = plan(mode, n);
        if (pl.over && !confirm(`⚠ 이 명단은 이미 ${rName(pl.over.x)} 명단과 ${pl.over.k}/${DD.norm.length}명 같습니다.\n그래도 ${x ? `${r0.last}회차 ${XN}` : n + '회차'}에 저장할까요? (같은 사람이 두 회차에 생깁니다)`)) return;
        if (pl.lost && !confirm(`⚠ 확인 체크한 ${pl.lost}명이 새 명단에 없어 지워집니다. 계속할까요?`)) return;
        if (!confirm(x ? `${co.name} ${r0.last}회차에 ${XN}으로 저장할까요?\n· 새 회차는 만들지 않습니다\n· 저장 후 ${pl.after}명 (지금 ${pl.now}명)` : `${co.name} ${n}회차로 저장할까요?${(r0.have || []).includes(n) ? `\n※ ${n}회차 명단을 이 명단으로 갱신합니다 (빠진 사람은 지움)` : ''}\n· 저장 후 ${pl.after}명 (지금 ${pl.now}명)`)) return;
        ok.disabled = true; ok.textContent = '저장 중…';
        let r;
        try { [r] = await rnSend([{ ...camp, company_id: co.id, ...(x ? { extra: true, ...(sup ? { sup: true } : {}) } : { round_no: n }) }]); } catch (e) { r = { status: 'error', msg: e.message }; }
        if (!r || (r.status !== 'saved' && r.status !== 'updated' && r.status !== 'same')) { ok.disabled = false; ok.textContent = '저장'; toast('저장 실패: ' + (r?.msg || '응답 없음')); return; }
        toast(`${co.name} ${r.round_no ? r.round_no + '회차' : ''}${r.extra ? (r.sup ? ' 보충' : ' 추가') + ' 명단' : ''} ${r.count}명 저장${r.applied ? ' · ' + r.applied : ''}`);
        M.close(); window.CRM_CALENDAR?.refresh?.();
        openCycle(cycle, x ? S.roundNo : n);
      };
    }
    const pasteIn = el('input', { className: 'fi ca-paste', placeholder: '리뷰노트 북마크 명단 붙여넣기 (Ctrl+V)' });
    pasteIn.addEventListener('paste', (e) => { if (takePaste(e.clipboardData.getData('text'))) { e.preventDefault(); pasteIn.value = ''; } });
    const onDocPaste = (e) => { if (!P.L.isConnected) { document.removeEventListener('paste', onDocPaste); return; } if (S.tab !== 'list' || e.target === pasteIn) return; if (takePaste(e.clipboardData?.getData('text'))) e.preventDefault(); };
    document.addEventListener('paste', onDocPaste);
    const rnHow = el('button', { className: 'btn sm ghost', type: 'button', text: '리뷰노트 북마크 설치', onclick: () => rnInstall() });
    // 다른 회차 행(북마크 명단·텍스트로 넣은 예전 명단)을 이 회차로 불러오기 — [저장]하면 그 행이 이 모집일 회차가 됨
    function loadRound(r, ro, from) {
      round = r; moved = from; S.teams = r.teams || S.teams; F.teams.value = S.teams;
      if (from === 'txt' && r.round_no && !S.roundNo) { S.roundNo = r.round_no; rdBadge.replaceChildren(...rnoOpts()); } // 예전 텍스트 회차 번호를 이 회차 번호로 (저장 때 모집 칩에도)
      S.rows = (ro || []).map((x) => ({ id: x.id, nickname: x.nickname || '', name: x.name || '', phone: x.phone || '', blog: x.blog_url || '', post: x.post_url || '', note: x.note || '', grade: x.grade || '', visits: x.visits, msg: '', off: x.cancelled, done: !!x.done, chk: !!x.checked }));
      S.saved = false; S.ownerEdited = false; paintRows(); paintSteps(); go('list');
      if (from === 'txt') toast(`${r.round_label || r.round_no + '회차'} 명단 ${S.rows.length}명 불러옴 — [저장]하면 이 회차에 연결됩니다`);
    }
    // 명단 텍스트로 넣기 (2026-11-25~): 닉네임/이름/전화/블로그 줄. 업체 텍스트 파일 전체를 붙여넣으면 회차를 골라서
    // 명단 텍스트로 넣기: 회차 머리('------1-----'·'N회차')가 있으면 회차별로 나눠 각 회차에 저장, 없으면 이 화면 명단으로 (2026-11-25~)
    //  지금 회차(마지막 계약 · 우상단 번호와 같은 회차)는 이 모집일 회차에 저장, 나머지는 텍스트 회차(모집일 없음)로. 전에 있던 텍스트 회차·이 회차 명단은 지우고 덮어씀(2026-11-25~)
    function txtIn() {
      const ta = el('textarea', { className: 'fi ca-g rt-in', placeholder: '명단 텍스트 붙여넣기\n\n------1-----\n마감 3/5\n닉네임\n이름\n010-0000-0000\nhttps://blog.naver.com/아이디\n…\n\n재계약\n------1-----\n…\n\n(회차 머리가 없으면 이 화면 명단으로 넣음)' });
      const pv = el('div', { className: 'rt-pv' }), info = el('div', { className: 'ca-hint' });
      let P1 = { rounds: [] }, multi = false;
      const isCur = (r) => r.last && S.roundNo && r.no === S.roundNo && !S.view;
      const parse = () => {
        const t = ta.value; multi = hasHdr(t); P1 = parseRosterText(multi ? t : '------1-----\n' + t);
        ok.textContent = multi ? '회차별로 저장' : '이 명단으로 넣기';
        if (!multi) { const r = P1.rounds[0]; pv.replaceChildren(); info.textContent = r ? `${r.rows.length}명 · ${r.rows.slice(0, 4).map((x) => x.nickname || x.name).join(', ')}${r.rows.length > 4 ? ' …' : ''}${r.rows.some((x) => !x.phone) ? ` · 전화 없는 ${r.rows.filter((x) => !x.phone).length}명` : ''}` : '닉네임 / 이름 / 전화 / 블로그 줄을 찾지 못했습니다'; return; }
        info.textContent = `${P1.rounds.length}개 회차 · ${P1.rounds.reduce((a, r) => a + r.rows.length, 0)}명${P1.contracts > 1 ? ` · 계약 ${P1.contracts}번(재계약 ${P1.contracts - 1})` : ''}${P1.empty.length ? ` · 명단 없는 회차 ${P1.empty.map((r) => r.label).join(', ')}` : ''}`;
        pv.replaceChildren(...P1.rounds.map((r) => el('details', { className: 'rt-r' }, [
          el('summary', {}, [el('b', { text: r.label }), el('span', { text: ` ${r.rows.length}명${r.deadline ? ' · 마감 ' + md(r.deadline) : ''}${isCur(r) ? ' · 이 회차(모집 ' + md(cycle) + ')에 저장' : ''}` })]),
          el('table', { className: 'ca-tbl' }, el('tbody', {}, r.rows.map((x) => el('tr', {}, [el('td', { className: 'nick', text: x.nickname || '' }), el('td', { text: x.name || '' }), el('td', { className: 'cphone', text: x.phone || '—' }), el('td', { text: x.blog_url ? blogId(x.blog_url) || x.blog_url : '' }), el('td', { text: x.post_url ? '글 ✓' : '' })])))),
        ])));
      };
      const toRows = (r) => r.rows.map((x) => ({ nickname: x.nickname || '', name: x.name || '', phone: x.phone || '', blog: x.blog_url || '', post: x.post_url || '', note: '', grade: '', visits: null, msg: '', off: false, done: !!x.post_url }));
      const ok = el('button', { className: 'btn primary', type: 'button', text: '이 명단으로 넣기', onclick: async () => {
        if (!multi) {
          const r = P1.rounds[0]; if (!r?.rows.length) { toast('명단을 찾지 못했습니다'); return; }
          if (S.rows.length && !confirm(`지금 명단 ${S.rows.length}명을 텍스트 명단 ${r.rows.length}명으로 바꿀까요?`)) return;
          S.rows = toRows(r); S.saved = false; S.ownerEdited = false; M.close(); paintRows(); paintSteps(); toast(`${S.rows.length}명 넣음 — [저장]을 눌러야 저장됩니다`); return;
        }
        if (!P1.rounds.length) { toast('회차별 명단을 찾지 못했습니다'); return; }
        const mine = P1.rounds.find(isCur), rest = P1.rounds.filter((r) => r !== mine);
        const old = RL.rs.filter((r) => !r.cycle_on && String(r.import_key || '').startsWith(`txt:${co.id}:`)).length;
        if ((old || (mine && S.rows.length)) && !confirm(`전에 있던 명단을 지우고 이 텍스트로 덮어씁니다.\n· 예전 텍스트 회차 ${old}개 → 새 ${rest.length}개 회차${mine ? `\n· 이 회차(${mine.label}) 명단 ${S.rows.length}명 → ${mine.rows.length}명` : ''}\n계속할까요?`)) return;
        ok.disabled = true;
        try {
          const { n, m, skip } = await saveTxtRounds(co, rest, { replace: true }); // 먼저 전체 리셋 → 그 뒤 이 회차 저장
          if (mine) { S.rows = toRows(mine); S.ownerEdited = false; await saveRoster(); }
          M.close(); paintRows(); paintSteps(); loadRL();
          toast(`${n}개 회차 · ${m}명 저장${mine ? ` · 이 회차 ${mine.rows.length}명` : ''}${skip ? ` · 이미 있던 ${skip}개 회차는 건너뜀` : ''}`);
        } catch (e) { toast('저장 실패: ' + e.message); ok.disabled = false; }
      } });
      ta.oninput = parse;
      const M = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${co.name} · 명단 텍스트로 넣기` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => M.close() })]),
        el('div', { className: 'ca-body ca-two' }, [el('div', { className: 'ca-col' }, [ta]), el('div', { className: 'ca-col' }, [info, pv])]), el('div', { className: 'ca-foot' }, [el('span', { className: 'ca-hint', text: "'------1-----' = 회차 · 바로 아래 날짜 = 마감일 · '재계약' 아래부터 다시 1회차(지난 계약은 1-1, 2-1 …) · 저장하면 전에 있던 명단은 지우고 덮어씀" }), el('span', { className: 'sp' }), ok])]);
      M.L.firstChild.classList.add('rt-pm'); parse(); ta.focus();
    }
    const txtBtn = el('button', { className: 'btn sm', type: 'button', text: '텍스트로 넣기', title: '닉네임/이름/전화/블로그 줄로 된 명단 텍스트 붙여넣기', onclick: txtIn });
    // 북마크로 가져온 명단이 다른 모집일 회차에 저장돼 있을 때: 직접 골라 이 회차로 불러오기 (저장하면 이 회차로 옮겨짐)
    const rnPick = el('button', { className: 'btn sm', type: 'button', hidden: true });
    async function rnNear() {
      const { data } = await sb.from('rounds').select('id,cycle_on,round_no,rn_campaign_id,teams').eq('company_id', co.id).not('rn_campaign_id', 'is', null).gte('cycle_on', addDays(cycle, -60)).lte('cycle_on', addDays(cycle, 60)).neq('cycle_on', cycle).order('cycle_on', { ascending: false }).limit(10);
      const list = data || []; if (!list.length || !P.L.isConnected) return;
      rnPick.hidden = false; rnPick.textContent = `북마크 명단 불러오기 (${list.length})`;
      rnPick.onclick = () => {
        const M = layer([el('div', { className: 'pm-h' }, [el('h3', { text: '다른 모집일에 저장된 북마크 명단' }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => M.close() })]),
          el('div', { className: 'ca-body' }, [el('div', { className: 'ca-hint', text: `고른 명단을 이 회차(모집 ${md(cycle)})로 불러옵니다. [저장]하면 그 명단이 이 회차로 옮겨집니다.` }),
            el('div', { className: 'ca-pick' }, list.map((r) => el('button', { type: 'button', onclick: async () => {
              const { data: ro } = await sb.from('roster').select('*').eq('round_id', r.id).order('created_at');
              loadRound(r, ro, r.cycle_on); M.close(); rnPick.hidden = true;
              toast(`모집 ${md(r.cycle_on)} 회차 북마크 명단 ${S.rows.length}명 불러옴 — 저장하면 이 회차로 옮겨집니다`);
            } }, [el('b', { text: `모집 ${mdw(r.cycle_on)}` }), el('span', { text: `${r.round_no ? r.round_no + '회차 · ' : ''}리뷰노트 캠페인 ${r.rn_campaign_id}` })])))])]);
      };
    }
    panels.list = el('div', { className: 'ca-panel' }, [
      el('div', { className: 'ca-row' }, [lab('회차 명단', F.no), lab('모집 팀', F.teams), lab('리뷰 기간(주)', F.weeks), el('div', { className: 'ca-f grow' }, [el('span', { className: 'lbl', text: '명단 넣기' }), el('div', { className: 'ca-rn' }, [pasteIn, txtBtn, rnPick])])]),
      prog, status, listEmpty, tableWrap, txtRow, xList,
    ]);
    const saveBtn = el('button', { className: 'btn brand', type: 'button', text: '저장하고 점주 안내 ›', onclick: async () => {
      if (!S.rows.length) { toast('명단이 비어 있습니다'); return; }
      saveBtn.disabled = true; try { await saveRoster(); toast(`${co.name} ${S.roundNo ? S.roundNo + '회차 ' : ''}명단 저장`); go('owner'); } catch (e) { toast('저장 실패: ' + e.message); } saveBtn.disabled = false;
    } });
    foots.list = [cnt, rnHow, el('span', { className: 'sp' }), el('button', { className: 'btn', type: 'button', text: 'TXT 복사', onclick: () => S.rows.length ? copy(rosterTxt(), '명단') : toast('명단이 비어 있습니다') }), saveBtn];

    // ② 점주 안내 (멘트 + 함께 보낼 일정표·캘린더를 한 화면에)
    const ownerT = el('textarea', { className: 'fi ca-msg' });
    ownerT.oninput = () => { S.ownerEdited = true; };
    const ownerHint = el('div', { className: 'ca-hint', text: '명단 탭에서 명단을 넣으면 블로거 명단이 이 멘트에 자동으로 들어갑니다.' });
    const phone = co.phone || co.store_phone;
    const thumb = imgEl('ca-thumb'); thumb.title = '누르면 복사'; thumb.onclick = copyImg;
    panels.owner = el('div', { className: 'ca-panel ca-two' }, [
      el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '점주님께 보낼 멘트' }), el('button', { className: 'btn sm ghost', type: 'button', text: '전체 회차 명단 보기', title: '이 업체 모든 회차 명단 · 이름 검색', onclick: () => rosterAll(co, { cycle }) })]), ownerHint, ownerT]),
      el('div', { className: 'ca-col' }, [
        el('div', { className: 'ca-sec' }, [el('b', { text: '함께 보낼 것' })]),
        el('div', { className: 'ca-send' }, [thumb, el('div', {}, [el('b', { text: '일정표 이미지' }), el('small', { text: '복사 → 카톡에 붙여넣기' }), el('button', { className: 'btn sm primary', type: 'button', text: '이미지 복사', onclick: copyImg })])]),
        el('div', { className: 'ca-send' }, [el('div', { className: 'ca-ico', text: '📅' }), el('div', {}, [el('b', { text: '구글 캘린더' }), el('small', { text: `${mdw(p.reviewFrom)} ~ ${mdw(p.deadline)} 한 번에 추가` }), el('button', { className: 'btn sm', type: 'button', text: '링크 복사', onclick: () => copy(gcalUrl(), '캘린더 링크') })])]),
        el('div', { className: 'ca-send' }, [el('div', { className: 'ca-ico', text: '📞' }), el('div', {}, [el('b', { text: '점주 연락처' }), el('small', { text: phone || '등록된 연락처 없음' }), phone ? el('a', { className: 'btn sm', href: `sms:${phone.replace(/[^\d]/g, '')}`, text: '문자 앱 열기' }) : null].filter(Boolean))]),
      ]),
    ]);
    foots.owner = [el('span', { className: 'ca-hint', text: '멘트는 직접 고쳐도 됩니다' }), el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: '멘트 복사', onclick: () => copy(ownerT.value, '멘트') })];

    // ③ 일정표 · 캘린더
    const big = imgEl('ca-big');
    panels.image = el('div', { className: 'ca-panel ca-imgp' }, [
      el('div', { className: 'ca-imgbox' }, big),
      el('div', { className: 'ca-col' }, [
        el('div', { className: 'ca-send ca-v' }, [el('b', { text: '일정표 이미지' }), el('small', { text: '[이미지 복사] 후 카톡 대화창에 붙여넣기. 안 되면 이미지를 우클릭(폰은 길게 눌러) 복사하세요.' }), el('button', { className: 'btn primary', type: 'button', text: '이미지 복사', onclick: copyImg })]),
        el('div', { className: 'ca-send ca-v' }, [el('b', { text: '구글 캘린더 (한 링크)' }), el('small', { text: `체험+리뷰 ${mdw(p.reviewFrom)} ~ ${mdw(p.reviewTo)} · 마감 ${mdw(p.deadline)} — 기간과 마감일이 한 일정으로 들어갑니다` }),
          el('div', { className: 'acts' }, [el('button', { className: 'btn', type: 'button', text: '링크 복사', onclick: () => copy(gcalUrl(), '캘린더 링크') }), el('a', { className: 'btn ghost', href: '#', target: '_blank', rel: 'noopener', text: '미리 열어보기', onclick: (e) => { e.currentTarget.href = gcalUrl(); } })])]),
      ]),
    ]);
    foots.image = [el('span', { className: 'sp' }), el('button', { className: 'btn', type: 'button', text: '캘린더 링크 복사', onclick: () => copy(gcalUrl(), '캘린더 링크') }), el('button', { className: 'btn primary', type: 'button', text: '이미지 복사', onclick: copyImg })];

    // ④ 블로거 가이드
    const bg = el('textarea', { className: 'fi ca-g', value: S.brandGuide, placeholder: `${brandOf(co)} 공통 가이드 (같은 브랜드 모든 지점에 적용)` });
    const sg = el('textarea', { className: 'fi ca-g sm', value: S.storeGuide, placeholder: '이 지점만의 특이사항 (예: 주차 가능, 월요일 휴무)' });
    const sName = el('select', { className: 'fi ca-sname', title: '저장해 둔 특이사항 고르기' });
    const paintNames = () => sName.replaceChildren(...[...notes.keys()].map((t) => el('option', { value: t, text: t, selected: t === S.storeTitle })), el('option', { value: '__new', text: '+ 새 버전' }));
    paintNames();
    sName.onchange = () => {
      if (sName.value === '__new') { const t = (prompt('새 버전 이름 (예: 주말 예약 불가, 크리스마스)') || '').trim(); if (!t) { paintNames(); return; } S.storeTitle = t; notes.set(t, null); S.storeGuide = ''; paintNames(); }
      else {
        S.storeTitle = sName.value; const g = notes.get(S.storeTitle); S.storeGuide = g?.body || '';
        // 버전 = 체험 금액·키워드·지점 특이사항·브랜드 공통 한 묶음 (2026-11-24~ 저장분부터 금액·키워드·공통 포함)
        const f = g?.fields || {};
        ['price', 'must', 'opt'].forEach((k) => { if (f[k] != null) { info[k] = f[k]; infoF[k].value = f[k]; infoDirty = true; } });
        if (f.brand != null) { S.brandGuide = f.brand; bg.value = f.brand; }
        saveInfo();
      }
      sg.value = S.storeGuide; guideOut.value = guideTxt(); meta.store = { at: notes.get(S.storeTitle)?.created_at, by: notes.get(S.storeTitle)?.created_by }; paintMeta();
    };
    const iF = (k, ph) => { const i = el('input', { className: 'fi', value: info[k] || '', placeholder: ph }); i.oninput = () => { info[k] = i.value; guideOut.value = guideTxt(); infoDirty = true; }; return i; };
    let infoDirty = false;
    const infoF = { price: iF('price', '예: 2인 세트 39,000원'), must: iF('must', '예: 가좌역 맛집, 복호두'), opt: iF('opt', '예: 마포 디저트, 호두과자') };
    // 업체 주소 · 예약 번호: 입력하면 가이드 메시지에 바로 반영, 칸을 벗어나면 업체 정보(companies.address · store_phone)에 저장
    const gF = (k, col, ph, type) => { const i = el('input', { className: 'fi', type: type || 'text', value: G[k], placeholder: ph }); i.oninput = () => { G[k] = i.value; guideOut.value = guideTxt(); };
      i.onchange = async () => { const v = i.value.trim(); const { error } = await sb.from('companies').update({ [col]: v || null }).eq('id', co.id); if (error) { toast('업체 정보 저장 실패: ' + error.message); return; } ex[col] = v; if (col === 'store_phone') co.store_phone = v; toast(col === 'address' ? '업체 주소 저장' : '예약 번호 저장'); };
      return i; };
    const addrF = gF('addr', 'address', '예: 서울 마포구 ○○로 12, 1층'), telF = gF('tel', 'store_phone', '예: 02-123-4567', 'tel');
    const saveInfo = async () => { if (!infoDirty) return; const { error } = await sb.from('companies').update({ camp_info: info }).eq('id', co.id); if (error) { toast('업체 정보 저장 실패: ' + error.message); return; } infoDirty = false; toast('체험 금액 · 키워드 저장'); };
    Object.values(infoF).forEach((i) => i.addEventListener('change', saveInfo));
    const guideOut = el('textarea', { className: 'fi ca-msg', readOnly: true });
    bg.oninput = () => { S.brandGuide = bg.value; guideOut.value = guideTxt(); }; sg.oninput = () => { S.storeGuide = sg.value; guideOut.value = guideTxt(); };
    // 수정일 + 이전 버전 (브랜드 공통: guide_history 트리거 보관 · 지점: guidelines 저장 이력)
    const when = (t, by) => t ? `수정 ${kstShort(t)}${by && admins[by] ? ' · ' + admins[by] : ''}` : '아직 저장 안 됨';
    const meta = { brand: { at: gb.data?.updated_at, by: gb.data?.updated_by }, store: { at: gl.data?.[0]?.created_at, by: gl.data?.[0]?.created_by } };
    const metaB = el('small', { className: 'ca-when' }), metaS = el('small', { className: 'ca-when' });
    const paintMeta = () => { metaB.textContent = when(meta.brand.at, meta.brand.by); metaS.textContent = when(meta.store.at, meta.store.by).replace('수정 ', ''); metaS.title = when(meta.store.at, meta.store.by); };
    paintMeta();
    // 버전 하나 보여주기 (금액·키워드·공통 포함) — 지운 뒤 남은 버전으로 옮길 때
    const showVer = (t) => {
      const g = notes.get(t) || null, f = g?.fields || {}; S.storeTitle = t; S.storeGuide = g?.body || '';
      ['price', 'must', 'opt'].forEach((k) => { if (f[k] != null) { info[k] = f[k]; infoF[k].value = f[k]; infoDirty = true; } });
      if (f.brand != null) { S.brandGuide = f.brand; bg.value = f.brand; }
      saveInfo(); sg.value = S.storeGuide; paintNames(); guideOut.value = guideTxt(); meta.store = { at: g?.created_at, by: g?.created_by }; paintMeta();
    };
    // [이전 버전] 창: 하나씩 불러오기·삭제 (2026-12-31~, 바깥 [삭제]는 없앰). 지점 특이사항은 맨 위에 '지금 버전'도 나와서 여기서 지움 → 바로 전 내용이 지금 버전이 됨
    const history = async (kind) => {
      const brand = kind === 'brand', target = brand ? bg : sg, title = S.storeTitle;
      let rows = brand
        ? ((await sb.from('guide_history').select('id,body,saved_at,saved_by,archived_at').eq('brand', brandOf(co)).order('archived_at', { ascending: false }).limit(30)).data || []).map((h) => ({ id: h.id, body: h.body, at: h.saved_at || h.archived_at, by: h.saved_by }))
        : ((await sb.from('guidelines').select('id,body,fields,created_at,created_by').eq('company_id', co.id).eq('kind', '체험단').order('created_at', { ascending: false }).limit(200)).data || []).filter((h) => (h.fields?.title || '기본') === title).map((h) => ({ id: h.id, body: h.body, at: h.created_at, by: h.created_by, g: h }));
      const del = async (h, btn) => {
        const now = !brand && h === rows[0];
        if (!confirm(`${when(h.at, h.by).replace('수정 ', '')} ${now ? `'${title}' 지금 버전` : '이전 버전'}을 삭제할까요?\n${now ? (rows.length > 1 ? '바로 전에 저장한 내용이 지금 버전이 됩니다. ' : `저장된 내용이 이것뿐이라 '${title}' 버전이 목록에서 사라집니다. `) : ''}되돌릴 수 없습니다.`)) return;
        btn.disabled = true; const { data, error } = await sb.from(brand ? 'guide_history' : 'guidelines').delete().eq('id', h.id).select('id');
        if (error || !(data || []).length) { btn.disabled = false; toast(error ? '삭제 실패: ' + error.message : '삭제되지 않았습니다 (삭제 권한이 없거나 이미 지워진 버전)'); return; } // 권한이 없으면 오류 없이 0줄
        rows = rows.filter((r) => r !== h);
        if (now) {
          if (rows.length) { notes.set(title, rows[0].g); showVer(title); }
          else { notes.delete(title); showVer([...notes.entries()].filter(([, g]) => g).sort((a, b) => String(b[1].created_at).localeCompare(String(a[1].created_at)))[0]?.[0] || [...notes.keys()][0] || '기본'); H.close(); }
        }
        paint(); toast('버전 삭제됨');
      };
      const body = el('div', { className: 'ca-body' });
      const paint = () => body.replaceChildren(...(rows.length ? rows.map((h, i) => el('div', { className: 'ca-old' }, [el('div', { className: 'ca-sec' }, [el('b', { text: when(h.at, h.by).replace('수정 ', '') + (!brand && !i ? ' · 지금 버전' : '') }),
        !brand && !i ? null : el('button', { className: 'btn sm', type: 'button', text: '이 버전 불러오기', onclick: () => { target.value = h.body || ''; target.dispatchEvent(new Event('input')); H.close(); toast('불러옴 — [저장]을 눌러야 적용됩니다'); } }),
        el('button', { className: 'btn sm ghost danger', type: 'button', text: '삭제', onclick: (e) => del(h, e.currentTarget) })].filter(Boolean)), el('pre', { text: h.body || '(빈 내용)' })]))
        : [empty('ok', '보관된 이전 버전이 없어요', '저장할 때마다 바로 전 내용이 여기에 쌓입니다.')]));
      const H = layer([el('div', { className: 'pm-h' }, [el('h3', { text: `${brand ? brandOf(co) + ' 공통' : '지점 특이사항 · ' + title} · 이전 버전` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => H.close() })]), body]);
      paint(); H.L.firstChild.classList.add('ca-hpm');
    };
    const histBtn = (kind) => el('button', { className: 'btn sm ghost', type: 'button', text: '이전 버전', onclick: () => history(kind) });
    // 저장할 때 이름을 직접 정함 (같은 이름이면 그 특이사항의 새 버전, 이전 내용은 보관)
    const saveS = el('button', { className: 'btn sm primary', type: 'button', text: '버전 저장', title: '체험 금액·키워드·지점 특이사항·브랜드 공통을 한 버전으로 저장', onclick: async () => {
      const t = (prompt('버전 이름 (예: 기본, 주말 예약 불가, 크리스마스) — 같은 이름이면 새로 덮어쓰고 이전 내용은 보관', S.storeTitle) || '').trim();
      if (!t) return;
      const { data, error } = await sb.from('guidelines').insert({ company_id: co.id, kind: '체험단', body: S.storeGuide, fields: { title: t, price: info.price || '', must: info.must || '', opt: info.opt || '', brand: S.brandGuide || '' }, created_by: me }).select('body,fields,created_at,created_by').single();
      if (error) { toast('저장 실패: ' + error.message); return; }
      infoDirty = true; await saveInfo(); // 지금 업체 정보로도
      const at = new Date().toISOString();
      await sb.from('crm_settings').upsert({ key: 'guide_brand:' + brandOf(co), value: S.brandGuide, updated_at: at, updated_by: me }); // 브랜드 공통 현재본(같은 브랜드 다른 지점 기본값)
      S.storeTitle = t; notes.set(t, data); paintNames();
      meta.store = { at: data?.created_at || at, by: me }; meta.brand = { at, by: me }; paintMeta(); toast(`버전 '${t}' 저장 (금액·키워드·특이사항·공통)`);
    } });
    panels.guide = el('div', { className: 'ca-panel ca-two' }, [
      el('div', { className: 'ca-col' }, [
        el('div', { className: 'ca-sec ca-ver' }, [el('b', { text: '버전' }), sName, metaS, histBtn('store'), saveS]),
        el('div', { className: 'ca-sec' }, [el('b', { text: '업체 정보' }), el('small', { className: 'ca-when', text: '주소·예약 번호는 고치면 업체 정보에도 저장' })]),
        el('div', { className: 'ca-info' }, [el('label', { className: 'wide' }, [el('span', { className: 'lbl', text: '업체 주소' }), addrF]), el('label', {}, [el('span', { className: 'lbl', text: '예약 번호' }), telF]), el('label', {}, [el('span', { className: 'lbl', text: '체험 금액' }), infoF.price]), el('label', {}, [el('span', { className: 'lbl', text: '필수 키워드' }), infoF.must]), el('label', {}, [el('span', { className: 'lbl', text: '선택 키워드' }), infoF.opt])]),
        el('div', { className: 'ca-sec' }, [el('b', { text: '지점 특이사항' })]), sg,
        el('div', { className: 'ca-sec' }, [el('b', { text: `${brandOf(co)} 공통` }), metaB, histBtn('brand')]), bg]),
      el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '블로거에게 보낼 가이드' }), el('small', { className: 'ca-when', text: '업체 정보 + 지점 특이사항 + 공통 자동 조합' })]), guideOut]),
    ]);
    const copyAll = () => { const l = live().filter((r) => r.phone); if (!l.length) { toast('명단에 번호가 없습니다 (명단 탭에서 저장)'); return; } copy(phonesOf(l), `체험단 ${l.length}명 번호`); };
    foots.guide = [el('span', { className: 'sp' }), el('button', { className: 'btn', type: 'button', text: '체험단 번호 복사', onclick: copyAll }), el('button', { className: 'btn primary', type: 'button', text: '가이드 복사', onclick: () => copy(guideOut.value, '가이드') })];

    // ⑤ 명단 체크리스트: 완료 체크 · 글 링크 · 점주 완료 보고 · 번호 복사 (바로 저장, ⑥ 재촉 문자와 연동)
    const ckBody = el('tbody'), ckSum = el('b', { className: 'ca-cnt' });
    const reportT = el('textarea', { className: 'fi ca-g' });
    const reportTxt = () => {
      // 블로거마다: 닉네임(이름) / 전화번호 / 리뷰 링크 — 맨 아래 '감사합니다:)'
      const ok = live().filter(complete);
      return [`안녕하세요 사장님, 무이(MUYI)입니다😊`, `${co.name} ${mno()}체험단 리뷰 현황 공유드립니다.`, '',
        ...ok.flatMap((r) => [`${r.nickname || r.name}${r.nickname && r.name ? `(${r.name})` : ''}`, r.phone || '', r.post || r.blog || '', '']),
        '감사합니다:)'].join('\n');
    };
    // 노출 현황: 고정 문구 (키워드는 직접 입력)
    const rankT = el('textarea', { className: 'fi ca-g' });
    const rankTxt = () => '현재 노출 현황입니다!\n\n[] 1위,\n[] 1위입니다.';
    rankT.value = rankTxt();
    const putRow = async (r, patch) => {
      if (!r.id) { toast('명단을 먼저 저장하세요 (명단 탭)'); return false; }
      const { error } = await sb.from('roster').update(patch).eq('id', r.id);
      if (error) { toast('저장 실패: ' + error.message); return false; } return true;
    };
    const paintCheck = () => {
      const l = live(), n = l.filter(complete).length, ns = l.filter(noShow).length;
      const cn = S.rows.length - l.length; ckSum.textContent = S.rows.length ? `완료 ${n} / ${l.length}명${l.length - n - ns ? ` · 미완료 ${l.length - n - ns}명` : ns ? '' : ' · 전원 완료 🎉'}${ns ? ` · 미체험 ${ns}명` : ''}${cn ? ` · 취소 ${cn}명` : ''}` : '명단 없음';
      ckBody.replaceChildren(...S.rows.map((r, i) => {
        const cb = el('input', { type: 'checkbox', checked: complete(r), disabled: r.off || !r.id, title: '완료 체크' });
        cb.onchange = async () => {
          if (cb.checked) { if (await putRow(r, { done: true })) r.done = true; }
          else { if (r.post && !confirm(`${r.nickname || r.name} 글 링크도 지우고 미완료로 바꿀까요?`)) { cb.checked = true; return; } if (await putRow(r, { done: false, post_url: null })) { r.done = false; r.post = ''; } }
          paintCheck(); paintRem();
        };
        const lk = el('input', { className: 'fi', value: r.post || '', placeholder: '글 링크 붙여넣기 (넣으면 완료)', disabled: r.off || !r.id });
        lk.onchange = async () => { const v = lk.value.trim(); if (await putRow(r, { post_url: v || null, done: v ? true : r.done })) { r.post = v; if (v) r.done = true; } paintCheck(); paintRem(); };
        // 확인 체크 (2026-12-01~): 글을 열어 보고 직접 체크 — 단순 확인용(완료·재촉과 무관), roster.checked 바로 저장 · 북마크 합치기에서도 유지
        const ok = el('input', { type: 'checkbox', checked: !!r.chk, disabled: !r.id, title: '확인 체크 (단순 확인용)' });
        ok.onchange = async () => { if (await putRow(r, { checked: ok.checked })) r.chk = ok.checked; else ok.checked = !!r.chk; };
        const st = r.off ? ['취소', 'off'] : complete(r) ? ['완료', 'ok'] : noShow(r) ? ['미체험', 'skip'] : ['미완료', 'no'];
        const badge = el('span', { className: 'ca-st ' + st[1], text: st[0] });
        if (st[1] === 'no' || st[1] === 'skip') { badge.title = st[1] === 'no' ? '두 번 클릭 = 미체험 (기간 안에 체험 못 함 · 재촉 문자에서 빠짐)' : '두 번 클릭 = 미완료로 되돌리기'; badge.ondblclick = async () => { if (await setNoShow(r, st[1] === 'no')) { paintCheck(); paintRem(); } }; }
        return el('tr', { className: r.off ? 'off' : '' }, [el('td', {}, cb), el('td', { className: 'num', text: i + 1 }), el('td', {}, badge), el('td', {}, [r.nickname || '', dupB(r)].filter(Boolean)), el('td', { text: r.name }), el('td', { className: 'cphone', text: r.phone }),
          el('td', { className: 'note' }, lk), el('td', {}, r.post ? el('a', { href: r.post, target: '_blank', rel: 'noopener', text: '글 보기' }) : r.blog ? el('a', { href: r.blog, target: '_blank', rel: 'noopener', text: '블로그' }) : ''), el('td', { className: 'ca-ok' }, ok)]);
      }));
      reportT.value = reportTxt(); paintKw(); // 노출 현황은 직접 입력하므로 다시 그릴 때 덮지 않음
      ckEmpty.hidden = !!S.rows.length; ckWrap.hidden = !S.rows.length; ckHint.hidden = !S.rows.length || S.saved;
    };
    const ckEmpty = empty('idea', '명단이 없어요', '명단 탭에서 리뷰노트 명단을 저장하면 블로거별로 완료를 체크할 수 있어요.');
    const ckHint = el('div', { className: 'ca-hint', text: '명단을 저장해야 체크·링크가 저장됩니다 (명단 탭 → 저장)' });
    const ckWrap = el('div', { className: 'ca-scroll' }, el('table', { className: 'ca-tbl' }, [el('thead', {}, el('tr', {}, ['완료', '#', '상태', '닉네임', '이름', '연락처', '글 링크', '', '확인'].map((h) => el('th', { text: h })))), ckBody]));
    const copyRest = () => { const l = notPosted(); if (!l.length) { toast(S.rows.length ? '미완료 블로거가 없습니다 (전원 완료)' : '명단이 없습니다'); return; } copy(phonesOf(l), `미완료 ${l.length}명 번호`); };
    // 키워드 (마감 노출 현황 확인용) — 블로거 가이드의 필수·선택 키워드
    const kwBar = el('div', { className: 'ca-kw' });
    const paintKw = () => { const must = (info.must || '').trim(), opt = (info.opt || '').trim(); kwBar.replaceChildren(...(must || opt ? [must ? el('span', {}, [el('b', { text: '필수' }), must]) : null, opt ? el('span', {}, [el('b', { text: '선택' }), opt]) : null, el('button', { className: 'btn sm ghost', type: 'button', text: '키워드 복사', onclick: () => copy([must && '필수 키워드 : ' + must, opt && '선택 키워드 : ' + opt].filter(Boolean).join('\n'), '키워드') })].filter(Boolean) : [el('span', { className: 'ca-hint', text: '키워드 없음 — ④ 블로거 가이드에서 입력' })])); };
    panels.check = el('div', { className: 'ca-panel ca-ck' }, [kwBar,
      el('div', { className: 'ca-sec' }, [ckSum, el('button', { className: 'btn sm', type: 'button', text: '전체 번호 복사', onclick: copyAll }), el('button', { className: 'btn sm', type: 'button', text: '미완료 번호 복사', onclick: copyRest })]),
      ckHint, ckEmpty, ckWrap,
      el('div', { className: 'ca-rep' }, [
        el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '점주님께 보낼 완료 보고' }), el('button', { className: 'btn sm ghost', type: 'button', text: '다시 만들기', onclick: () => { reportT.value = reportTxt(); } }), el('button', { className: 'btn sm', type: 'button', text: '복사', onclick: () => copy(reportT.value, '완료 보고') })]), reportT]),
        el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '노출 현황' }), el('button', { className: 'btn sm ghost', type: 'button', text: '다시 만들기', onclick: () => { rankT.value = rankTxt(); } }), el('button', { className: 'btn sm', type: 'button', text: '복사', onclick: () => copy(rankT.value, '노출 현황') })]), rankT]),
      ]),
    ]);
    foots.check = [el('span', { className: 'ca-hint', text: '체크·링크는 바로 저장 · 미완료 = ⑥ 재촉 문자 대상 · 미완료 두 번 클릭 = 미체험' }), el('span', { className: 'sp' }), el('button', { className: 'btn', type: 'button', text: '미완료 번호 복사', onclick: copyRest }), el('button', { className: 'btn primary', type: 'button', text: '완료 보고 복사', onclick: () => copy(reportT.value, '완료 보고') })];

    // ⑥ 재촉 문자: 기간 · 업체(직접 입력 + 자동 완성) → 문구 복사 (발송은 알리고 연동 후). 번호 = ⑤ 체크리스트 미완료
    const REM = [[7, '일주일 전'], [6, '6일 전'], [5, '5일 전'], [4, '4일 전'], [3, '3일 전'], [2, '2일 전'], [1, '내일 (1일 전)'], [0, '당일']];
    const left = Math.round((parse(p.deadline) - parse(today)) / 864e5);
    const rPer = el('select', { className: 'fi' }, REM.map(([n, t]) => el('option', { value: n, text: t, selected: n === (left >= 7 ? 7 : Math.max(0, left)) })));
    const rCo = el('input', { className: 'fi', value: co.name, placeholder: '업체명 입력 (자동 완성)', autocomplete: 'off' });
    const rList = el('datalist', { id: 'ca-co-' + Math.random().toString(36).slice(2, 8) }); rCo.setAttribute('list', rList.id);
    sb.from('companies').select('name,run_status').eq('stage', '결제').limit(3000).then(({ data }) => {
      rList.replaceChildren(...[...new Set([co.name, ...(data || []).sort((a, b) => (a.run_status !== '진행 중') - (b.run_status !== '진행 중') || a.name.localeCompare(b.name)).map((c) => c.name)])].map((v) => el('option', { value: v })));
    });
    const remindTxt = () => {
      const n = +rPer.value, nm = rCo.value.trim() || co.name;
      const head = n === 0 ? `오늘은 선정되신 [${nm}]체험단의 마감일입니다.` : n === 1 ? `내일은 선정되신 [${nm}]체험단의 마감일입니다.` : `오늘은 선정되신 [${nm}]체험단의 마감일 ${n === 7 ? '일주일' : n + '일'} 전입니다.`;
      return `안녕하세요 블로거님! ${head}\n\n기간 내에 체험 및 포스팅 완료해주시고, 이쪽으로 링크까지 한 번 더 보내주시면 감사하겠습니다 :)`;
    };
    const rOut = el('textarea', { className: 'fi ca-msg' });
    const rWho = el('div', { className: 'ca-hint' });
    const notPosted = () => live().filter((r) => !complete(r) && !noShow(r) && r.phone);
    const other = () => (rCo.value.trim() || co.name) !== co.name;
    const paintRem = () => { rOut.value = remindTxt(); const n = notPosted().length; rWho.textContent = other() ? '다른 업체를 적으면 문구만 바뀝니다 (번호는 그 업체 상세에서)' : S.rows.length ? `${co.name} 미완료 블로거 ${n}명 (⑤ 명단 체크리스트 기준) · 마감 ${mdw(p.deadline)}${left >= 0 ? ` (D-${left})` : ' (지남)'}` : '명단이 없어 보낼 번호가 없습니다 (명단 탭에서 저장)'; if (panels.check) paintCheck(); };
    rPer.onchange = paintRem; rCo.oninput = paintRem;
    panels.remind = el('div', { className: 'ca-panel ca-two' }, [
      el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '재촉 문자 만들기' })]),
        el('label', {}, [el('span', { className: 'lbl', text: '기간 (마감일 기준)' }), rPer]),
        el('label', {}, [el('span', { className: 'lbl', text: '업체명' }), rCo, rList]), rWho,
        el('button', { className: 'btn', type: 'button', text: '글 안 올린 블로거 번호 복사', onclick: () => { if (other()) { toast('번호는 이 업체 명단만 복사됩니다 — 업체명을 되돌리거나 그 업체 상세에서 복사하세요'); return; } copyRest(); } })]),
      el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '보낼 문구' }), el('small', { className: 'ca-when', text: '직접 고쳐도 됩니다' })]), rOut]),
    ]);
    foots.remind = [el('span', { className: 'ca-hint', text: '문자 발송은 알리고 연동 후 추가됩니다' }), el('span', { className: 'sp' }), el('button', { className: 'btn primary', type: 'button', text: '문구 복사', onclick: () => copy(rOut.value, '재촉 문자') })];
    paintRem();

    const paintSteps = () => stepsEl.replaceChildren(...TABS.map(([k, t], i) => el('button', { type: 'button', role: 'tab', className: (S.tab === k ? 'on' : '') + (k === 'list' && S.saved ? ' ok' : ''), onclick: () => go(k) }, [el('span', { className: 'no', text: k === 'list' && S.saved ? '✓' : String(i + 1) }), t])));
    function go(k) {
      S.tab = k; paintSteps();
      Object.entries(panels).forEach(([n, x]) => { x.hidden = n !== k; });
      foot.replaceChildren(...foots[k]);
      body.scrollTop = 0;
      if (k === 'image' || k === 'owner') refreshImg();
      if (k === 'remind' || k === 'check') paintRem();
    }
    body.append(...Object.values(panels));
    const P = layer([head, stepsEl, body, foot]);
    paintRows(); go(rn ? 'list' : S.tab);
    memoSide(P.L, co);
    brandDups(co, round?.id).then((m) => { S.dup = m; if (!P.L.isConnected || !m.size) return; paintRows(); try { paintCheck(); } catch {} }).catch(() => {});
    if (!S.saved) rnNear();
    if (rn) rnSave(rn);

    function draw(cv) {
      const x = cv.getContext('2d'), W = cv.width, H = cv.height;
      const F = (w, sz) => `${w} ${sz}px "Pretendard","Noto Sans KR",system-ui,sans-serif`;
      const BLUE = '#1E10C7', INK = '#14141B', SUB = '#6B6B76', LINE = '#E7E7EE';
      const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
      // 일정표 색 (2026-11-25~): 모집 → 발표 → 체험+리뷰 → 마감 으로 점점 진해지는 파랑 한 톤 (fill = 칸 바탕, ink = 글자·점)
      const PAL = { 모집: { fill: '#E3EAF4', ink: '#7C95BC' }, 발표: { fill: '#C2D4EC', ink: '#4F74A8' }, 체험: { fill: '#9DBBE2', ink: '#2F5A92' }, 마감: { fill: '#2B5287', ink: '#2B5287' } };
      const HEART = '#E11D48';
      x.fillStyle = '#EEF2F8'; x.fillRect(0, 0, W, H); // 바탕 = 연한 회청색 (참고 이미지 톤)
      // 머리: 로고 + 업체명
      if (logoImg) { const lh = 66, lw = logoImg.width * (lh / logoImg.height); x.drawImage(logoImg, 64, 56, lw, lh); }
      else { x.fillStyle = BLUE; x.font = F(900, 48); x.fillText('muy!', 64, 108); }
      const badge = `체험단 ${mno()}일정`; x.font = F(800, 22); const bw = x.measureText(badge).width + 40;
      rr(x, W - 64 - bw, 66, bw, 46, 23, PAL.마감.fill); x.fillStyle = '#fff'; x.fillText(badge, W - 64 - bw + 20, 97);
      x.fillStyle = INK; fit(x, co.name, 64, 200, W - 128, 60, F, 900);
      x.fillStyle = SUB; x.font = F(600, 22); x.fillText(`선정 블로거 ${live().length || S.teams}명 · 리뷰 기간 ${S.weeks}주`, 64, 240);
      // 단계 타임라인 (4칸)
      const steps = [['모집', `${md(p.recruitFrom)} ~ ${md(p.recruitTo)}`, PAL.모집], ['발표', mdw(p.announce), PAL.발표], ['체험 + 리뷰', `${md(p.reviewFrom)} ~ ${md(p.reviewTo)}`, PAL.체험], ['리뷰 마감', mdw(p.deadline), PAL.마감]];
      const cw = (W - 128 - 30) / 4, ty = 282;
      steps.forEach(([t, v, c], i) => {
        const cx = 64 + i * (cw + 10);
        const last = i === 3; // 마감 칸은 진한 남색 바탕 + 흰 글자
        rr(x, cx, ty, cw, 124, 20, last ? c.fill : tint(c.fill, 0.75));
        x.beginPath(); x.arc(cx + 30, ty + 36, 9, 0, Math.PI * 2); x.fillStyle = last ? '#fff' : c.ink; x.fill();
        x.fillStyle = last ? '#fff' : c.ink; x.font = F(800, 21); x.fillText(t, cx + 48, ty + 44);
        if (last) { const tw = x.measureText(t).width; x.fillStyle = HEART; x.fillText(' ♥', cx + 48 + tw, ty + 44); }
        x.fillStyle = last ? '#fff' : INK; fit(x, v, cx + 22, ty + 92, cw - 36, 27, F, 800);
        if (i < 3) { x.fillStyle = c.ink; x.font = F(800, 22); x.fillText('›', cx + cw - 2, ty + 70); }
      });
      // 달력
      const months = []; let m = p.recruitFrom.slice(0, 7); const last = p.deadline.slice(0, 7);
      while (m <= last && months.length < 2) { months.push(m); const d = parse(m + '-01'); d.setMonth(d.getMonth() + 1); m = iso(d).slice(0, 7); }
      const top = 430, foot = 48, gap = 22, mh = (H - top - foot - gap * (months.length - 1)) / months.length;
      months.forEach((mm, i) => month(mm, 64, top + i * (mh + gap), W - 128, mh));
      function month(mm, X, Y, w, h) {
        const [yy, mo] = mm.split('-').map(Number); const lead = new Date(yy, mo - 1, 1).getDay(); const dim = new Date(yy, mo, 0).getDate();
        rr(x, X, Y, w, h, 24, '#fff');
        x.fillStyle = INK; x.font = F(900, 32); x.fillText(`${mo}월`, X + 28, Y + 52);
        const mw = x.measureText(`${mo}월`).width; x.fillStyle = SUB; x.font = F(600, 18); x.fillText(String(yy), X + 36 + mw, Y + 52);
        // 범례
        let lx = X + w - 28; [['마감', PAL.마감.fill], ['체험+리뷰', PAL.체험.fill], ['발표', PAL.발표.fill], ['모집', PAL.모집.fill]].forEach(([t, c]) => { x.font = F(700, 19); const tw = x.measureText(t).width; lx -= tw; x.fillStyle = SUB; x.fillText(t, lx, Y + 51); lx -= 26; rr(x, lx, Y + 35, 18, 18, 5, c); lx -= 20; });
        const gx = X + 18, gy = Y + 92, cwid = (w - 36) / 7, rows = Math.ceil((lead + dim) / 7), ch = (h - 110) / Math.max(rows, 5);
        x.font = F(800, 21); ['일', '월', '화', '수', '목', '금', '토'].forEach((d, k) => { x.fillStyle = k === 0 ? '#E11D48' : k === 6 ? PAL.체험.ink : SUB; const tw = x.measureText(d).width; x.fillText(d, gx + k * cwid + (cwid - tw) / 2, gy); });
        for (let d = 1; d <= dim; d++) {
          const idx = lead + d - 1, r = Math.floor(idx / 7), c = idx % 7, s = `${mm}-${pad(d)}`;
          const cx = gx + c * cwid, cy = gy + 14 + r * ch;
          let fill = '#F3F5F9', fg = c === 0 ? '#E11D48' : INK, strong = false, tag = '';
          let tagC = SUB;
          if (s >= p.recruitFrom && s < p.announce) { fill = PAL.모집.fill; tag = s === p.recruitFrom ? '모집 시작' : ''; tagC = PAL.모집.ink; }
          if (s >= p.reviewFrom && s <= p.reviewTo) { fill = PAL.체험.fill; tag = s === p.reviewFrom ? '체험 시작' : ''; tagC = PAL.체험.ink; }
          if (s === p.announce) { fill = PAL.발표.fill; fg = PAL.발표.ink; strong = true; tag = '발표'; tagC = PAL.발표.ink; }
          if (s === p.deadline) { fill = PAL.마감.fill; fg = '#fff'; strong = true; tag = '마감'; tagC = '#fff'; }
          rr(x, cx + 3, cy + 3, cwid - 6, ch - 6, 12, fill);
          x.fillStyle = fg; x.font = F(strong ? 900 : 800, 31); x.fillText(String(d), cx + 14, cy + 38);
          if (tag) { x.font = F(800, 18); const isEnd = s === p.deadline, hw = isEnd ? x.measureText(' ♥').width : 0, tw = x.measureText(tag).width; x.fillStyle = tagC; x.fillText(tag, cx + cwid - tw - hw - 13, cy + ch - 13); if (isEnd) { x.fillStyle = HEART; x.fillText(' ♥', cx + cwid - hw - 13, cy + ch - 13); } }
        }
      }
    }
    function rr(x, X, Y, w, h, r, fill) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); x.fillStyle = fill; x.fill(); }
    function fit(x, t, X, Y, maxW, size, F, w) { let s = size; x.font = F(w, s); while (x.measureText(t).width > maxW && s > 14) { s -= 2; x.font = F(w, s); } x.fillText(t, X, Y); }
  }

  // ── 마감 확인: 명단 블로거의 블로그 RSS에서 업체명이 들어간 글을 찾아 링크 취합 → 마감 인원 반영 ──
  const CHAR = { idea: '/assets/brand/muyi-char-idea.webp', cry: '/assets/brand/muyi-char-cry.webp', ok: '/assets/brand/muyi-char.webp' };
  const empty = (img, title, sub, btn) => el('div', { className: 'ca-empty' }, [el('img', { src: CHAR[img], alt: '' }), el('b', { text: title }), sub ? el('span', { text: sub }) : null, btn || null].filter(Boolean));
  // 회차 명단 읽기 — 발표 창과 같은 규칙 (2026-12-11~): 캘린더 회차(모집일 있음)에 명단이 없으면 같은 번호의 텍스트 명단(모집일 없음 · 추가 아님 · 현재 계약분)을 씀
  //   (큰더미불고기 창원반지점 8회차: 캘린더 회차 0명 + 텍스트 '8회차' 6명 → 발표 창엔 보이는데 마감·2차마감 창엔 안 떴음)
  const txtCtr = (r) => +((String(r.import_key || '').match(/:(\d{2}):\d{3}$/) || [])[1] || 0);
  async function rosterRound(coId, round) {
    if (!round) return null;
    const own = (await sb.from('roster').select('*').eq('round_id', round.id).order('created_at')).data || [];
    if (own.length || round.round_no == null || !round.cycle_on) return { round, rows: own };
    const ts = ((await sb.from('rounds').select('id,round_no,round_label,cycle_on,state,import_key').eq('company_id', coId).is('cycle_on', null).limit(400)).data || []).filter((r) => !r.cycle_on && r.state !== '추가');
    const last = Math.max(1, ...ts.map(txtCtr)), t = ts.find((r) => r.round_no === round.round_no && txtCtr(r) === last);
    const rows = t ? (await sb.from('roster').select('*').eq('round_id', t.id).order('created_at')).data || [] : [];
    return rows.length ? { round: t, rows } : { round, rows: own };
  }
  const rosterOf = async (coId, round) => (await rosterRound(coId, round))?.rows || [];
  async function closeCheck({ co, cycle, cfg, step = '마감', onCount, announce, deadline }) {
    const p = period(cycle, cfg, { announce, deadline: step === '마감' ? deadline : undefined });
    const { data: round } = await sb.from('rounds').select('*').eq('company_id', co.id).eq('cycle_on', cycle).maybeSingle();
    const head = el('div', { className: 'ca-head' }, [
      el('div', { className: 'ca-title' }, [el('h3', { text: `${co.name} · ${step} 확인` }), round ? el('span', { className: 'rd', text: `${round.round_no}회차` }) : null, el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })].filter(Boolean)),
      el('div', { className: 'ca-tl' }, [(() => { const sp = el('span', {}, [el('i'), `체험+리뷰 ${mdw(p.reviewFrom)} ~ ${mdw(p.reviewTo)}`]); sp.style.setProperty('--c', STEP_C.체험); return sp; })(), (() => { const sp = el('span', {}, [el('i'), `리뷰 마감 ${mdw(p.deadline)} ♥`]); sp.style.setProperty('--c', STEP_C.마감); return sp; })()]),
    ]);
    const body = el('div', { className: 'ca-body' });
    const P = layer([head, body]);
    if (!round) { body.replaceChildren(empty('idea', '아직 저장된 명단이 없어요', '발표 도우미에서 리뷰노트 엑셀로 명단을 먼저 저장하면, 여기서 글 링크를 자동으로 모을 수 있어요.', el('button', { className: 'btn primary', type: 'button', text: '발표 도우미 열기', onclick: () => { P.close(); open({ co, cycle, cfg }); } }))); return; }
    const rows = (await rosterOf(co.id, round)).map((r) => ({ ...r }));
    const status = el('div', { className: 'ca-hint' });
    const prog = el('div', { className: 'ca-prog', hidden: true }, el('i', { style: 'width:0' }));
    const tbody = el('tbody');
    const live = () => rows.filter((r) => !r.cancelled);
    const sum = el('b');
    const paint = () => {
      tbody.replaceChildren(...rows.map((r) => {
        const inp = el('input', { className: 'fi', value: r.post_url || '', placeholder: '글 링크 (자동 확인 또는 붙여넣기)' });
        inp.oninput = () => { r.post_url = inp.value.trim() || null; r._dirty = true; paintSum(); };
        const st = r.cancelled ? ['취소', 'off'] : r.post_url ? ['제출', 'ok'] : ['미제출', 'no'];
        return el('tr', { className: r.cancelled ? 'off' : '' }, [el('td', {}, el('span', { className: 'ca-st ' + st[1], text: st[0] })), el('td', { text: r.nickname || '' }), el('td', { text: r.name || '' }), el('td', { text: r.phone || '' }),
          el('td', {}, r.blog_url ? el('a', { href: r.blog_url, target: '_blank', rel: 'noopener', text: blogId(r.blog_url) || '블로그' }) : '—'), el('td', { className: 'note' }, inp), el('td', { className: 'ca-hint', text: r._title || '' })]);
      }));
      paintSum();
    };
    const paintSum = () => { const n = live().filter((r) => r.post_url).length; sum.textContent = `제출 ${n} / ${live().length}명${live().length - n ? ` · 미제출 ${live().length - n}명` : ' · 전원 제출 🎉'}`; };
    const keys = () => { const name = String(co.name || ''), brand = brandOf(co), branch = name.replace(brand, '').trim(); return [...new Set([name, name.replace(/\s+/g, ''), branch.length >= 2 ? (brand + branch) : '', branch.length >= 3 ? branch : ''].filter(Boolean))]; };
    async function check() {
      const todo = live().filter((r) => !r.post_url && blogId(r.blog_url));
      if (!todo.length) { status.textContent = '확인할 블로거가 없습니다 (이미 모두 링크가 있어요).'; return; }
      prog.hidden = false; prog.firstChild.style.width = '20%'; status.textContent = `${todo.length}명 블로그에서 "${keys()[0]}" 글 찾는 중…`;
      const { data, error } = await sb.functions.invoke('camp-assist', { body: { action: 'posts', ids: todo.map((r) => blogId(r.blog_url)), keywords: keys() } });
      prog.firstChild.style.width = '100%'; setTimeout(() => { prog.hidden = true; }, 600);
      if (error) { status.textContent = '자동 확인 실패 — 링크를 직접 붙여넣어 주세요.'; return; }
      const since = parse(addDays(p.reviewFrom, -3)).getTime();
      let found = 0;
      todo.forEach((r) => { const list = (data.posts[blogId(r.blog_url)] || []).filter((x) => !x.date || new Date(x.date).getTime() >= since); if (list[0]) { r.post_url = list[0].url; r._title = list[0].title; r._dirty = true; found++; } });
      status.textContent = `새로 찾은 글 ${found}건. 못 찾은 블로거는 비공개·최근 글 밖일 수 있어요 — 직접 확인 후 붙여넣어 주세요.`;
      paint();
    }
    async function save() {
      const dirty = rows.filter((r) => r._dirty);
      for (const r of dirty) { const { error } = await sb.from('roster').update({ post_url: r.post_url }).eq('id', r.id); if (error) { toast('저장 실패: ' + error.message); return false; } r._dirty = false; }
      return true;
    }
    const txt = () => rows.flatMap((r) => [(r.nickname || r.name) + (r.cancelled ? '\t\t\t취소' : r.post_url ? '' : '\t\t\t미제출'), r.name, r.phone, r.post_url || r.blog_url, '']).join('\n').trimEnd();
    paint();
    body.replaceChildren(
      el('div', { className: 'ca-box' }, [el('div', { className: 'bar' }, [sum, el('button', { className: 'btn primary', type: 'button', text: '🔍 링크 자동 확인', onclick: check })]), prog, status]),
      el('div', { className: 'ca-scroll' }, el('table', { className: 'ca-tbl' }, [el('thead', {}, el('tr', {}, ['상태', '닉네임', '이름', '번호', '블로그', '글 링크', '찾은 글'].map((h) => el('th', { text: h })))), tbody])),
      el('div', { className: 'ca-box' }, [el('div', { className: 'bar' }, [el('b', { text: '마감 명단 (닉네임 · 이름 · 번호 · 글 링크)' }),
        el('button', { className: 'btn', type: 'button', text: '명단 복사', onclick: () => copy(txt(), '마감 명단') }),
        el('button', { className: 'btn', type: 'button', text: '링크 저장', onclick: async () => { if (await save()) toast('글 링크 저장'); } }),
        onCount ? el('button', { className: 'btn brand', type: 'button', text: '저장 + 마감 인원 반영', onclick: async () => { if (!(await save())) return; const n = live().filter((r) => r.post_url).length; await onCount(n, round.teams || live().length); P.close(); } }) : null].filter(Boolean))]),
    );
  }

  // ── 2차마감 리뷰 수정 요청: 회차 → 블로거 → 수정 사유(여러 개) + 메모 → 문구·번호 복사, 기록 저장(review_fixes) ──
  const FIX_REASONS = ['하단 태그 누락', '생성형 이미지 사용', '타 지점 언급'];
  const josa = (w) => { const c = String(w || '').trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이' : '가'; };
  async function fixReq({ co, cycle, extra, task, onDelete }) {
    const { data: rds } = await sb.from('rounds').select('id,cycle_on,round_no').eq('company_id', co.id).not('cycle_on', 'is', null).order('cycle_on', { ascending: false }).limit(40);
    // 모집일 없는 옛(텍스트) 회차는 DB에서 거름 — desc 정렬은 null이 먼저라 텍스트 회차가 40개 넘는 업체(용강림 46개)는 명단이 하나도 안 잡혔음 (2026-12-01)
    const rounds = (rds || []).filter((r) => r.cycle_on);
    const S = { rid: (rounds.find((r) => r.cycle_on === cycle) || rounds.find((r) => r.cycle_on <= cycle) || rounds[0])?.id || '', rows: [], hist: [], who: '', reasons: new Set(), etc: '', memo: '', msgEdited: false };
    const rSel = el('select', { className: 'fi' }, rounds.length ? rounds.map((r) => el('option', { value: r.id, text: `${r.round_no || '?'}회차 · 모집 ${md(r.cycle_on)}`, selected: r.id === S.rid })) : [el('option', { value: '', text: '저장된 명단 없음' })]);
    const bSel = el('select', { className: 'fi' });
    const rsn = el('div', { className: 'fx-rsn' }, FIX_REASONS.map((t) => { const cb = el('input', { type: 'checkbox' }); cb.onchange = () => { cb.checked ? S.reasons.add(t) : S.reasons.delete(t); paintMsg(); }; return el('label', { className: 'chip fx-chip' }, [cb, t]); }));
    const etc = el('input', { className: 'fi', placeholder: '기타 사유 (직접 입력)' }); etc.oninput = () => { S.etc = etc.value.trim(); paintMsg(); };
    const memo = el('textarea', { className: 'fi ca-g sm', placeholder: '메모 (예: 본문 3번째 사진 AI 이미지)' }); memo.oninput = () => { S.memo = memo.value; };
    const msg = el('textarea', { className: 'fi ca-g' }); msg.oninput = () => { S.msgEdited = true; };
    // 명단이 없거나 명단에 없는 블로거 = 직접 입력 (2026-11-25~): 닉네임 / 이름 / 전화 / 블로그·글 링크를 한 칸에 붙여넣으면 줄마다 알아서 나눔
    const man = el('textarea', { className: 'fi ca-g sm fx-man', placeholder: '블로거 정보 붙여넣기 (줄마다)\n닉네임\n이름\n010-0000-0000\nhttps://blog.naver.com/아이디\n글 링크' });
    const manRow = () => { const ls = man.value.split(/\n+/).map((x) => x.trim()).filter(Boolean); const ph = ls.find((x) => /^0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}$/.test(x)); const urls = ls.filter((x) => /^https?:/.test(x)); const tx = ls.filter((x) => x !== ph && !/^https?:/.test(x));
      const post = urls.find((u) => /blog\.naver\.com\/[^/?#]+\/\d+|logNo=\d+/.test(u)) || ''; return { id: 'manual', nickname: tx[0] || '', name: tx[1] || '', phone: ph || '', blog_url: urls.find((u) => u !== post) || '', post_url: post }; };
    man.oninput = () => { if (S.who === 'manual') paintWho(); };
    const who = () => S.who === 'manual' ? (manRow().nickname || manRow().phone ? manRow() : null) : S.rows.find((r) => r.id === S.who);
    const reasons = () => [...S.reasons, ...(S.etc ? [S.etc] : [])];
    const msgTxt = () => { const r = who(), rs = reasons(), t = rs.join(', ') || '(사유)'; return `안녕하세요 ${r ? r.nickname || r.name : '~'}님! [${co.name}] 의 리뷰 담당자입니다.\n\n작성해주신 리뷰의 내용 중 ${t}${rs.length ? josa(t) : '이'} 확인 되어 수정 요청드립니다:)`; };
    const paintMsg = () => { if (!S.msgEdited) msg.value = msgTxt(); };
    const info = el('div', { className: 'ca-hint' });
    const hist = el('div', { className: 'fx-hist' });
    // 고른 블로거의 포스팅 링크 (2026-11-30~): 주소 전체를 보여주고 누르면 새 탭
    const post = el('div', { className: 'fx-post' });
    const postLink = (u) => el('a', { className: 'fx-post-a', href: u, target: '_blank', rel: 'noopener', title: u, text: u });
    const paintWho = () => { const r = who(); info.replaceChildren(r ? `${r.name || ''} · ${r.phone || '번호 없음'}` : (S.who === 'manual' ? '닉네임이나 전화번호를 넣어주세요' : '블로거를 고르세요'));
      post.hidden = !r; post.replaceChildren(el('span', { className: 'lbl', text: '포스팅 링크' }), ...(r?.post_url ? [postLink(r.post_url), el('a', { className: 'btn sm', href: r.post_url, target: '_blank', rel: 'noopener', text: '글 열기 ↗' })] : [el('span', { className: 'fx-post-none', text: '글 링크 없음 — ⑤ 체크리스트나 🔍 링크 확인으로 넣을 수 있어요' })])); paintMsg(); };
    const paintHist = () => hist.replaceChildren(...(S.hist.length ? S.hist.map((h) => {
      const ok = el('button', { className: 'btn sm' + (h.fixed_at ? '' : ' primary'), type: 'button', text: h.fixed_at ? '✓ 수정 완료' : '수정 완료', onclick: async () => { const v = h.fixed_at ? null : new Date().toISOString(); const { error } = await sb.from('review_fixes').update({ fixed_at: v }).eq('id', h.id); if (error) { toast('저장 실패: ' + error.message); return; } h.fixed_at = v; paintHist(); } });
      const del = el('button', { className: 'btn sm ghost', type: 'button', text: '삭제', onclick: async () => { if (!confirm('이 수정 요청 기록을 지울까요?')) return; const { error } = await sb.from('review_fixes').delete().eq('id', h.id); if (error) { toast('삭제 실패: ' + error.message); return; } S.hist = S.hist.filter((x) => x !== h); paintHist(); } });
      return el('div', { className: 'fx-item' + (h.fixed_at ? ' done' : '') }, [el('div', {}, [el('b', { text: h.blogger || '-' }), el('small', { text: ` ${kstShort(h.created_at)}${h.created_by && admins[h.created_by] ? ' · ' + admins[h.created_by] : ''}` })]), el('div', { text: (h.reasons || []).join(', ') }), (() => { const u = S.rows.find((r) => r.id === h.roster_id)?.post_url; return u ? postLink(u) : null; })(), h.memo ? el('small', { text: h.memo }) : null, el('div', { className: 'acts' }, [ok, del])].filter(Boolean));
    }) : [el('div', { className: 'ca-hint', text: '이 회차에 저장된 수정 요청이 없습니다.' })]));
    const loadRound = async () => {
      const [ro, hs] = S.rid ? await Promise.all([rosterOf(co.id, rounds.find((r) => r.id === S.rid)).then((data) => ({ data })), sb.from('review_fixes').select('*').eq('round_id', S.rid).order('created_at', { ascending: false })])
        : [{ data: [] }, await sb.from('review_fixes').select('*').eq('company_id', co.id).is('round_id', null).order('created_at', { ascending: false }).limit(30)]; // 명단 없는 회차 = 직접 입력한 요청
      S.rows = (ro.data || []).filter((r) => !r.cancelled); S.hist = hs.data || [];
      S.who = S.rows.some((r) => r.id === S.who) || (S.who === 'manual') ? S.who : (S.rows.length ? '' : 'manual');
      bSel.replaceChildren(el('option', { value: '', text: S.rows.length ? `블로거 선택 (${S.rows.length}명)` : '명단 없음' }), ...S.rows.map((r) => el('option', { value: r.id, text: `${r.nickname || r.name}${r.nickname && r.name ? ' · ' + r.name : ''}${S.hist.some((h) => h.roster_id === r.id && !h.fixed_at) ? ' (요청 중)' : ''}`, selected: r.id === S.who })),
        el('option', { value: 'manual', text: '✎ 직접 입력 (명단에 없음)', selected: S.who === 'manual' }));
      man.hidden = S.who !== 'manual';
      paintWho(); paintHist();
    };
    rSel.onchange = () => { S.rid = rSel.value; loadRound(); };
    bSel.onchange = () => { S.who = bSel.value; S.msgEdited = false; man.hidden = S.who !== 'manual'; if (S.who === 'manual') man.focus(); paintWho(); };
    const save = async () => {
      const r = who(); if (!r) { toast(S.who === 'manual' ? '블로거 닉네임이나 전화번호를 넣어주세요' : '블로거를 고르세요'); return; }
      if (!reasons().length) { toast('수정 사유를 고르세요'); return; }
      const { data, error } = await sb.from('review_fixes').insert({ company_id: co.id, round_id: S.rid || null, roster_id: r.id === 'manual' ? null : r.id, blogger: r.nickname || r.name || r.phone, phone: r.phone || null, reasons: reasons(), memo: [S.memo.trim(), r.id === 'manual' ? [r.name, r.blog_url, r.post_url].filter(Boolean).join(' · ') : ''].filter(Boolean).join('\n') || null, created_by: me }).select().single();
      if (error) { toast('저장 실패: ' + error.message); return; }
      S.hist.unshift(data); paintHist(); toast(`${data.blogger} 수정 요청 저장`);
    };
    const rd = rounds.find((r) => r.id === S.rid);
    const head = el('div', { className: 'ca-head' }, [el('div', { className: 'ca-title' }, [el('h3', { text: `${co.name} · 2차마감 리뷰 확인` }), (extra || []).length ? el('div', { className: 'ca-extra' }, extra) : '', el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => P.close() })]),
      el('div', { className: 'ca-hint', text: '태그 누락·생성형 이미지·타 지점 언급 등 리뷰를 다시 확인해 수정 요청을 보냅니다' + (rd ? '' : ' · 저장된 명단이 없으면 블로거를 직접 입력해 저장할 수 있습니다') })]);
    const lab = (t, x) => el('label', { className: 'ca-f' }, [el('span', { className: 'lbl', text: t }), x]);
    const body = el('div', { className: 'ca-body' }, el('div', { className: 'ca-panel ca-two' }, [
      el('div', { className: 'ca-col' }, [lab('체험단 회차', rSel), lab('블로거', bSel), man, info, post, el('span', { className: 'lbl', text: '수정 사유 (여러 개 선택)' }), rsn, etc, lab('메모', memo)]),
      el('div', { className: 'ca-col' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '보낼 문구' }), el('button', { className: 'btn sm ghost', type: 'button', text: '다시 만들기', onclick: () => { S.msgEdited = false; paintMsg(); } })]), msg,
        el('div', { className: 'ca-sec' }, [el('b', { text: '이 회차 수정 요청 기록' })]), hist]),
    ]));
    const foot = el('div', { className: 'ca-foot' }, [el('span', { className: 'sp' }),
      el('button', { className: 'btn', type: 'button', text: '번호 복사', onclick: () => { const r = who(); if (!r?.phone) { toast(r ? '번호가 없습니다' : '블로거를 고르세요'); return; } copy(r.phone, `${r.nickname || r.name} 번호`); } }),
      el('button', { className: 'btn', type: 'button', text: '문구 복사', onclick: () => copy(msg.value, '수정 요청 문구') }),
      el('button', { className: 'btn primary', type: 'button', text: '요청 저장', onclick: save })]);
    // 회차 메모 (이 2차마감 전체, camp_tasks 2차마감 memo) · [삭제]
    const cMemo = el('textarea', { className: 'fi ca-g sm fx-memo', value: task?.memo || '', placeholder: '이 회차 2차마감 메모 (예: 3명 수정 요청함, 금요일까지 재확인)' });
    cMemo.addEventListener('change', async () => { const { error } = await sb.from('camp_tasks').update({ memo: cMemo.value.trim() || null }).eq('company_id', co.id).eq('cycle_on', cycle).eq('step', '2차마감'); toast(error ? '메모 저장 실패: ' + error.message : '메모 저장'); });
    body.prepend(el('div', { className: 'ca-box' }, [el('div', { className: 'ca-sec' }, [el('b', { text: '회차 메모' }), el('small', { className: 'ca-when', text: '입력 후 칸 밖을 누르면 저장' })]), cMemo]));
    if (onDelete) head.querySelector('.ca-title').insertBefore(el('button', { className: 'btn sm rc-del', type: 'button', text: '삭제', onclick: async () => { if (!confirm(`${co.name} 2차마감을 삭제할까요?\n(수정 요청 기록·명단은 그대로)`)) return; if (await onDelete()) P.close(); } }), head.querySelector('.ca-title .icon-btn'));
    const P = layer([head, body, foot]);
    P.L.firstChild.classList.add('fx-pm');
    memoSide(P.L, co);
    paintMsg(); loadRound();
  }

  const parseRN = (txt) => { if (!/^MUYI-RN:/.test(txt || '')) return null; try { return JSON.parse(txt.slice(8)); } catch { return null; } };
  window.CRM_CAMP = { open, pick, closeCheck, parseRN, fixReq, guideView, memoSide, rosterOf };
})();
