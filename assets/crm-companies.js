// ── 업체 DB: 가망 업체 / 계약 업체 목록 + 오른쪽 상세 패널 (② 단계: 조회 + 기본 정보·상태·담당 수정 + 상담 기록) ──
// admin.html의 sb·el·$·admins·me·toast·kst 사용. window.CRM_COMPANIES.mount(box, 'leads' | 'clients')
(function () {
  const PAGE = 100;
  // 날짜 계산은 한국 날짜 기준 (UTC로 바꾸면 자정~9시에 하루 어긋남)
  const ymdLocal = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const dayAdd = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return ymdLocal(x); };
  const monthAdd = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setMonth(x.getMonth() + Number(n || 0)); return ymdLocal(x); };
  const STAGE_COLOR = { 가망: '#71717A', 결정업체: 'var(--accent)', 결제: '#16A34A', 뿌러짐: '#A1A1AA' };
  const RUN_COLOR = { '진행 중': '#16A34A', 홀딩: '#D97706', 계약종료: '#A1A1AA', 환불: '#DC2626', 양도: '#71717A' };
  // 서비스 구분(무슨 일) × 고객 유형(누구). 저장값 '체험단 패키지'는 달력 규칙이 쓰므로 그대로 두고 화면에서만 '체험단'으로 보임
  const SVC = ['체험단 패키지', '광고 운영', '프로젝트'];
  const SVC_COLOR = { '체험단 패키지': 'var(--accent)', '광고 운영': '#0891B2', 프로젝트: '#7C3AED', ETC: '#71717A' };
  const svcName = (v) => (v === '체험단 패키지' ? '체험단' : v || '');
  const CT = ['B2C', 'B2B', 'B2G'];
  const CT_HINT = { B2C: '소상공인 매장', B2B: '기업', B2G: '공공기관' };
  const CT_COLOR = { B2C: '#16A34A', B2B: '#2563EB', B2G: '#B45309' };
  const ENDED = ['계약종료', '환불', '양도'];
  const FOUNDER = ['예비창업자', '기창업자', 'B2B 제안'];
  // 가망: 출처 탭 / 계약: 구분(세그먼트) × 상태 탭
  // 가망·계약 같은 구조: 1단 = 출처/구분(전체 포함), 2단 = 상태. [키, 이름, 색, 조건]
  const ALL = ['all', '전체', null, (q) => q];
  const MODES = {
    leads: { title: '가망 업체', noun: '가망', base: (q) => q.neq('stage', '결제'),
      segs: [ALL,
        ['store', '매장 영업', 'var(--accent)', (q) => q.or('lead_source.is.null,lead_source.not.in.(expo,expo-event,homepage,project)')],
        ['expo', '박람회', '#EE4E00', (q) => q.eq('lead_source', 'expo')],
        ['project', '프로젝트 의뢰', '#7C3AED', (q) => q.eq('lead_source', 'project')],
        ['homepage', '홈페이지 문의', '#16A34A', (q) => q.eq('lead_source', 'homepage')],
      ],
      tabs: [
        ['active', '진행', '#16A34A', (q) => q.eq('archived', false)],
        ['archived', '보관함 (뿌러짐)', '#71717A', (q) => q.eq('archived', true)],
      ] },
    clients: { title: '계약 업체', noun: '계약', base: (q) => q.eq('stage', '결제'),
      segs: [ALL, ...SVC.map((v) => [v, svcName(v), SVC_COLOR[v], (q) => q.eq('service_type', v)])],
      tabs: [
        ['진행 중', '진행 중', RUN_COLOR['진행 중'], (q) => q.eq('run_status', '진행 중')],
        ['홀딩', '홀딩', RUN_COLOR.홀딩, (q) => q.eq('run_status', '홀딩')],
        ['종료', '종료 (계약종료·환불·양도)', RUN_COLOR.계약종료, (q) => q.in('run_status', ENDED)],
      ] },
  };
  // 마스터 여부 (영업 담당 지정은 마스터만 — DB 트리거 guard_sales_owner도 같은 규칙)
  let IS_MASTER = false;
  const masterReady = sb.rpc('is_master').then(({ data }) => { IS_MASTER = !!data; }).catch(() => {});
  // 네이버 플레이스 업종 기준 (토글로 하나 고름)
  const CATS = [
    ['음식점', ['한식', '고기·구이', '해산물·회', '중식', '일식', '양식', '아시아음식', '분식', '치킨', '피자·버거', '술집·이자카야', '뷔페']],
    ['카페', ['카페', '디저트·베이커리']],
    ['뷰티', ['헤어', '네일', '피부·에스테틱', '메이크업·속눈썹']],
    ['숙박·여가', ['펜션·풀빌라', '호텔·모텔', '캠핑·글램핑', '놀거리·체험']],
    ['건강', ['필라테스·요가', '헬스·PT', '병원·의원', '한의원']],
    ['교육', ['학원·교습소', '스터디카페']],
    ['생활·쇼핑', ['사진·스튜디오', '꽃집', '반려동물', '생활서비스', '소매·쇼핑']],
    ['기타', ['기업·기관', '기타']],
  ];
  // 네이버가 주는 세부 업종 → 위 목록으로 맞추기
  const CAT_MAP = [[/한식|백반|국밥|찌개|냉면|국수|칼국수|죽|두부|비빔|한정식|보쌈|족발|곱창|막창|순대|감자탕|해장/, '한식'], [/고기|구이|삼겹|갈비|돼지|소고기|한우|양꼬치|양고기|정육/, '고기·구이'], [/회|해산물|생선|조개|게|대게|장어|낙지|오징어|횟집|수산/, '해산물·회'],
    [/중식|중국|마라|짬뽕|훠궈/, '중식'], [/일식|초밥|스시|라멘|우동|돈가스|돈까스|오마카세|일본/, '일식'], [/양식|이탈리아|파스타|스테이크|프랑스|브런치|레스토랑/, '양식'], [/베트남|태국|아시아|쌀국수|인도|멕시코/, '아시아음식'],
    [/분식|떡볶이|김밥/, '분식'], [/치킨|닭강정|통닭/, '치킨'], [/피자|버거|햄버거|샌드위치|핫도그/, '피자·버거'], [/술집|이자카야|호프|포차|요리주점|바\(BAR\)|와인|맥주|펍/, '술집·이자카야'], [/뷔페/, '뷔페'],
    [/카페|커피/, '카페'], [/디저트|베이커리|빵|케이크|도넛|아이스크림|빙수/, '디저트·베이커리'], [/헤어|미용실/, '헤어'], [/네일/, '네일'], [/피부|에스테틱|마사지|왁싱/, '피부·에스테틱'], [/메이크업|속눈썹|반영구/, '메이크업·속눈썹'],
    [/펜션|풀빌라|민박|게스트하우스/, '펜션·풀빌라'], [/호텔|모텔|리조트/, '호텔·모텔'], [/캠핑|글램핑|카라반/, '캠핑·글램핑'], [/체험|공방|놀이|키즈|볼링|당구|노래방|방탈출/, '놀거리·체험'],
    [/필라테스|요가/, '필라테스·요가'], [/헬스|PT|피트니스|크로스핏/, '헬스·PT'], [/한의원/, '한의원'], [/병원|의원|치과|안과|피부과|성형/, '병원·의원'], [/학원|교습|과외/, '학원·교습소'], [/스터디/, '스터디카페'],
    [/사진|스튜디오/, '사진·스튜디오'], [/꽃/, '꽃집'], [/반려|애견|동물/, '반려동물']];
  const catOf = (raw) => { const t = String(raw || ''); if (CATS.some(([, l]) => l.includes(t))) return t; const hit = CAT_MAP.find(([re]) => re.test(t)); return hit ? hit[1] : t ? '기타' : ''; };
  function catPicker(initial) {
    let val = catOf(initial), raw = initial || '';
    const box = el('div', { className: 'cat-pick' });
    const paint = () => box.replaceChildren(...CATS.map(([g, list]) => el('div', { className: 'cat-g' }, [el('span', { className: 'cat-gn', text: g }),
      ...list.map((c) => el('button', { type: 'button', className: 'chip' + (val === c ? ' on' : ''), text: c, onclick: () => { val = val === c ? '' : c; raw = val; paint(); } }))])),
      ...(raw && raw !== val ? [el('div', { className: 'hint', text: `네이버 업종: ${raw}` })] : []));
    paint();
    return { el: box, get value() { return val || null; }, set(v) { raw = v || ''; val = catOf(v); paint(); } };
  }
  const SORTS = {
    clients: [['next_renew_due', '재계약 임박순', true], ['last_paid_at', '최근 결제순', false], ['total_paid_won', '총 결제액순', false], ['name', '이름순', true]],
    leads: [['created_at', '최근 등록순', false], ['name', '이름순', true]],
  };
  const won = (n) => n == null ? '—' : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString()}만` : n.toLocaleString() + '원';
  const day = (d) => d ? String(d).slice(0, 10) : '—';
  const regionOf = (a) => { const t = String(a || '').replace(/["']/g, '').split(' ').filter(Boolean); return t.slice(0, 2).join(' '); };
  const dot = (text, color) => { const p = el('span', { className: 'pill', text: text || '—' }); if (color) p.style.setProperty('--c', color); return p; };
  const esc = (q) => q.replace(/[,()%*\\"]/g, ' ').trim();
  const keyOf = (name) => String(name || '').trim().replace(/\s+/g, '').replace(/[()（）\[\]·.,'"]/g, '').toLowerCase();
  const evDates = (e) => { if (!e?.starts_on) return '날짜 미정'; const s = e.starts_on.slice(2).replace(/-/g, '.'), t = e.ends_on && e.ends_on !== e.starts_on ? '~' + (e.ends_on.slice(0, 7) === e.starts_on.slice(0, 7) ? e.ends_on.slice(8) : e.ends_on.slice(5).replace('-', '.')) : ''; return s + t; };
  const evLabel = (e) => e ? `${e.name} · ${evDates(e)}` : '행사 미지정';

  // CSS (이 화면 전용)
  if (!document.getElementById('crm-co-css')) {
    const st = document.createElement('style'); st.id = 'crm-co-css';
    st.textContent = `
.co-filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.co-filters select.fi{width:auto;height:28px;border-radius:14px;font-size:12px}
.co-tbl td.nm strong{color:var(--t1);font-weight:600}
.co-tbl td.nm .tag{margin-left:6px}
.co-tbl td.memo{max-width:260px;overflow:hidden;text-overflow:ellipsis}
.co-tbl tr.sel td{background:var(--muted)}
.co-tbl tr.sel td:first-child{box-shadow:inset 3px 0 0 var(--accent)}
.co-more{display:flex;justify-content:center;padding:12px}
.co-flag{display:inline-block;margin-left:6px;font-size:11px;font-weight:700;color:var(--amber)}
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(620px,100%);background:var(--surface);border-left:1px solid var(--line-strong);box-shadow:-12px 0 32px rgba(0,0,0,.12);z-index:40;display:flex;flex-direction:column;animation:dIn .16s ease-out}
@keyframes dIn{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}
.dr-h{padding:16px 20px 0;display:grid;gap:6px;border-bottom:1px solid var(--line)}
.dr-top{display:flex;align-items:flex-start;gap:10px}
.dr-top h2{font-size:18px;font-weight:700;letter-spacing:-.02em;flex:1;min-width:0}
.dr-meta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--t3)}
.dr-tabs{display:flex;gap:2px;margin-top:8px}
.dr-tabs button{height:34px;padding:0 12px;border:0;background:none;color:var(--t3);font-weight:600;border-bottom:2px solid transparent}
.dr-tabs button.on{color:var(--t1);border-bottom-color:var(--accent)}
.dr-b{flex:1;overflow-y:auto;padding:16px 20px 32px;display:grid;gap:16px;align-content:start}
.dr-sec{display:grid;gap:8px}
.dr-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dr-grid label.wide{grid-column:1/-1}
.dr-grid textarea.fi{min-height:70px}
.dr-empty{color:var(--t3);font-size:12px;padding:12px;border:1px dashed var(--line);border-radius:var(--r);text-align:center}
.dr-tbl{width:100%;border-collapse:collapse;font-size:12px}
.dr-tbl th{text-align:center;color:var(--t3);font-weight:500;padding:6px 8px;border-bottom:1px solid var(--line)}
.dr-tbl td{padding:7px 8px;border-bottom:1px solid var(--line-2);color:var(--t2);vertical-align:middle;text-align:center}
.dr-tbl td.num{font-variant-numeric:tabular-nums}
.dr-tbl th:not(.l),.dr-tbl td:not(.l){width:1%;white-space:nowrap;padding-left:12px;padding-right:12px}
.dr-tbl.fit{width:auto}
.dr-tbl.fit th,.dr-tbl.fit td{width:auto}
@media(max-width:640px){.dr-tbl:not(.wk-tbl) th,.dr-tbl:not(.wk-tbl) td{width:auto;white-space:normal;padding-left:6px;padding-right:6px}}
.dr-tbl th.l,.dr-tbl td.l{text-align:left}
.dr-tbl tr:last-child td{border-bottom:0}
.dr-note{white-space:pre-wrap;word-break:break-word;font-size:13px;color:var(--t1);background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r);padding:10px 12px}
.dr-ev{display:grid;gap:8px}
.dr-ev .bubble{max-width:none}
.dr-soon{font-size:12px;color:var(--t3)}
.hist-chips{display:flex;gap:6px;flex-wrap:wrap}
.hist-chip{height:28px;padding:0 10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--t2);font-size:12px;font-weight:600;cursor:pointer}
.hist-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.hist-list{display:grid;gap:0;max-height:420px;overflow-y:auto}
.hist-day{font-size:11px;font-weight:700;color:var(--t3);padding:10px 0 4px 18px}
.hist-it{position:relative;margin-left:5px;padding:4px 0 10px 13px;border-left:2px solid var(--line)}
.hist-it::before{content:'';position:absolute;left:-6px;top:8px;width:10px;height:10px;border-radius:50%;background:var(--accent);border:2px solid var(--surface)}
.hist-it.k-status::before{background:var(--amber)}.hist-it.k-pay::before{background:var(--green)}.hist-it.k-camp::before{background:#7C3AED}.hist-it.k-etc::before{background:var(--t4)}
.hist-h{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:13px;color:var(--t1)}
.hist-h small{font-size:11px;color:var(--t3)}
.hist-d{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap;font-size:12px;color:var(--t2);margin-top:3px;word-break:break-word}
.hist-d .hl{color:var(--t3);min-width:68px}.hist-d s{color:var(--t3)}.hist-d b{color:var(--t1)}
.bar{height:6px;background:var(--muted-2);border-radius:3px;overflow:hidden;min-width:60px}
.bar i{display:block;height:100%;background:var(--green)}
@media (max-width:720px){.dr-grid{grid-template-columns:1fr}}
.cell-sel{appearance:none;height:24px;padding:0 22px 0 18px;border:1px solid color-mix(in srgb,var(--c) 28%,var(--line));border-radius:12px;font-size:12px;font-weight:600;cursor:pointer;
  color:color-mix(in srgb,var(--c) 70%,var(--t1));background:color-mix(in srgb,var(--c) 9%,var(--surface)) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' stroke='%238A8A93' stroke-width='1.8' fill='none' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 8px center;
  background-image:radial-gradient(circle at 9px 50%,var(--c) 3px,transparent 3.5px),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' stroke='%238A8A93' stroke-width='1.8' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:0 0,right 8px center}
.cell-sel.plain{--c:var(--t4);padding-left:8px;border-color:transparent;background-color:transparent;color:var(--t1);font-weight:500;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' stroke='%238A8A93' stroke-width='1.8' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");background-position:right 8px center}
.cell-sel:hover,.cell-sel:focus{border-color:var(--accent);outline:none}
.cell-sel.plain:hover{border-color:var(--line-strong);background-color:var(--surface)}
.btn.dirty{box-shadow:0 0 0 3px var(--accent-50)}
.dr-keys{display:flex;gap:10px;color:var(--t3);font-size:11px;padding:8px 20px;border-top:1px solid var(--line);background:var(--surface-2)}
.rd-head{display:flex;align-items:center;gap:8px}
.rd-head>div{margin-right:auto}
.rd-form{display:grid;gap:8px;padding:12px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface-2)}
.rd-grid{grid-template-columns:repeat(3,1fr)}
.rd-list{display:grid;gap:6px}
.rd-row{display:grid;grid-template-columns:64px auto 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;padding:9px 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);cursor:pointer}
.rd-row:hover{border-color:var(--line-strong)}
.rd-row.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.rd-row.late{border-color:var(--red)}
.rd-post{font-size:12px;font-weight:600;color:var(--t2);font-variant-numeric:tabular-nums}
.rd-post.bad{color:var(--red)}
.rd-open{display:grid;gap:0}
.rd-body{display:grid;gap:10px;padding:10px 4px 4px}
.rd-url{height:28px;font-size:12px;min-width:160px}
.dr-tbl tr.late td{color:var(--red)}
.dr-tbl a{color:var(--accent);font-weight:600}
.wk-scroll{overflow-x:auto}
.wk-tbl td,.wk-tbl th{white-space:nowrap}
.wk-st{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border:1px solid var(--line);border-radius:999px;font-size:12px;font-weight:700;color:var(--t4);background:var(--surface);--c:var(--t4)}
.wk-st::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--c)}
.wk-st.on{color:var(--c);border-color:color-mix(in srgb,var(--c) 40%,transparent);background:color-mix(in srgb,var(--c) 10%,var(--surface))}
.wk-due{cursor:text;padding:2px 4px;border-radius:5px;user-select:none}
.wk-due:hover{background:var(--surface-2)}
.wk-due.none{color:var(--t4)}
.wk-date{height:26px;font-size:12px;padding:0 4px}
.dr-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:4px}
.dr-si{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r);padding:6px 10px;display:grid;gap:1px;min-width:0}
.dr-si small{font-size:11px;color:var(--t3)}
.dr-si b{font-size:13px;font-weight:700;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dr-si.warn b{color:var(--red)}
.dr-si.ok b{color:var(--green)}
@media (max-width:720px){.dr-sum{grid-template-columns:1fr 1fr}}
.gk{display:flex;flex-wrap:wrap;gap:6px}
.gk button{height:30px;padding:0 10px;border:1px solid var(--line);border-radius:15px;background:var(--surface);font-weight:600;font-size:12px;color:var(--t2);display:inline-flex;gap:6px;align-items:center}
.gk button .n{font-size:11px;color:var(--t3);font-weight:500}
.gk button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.gk button.on .n{color:rgba(255,255,255,.8)}
.gd-text,.gd-preview{font-family:inherit;line-height:1.6;min-height:220px;white-space:pre-wrap}
.gd-preview{background:var(--surface-2)}
.gd-btns{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap}
.gd-btns .sub{margin-right:auto}
.gd-hist summary{cursor:pointer;font-size:12px;color:var(--t2);font-weight:600;padding:6px 0}
.gd-v{border:1px solid var(--line);border-radius:var(--r);margin-top:8px;overflow:hidden}
.gd-vh{display:flex;gap:8px;align-items:center;padding:6px 10px;background:var(--surface-2);border-bottom:1px solid var(--line)}
.gd-vh .sub{margin-right:auto}
.gd-vh .btn{height:26px;font-size:12px}
.gd-pre{margin:0;padding:10px;white-space:pre-wrap;font-family:inherit;font-size:12px;color:var(--t2);max-height:200px;overflow:auto}
.ck-bar{height:6px;background:var(--muted-2);border-radius:3px;overflow:hidden}
.ck-bar i{display:block;height:100%;background:var(--green)}
.ck-list{display:grid;gap:4px}
.ck-btns{display:flex;gap:8px;flex-wrap:wrap}
.ck{display:grid;grid-template-columns:20px auto 1fr auto auto;gap:8px;align-items:center;font-size:13px;padding:6px 8px;border-radius:var(--r);background:var(--surface-2)}
.ck b{font-weight:600;color:var(--t1)}
.ck small{color:var(--t3);font-size:11px;text-align:right}
.ck-box{width:18px;height:18px;border:1.5px solid var(--line-strong);border-radius:5px;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff}
.ck .btn.sm{height:26px;font-size:12px}
.ck-x{width:26px;height:26px;color:var(--t3)}
.ck-gone{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.ck-gone small{color:var(--t3);font-size:12px}
.cd-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface-2);font-size:13px}
.cd-row b{font-weight:600}.cd-row .sub{margin-right:auto}
.cd-form{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.cd-form .wide{grid-column:1/-1}
.cd-form .btns{grid-column:1/-1;display:flex;gap:8px}
.dc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface-2);font-size:13px}
.dc-row .sub{margin-right:auto;color:var(--t3);font-size:12px}
.dc-up{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.dc-view{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.7);overflow:auto;padding:16px;display:grid;justify-items:center;align-content:start;gap:10px}
.dc-view .bar{position:sticky;top:0;display:flex;gap:8px;align-items:center;color:#fff;font-weight:600;z-index:1}
.dc-view img{width:min(900px,100%);background:#fff;border-radius:6px;cursor:zoom-in}
.dc-view img.big{width:auto;max-width:none;cursor:zoom-out}
.dc-sheet{width:min(900px,100%);margin:0;background:#fff;color:#111;border-radius:6px;padding:24px 28px;font:13px/1.7 'D2Coding','Noto Sans Mono CJK KR',ui-monospace,Menlo,Consolas,monospace;white-space:pre;overflow-x:auto;box-sizing:border-box}
.dc-bz{display:grid;grid-template-columns:90px 1fr;gap:4px 10px;font-size:12px;background:var(--surface);padding:10px;border-radius:var(--r);width:min(900px,100%)}
.dc-bz dt{color:var(--t3)}.dc-bz dd{margin:0;word-break:break-word}
.dc-thumb{max-height:200px;max-width:100%;object-fit:contain;border:1px solid var(--line);border-radius:var(--r);background:#fff}
.pm .ok{color:var(--green);font-size:12px;font-weight:600}
.dc-edit{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dc-edit .wide{grid-column:1/-1}
@media (max-width:720px){.cd-form,.dc-edit{grid-template-columns:1fr}.ck{grid-template-columns:20px 1fr auto auto}.ck b{grid-column:2;grid-row:1}.ck small{grid-column:2/-1;grid-row:2;text-align:left}.ck>:nth-child(4){grid-column:3;grid-row:1}.ck>:nth-child(5){grid-column:4;grid-row:1}}
.ck.ok .ck-box{background:var(--green);border-color:var(--green)}
.ck.ok b{color:var(--t3);text-decoration:line-through}
.pm-layer{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60;display:grid;place-items:center;padding:16px}
.pm{background:var(--surface);border-radius:14px;width:min(720px,100%);max-height:calc(var(--vh, 100vh) - 32px);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}
.pm-h{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--line)}
.pm-h h3{font-size:16px;font-weight:700}
.pm-b{overflow-y:auto;min-height:0;flex:1;padding:16px 20px;display:grid;gap:16px;align-content:start}
.pm-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--line)}
.pi-list{display:grid;grid-template-columns:1fr 1fr;gap:6px}
@media (max-width:720px){.pi-list{grid-template-columns:1fr}}
.pi{display:grid;grid-template-columns:1fr 90px 28px;gap:8px;align-items:center;padding:6px 8px;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r)}
.pi b{font-size:13px;font-weight:600}
.pi .fi{height:30px}
.co-seg{display:inline-flex;gap:2px;padding:3px;background:var(--muted);border-radius:10px;margin-bottom:12px;flex-wrap:wrap}
.co-seg .seg-b{height:32px;padding:0 14px;border:0;border-radius:8px;background:none;font-weight:600;font-size:13px;color:var(--t2);display:inline-flex;align-items:center;gap:6px}
.co-seg .seg-b .n{font-size:11px;color:var(--t3);font-weight:600}
.co-seg .seg-b.on{background:var(--surface);color:var(--t1);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.co-seg .seg-b.warn{color:var(--amber)}
.co-seg .seg-b.warn.on{color:var(--amber)}
.ev-chips{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px}
.ev-c{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border:1px solid var(--line);border-radius:15px;background:var(--surface);font-size:12px;color:var(--t2)}
.ev-c b{font-weight:600;color:var(--t1)}
.ev-c small{color:var(--t3);font-size:11px}
.ev-c .n{font-size:11px;font-weight:700;color:var(--t3)}
.ev-c.on{border-color:#EE4E00;background:color-mix(in srgb,#EE4E00 8%,var(--surface))}
.ev-c.on b{color:#C2410C}
.ev-c.add{border-style:dashed;color:var(--t3);font-weight:600}
.rv-why{font-size:12px;color:var(--amber);font-weight:600;max-width:240px}
.rv-bar{display:flex;align-items:center;gap:8px;font-size:12px;padding:6px 10px;border-radius:var(--r);background:color-mix(in srgb,var(--amber) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--amber) 30%,var(--line))}
.rv-bar b{color:var(--amber)}
.rv-bar span{flex:1;color:var(--t2)}
.btn.sm{height:26px;padding:0 10px;font-size:12px}
.btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--t2)}
.btn.ghost:hover{background:var(--muted);color:var(--t1)}
.nv-line{display:flex;gap:6px;align-items:center}
.nv-line .fi{flex:1;min-width:0}
.nv-line .btn{flex:none;height:34px}
.nv-diff{grid-column:1/-1;display:grid;gap:6px;padding:10px 12px;border:1px solid var(--accent);border-radius:var(--r);background:var(--accent-50)}
.nv-h{font-size:12px;font-weight:700;color:var(--t1)}
.nv-row{display:grid!important;grid-template-columns:18px 72px minmax(0,1fr) 14px minmax(0,1fr);gap:6px;align-items:center;font-size:12px}
.nv-row .old{color:var(--t3);text-decoration:line-through;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nv-row .new{color:var(--t1);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nv-btns{display:flex;justify-content:flex-end;gap:6px}
.fi.chg{border-color:var(--accent);background:var(--accent-50)}
.fs-btns{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
.reg-pm{width:min(760px,100%)!important}
.reg-kind{display:flex;gap:4px;padding:3px;background:var(--muted);border-radius:10px}
.reg-kind button{flex:1;height:36px;border:0;border-radius:8px;background:none;font-weight:700;font-size:13px;color:var(--t2);display:flex;align-items:center;justify-content:center;gap:6px}
.reg-kind button::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--c)}
.reg-kind button.on{background:var(--surface);color:var(--t1);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.lbl .req{color:var(--red)}
.cat-pick{display:grid;gap:6px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}
.cat-g{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.cat-gn{width:64px;flex:none;font-size:11px;font-weight:700;color:var(--t3)}
.cat-pick .chip{height:26px;padding:0 10px;font-size:12px;border-style:solid;border-color:var(--line);background:var(--surface)}
.cat-pick .chip.on{border-color:var(--accent);background:var(--accent-50);color:var(--accent);font-weight:700}
.m-tag{margin-left:6px;font-size:10px;font-weight:700;padding:1px 6px;border-radius:8px;background:color-mix(in srgb,#7C3AED 12%,var(--surface));color:#6D28D9;vertical-align:1px}
select.master{border-color:color-mix(in srgb,#7C3AED 45%,var(--line))!important;background-color:color-mix(in srgb,#7C3AED 6%,var(--surface))}
select.master:disabled{opacity:1;color:var(--t2);cursor:not-allowed}
.chip.warn{color:var(--amber)}
.chip.warn.on{border-color:var(--amber);background:color-mix(in srgb,var(--amber) 10%,var(--surface));color:var(--amber)}
.co-seg .seg-b .dot{width:7px;height:7px;border-radius:50%;background:var(--c)}
tbody.busy{opacity:.45;transition:opacity .12s;pointer-events:none}
@media (max-width:720px){.cat-gn{width:100%}}
.fs-btns .chip{height:36px;padding:0 14px;font-size:13px}
.hint.warn{color:var(--red);font-weight:600}
.pm .hint:empty{display:none}
.more-f summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--t2);padding:4px 0}
.more-f .dr-grid{margin-top:8px}
.pm.sm{width:min(560px,100%)}
.ev-list{display:grid;gap:6px}
.ev-row{display:grid;grid-template-columns:1fr 130px 130px auto;gap:6px;align-items:center}
.ev-row b{font-size:13px}
@media (max-width:720px){
  .pm-layer{padding:0;place-items:stretch}
  .pm,.pm.sm{width:100%;max-height:none;height:var(--vh,100vh);border-radius:0}
  .pm-f{position:sticky;bottom:0;background:var(--surface)}
  .pm-f .btn{flex:1}
  .ev-row{grid-template-columns:1fr 1fr}
  .co-seg{display:flex}
  .co-seg .seg-b{flex:1;justify-content:center;padding:0 8px}
  .nv-row{grid-template-columns:18px 60px 1fr}
  .nv-row .old,.nv-row>span:nth-child(4){display:none}
}
`;
    document.head.appendChild(st);
  }

  let state = null; // { mode, seg, tab, q, owner, review, phoneOnly, archived, event, rows, offset, done, openId }
  let EVENTS = []; // 박람회 행사
  async function loadEvents() {
    const { data } = await sb.from('expo_events').select('*').order('starts_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    EVENTS = data || [];
  }
  const evById = (id) => EVENTS.find((e) => e.id === id);

  function mount(box, mode) {
    document.querySelector('.drawer')?.remove(); document.querySelector('.pm-layer')?.remove(); if (state) state.dirty = false;
    const M = MODES[mode];
    let savedSort = null, savedTab = null, savedSeg = null; try { savedSort = localStorage.getItem('crm-sort-' + mode); savedTab = localStorage.getItem('crm-tab2-' + mode); savedSeg = localStorage.getItem('crm-seg-' + mode); } catch {}
    const sorts = SORTS[mode];
    state = { box, mode, seg: M.segs.some(([k]) => k === savedSeg) ? savedSeg : M.segs[0][0], tab: M.tabs.some(([k]) => k === savedTab) ? savedTab : M.tabs[0][0], q: '', owner: '', review: false, phoneOnly: false, archived: false, event: '', ct: '',
      rows: [], offset: 0, done: false, openId: null, counts: {}, segCounts: {},
      sort: sorts.some(([k]) => k === savedSort) ? savedSort : sorts[0][0] };
    const sortSel = el('select', { className: 'fi', title: '정렬', onchange: (e) => { state.sort = e.target.value; try { localStorage.setItem('crm-sort-' + mode, state.sort); } catch {} reload(); } },
      sorts.map(([k, t]) => el('option', { value: k, text: t, selected: k === state.sort })));
    const search = el('input', { className: 'fi', type: 'search', placeholder: '업체명·브랜드·연락처·주소 검색', oninput: debounce((e) => { state.q = e.target.value; reload(); }, 300) });
    const ownerSel = el('select', { className: 'fi', title: '담당', onchange: (e) => { state.owner = e.target.value; reload(); } }, [
      el('option', { value: '', text: '모든 담당' }), el('option', { value: 'me', text: '내 담당' }), el('option', { value: 'none', text: '미배정' }),
      ...Object.entries(admins).filter(([id]) => id !== me).map(([id, n]) => el('option', { value: id, text: n }))]);
    const ctSel = el('select', { className: 'fi', title: '고객 유형', onchange: (e) => { state.ct = e.target.value; reload(); } }, [
      el('option', { value: '', text: '모든 고객 유형' }), ...CT.map((v) => el('option', { value: v, text: `${v} · ${CT_HINT[v]}` })), el('option', { value: 'none', text: '유형 미지정' })]);
    const chip = (label, key) => el('button', { className: 'chip', type: 'button', text: label, onclick: (e) => { state[key] = !state[key]; e.target.classList.toggle('on', state[key]); reload(); } });
    state.segEl = el('div', { className: 'co-seg' });
    state.tabsEl = el('div', { className: 'tabs' });
    state.evEl = el('div', { className: 'ev-chips' });
    state.descEl = el('span', { className: 'count' });
    state.headEl = el('tr');
    state.listEl = el('tbody');
    state.moreEl = el('div', { className: 'co-more' });
    state.addBtn = el('button', { className: 'btn primary', type: 'button', text: mode === 'leads' ? '+ 가망 등록' : '+ 계약 업체 등록', onclick: () => mode === 'leads' ? leadModal(['expo', 'project'].includes(state.seg) ? state.seg : 'store') : clientModal(state.seg !== 'all' ? state.seg : null) });
    state.smsBtn = el('button', { className: 'btn', type: 'button', text: '문자 보내기', title: '지금 목록(필터 적용)에서 휴대폰 번호가 있는 업체에게 문자', onclick: () => smsOpen({ title: '지금 목록', load: async () => { const { data } = await withEvent(tabFilter(query('id,name,phone,store_phone'))).limit(2000); return (data || []).map((r) => ({ company_id: r.id, name: r.name, phone: r.phone || r.store_phone })); } }) });
    state.reviewChip = chip('⚠ 확인 필요', 'review'); state.reviewChip.classList.add('warn');
    const filters = [ownerSel, mode === 'clients' ? ctSel : null, chip('전화번호 있음', 'phoneOnly'), state.reviewChip, el('span', { className: 'ml-auto' }), sortSel].filter(Boolean);
    box.replaceChildren(
      el('header', { className: 'topbar' }, [el('h1', { text: M.title }), state.descEl, el('label', { className: 'search' }, [el('span', { innerHTML: '<svg class="i"><use href="#i-search"/></svg>' }).firstChild, search]), state.smsBtn, state.addBtn].filter(Boolean)),
      el('div', { className: 'pg' }, [
        state.segEl,
        state.tabsEl,
        state.evEl,
        el('div', { className: 'co-filters' }, filters),
        el('div', { className: 'card' }, [el('div', { className: 'tbl-wrap' }, el('table', { className: 'tbl co-tbl' }, [el('thead', {}, state.headEl), state.listEl]))]),
        state.moreEl,
      ].filter(Boolean)),
    );
    Promise.all([mode === 'leads' ? loadEvents() : null, masterReady]).then(reload);
    if (window.__openCompany) { const id = window.__openCompany; delete window.__openCompany; open(id); }
  }

  function query(select, opts) {
    const M = MODES[state.mode];
    let q = M.base(sb.from('companies').select(select, opts));
    q = M.segs.find(([k]) => k === state.seg)[3](q);
    const nm = (id) => `"${String(admins[id] || '').replace(/"/g, '')}"`;
    if (state.owner === 'me' || (state.owner && state.owner !== 'none')) { const id = state.owner === 'me' ? me : state.owner; q = q.or(`sales_owner.eq.${id},sales_owner_name.eq.${nm(id)}`); }
    else if (state.owner === 'none') { q = q.is('sales_owner_name', null); }
    if (state.mode === 'clients' && state.ct) q = state.ct === 'none' ? q.is('customer_type', null) : q.eq('customer_type', state.ct);
    if (state.review) q = q.eq('needs_review', true);
    if (state.phoneOnly) q = q.or('phone.not.is.null,store_phone.not.is.null');
    const s = esc(state.q);
    if (s) q = q.or(`name.ilike.*${s}*,brand.ilike.*${s}*,phone.ilike.*${s}*,address.ilike.*${s}*`);
    return q;
  }
  const tabFilter = (q, k = state.tab) => MODES[state.mode].tabs.find(([t]) => t === k)[3](q);
  const withEvent = (q) => state.mode === 'leads' && state.seg === 'expo' && state.event ? (state.event === 'none' ? q.is('expo_event_id', null) : q.eq('expo_event_id', state.event)) : q;

  function columns() {
    if (state.mode === 'clients') return state.review
      ? ['업체', '확인할 내용', '구분', '고객 유형', '상태', '영업 담당', '재계약 예정', '']
      : ['업체', '구분', '유형', '지역', '연락처', '영업 담당', '상태', '최근 결제', '재계약 예정', '총 결제액'];
    return state.seg === 'expo' ? ['업체', '행사', '연락처', '영업 담당', '창업 상태', '메모'] : ['업체', '지역', '연락처', '영업 담당', '업종', '메모'];
  }


  const countCache = new Map(); // 같은 조건 건수 30초 재사용 (저장하면 비움)
  let brandCache = null;
  const bust = () => { countCache.clear(); brandCache = null; };
  async function reload() {
    const M = MODES[state.mode], tok = (state.tok = (state.tok || 0) + 1);
    state.rows = []; state.offset = 0; state.done = false;
    const cols = columns();
    state.headEl.replaceChildren(...cols.map((h) => el('th', { text: h })));
    if (state.listEl.querySelector('tr td:not(.empty)')) state.listEl.classList.add('busy');
    else state.listEl.replaceChildren(...Array.from({ length: 8 }, () => el('tr', {}, cols.map((_, i) => el('td', {}, el('span', { className: 'skel', style: `width:${[70, 50, 60, 40, 46, 52, 48, 40][i]}%` }))))));
    paintNav(); // 이전 건수로 바로 그림 → 누른 탭이 즉시 반응
    if (state.addBtn) state.addBtn.textContent = state.mode === 'leads' ? (state.seg === 'expo' ? '+ 현장 상담' : state.seg === 'project' ? '+ 프로젝트 의뢰' : '+ 가망 등록') : '+ 계약 업체 등록';
    const key = JSON.stringify([state.mode, state.seg, state.tab, state.q, state.owner, state.ct, state.review, state.phoneOnly]);
    const hit = countCache.get(key);
    const counts = hit && Date.now() - hit.at < 30000 ? Promise.resolve(hit.v) : Promise.all([
      Promise.all(M.segs.map(([k]) => { const keep = state.seg; state.seg = k; const q = tabFilter(query('id', { count: 'exact', head: true })); state.seg = keep; return q; })),
      Promise.all(M.tabs.map(([k]) => tabFilter(query('id', { count: 'exact', head: true }), k))),
      query('id', { count: 'exact', head: true }).eq('needs_review', true),
    ]).then(([segC, tabC, rv]) => { const v = { seg: Object.fromEntries(M.segs.map(([k], i) => [k, segC[i].count || 0])), tab: Object.fromEntries(M.tabs.map(([k], i) => [k, tabC[i].count || 0])), review: rv.count || 0 }; countCache.set(key, { at: Date.now(), v }); return v; });
    counts.then((v) => { if (tok !== state.tok) return; state.segCounts = v.seg; state.counts = v.tab; state.reviewN = v.review; paintNav(); paintDesc(); });
    await Promise.all([drawEvents(), more(tok)]);
  }
  function paintNav() {
    const M = MODES[state.mode];
    const btn = (cls, on, color, label, n, click) => { const b = el('button', { className: cls + (on ? ' on' : ''), type: 'button', onclick: click }, [color ? el('span', { className: 'dot' }) : null, label, el('span', { className: 'n', text: n == null ? '…' : n.toLocaleString() })].filter(Boolean)); if (color) b.style.setProperty('--c', color); return b; };
    state.segEl.replaceChildren(...M.segs.map(([k, label, color]) => btn('seg-b', state.seg === k, color, label, state.segCounts?.[k], () => { state.seg = k; state.event = ''; try { localStorage.setItem('crm-seg-' + state.mode, k); } catch {} reload(); })));
    state.tabsEl.replaceChildren(...M.tabs.map(([k, label, color]) => btn('tab', state.tab === k, color, label, state.counts?.[k], () => { state.tab = k; try { localStorage.setItem('crm-tab2-' + state.mode, k); } catch {} reload(); })));
    if (state.reviewChip) state.reviewChip.textContent = `⚠ 확인 필요${state.reviewN ? ' ' + state.reviewN : ''}`;
  }
  function paintDesc() {
    const total = state.event ? null : state.counts?.[state.tab];
    state.descEl.textContent = total == null ? `${state.rows.length.toLocaleString()}곳${state.done ? '' : '+'}` : `${total.toLocaleString()}곳` + (state.rows.length < total ? ` · ${state.rows.length.toLocaleString()}곳 표시` : '');
    state.moreEl.replaceChildren(...(!state.done ? [el('button', { className: 'btn', type: 'button', text: `100곳 더 보기 (${state.rows.length.toLocaleString()}${total ? ' / ' + total.toLocaleString() : ''})`, onclick: () => more() })] : []));
  }

  // 박람회 탭: 행사(언제·어떤 행사) 칩
  async function drawEvents() {
    if (!(state.mode === 'leads' && state.seg === 'expo')) { state.evEl.replaceChildren(); state.evEl.hidden = true; return; }
    state.evEl.hidden = false;
    const { data } = await tabFilter(query('expo_event_id')).limit(5000);
    const cnt = {}; (data || []).forEach((r) => { const k = r.expo_event_id || 'none'; cnt[k] = (cnt[k] || 0) + 1; });
    const chipEv = (k, label, sub) => el('button', { className: 'ev-c' + (state.event === k ? ' on' : ''), type: 'button', onclick: () => { state.event = state.event === k ? '' : k; reload(); } },
      [el('b', { text: label }), sub && el('small', { text: sub }), el('span', { className: 'n', text: cnt[k] || 0 })].filter(Boolean));
    state.evEl.replaceChildren(
      chipEv('', '전체 행사', null),
      ...EVENTS.map((e) => chipEv(e.id, e.name, evDates(e))),
      cnt.none ? chipEv('none', '행사 미지정', '확인 필요') : null,
      el('button', { className: 'ev-c add', type: 'button', text: '+ 행사 추가', onclick: () => eventModal() }),
    );
    const all = state.evEl.firstChild.querySelector('.n'); if (all) all.textContent = (data || []).length;
  }

  async function more(tok = state.tok) {
    state.moreEl.replaceChildren();
    const [, , asc] = SORTS[state.mode].find(([k]) => k === state.sort);
    let q = withEvent(tabFilter(query('id,name,brand,address,phone,store_phone,rep_name,category,sales_owner,sales_owner_name,stage,run_status,service_type,customer_type,lead_source,notes,needs_review,review_reason,tags,expo_event_id,founder_status,last_paid_at,next_renew_due,total_paid_won,archived')))
      .order(state.sort, { ascending: asc, nullsFirst: false });
    if (state.sort !== 'name') q = q.order('name');
    const { data, error } = await q.range(state.offset, state.offset + PAGE - 1);
    if (tok !== state.tok) return; // 더 최신 클릭이 있으면 버림
    state.listEl.classList.remove('busy');
    if (error) { state.listEl.replaceChildren(el('tr', {}, el('td', { colSpan: 8, className: 'empty err', text: '불러오기 실패: ' + error.message }))); return; }
    state.rows.push(...data); state.offset += data.length; state.done = data.length < PAGE;
    drawRows(); paintDesc();
  }

  function drawRows() {
    const today = todayKst();
    const ncol = columns().length;
    if (!state.rows.length) { state.listEl.replaceChildren(el('tr', {}, el('td', { colSpan: ncol, className: 'empty', text: state.review ? '확인할 업체가 없습니다 👍' : '조건에 맞는 업체가 없습니다.' }))); return; }
    const sub = (t) => el('td', { className: 'sub', text: t || '—' });
    state.listEl.replaceChildren(...state.rows.map((r) => {
      const name = el('td', { className: 'nm' }, [el('strong', { text: r.name }), r.brand && r.brand !== r.name && el('span', { className: 'tag', text: r.brand }), r.needs_review && !state.review && el('span', { className: 'co-flag', text: '확인 필요', title: r.review_reason || '' })].filter(Boolean));
      const phone = el('td', { text: fmtPhone(r.phone || r.store_phone) || '—' });
      const memo = el('td', { className: 'sub memo', text: (r.notes || '').replace(/\s+/g, ' ') || '—' });
      let cells;
      if (state.mode === 'clients' && state.review) cells = [name, el('td', { className: 'rv-why', text: r.review_reason || '—' }), svcCell(r), ctCell(r), statusCell(r, 'run_status', ['진행 중', '홀딩', ...ENDED], RUN_COLOR), ownerCell(r), sub(day(r.next_renew_due)),
        el('td', {}, el('button', { className: 'btn sm', type: 'button', text: '확인 완료', onclick: (e) => { e.stopPropagation(); resolveReview(r); } }))];
      else if (state.mode === 'clients') cells = [name, sub(svcName(r.service_type)), sub(r.customer_type), sub(regionOf(r.address)), phone, ownerCell(r), statusCell(r, 'run_status', ['진행 중', '홀딩', ...ENDED], RUN_COLOR), sub(day(r.last_paid_at)),
        el('td', { className: r.next_renew_due && r.next_renew_due >= today && r.next_renew_due <= addDaysIso(30) ? 'err' : 'sub', text: day(r.next_renew_due) }), sub(won(r.total_paid_won))];
      else if (state.seg === 'expo') cells = [name, sub(evById(r.expo_event_id) ? evLabel(evById(r.expo_event_id)) : '행사 미지정'), phone, ownerCell(r), sub(r.founder_status), memo];
      else cells = [name, sub(regionOf(r.address)), phone, ownerCell(r), sub(r.category), memo];
      return el('tr', { className: r.id === state.openId ? 'sel' : '', onclick: () => open(r.id) }, cells);
    }));
  }
  // 확인 필요 → 담당자가 구분·상태를 정한 뒤 확인 완료
  async function resolveReview(r) {
    if (r.stage === '결제' && (!r.service_type || !r.customer_type)) { toast('구분(체험단·광고 운영·프로젝트)과 고객 유형(B2C·B2B·B2G)을 먼저 골라주세요'); return; }
    if (await quickUpdate(r, { needs_review: false, review_reason: null }, `확인 완료${r.review_reason ? ' (' + r.review_reason + ')' : ''} → ${[svcName(r.service_type), r.customer_type, r.run_status].filter(Boolean).join(' · ')}`)) {
      if (state.openId === r.id) open(r.id, state.tabNow || 'info');
      reload();
    }
  }
  function svcCell(r) {
    const sel = el('select', { className: 'cell-sel', title: '구분 변경', onclick: (e) => e.stopPropagation() }, [el('option', { value: '', text: '구분 선택' }), ...SVC.map((v) => el('option', { value: v, text: svcName(v), selected: v === r.service_type }))]);
    sel.style.setProperty('--c', SVC_COLOR[r.service_type] || 'var(--amber)');
    sel.onchange = async () => { const v = sel.value || null, cur = r.service_type; if (await quickUpdate(r, { service_type: v }, `구분: ${cur || '—'} → ${v || '—'}`)) sel.style.setProperty('--c', SVC_COLOR[v] || 'var(--amber)'); else sel.value = cur || ''; };
    return el('td', {}, sel);
  }
  function ctCell(r) {
    const sel = el('select', { className: 'cell-sel', title: '고객 유형 변경', onclick: (e) => e.stopPropagation() }, [el('option', { value: '', text: '유형 선택' }), ...CT.map((v) => el('option', { value: v, text: v, selected: v === r.customer_type }))]);
    sel.style.setProperty('--c', CT_COLOR[r.customer_type] || 'var(--amber)');
    sel.onchange = async () => { const v = sel.value || null, cur = r.customer_type; if (await quickUpdate(r, { customer_type: v }, `고객 유형: ${cur || '—'} → ${v || '—'}`)) { r.customer_type = v; sel.style.setProperty('--c', CT_COLOR[v] || 'var(--amber)'); } else sel.value = cur || ''; };
    return el('td', {}, sel);
  }
  const addDaysIso = (n) => dayAdd(todayKst(), n);

  // ── 상세 패널 ──
  const smsOpen = (o) => loadScript('/assets/crm-sms.js?v=6').then(() => window.CRM_SMS.open(o)).catch(() => toast('문자 화면을 불러오지 못했습니다'));
  let drawer = null;
  // 저장 안 한 변경이 있으면 닫기·이동 전에 확인
  function guard() { if (state?.dirty && !confirm('저장하지 않은 변경 내용이 있습니다. 버리고 이동할까요?')) return false; if (state) state.dirty = false; return true; }
  function close() {
    if (!guard()) return;
    drawer?.remove(); drawer = null; state.openId = null; state.dirty = false; drawRows();
    if (state.overlay) { const cb = state.overlay.onClose; state.overlay.onClose = null; cb?.(); return; } // 오늘 할 일 위에 연 패널: 주소는 그대로
    if (location.hash.startsWith('#co-')) history.replaceState(null, '', '#' + state.mode);
  }
  // 오늘 할 일 등 다른 화면 위에 업체 상세 패널만 띄움 (화면 이동·스크롤 초기화 없음). 목록은 숨긴 채 같은 패널 코드를 씀
  function openOverlay(id, onClose) {
    if (state?.overlay && drawer) { state.overlay.onClose = onClose; return open(id); }
    mount(el('div', { hidden: true }), 'clients');
    state.overlay = { onClose };
    return open(id);
  }
  function closeOverlay() { if (state?.overlay && drawer) { state.overlay.onClose = null; close(); } }
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  document.addEventListener('keydown', (e) => {
    if (!drawer || document.querySelector('.pm-layer, .cmdk-layer')) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); state.saveInfo?.(); return; }
    if (typing() || e.metaKey || e.ctrlKey || e.altKey || state.overlay) return;
    if (e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const i = state.rows.findIndex((r) => r.id === state.openId), n = (e.key === 'j' || e.key === 'ArrowDown') ? i + 1 : i - 1;
      if (state.rows[n]) { e.preventDefault(); open(state.rows[n].id, state.tabNow || 'info'); document.querySelector('.co-tbl tr.sel')?.scrollIntoView({ block: 'nearest' }); }
    }
  });
  // 표에서 바로 바꾸기: 상태 · 영업 담당 (상세를 열지 않고)
  async function quickUpdate(r, patch, label) {
    bust();
    const { error } = await sb.from('companies').update(patch).eq('id', r.id);
    if (error) { toast('저장 실패: ' + error.message); return false; }
    Object.assign(r, patch);
    await sb.from('company_events').insert({ company_id: r.id, actor: me, kind: 'system', body: label });
    toast(label); return true;
  }
  function statusCell(r, field, options, colors) {
    const cur = r[field];
    const sel = el('select', { className: 'cell-sel', title: '눌러서 바로 변경', onclick: (e) => e.stopPropagation() }, options.map((v) => el('option', { value: v, text: v, selected: v === cur })));
    sel.style.setProperty('--c', colors[cur] || 'var(--t4)');
    sel.onchange = async () => { const v = sel.value; if (await quickUpdate(r, { [field]: v }, `${field === 'stage' ? '단계' : '계약 상태'}: ${cur || '—'} → ${v}`)) { if (state.review) sel.style.setProperty('--c', colors[v] || 'var(--t4)'); else reload(); } else sel.value = cur; };
    return el('td', {}, sel);
  }
  function ownerCell(r) {
    if (!IS_MASTER) return el('td', { className: 'sub', text: r.sales_owner_name || '미배정', title: '영업 담당은 마스터만 바꿀 수 있습니다' });
    const sel = el('select', { className: 'cell-sel plain master', title: '마스터 전용 · 눌러서 영업 담당 변경', onclick: (e) => e.stopPropagation() }, [
      el('option', { value: '', text: r.sales_owner_name && !r.sales_owner ? r.sales_owner_name : '미배정' }),
      ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === r.sales_owner }))]);
    sel.onchange = async () => { const v = sel.value || null; if (!(await quickUpdate(r, { sales_owner: v, sales_owner_name: v ? admins[v] : null }, `영업 담당 → ${v ? admins[v] : '미배정'}`))) sel.value = r.sales_owner || ''; };
    return el('td', {}, sel);
  }

  async function open(id, tab = 'info') {
    if (drawer && state.openId !== id && !guard()) return;
    state.openId = id; state.dirty = false; state.saveInfo = null; state.tabNow = null; drawRows();
    if (!state.overlay && location.hash !== '#co-' + id) history.replaceState(null, '', '#co-' + id);
    drawer?.remove(); state.dirty = false;
    drawer = el('aside', { className: 'drawer' }, el('div', { className: 'dr-b' }, [60, 90, 40, 75, 55, 85].map((w) => el('span', { className: 'skel', style: `width:${w}%;height:14px` }))));
    document.body.append(drawer);
    const c = await sb.from('companies').select('*').eq('id', id).single();
    if (c.error || !c.data) { drawer.replaceChildren(el('div', { className: 'dr-b' }, el('div', { className: 'err', text: '업체를 불러오지 못했습니다' }))); return; }
    const co = c.data, client = co.stage === '결제';
    if (co.lead_source === 'expo' && !EVENTS.length) await loadEvents();
    // 가망 업체는 정보·기록만 (계약·체험단·가이드라인은 결제 후)
    const [ct, dl, wk, rd, hd, gl, ev, dc, cd] = await Promise.all(client ? [
      sb.from('contracts').select('*').eq('company_id', id).order('paid_at', { ascending: false }),
      sb.from('deliverables').select('*').eq('company_id', id).order('created_at'),
      sb.from('work_logs').select('*').eq('company_id', id).order('scheduled_on', { ascending: false }),
      sb.from('rounds').select('*').eq('company_id', id).order('created_at'),
      sb.from('holds').select('*').eq('company_id', id).order('started_at', { ascending: false }),
      sb.from('guidelines').select('*').eq('company_id', id).order('created_at', { ascending: false }),
      sb.from('company_events').select('*').eq('company_id', id).order('created_at'),
      sb.from('documents').select('id,kind,title,created_at,file_path,data,body').eq('company_id', id).order('created_at', { ascending: false }),
      sb.rpc('masked_cards', { p_company: id }),
    ] : [null, null, null, null, null, null, sb.from('company_events').select('*').eq('company_id', id).order('created_at'), null, null, null]);
    const d = (x) => x?.data || [];
    const D = { ct: d(ct), dl: d(dl), wk: d(wk), rd: d(rd), hd: d(hd), gl: d(gl), ev: d(ev), dc: d(dc), cd: d(cd) };
    const body = el('div', { className: 'dr-b' });
    const TABS = client ? [['info', '정보·기록'], ['contract', '계약·실행'], ['camp', '체험단'], ['docs', '가이드라인·서류']] : [['info', '정보·기록']];
    const tabsEl = el('div', { className: 'dr-tabs' });
    const show = (t) => { if (!SECTIONS[t]) t = 'info'; if (state.tabNow && state.tabNow !== t && !guard()) return; state.tabNow = t; [...tabsEl.children].forEach((b) => b.classList.toggle('on', b.dataset.t === t)); body.replaceChildren(...SECTIONS[t]().filter(Boolean)); };
    TABS.forEach(([k, l]) => { const b = el('button', { type: 'button', text: l, onclick: () => show(k) }); b.dataset.t = k; tabsEl.append(b); });
    const sum = D.ct.reduce((s, x) => s + (x.amount_won || 0), 0);
    const reviewBtn = co.needs_review ? el('button', { className: 'btn sm', type: 'button', text: '확인 완료', onclick: () => resolveReview(co) }) : null;
    const archBtn = !client ? el('button', { className: 'btn sm ghost', type: 'button', text: co.archived ? '보관 해제' : '보관', title: '목록에서 숨김 (삭제 아님)',
      onclick: async () => { if (await quickUpdate(co, { archived: !co.archived }, co.archived ? '보관 해제' : '보관함으로 이동')) { reload(); open(co.id); } } }) : null;
    drawer.replaceChildren(
      el('div', { className: 'dr-h' + (client ? '' : ' lead') }, [
        el('div', { className: 'dr-top' }, [el('h2', { text: co.name }),
          (co.phone || co.store_phone) && el('button', { className: 'btn sm', type: 'button', text: '문자', onclick: () => smsOpen({ title: co.name, load: async () => [{ company_id: co.id, name: co.name, phone: co.phone || co.store_phone }] }) }),
          el('button', { className: 'btn', type: 'button', text: '견적서', onclick: () => quoteOpen(co) }),
          el('button', { className: 'btn brand', type: 'button', text: client && D.ct.length ? '재계약 등록' : '결제 등록', onclick: () => payModal(co, D) }),
          el('button', { className: 'icon-btn', type: 'button', title: '닫기 (Esc)', text: '✕', onclick: close })].filter(Boolean)),
        el('div', { className: 'dr-meta' }, [
          client ? dot(co.service_type || '구분 없음', SVC_COLOR[co.service_type] || 'var(--amber)') : dot(co.archived ? '보관' : '가망', STAGE_COLOR.가망),
          client && dot(co.run_status, RUN_COLOR[co.run_status]),
          co.lead_source === 'expo' && el('span', { className: 'tag', text: evLabel(evById(co.expo_event_id)) }),
          co.brand && el('span', { className: 'tag', text: co.brand }),
          D.ct.length ? el('span', { text: `계약 ${D.ct.length}건 · 총 ${won(sum)}` }) : null,
          ...(co.tags || []).filter((t) => !['노션', '엑셀', '박람회'].includes(t)).map((t) => el('span', { className: 'tag', text: t })),
          archBtn,
        ].filter(Boolean)),
        co.needs_review && el('div', { className: 'rv-bar' }, [el('b', { text: '확인 필요' }), el('span', { text: co.review_reason || '' }), reviewBtn]),
        summaryView(co, D),
        client ? tabsEl : null,
      ].filter(Boolean)),
      body,
      el('div', { className: 'dr-keys' }, [el('span', {}, [el('kbd', { text: 'J' }), ' ', el('kbd', { text: 'K' }), ' 다음·이전 업체']), el('span', {}, [el('kbd', { text: 'Ctrl S' }), ' 저장']), el('span', {}, [el('kbd', { text: 'Esc' }), ' 닫기']), el('span', {}, [el('kbd', { text: 'Ctrl K' }), ' 검색'])]),
    );
    const SECTIONS = client ? {
      info: () => [checklistView(co, D), infoForm(co), quoteSection(co), eventsView(co, D.ev), historyView(D.ev)],
      contract: () => [contractsView(D.ct), deliverablesView(D), worksView(co, D, () => show('contract')), holdsView(D.hd)],
      camp: () => [roundsView(co, D)],
      docs: () => [guidesView(co, D), cardsView(co, D), docsView(co, D)],
    } : { info: () => [infoForm(co), quoteSection(co), eventsView(co, D.ev), historyView(D.ev)] };
    show(tab);
  }

  // ── 결제 카드 (2026-12-18~): 입력은 관리자, 전체 보기는 마스터만 + 열람 기록. 카드번호는 DB 트리거가 암호화해 저장 ──
  function cardsView(co, D) {
    const box = el('div', { className: 'dr-sec' });
    const f = (tag, props, kids) => el(tag, { className: 'fi', autocomplete: 'off', ...props }, kids || []);
    const rows = D.cd.length ? D.cd.map((c) => el('div', { className: 'cd-row' }, [
      el('b', { text: c.card_company || '카드' }), el('span', { text: `····${c.last4 || '----'}` }),
      el('span', { className: 'sub', text: [c.payer_type && `${c.payer_type} 카드`, c.installments].filter(Boolean).join(' · ') }),
      IS_MASTER && el('button', { className: 'btn sm', type: 'button', text: '전체 보기', onclick: () => revealCard(c) }),
      IS_MASTER && el('button', { className: 'btn sm ghost', type: 'button', text: '삭제', onclick: async () => {
        if (!confirm('이 카드 정보를 삭제할까요?')) return;
        const { error } = await sb.from('payment_cards').delete().eq('id', c.id);
        if (error) { toast('삭제 실패: ' + error.message); return; }
        await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: '카드 정보 삭제' });
        toast('카드 정보 삭제됨'); open(co.id, 'docs');
      } })].filter(Boolean))) : [el('div', { className: 'dr-empty', text: '등록된 카드 정보가 없습니다. 현금 결제면 입력하지 않아도 됩니다.' })];
    async function revealCard(c) {
      const { data, error } = await sb.rpc('card_reveal', { p_id: c.id });
      if (error) { toast('열람 실패: ' + error.message); return; }
      const r = (data || [])[0] || {};
      const layer = layerOf(`카드 정보 · ${co.name}`, [
        el('dl', { className: 'dc-bz' }, [['카드사', r.card_company], ['카드번호', r.card_number], ['유효기간', r.expiry], ['할부', r.installments], ['결제방식', r.payer_type && `${r.payer_type} 카드`], ['기타', r.memo]].filter(([, v]) => v).flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
        el('div', { className: 'hint', text: '열람 기록이 남았습니다. 화면을 닫으면 다시 가려집니다.' })],
        [el('button', { className: 'btn lg', type: 'button', text: '닫기', onclick: () => layer.remove() })]);
    }
    const F = { co: f('input', { placeholder: '예: 신한' }), no: f('input', { inputMode: 'numeric', placeholder: '0000-0000-0000-0000' }), exp: f('input', { placeholder: 'MM/YY' }),
      inst: f('input', { placeholder: '일시불 / 3개월' }), memo: f('input', { placeholder: '기타 메모 (선택)' }),
      payer: f('select', {}, ['법인', '개인'].map((v) => el('option', { value: v, text: v + ' 카드' }))) };
    F.no.oninput = () => { const d = F.no.value.replace(/\D/g, '').slice(0, 16); F.no.value = d.replace(/(.{4})/g, '$1-').replace(/-$/, ''); };
    F.exp.oninput = () => { const d = F.exp.value.replace(/\D/g, '').slice(0, 4); F.exp.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
    const form = el('div', { className: 'cd-form', hidden: true }, [
      lab('결제방식', F.payer), lab('카드사', F.co), el('label', { className: 'wide' }, [el('span', { className: 'lbl', text: '카드번호' }), F.no]),
      lab('유효기간 (MM/YY)', F.exp), lab('할부', F.inst), lab('기타 (선택)', F.memo),
      el('div', { className: 'btns' }, [el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: save }), el('button', { className: 'btn', type: 'button', text: '취소', onclick: () => { form.hidden = true; } })])]);
    async function save() {
      const digits = F.no.value.replace(/\D/g, '');
      if (!F.co.value.trim()) { toast('카드사를 입력하세요 (필수)'); return; }
      if (digits.length < 15) { toast('카드번호 자리 수를 확인하세요 (필수)'); return; }
      if (!/^\d{2}\/\d{2}$/.test(F.exp.value)) { toast('유효기간을 MM/YY로 입력하세요 (필수)'); return; }
      if (!F.inst.value.trim()) { toast('할부를 입력하세요 (필수, 일시불 가능)'); return; }
      const { error } = await sb.from('payment_cards').insert({ company_id: co.id, contract_id: D.ct[0]?.id || null, card_company: F.co.value.trim(), card_number: F.no.value.trim(), expiry: F.exp.value, installments: F.inst.value.trim(), memo: F.memo.value.trim() || null, payer_type: F.payer.value });
      if (error) { toast('카드 저장 실패: ' + error.message); return; }
      await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `카드 정보 입력 (${F.co.value.trim()} ····${digits.slice(-4)})` });
      toast('카드 정보 저장됨 (암호화)'); open(co.id, 'docs');
    }
    box.append(el('div', { className: 'sec-t', text: '결제 카드 (암호화 저장 · 전체 보기는 마스터만)' }), ...rows,
      el('div', { className: 'dc-up' }, [el('button', { className: 'btn', type: 'button', text: '+ 카드 정보 입력', onclick: () => { form.hidden = !form.hidden; } })]), form);
    return box;
  }

  // ── 서류 (견적서·계약서·사업자등록증): PDF·사진 → 흑백 저용량 WebP로 변환해 비공개 버킷 biz-docs/{company_id}/ 에 저장, 클릭하면 크게 보기 ──
  // 계약서 원본은 로컬 보관 — 여기엔 문제 생겼을 때 크로스체크용 선택 사본만. 사업자등록증은 AI(biz-ocr)가 읽어 항목 자동 입력
  const DOC_KINDS = ['견적서', '계약서', '사업자등록증'];
  const BIZ_FIELDS = [['brn', '사업자등록번호'], ['tax_type', '과세 유형'], ['company_name', '상호'], ['rep_name', '대표자'], ['open_date', '개업일', 'date'], ['address', '사업장 주소', 'text', true],
    ['biz_type', '업태'], ['biz_item', '종목'], ['issued_at', '발급일', 'date'], ['issuer', '발급 세무서'], ['email', '이메일'], ['tel', '전화']];
  const brnOk = (brn) => { const d = String(brn || '').replace(/\D/g, ''); if (d.length !== 10) return false; const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]; let s = 0; for (let i = 0; i < 9; i++) s += +d[i] * w[i]; s += Math.floor(+d[8] * 5 / 10); return (10 - (s % 10)) % 10 === +d[9]; };
  async function loadPdfJs() {
    if (window.pdfjsLib) return;
    await new Promise((ok, ng) => { const x = document.createElement('script'); x.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; x.onload = ok; x.onerror = () => ng(new Error('PDF 도구를 불러오지 못했습니다')); document.head.appendChild(x); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  // PDF 글자층에서 글자만 뽑아 줄·칸 위치를 살려 정돈 (도장·그림은 제외). 스캔 PDF처럼 글자가 없으면 빈 문자열
  async function pdfToText(file, maxPages = 20) {
    await loadPdfJs();
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
      const items = (await (await pdf.getPage(n)).getTextContent()).items.filter((it) => it.str && it.str.trim());
      const rows = [];
      items.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]).forEach((it) => {
        const y = it.transform[5], r = rows.find((q) => Math.abs(q.y - y) < 3);
        r ? r.items.push(it) : rows.push({ y, items: [it] });
      });
      const lines = rows.sort((a, b) => b.y - a.y).map((r) => {
        let line = '';
        r.items.sort((a, b) => a.transform[4] - b.transform[4]).forEach((it) => {
          const col = Math.round(it.transform[4] / 5.5);
          line += (line.length && col <= line.length ? ' ' : ' '.repeat(Math.max(0, col - line.length))) + it.str.trim();
        });
        return line.replace(/\s+$/, '');
      });
      const ind = Math.min(...lines.filter(Boolean).map((l) => l.match(/^ */)[0].length), 1e9);
      pages.push(lines.map((l) => l.slice(ind === 1e9 ? 0 : ind)).join('\n'));
    }
    const text = pages.map((t, i) => (pages.length > 1 ? `── ${i + 1}쪽 ──\n` : '') + t).join('\n\n').trim();
    return text.replace(/\s/g, '').length < 10 ? '' : text;
  }
  async function fileToCanvases(file, maxPages = 6) {
    const W = 1100, out = [];
    if (file.type === 'application/pdf') {
      await loadPdfJs();
      const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
        const page = await pdf.getPage(n); const vp = page.getViewport({ scale: 1 }); const v = page.getViewport({ scale: Math.min(2.5, W / vp.width) });
        const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; out.push(c);
      }
      return out;
    }
    const img = await createImageBitmap(file); const sc = Math.min(1, W / img.width);
    const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return [c];
  }
  async function canvasToBlob(c) {
    const ctx = c.getContext('2d'), im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const y = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; d[i] = d[i + 1] = d[i + 2] = y; }
    ctx.putImageData(im, 0, 0);
    let blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', .45));
    if (!blob || blob.type !== 'image/webp') blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .6));
    return blob;
  }
  const blobB64 = (blob) => new Promise((ok, ng) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = ng; fr.readAsDataURL(blob); });

  // 견적서: 작성 화면·목록은 crm-quote.js (처음 누를 때 불러옴)
  const quoteLib = () => (window.CRM_QUOTE ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = '/assets/crm-quote.js?v=1'; s.onload = ok; s.onerror = ng; document.head.append(s); }));
  const quoteOpen = (co) => quoteLib().then(() => window.CRM_QUOTE.open({ co, onSaved: () => open(co.id, state.tabNow || 'info') })).catch(() => toast('견적서 화면을 불러오지 못했습니다'));
  function quoteSection(co) {
    const box = el('div', { className: 'dr-sec' });
    quoteLib().then(() => box.replaceWith(window.CRM_QUOTE.section(co))).catch(() => box.append(el('div', { className: 'hint', text: '견적서 목록을 불러오지 못했습니다' })));
    return box;
  }
  function docsView(co, D, back = 'docs') {
    const box = el('div', { className: 'dr-sec' });
    const status = el('div', { className: 'hint', hidden: true });
    const TEXT_ONLY = ['견적서', '계약서'];
    const pick = (kind) => { const inp = el('input', { type: 'file', accept: TEXT_ONLY.includes(kind) ? '.pdf,application/pdf' : '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png', hidden: true, onchange: () => { const fl = inp.files[0]; inp.remove(); if (fl) upload(kind, fl); } }); document.body.append(inp); inp.click(); };
    const say = (t) => { status.hidden = !t; status.textContent = t || ''; };
    async function upload(kind, file) {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (TEXT_ONLY.includes(kind) && !isPdf) { toast(`${kind}는 PDF만 올릴 수 있습니다`); return; }
      if (!isPdf && !/^image\/(jpeg|png)$/.test(file.type)) { toast('PDF, JPG, PNG만 올릴 수 있습니다'); return; }
      if (file.size > 20 * 1024 * 1024) { toast('20MB 이하 파일만 올릴 수 있습니다'); return; }
      const paths = [];
      try {
        if (TEXT_ONLY.includes(kind)) {
          say('PDF에서 글자만 뽑는 중…');
          const text = await pdfToText(file);
          if (text) {
            const bytes = new Blob([text]).size;
            const { error } = await sb.from('documents').insert({ company_id: co.id, kind, title: file.name.replace(/\.[^.]+$/, ''), body: text, data: { mode: 'text', bytes }, created_by: me });
            if (error) throw new Error(error.message);
            await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `${kind} 업로드 (텍스트 ${(bytes / 1024).toFixed(1)}KB)` });
            say(''); toast(`${kind} 저장됨 (글자만, ${(bytes / 1024).toFixed(1)}KB)`); open(co.id, back); return;
          }
          toast('글자가 없는 스캔 PDF라 저용량 이미지로 저장합니다');
        }
        say('저용량 이미지로 변환하는 중…');
        const blobs = []; for (const c of await fileToCanvases(file)) blobs.push(await canvasToBlob(c));
        let fields = null, unclear = [];
        if (kind === '사업자등록증') {
          say('AI가 사업자등록증을 읽는 중… (10초 정도)');
          const { data, error } = await sb.functions.invoke('biz-ocr', { body: { image_base64: await blobB64(blobs[0]), media_type: blobs[0].type } });
          if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch {} throw new Error(m); }
          fields = data.fields; unclear = fields.unclear || [];
          say('');
          fields = await bizConfirm(fields, unclear, blobs[0]); // 확인·수정 (취소하면 null)
          if (!fields) return;
        }
        say('저장하는 중…');
        for (const b of blobs) {
          const path = `${co.id}/${crypto.randomUUID()}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`;
          const up = await sb.storage.from('biz-docs').upload(path, b, { contentType: b.type });
          if (up.error) throw new Error('파일 저장 실패: ' + up.error.message);
          paths.push(path);
        }
        const body = fields ? BIZ_FIELDS.map(([k, l]) => fields[k] && `${l}: ${fields[k]}`).filter(Boolean).join('\n') : null;
        const { error } = await sb.from('documents').insert({ company_id: co.id, kind, title: file.name.replace(/\.[^.]+$/, ''), body, data: { pages: paths, ...(fields ? { fields } : {}), bytes: blobs.reduce((s, b) => s + b.size, 0) }, file_path: paths[0], created_by: me });
        if (error) throw new Error(error.message);
        await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `${kind} 업로드 (${blobs.length}장, ${(blobs.reduce((s, b) => s + b.size, 0) / 1024).toFixed(0)}KB)` });
        toast(`${kind} 저장됨`); open(co.id, back);
      } catch (e) { if (paths.length) sb.storage.from('biz-docs').remove(paths); say(''); toast('저장하지 못했습니다: ' + e.message); }
    }
    function bizConfirm(fields, unclear, blob) {
      return new Promise((done) => {
        const url = URL.createObjectURL(blob), inputs = {}, hint = el('div');
        const check = () => { const ok = brnOk(inputs.brn.value); hint.className = ok ? 'ok' : 'err'; hint.textContent = ok ? '✓ 사업자등록번호 검증식 통과' : '⚠ 사업자등록번호가 검증식과 맞지 않습니다. 원본과 대조해 주세요.'; };
        const grid = el('div', { className: 'dc-edit' }, BIZ_FIELDS.map(([k, label, type, wide]) => {
          inputs[k] = el('input', { className: 'fi', type: type || 'text', value: fields[k] || '' }); if (k === 'brn') inputs[k].addEventListener('input', check);
          return el('label', { className: wide ? 'wide' : '' }, [el('span', { className: 'lbl', text: label + (unclear.includes(k) ? ' · 흐릿함, 확인 필요' : '') }), inputs[k]]);
        }));
        const finish = (v) => { URL.revokeObjectURL(url); layer.remove(); done(v); };
        const layer = layerOf('사업자등록증 확인', [el('img', { src: url, alt: '사업자등록증 변환본', className: 'dc-thumb' }), grid, hint, el('div', { className: 'hint', text: `변환본 ${(blob.size / 1024).toFixed(0)}KB · AI가 읽은 값을 원본과 대조한 뒤 저장하세요.` })],
          [el('button', { className: 'btn lg', type: 'button', text: '취소', onclick: () => finish(null) }), el('button', { className: 'btn primary lg', type: 'button', text: '확인하고 저장', onclick: () => {
            const out = {}; BIZ_FIELDS.forEach(([k]) => { out[k] = inputs[k].value.trim() || null; });
            if (!out.brn) { toast('사업자등록번호는 필수입니다'); return; } finish(out); } })]);
        check();
      });
    }
    async function view(d) {
      if (d.data?.mode === 'text') {
        const layer = el('div', { className: 'dc-view', onclick: (e) => { if (e.target === layer) layer.remove(); } }, [
          el('div', { className: 'bar' }, [el('span', { text: `${d.kind} · ${d.title || ''} (글자만 저장 — 도장·그림은 포함되지 않음)` }), el('button', { className: 'btn sm', type: 'button', text: '닫기 (Esc)', onclick: () => layer.remove() })]),
          el('pre', { className: 'dc-sheet', text: d.body || '' })]);
        const esc = (e) => { if (e.key === 'Escape') { layer.remove(); document.removeEventListener('keydown', esc, true); } };
        document.addEventListener('keydown', esc, true); document.body.append(layer); return;
      }
      const pages = d.data?.pages || (d.file_path ? [d.file_path] : []);
      const urls = []; for (const pth of pages) { const { data, error } = await sb.storage.from('biz-docs').createSignedUrl(pth, 600); if (error) { toast('파일을 열 수 없습니다: ' + error.message); return; } urls.push(data.signedUrl); }
      const layer = el('div', { className: 'dc-view', onclick: (e) => { if (e.target === layer) layer.remove(); } }, [
        el('div', { className: 'bar' }, [el('span', { text: `${d.kind} · ${d.title || ''} (${pages.length}장 — 이미지를 누르면 확대/축소)` }), el('button', { className: 'btn sm', type: 'button', text: '닫기 (Esc)', onclick: () => layer.remove() })]),
        d.data?.fields && el('dl', { className: 'dc-bz' }, BIZ_FIELDS.filter(([k]) => d.data.fields[k]).flatMap(([k, l]) => [el('dt', { text: l }), el('dd', { text: d.data.fields[k] })])),
        ...urls.map((u) => el('img', { src: u, alt: d.kind, onclick: (e) => e.target.classList.toggle('big') }))].filter(Boolean));
      const esc = (e) => { if (e.key === 'Escape') { layer.remove(); document.removeEventListener('keydown', esc, true); } };
      document.addEventListener('keydown', esc, true); document.body.append(layer);
    }
    async function remove(d) {
      if (!confirm(`${d.kind}(${d.title || ''})을 삭제할까요? 변환본이 지워집니다.`)) return;
      const pages = d.data?.pages || (d.file_path ? [d.file_path] : []);
      const { error } = await sb.from('documents').delete().eq('id', d.id);
      if (error) { toast('삭제 실패: ' + error.message); return; }
      if (pages.length) await sb.storage.from('biz-docs').remove(pages);
      await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `${d.kind} 삭제` });
      toast('삭제됨'); open(co.id, back);
    }
    const list = D.dc.filter((d) => DOC_KINDS.includes(d.kind) && d.data?.mode !== 'quote'); // 작성한 견적서는 정보·기록 탭의 '견적서'에서
    box.append(el('div', { className: 'sec-t', text: '서류 (견적서·계약서는 PDF 글자만 저장 · 사업자등록증은 저용량 이미지)' }),
      ...(list.length ? list.map((d) => el('div', { className: 'dc-row' }, [el('b', { text: d.kind }), el('span', { className: 'sub', text: `${d.title || ''} · ${kst(d.created_at)}${d.data?.bytes ? ` · ${(d.data.bytes / 1024).toFixed(0)}KB` : ''}` }),
        el('button', { className: 'btn sm', type: 'button', text: '크게 보기', onclick: () => view(d) }), el('button', { className: 'btn sm ghost', type: 'button', text: '삭제', onclick: () => remove(d) })])) : [el('div', { className: 'dr-empty', text: '올린 서류가 없습니다.' })]),
      status,
      el('div', { className: 'dc-up' }, [el('button', { className: 'btn', type: 'button', text: '+ 견적서 (PDF)', onclick: () => pick('견적서') }),
        el('button', { className: 'btn', type: 'button', text: '+ 사업자등록증 (AI 자동 입력)', onclick: () => pick('사업자등록증') }),
        el('button', { className: 'btn', type: 'button', text: '+ 계약서 (PDF · 선택, 원본은 로컬 보관)', onclick: () => pick('계약서') })]));
    box.pick = pick;
    return box;
  }

  // 상세 상단 한 줄 요약: 최근 결제 · 재계약 D-day · 남은 실행량 · 체크리스트
  function summaryView(co, D) {
    if (co.stage !== '결제') return el('div', { className: 'dr-sum' }, [
      co.lead_source === 'expo-event' ? sumItem('담당자', co.rep_name || '—') : sumItem(co.lead_source === 'expo' ? '창업 상태' : '업종', (co.lead_source === 'expo' ? co.founder_status : co.category) || '—'), sumItem('영업 담당', co.sales_owner_name || '미배정'), sumItem('연락처', co.phone || co.store_phone || '—'), sumItem('최근 기록', D.ev.length ? kst(D.ev[D.ev.length - 1].created_at) : '없음')]);
    const last = D.ct[0];
    const renew = D.ct.map((c) => c.renew_due).filter(Boolean).sort().pop();
    const dd = renew ? Math.round((new Date(renew) - new Date(todayKst())) / 864e5) : null;
    const cur = D.dl.filter((d) => !last || d.contract_id === last.id || !d.contract_id);
    const left = cur.reduce((s, d) => s + Math.max(0, (Number(d.planned) || 0) - (Number(d.done) || 0)), 0);
    const ck = checks(co, D).filter(([, v]) => v !== null);
    return el('div', { className: 'dr-sum' }, [
      sumItem('최근 결제', last?.paid_at ? `${String(last.paid_at).slice(2, 10).replace(/-/g, '.')} · ${won(last.amount_won)}` : '—'),
      sumItem('재계약', renew ? (dd < 0 ? `${-dd}일 지남` : `D-${dd}`) : '—', dd != null && dd <= 30 ? 'warn' : ''),
      sumItem('남은 실행량', cur.length ? `${left.toLocaleString()}건 · ${cur.length}개 항목` : '—'),
      sumItem('체크리스트', `${ck.filter(([, v]) => v).length}/${ck.length}`, ck.every(([, v]) => v) ? 'ok' : ''),
    ]);
  }
  const sumItem = (k, v, cls = '') => el('div', { className: 'dr-si ' + cls }, [el('small', { text: k }), el('b', { text: v })]);

  const sec = (title, kids) => el('div', { className: 'dr-sec' }, [el('div', { className: 'sec-t', text: title }), ...[].concat(kids)]);
  const table = (head, rows, numCols = [], leftCols = []) => rows.length ? el('table', { className: leftCols.length ? 'dr-tbl' : 'dr-tbl fit' }, [
    el('thead', {}, el('tr', {}, head.map((h, i) => el('th', { className: leftCols.includes(i) ? 'l' : '', text: h })))),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((v, i) => el('td', { className: [numCols.includes(i) && 'num', leftCols.includes(i) && 'l'].filter(Boolean).join(' ') }, v instanceof Node ? v : String(v ?? '—'))))))]) : el('div', { className: 'dr-empty', text: '기록이 없습니다.' });

  // 네이버 플레이스 URL → 업체명·주소·전화·업종
  async function naverLookup(url) {
    const { data, error } = await sb.functions.invoke('naver-place', { body: { url } });
    if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch {} throw new Error(msg); }
    return data;
  }
  // 가져온 값과 다른 칸만 보여주고 고른 칸만 채움 (저장은 사용자가)
  function naverButton(getUrl, F, onApply, opt = {}) {
    const box = el('div', { className: 'nv-diff', hidden: true });
    const btn = el('button', { className: 'btn sm', type: 'button', text: '네이버에서 최신화', onclick: run });
    async function run() {
      const url = getUrl().trim();
      if (!/naver/i.test(url)) { toast('네이버 지도 링크를 먼저 넣어주세요 (naver.me 공유 링크도 됩니다)'); return; }
      btn.disabled = true; btn.textContent = '가져오는 중…';
      try {
        const r = await naverLookup(url);
        const MAP = [['name', '업체명', r.name], ['address', '주소', r.address], ['store_phone', '매장 연락처', r.phone], ['category', '업종', r.category]];
        const diff = MAP.filter(([k, , v]) => v && F[k] && F[k].value.trim() !== v);
        if (!diff.length) { box.hidden = true; toast('네이버 정보와 같습니다'); return; }
        if (opt.autoApply) { // 새로 등록할 때: 빈 칸은 바로 채움, 이미 쓴 업체명은 그대로
          let n = 0; diff.forEach(([k, , v]) => { if (k === 'name' && F.name.value.trim()) return; F[k].value = k === 'store_phone' ? fmtPhone(v) : v; F[k].classList?.add('chg'); n++; });
          box.hidden = true; toast(`네이버에서 ${n}칸 채움 (${diff.map(([, l]) => l).join('·')})`); onApply?.(n); return;
        }
        const checks = diff.map(([k, label, v]) => { const cb = el('input', { type: 'checkbox', checked: k !== 'name' || !F.name.value.trim() }); return { k, v, cb, row: el('label', { className: 'nv-row' }, [cb, el('b', { text: label }), el('span', { className: 'old', text: F[k].value.trim() || '(비어 있음)' }), el('span', { text: '→' }), el('span', { className: 'new', text: v })]) }; });
        box.hidden = false;
        box.replaceChildren(el('div', { className: 'nv-h', text: `네이버 정보와 다른 칸 ${diff.length}개 — 바꿀 칸만 고르세요` }), ...checks.map((c) => c.row),
          el('div', { className: 'nv-btns' }, [el('button', { className: 'btn sm ghost', type: 'button', text: '닫기', onclick: () => { box.hidden = true; } }),
            el('button', { className: 'btn sm primary', type: 'button', text: '선택한 칸 채우기', onclick: () => {
              let n = 0; checks.forEach((c) => { if (c.cb.checked) { F[c.k].value = c.v; F[c.k].classList.add('chg'); F[c.k].dispatchEvent(new Event('input', { bubbles: true })); n++; } });
              box.hidden = true; onApply?.(n);
            } })]));
      } catch (e) { toast('네이버 정보 가져오기 실패: ' + e.message); }
      finally { btn.disabled = false; btn.textContent = '네이버에서 최신화'; }
    }
    return { btn, box };
  }

  function infoForm(co) {
    const F = {};
    const client = co.stage === '결제', expo = co.lead_source === 'expo';
    const input = (k, label, opts = {}) => {
      const tel = k === 'phone' || k === 'store_phone', type = opts.type || (tel ? 'tel' : null);
      F[k] = el(opts.area ? 'textarea' : 'input', { className: 'fi', value: tel ? fmtPhone(co[k]) ?? '' : co[k] ?? '', placeholder: opts.ph || (tel ? '010-0000-0000' : ''), ...(type ? { type } : {}) });
      const ctl = k === 'address' ? el('div', { className: 'nv-line' }, [F[k], addrButton(F[k])]) : F[k];
      return el('label', { className: opts.wide ? 'wide' : '' }, [el('span', { className: 'lbl', text: label }), ctl]); };
    const select = (k, label, options, blank = '—') => { F[k] = el('select', { className: 'fi' }, [el('option', { value: '', text: blank }), ...options.map(([v, t]) => el('option', { value: v, text: t, selected: (co[k] ?? '') === v }))]); return el('label', {}, [el('span', { className: 'lbl', text: label }), F[k]]); };
    const ownerSel = (k, nameKey, label) => {
      const cur = co[k] || '';
      const s = el('select', { className: 'fi' }, [el('option', { value: '', text: co[nameKey] && !co[k] ? `${co[nameKey]} (계정 없음)` : '미배정' }),
        ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === cur }))]);
      F[k] = s;
      if (k === 'sales_owner') { s.disabled = !IS_MASTER; s.classList.add('master'); return el('label', {}, [el('span', { className: 'lbl' }, [label, masterTag()]), s]); }
      return el('label', {}, [el('span', { className: 'lbl', text: label }), s]);
    };
    const saveBtn = el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: save });
    const markDirty = (e) => { if (!e.target.isConnected || !saveBtn.isConnected) return; state.dirty = true; saveBtn.textContent = '저장 (Ctrl+S)'; saveBtn.classList.add('dirty'); };
    queueMicrotask(() => Object.values(F).forEach((x) => { x.addEventListener('input', markDirty); x.addEventListener('change', markDirty); }));
    state.saveInfo = save;
    const TEXT = ['name', 'brand', 'phone', 'store_phone', 'email', 'address', 'map_url', 'rep_name', 'rep_note', 'category', 'notes', 'wish'];
    async function save() {
      const patch = {};
      TEXT.forEach((k) => { if (!F[k]) return; let v = F[k].value.trim() || null; if (v && (k === 'phone' || k === 'store_phone')) v = fmtPhone(v); if ((co[k] ?? null) !== v) patch[k] = v; });
      ['service_type', 'customer_type', 'run_status', 'expo_event_id', 'founder_status'].forEach((k) => { if (!F[k]) return; const v = F[k].value || null; if ((co[k] ?? null) !== v) patch[k] = v; });
      ['sales_owner'].forEach((k) => {
        if (!F[k]) return; const v = F[k].value || null; if ((co[k] ?? null) === v) return;
        patch[k] = v; const nk = k + '_name'; if (v) patch[nk] = admins[v]; else if (co[k]) patch[nk] = null; // 계정→미배정으로 바꾸면 이름도 비움
      });
      if (client && F.run_status && !F.run_status.value) delete patch.run_status;
      if (!Object.keys(patch).length) { state.dirty = false; toast('바뀐 내용이 없습니다'); return; }
      if (patch.name === null) { toast('업체명은 비울 수 없습니다'); return; }
      if (patch.name) patch.name_key = keyOf(patch.name);
      saveBtn.disabled = true;
      const { error } = await sb.from('companies').update(patch).eq('id', co.id);
      saveBtn.disabled = false;
      if (error) { toast('저장 실패: ' + error.message); return; }
      await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: changeBody(co, patch) });
      state.dirty = false;
      toast('저장됨');
      reload();
      open(co.id, 'info');
    }
    const nv = naverButton(() => F.map_url.value, F, (n) => toast(`${n}칸 채움 — 저장을 눌러 반영하세요`));
    const mapRow = el('label', { className: 'wide' }, [el('span', { className: 'lbl', text: '네이버 지도 링크' }),
      el('div', { className: 'nv-line' }, [(F.map_url = el('input', { className: 'fi', value: co.map_url ?? '', placeholder: 'https://naver.me/… 또는 map.naver.com 링크' })), nv.btn])]);
    const evOpts = EVENTS.map((e) => [e.id, evLabel(e)]);
    const fields = client ? [
      input('name', '업체명'), input('brand', '브랜드'),
      select('service_type', '구분', SVC.map((v) => [v, svcName(v)]), '구분 선택'), select('customer_type', '고객 유형', CT.map((v) => [v, `${v} · ${CT_HINT[v]}`]), '유형 선택'), (() => { const x = select('run_status', '계약 상태', ['진행 중', '홀딩', ...ENDED].map((v) => [v, v])); return x; })(),
      ownerSel('sales_owner', 'sales_owner_name', '영업 담당'),
      input('phone', '대표 연락처'), input('store_phone', '매장 연락처'),
      input('rep_name', '대표자'), input('rep_note', '대표 특징'),
      mapRow, nv.box, input('address', '주소', { wide: true }),
      input('category', '업종'), input('email', '이메일'),
      input('notes', '특이사항', { area: true, wide: true }),
    ] : co.lead_source === 'expo-event' ? [
      input('name', '브랜드'), input('rep_name', '담당자'),
      input('phone', '연락처'), input('email', '이메일'),
      ownerSel('sales_owner', 'sales_owner_name', '영업 담당'), input('category', '업종'),
      input('notes', '신청 내용 (인스타그램·해시태그·홍보 문구)', { area: true, wide: true }),
    ] : expo ? [
      input('name', '업체명 (없으면 성함)'), input('rep_name', '성함'),
      select('expo_event_id', '행사', evOpts, '행사 미지정'), select('founder_status', '창업 상태', FOUNDER.map((v) => [v, v])),
      input('phone', '연락처'), ownerSel('sales_owner', 'sales_owner_name', '영업 담당'),
      input('wish', '희망 업종·지역', { wide: true, ph: '예: 카페 · 수원 영통' }),
      mapRow, nv.box, input('address', '주소', { wide: true }), input('category', '업종'), input('store_phone', '매장 연락처'),
      input('notes', '현장 메모', { area: true, wide: true }),
    ] : [
      input('name', '업체명'), input('rep_name', '대표자'),
      input('phone', '대표 연락처'), input('store_phone', '매장 연락처'),
      ownerSel('sales_owner', 'sales_owner_name', '영업 담당'), input('category', '업종'),
      mapRow, nv.box, input('address', '주소', { wide: true }),
      input('notes', '메모', { area: true, wide: true }),
    ];
    return sec('기본 정보', [
      el('div', { className: 'dr-grid' }, fields),
      el('div', { className: 'actions' }, [co.map_url ? el('a', { className: 'btn', href: co.map_url, target: '_blank', rel: 'noopener', text: '지도 열기' }) : el('span'), saveBtn]),
    ]);
  }
  // 변경 이력: 정보 수정 때 '칸: 이전 → 새 값'을 기록 (company_events.body 여러 줄) → 업체 상세 [변경 이력]에서 타임라인으로 봄
  const CHG_LBL = { name: '업체명', brand: '브랜드', phone: '대표 연락처', store_phone: '매장 연락처', email: '이메일', address: '주소', map_url: '네이버 링크', rep_name: '대표자', rep_note: '대표 특징', category: '업종', notes: '특이사항', wish: '희망 업종·지역',
    service_type: '구분', customer_type: '고객 유형', run_status: '계약 상태', expo_event_id: '행사', founder_status: '창업 상태', sales_owner: '영업 담당', manager_owner: '관리 담당' };
  const chgVal = (k, v) => { if (v == null || v === '') return '(비어 있음)'; if (k === 'sales_owner' || k === 'manager_owner') return admins[v] || '(계정 없음)'; if (k === 'expo_event_id') return evLabel(evById(v)); const t = String(v).replace(/\s+/g, ' '); return t.length > 40 ? t.slice(0, 40) + '…' : t; };
  function changeBody(co, patch) {
    const lines = Object.keys(patch).filter((k) => CHG_LBL[k]).map((k) => `${CHG_LBL[k]}: ${chgVal(k, co[k])} → ${chgVal(k, patch[k])}`);
    return '정보 수정' + (lines.length ? '\n' + lines.join('\n') : '');
  }
  const HIST_KIND = [['info', '정보', /^정보 수정|^영업 담당|^보관/], ['status', '상태·단계', /^(단계|계약 상태|확인 완료)/], ['pay', '결제·계약', /^(재계약|결제|세금계산서|계약|인수인계)/], ['camp', '체험단·가이드', /^(체험단|리뷰노트|가이드라인)/]];
  const histKind = (b) => (HIST_KIND.find(([, , re]) => re.test(b)) || ['etc', '기타'])[0];
  function historyView(evs) {
    const sys = evs.filter((e) => e.kind === 'system').slice().reverse();
    if (!sys.length) return null;
    const wrap = el('div', { className: 'hist-list' });
    let filter = 'all';
    const chips = el('div', { className: 'hist-chips' });
    const draw = () => {
      [...chips.children].forEach((b) => b.classList.toggle('on', b.dataset.k === filter));
      const rows = sys.filter((e) => filter === 'all' || histKind(e.body) === filter);
      let lastDay = '';
      wrap.replaceChildren(...(rows.length ? rows.flatMap((e) => {
        const [head, ...detail] = String(e.body).split('\n'), day = kstDay(e.created_at), out = [];
        if (day !== lastDay) { lastDay = day; out.push(el('div', { className: 'hist-day', text: day })); }
        out.push(el('div', { className: 'hist-it k-' + histKind(e.body) }, [
          el('div', { className: 'hist-h' }, [el('b', { text: head }), el('small', { text: `${admins[e.actor] || '시스템'} · ${new Date(e.created_at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' })}` })]),
          ...detail.map((l) => { const m = l.match(/^(.*?): (.*) → (.*)$/); return m ? el('div', { className: 'hist-d' }, [el('span', { className: 'hl', text: m[1] }), el('s', { text: m[2] }), el('span', { text: '→' }), el('b', { text: m[3] })]) : el('div', { className: 'hist-d', text: l }); }),
        ]));
        return out;
      }) : [el('div', { className: 'dr-empty', text: '해당하는 이력이 없습니다.' })]));
    };
    [['all', `전체 ${sys.length}`], ...HIST_KIND.map(([k, l]) => [k, l])].forEach(([k, l]) => { const b = el('button', { type: 'button', className: 'hist-chip', text: l, onclick: () => { filter = k; draw(); } }); b.dataset.k = k; chips.append(b); });
    draw();
    return sec('변경 이력', [chips, wrap]);
  }
  function eventsView(co, evs) {
    const list = el('div', { className: 'dr-ev' }, evs.length ? evs.map((e) => e.kind === 'system'
      ? el('div', { className: 'sys', text: `${String(e.body).split('\n')[0]} · ${admins[e.actor] || ''} ${kst(e.created_at)}` })
      : el('div', { className: 'msg' + (e.actor === me ? ' mine' : '') }, [el('div', { className: 'msg-meta' }, [el('b', { text: admins[e.actor] || '관리자' }), kst(e.created_at)]), el('div', { className: 'bubble', text: e.body })]))
      : [el('div', { className: 'dr-empty', text: '아직 기록이 없습니다. 통화·미팅 내용을 남겨보세요.' })]);
    const input = el('textarea', { className: 'fi', rows: 2, placeholder: '상담 내용 남기기 (Enter 저장 · Shift+Enter 줄바꿈)' });
    const send = async () => {
      const body = input.value.trim(); if (!body) return;
      input.disabled = true;
      const { error } = await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'note', body });
      input.disabled = false;
      if (error) { toast('기록 실패: ' + error.message); return; }
      open(co.id, 'info');
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    return sec('상담 기록', [list, input]);
  }
  function contractsView(cts) {
    return sec(`계약 이력 ${cts.length}건`, table(['구분', '결제일', '금액', '기간', '재계약 예정', '결제·세금계산서', '메모'],
      cts.map((c) => [c.kind || '—', day(c.paid_at), won(c.amount_won), c.period_text || (c.period_months ? c.period_months + '개월' : '—'), day(c.renew_due),
        [c.pay_method, c.tax_invoice].filter(Boolean).join(' · ') || '—', c.memo || c.owner_name || '—']), [2], [6]));
  }
  // 실행 항목 라벨 통일(2026-12-18~): 같은 작업의 예전 이름('영수증 리뷰'·'인스타 타겟'·'플레이스 SA')도 한 라벨로 — 저장된 이름은 그대로 둠
  const ITEM_LABEL = [['체험단', /^체험단$/], ['영수증', /^영수증(\s*리뷰)?$/], ['기자단', /^기자단$/], ['타겟팅', /^(인스타\s*)?타겟(팅)?$/], ['SA', /^(플레이스\s*)?SA$/i], ['SEO', /^SEO$/i]];
  const itemLabel = (s) => { const t = String(s || '').trim(); return ITEM_LABEL.find(([, re]) => re.test(t))?.[0] || t; };
  // 같은 작업은 모든 계약을 한 줄로 합산(계약·완료·잔여). 체험단(회차)만 체험단이 있는 가장 최근 계약 줄
  function deliverablesView(D) {
    const order = [...D.ct].sort((a, b) => String(b.paid_at || '').localeCompare(String(a.paid_at || ''))).map((c) => c.id), rank = (d) => { const i = order.indexOf(d.contract_id); return i < 0 ? order.length : i; };
    const top = Math.min(...D.dl.filter((d) => itemLabel(d.item) === '체험단').map(rank));
    const groups = new Map();
    D.dl.filter((d) => itemLabel(d.item) !== '체험단' || rank(d) === top).forEach((d) => {
      const k = itemLabel(d.item), g = groups.get(k) || { p: null, dn: 0 };
      if (d.planned != null) g.p = (g.p || 0) + (Number(d.planned) || 0);
      g.dn += Number(d.done) || 0; groups.set(k, g);
    });
    const keys = [...groups.keys()].sort((a, b) => { const ia = PKG_DEFAULT.indexOf(a), ib = PKG_DEFAULT.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    return sec(`실행 항목 ${keys.length}개`, table(['항목', '계약 수량', '완료', '잔여', '진행'],
      keys.map((k) => { const { p, dn } = groups.get(k), pl = p || 0; const bar = el('div', { className: 'bar' }, el('i')); bar.firstChild.style.width = pl ? Math.min(100, dn / pl * 100) + '%' : '0';
        return [k, p ?? '—', dn, pl ? Math.max(0, pl - dn) : '—', bar]; }), [1, 2, 3], [4]));
  }
  // 작업 기록 (2026-12-14~): 작업 = '종류-n차'(같은 종류 안 순서, 화면에서만 계산) · 수량 = 그 작업 요청 수량/계약 수량(수량 수정은 늘어난 만큼) · 실행사
  //   상태 = 캘린더 사이드 탭과 같은 자동 규칙(수량 꽉 참 = 완료 · 완료 예정일 안 지난 작업 = 요청 · 한 0 = 보유 · 그 밖 = 잔여) — 사이드 칸이 없는 종류는 기록 상태 그대로
  //   실행일 = scheduled_on · 완료 예정일 = done_on(더블클릭으로 고침)
  const SIDE_KIND = [['영수증', /영수증/], ['기자단', /기자단/], ['SEO', /seo/i], ['SA', /(^|\s)SA\b/i], ['인스타', /인스타|^타겟팅/]];
  const SIDE_C = { 보유: '#71717A', 요청: '#D97706', 완료: '#16A34A', 잔여: '#2563EB' };
  const workKind = (w) => { const t = String(w.item || w.title || ''); const k = SIDE_KIND.find(([, re]) => re.test(t)); return k ? { k: k[0], side: true } : { k: t.replace(/\s*\d+\s*차.*$/, '').trim() || '기타', side: false }; };
  function worksView(co, D, redraw) {
    const wks = D.wk, num = (v) => Number(v) || 0;
    // 종류별: 계약 수량(최근 계약 줄) · 오래된 기록부터 차수 · 요청 수량
    const last = D.ct[0], cur = D.dl.filter((x) => !last || x.contract_id === last.id || !x.contract_id);
    const plan = {}, got = {}; cur.forEach((x) => { if (x.item === '체험단') return; const { k } = workKind(x); plan[k] = (plan[k] || 0) + num(x.planned); got[k] = (got[k] || 0) + num(x.done); });
    const t0 = todayKst(), busy = (k) => wks.some((w) => w.item !== '체험단' && workKind(w).k === k && String(w.done_on || '').slice(0, 10) >= t0);
    const stOf = (k) => { const pl = plan[k] || 0, dn = got[k] || 0; return pl > 0 && dn >= pl ? '완료' : busy(k) ? '요청' : !pl ? '' : dn === 0 ? '보유' : '잔여'; };
    const info = new Map(), run = {};
    [...wks].sort((a, b) => String(a.scheduled_on || '').localeCompare(String(b.scheduled_on || '')) || String(a.created_at || '').localeCompare(String(b.created_at || ''))).forEach((w) => {
      const { k, side } = workKind(w), r = (run[k] ||= { n: 0, done: 0, plan: plan[k] || 0 }); r.n++;
      const m = String(w.qty ?? '').match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
      let qty = w.qty || '—';
      if (m && w.status === '수량 수정') { const req = +m[1] - r.done; r.done = +m[1]; r.plan = +m[2]; qty = `${req}/${r.plan}`; }
      else if (/^\s*\d+\s*$/.test(String(w.qty ?? '')) && r.plan) { r.done += +w.qty; qty = `${+w.qty}/${r.plan}`; }
      info.set(w, { k, side, n: r.n, qty });
    });
    const stEl = (k) => { const v = stOf(k);
      const x = el('span', { className: 'wk-st' + (v ? ' on' : ''), text: v || '—', title: `${k} 상태 · 자동(체험단 사이드 탭과 같음)` });
      x.style.setProperty('--c', SIDE_C[v] || 'var(--t4)'); return x; };
    const dueEl = (w) => {
      const t = el('span', { className: 'wk-due' + (w.done_on ? '' : ' none'), text: w.done_on ? day(w.done_on) : '—', title: '더블클릭해서 완료 예정일 고치기' });
      t.ondblclick = () => {
        const inp = el('input', { type: 'date', className: 'wk-date', value: w.done_on ? String(w.done_on).slice(0, 10) : '' });
        let fin = false;
        const save = async () => {
          if (fin) return; fin = true;
          const nv = inp.value || null;
          if (nv === (w.done_on ? String(w.done_on).slice(0, 10) : null)) { inp.replaceWith(t); return; }
          inp.disabled = true;
          const { error } = await sb.from('work_logs').update({ done_on: nv }).eq('id', w.id);
          if (error) { toast('완료 예정일 저장 실패: ' + error.message); inp.replaceWith(t); return; }
          w.done_on = nv; toast('완료 예정일 저장'); redraw();
        };
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { fin = true; inp.replaceWith(t); } };
        inp.onblur = save;
        t.replaceWith(inp); inp.focus();
      };
      return t;
    };
    const tb = table(['작업', '수량', '실행사', '상태', '실행일', '완료 예정일'],
      wks.slice(0, 50).map((w) => { const f = info.get(w);
        return [`${f.k}-${f.n}차`, f.qty, w.vendor || '—', f.side ? stEl(f.k) : (w.status || '—'), day(w.scheduled_on), dueEl(w)]; }), [1]);
    if (tb.tagName === 'TABLE') tb.classList.add('wk-tbl');
    return sec(`작업 기록 ${wks.length}건`, el('div', { className: 'wk-scroll' }, tb));
  }
  function holdsView(hds) {
    return hds.length ? sec(`홀딩 ${hds.length}건`, table(['시작일', '진행 회차', '총 회차', '사유'], hds.map((h) => [day(h.started_at), h.progress || '—', h.total_rounds || '—', h.reason || '—']), [1, 2], [3])) : null;
  }
  // ── 체험단 회차 · 명단 ──
  // 명단 붙여넣기: 옥미정 명단.txt 형식(----------7---------- 몇 팀 : 5팀 / 리뷰기간 : 4주 / 리뷰노트 마감일 ~ 8월 22일 + 블로거 블록)을 그대로 받는다
  const ROUND_STATES = ['모집', '진행', '완료'];
  const ROUND_COLOR = { 모집: 'var(--accent)', 진행: '#D97706', 완료: '#16A34A', 추가: '#7C3AED', 취소: '#A1A1AA', 홀딩: '#A1A1AA' };
  function parseRoster(text, baseYear) {
    const rounds = []; let cur = null;
    const lines = String(text).replace(/\r/g, '').split('\n');
    const flush = (block) => {
      const ls = block.map((x) => x.trim()).filter((x) => x && x !== '.');
      if (!ls.length) return;
      const urls = ls.filter((x) => /^https?:\/\//.test(x)), ph = ls.find((x) => /^0\d{1,2}[- ]?\d{3,4}[- ]?\d{4}$/.test(x.replace(/\s/g, '')));
      const words = ls.filter((x) => !/^https?:\/\//.test(x) && x !== ph);
      if (!urls.length && !ph) return; // 블로거 블록이 아님 (메모 줄)
      const post = urls.find((u) => /\/\d{6,}/.test(u)) || null, blog = urls.find((u) => u !== post) || null;
      (cur || (cur = { label: null, people: [] }, rounds.push(cur), cur)).people.push({ nickname: words[0] || null, name: words[1] || null, phone: ph || null, blog_url: blog, post_url: post });
    };
    let block = [];
    for (const raw of lines) {
      const l = raw.trim();
      const h = l.match(/^-{3,}\s*(\d+(?:-\d+)?)\s*-{3,}(.*)$/);
      if (h) { flush(block); block = []; cur = { label: h[1], people: [] }; rounds.push(cur); const t = h[2].match(/(\d+)\s*팀/); if (t) cur.teams = +t[1]; continue; }
      const w = l.match(/리뷰\s*기간\s*:?\s*(\d+)\s*주/); if (w && cur) { cur.weeks = +w[1]; continue; }
      const d = l.match(/마감일?\s*~?\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/); if (d && cur) { cur.deadline = `${baseYear}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`; continue; }
      const t2 = l.match(/몇\s*팀\s*:?\s*(\d+)/); if (t2 && cur) { cur.teams = +t2[1]; continue; }
      if (!l || l === '.') { flush(block); block = []; } else block.push(l);
    }
    flush(block);
    return rounds.filter((r) => r.people.length || r.label);
  }
  let openRound = null;
  function roundsView(co, D) {
    const box = el('div', { className: 'dr-sec' });
    const today = todayKst();
    const addDays = (d, n) => dayAdd(d, n);
    const draw = async () => {
      const rds = [...D.rd].sort((a, b) => (a.round_no ?? 0) - (b.round_no ?? 0) || String(a.created_at).localeCompare(b.created_at));
      const ids = rds.map((r) => r.id);
      const { data: ros } = ids.length ? await sb.from('roster').select('*').in('round_id', ids).order('created_at') : { data: [] };
      const byRound = {}; (ros || []).forEach((p) => (byRound[p.round_id] = byRound[p.round_id] || []).push(p));
      const total = rds.find((r) => r.total_rounds)?.total_rounds || D.dl.find((d) => d.item === '체험단')?.planned || null;
      const doneN = rds.filter((r) => r.state === '완료').length;
      const head = el('div', { className: 'rd-head' }, [
        el('div', {}, [el('b', { text: `${doneN}${total ? ' / ' + total : ''}회차 완료` }), co.recruit_days?.length ? el('span', { className: 'sub', text: ` · 매월 ${co.recruit_days.join(', ')}일 모집` }) : null]),
        el('button', { className: 'btn', type: 'button', text: '명단 붙여넣기', onclick: () => pasteBox.hidden = !pasteBox.hidden }),
        el('button', { className: 'btn primary', type: 'button', text: '+ 회차 추가', onclick: () => addForm.hidden = !addForm.hidden }),
      ]);
      // 회차 추가
      const nextNo = (rds.reduce((m, r) => Math.max(m, r.round_no || 0), 0) || 0) + 1;
      const A = { no: el('input', { className: 'fi', type: 'number', value: nextNo }), on: el('input', { className: 'fi', type: 'date', value: today }), teams: el('input', { className: 'fi', type: 'number', value: 5 }),
        weeks: el('input', { className: 'fi', type: 'number', value: 4 }), deadline: el('input', { className: 'fi', type: 'date', value: addDays(today, 28) }), memo: el('input', { className: 'fi', placeholder: '예: 화요일 모집 체크 해제' }) };
      const syncDl = () => { if (A.on.value && A.weeks.value) A.deadline.value = addDays(A.on.value, Number(A.weeks.value) * 7); };
      A.on.oninput = syncDl; A.weeks.oninput = syncDl;
      const addForm = el('div', { className: 'rd-form', hidden: true }, [el('div', { className: 'dr-grid rd-grid' }, [lab('회차', A.no), lab('모집일', A.on), lab('팀 수', A.teams), lab('리뷰 기간(주)', A.weeks), lab('리뷰 마감일', A.deadline), lab('메모', A.memo)]),
        el('div', { className: 'gd-btns' }, [el('button', { className: 'btn primary', type: 'button', text: '회차 저장', onclick: async () => {
          const no = Number(A.no.value) || nextNo;
          const { data, error } = await sb.from('rounds').insert({ company_id: co.id, round_no: no, round_label: String(no), total_rounds: total, state: '모집', recruit_on: A.on.value || null, teams: Number(A.teams.value) || null,
            review_weeks: Number(A.weeks.value) || null, deadline: A.deadline.value || null, memo: A.memo.value.trim() || null }).select().single();
          if (error) { toast('저장 실패: ' + error.message); return; }
          D.rd.push(data); openRound = data.id;
          await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `체험단 ${no}회차 등록 (모집일 ${A.on.value || '-'})` });
          toast(`${no}회차 등록`); draw();
        } })])]);
      // 명단 붙여넣기 (여러 회차 한 번에)
      const ta = el('textarea', { className: 'fi', rows: 8, placeholder: '----------7---------- 몇 팀 : 5팀\n리뷰기간 : 4주\n리뷰노트 마감일 ~ 8월 22일\n\n쪼꼬\n황재원\n010-0000-0000\nhttps://blog.naver.com/아이디\nhttps://blog.naver.com/아이디/포스팅번호' });
      const pasteBox = el('div', { className: 'rd-form', hidden: true }, [ta, el('div', { className: 'gd-btns' }, [el('span', { className: 'sub', text: '회차 머리줄(----------7----------)이 있으면 그 회차로, 없으면 펼친 회차에 넣습니다.' }),
        el('button', { className: 'btn primary', type: 'button', text: '명단 저장', onclick: async () => {
          const parsed = parseRoster(ta.value, today.slice(0, 4));
          if (!parsed.some((p) => p.people.length)) { toast('블로거 정보를 찾지 못했습니다 (연락처나 블로그 주소가 있는 블록)'); return; }
          let added = 0;
          for (const p of parsed) {
            let rd = p.label ? D.rd.find((r) => String(r.round_label) === p.label || String(r.round_no) === p.label) : D.rd.find((r) => r.id === openRound);
            if (!rd) {
              const no = p.label ? Number(String(p.label).split('-')[0]) : nextNo;
              const { data, error } = await sb.from('rounds').insert({ company_id: co.id, round_no: no, round_label: p.label || String(no), total_rounds: total, state: p.people.every((x) => x.post_url) ? '완료' : '진행',
                teams: p.teams || null, review_weeks: p.weeks || null, deadline: p.deadline || null }).select().single();
              if (error) { toast('회차 저장 실패: ' + error.message); return; }
              D.rd.push(data); rd = data;
            } else if (p.teams || p.weeks || p.deadline) {
              const patch = { teams: p.teams ?? rd.teams, review_weeks: p.weeks ?? rd.review_weeks, deadline: p.deadline ?? rd.deadline };
              await sb.from('rounds').update(patch).eq('id', rd.id); Object.assign(rd, patch);
            }
            if (p.people.length) { const { error } = await sb.from('roster').insert(p.people.map((x) => ({ round_id: rd.id, ...x }))); if (error) { toast('명단 저장 실패: ' + error.message); return; } added += p.people.length; }
          }
          await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `체험단 명단 ${added}명 등록` });
          toast(`블로거 ${added}명 저장`); draw();
        } })])]);
      // 회차 목록
      const list = el('div', { className: 'rd-list' }, rds.length ? rds.map((r) => {
        const ppl = byRound[r.id] || [];
        const posted = ppl.filter((p) => p.post_url).length;
        const late = r.deadline && r.deadline < today && r.state !== '완료' && ppl.some((p) => !p.post_url);
        const pill = dot(r.state || '진행', ROUND_COLOR[r.state]);
        const row = el('button', { type: 'button', className: 'rd-row' + (openRound === r.id ? ' on' : '') + (late ? ' late' : ''), onclick: () => { openRound = openRound === r.id ? null : r.id; draw(); } }, [
          el('b', { text: `${r.round_label || r.round_no || '?'}회차` }), pill,
          el('span', { className: 'sub', text: [r.recruit_on && `모집 ${r.recruit_on.slice(5)}`, r.teams && `${r.teams}팀`, r.deadline && `마감 ${r.deadline.slice(5)}`].filter(Boolean).join(' · ') || (r.memo || '') }),
          el('span', { className: 'rd-post' + (late ? ' bad' : ''), text: ppl.length ? `포스팅 ${posted}/${ppl.length}` : '명단 없음' }),
        ]);
        if (openRound !== r.id) return row;
        const tbl = ppl.length ? el('table', { className: 'dr-tbl' }, [el('thead', {}, el('tr', {}, ['닉네임', '이름', '연락처', '블로그', '포스팅 링크', ''].map((h, i) => el('th', { className: i === 4 ? 'l' : '', text: h })))),
          el('tbody', {}, ppl.map((p) => {
            const inp = el('input', { className: 'fi rd-url', value: p.post_url || '', placeholder: '포스팅 링크 붙여넣기' });
            inp.onchange = async () => { const v = inp.value.trim() || null; const { error } = await sb.from('roster').update({ post_url: v }).eq('id', p.id); if (error) { toast('저장 실패'); return; } p.post_url = v; toast(v ? '포스팅 확인됨' : '링크 삭제'); draw(); };
            return el('tr', { className: !p.post_url && r.deadline && r.deadline < today ? 'late' : '' }, [
              el('td', { text: p.nickname || '—' }), el('td', { text: p.name || '—' }), el('td', { text: p.phone || '—' }),
              el('td', {}, p.blog_url ? el('a', { href: p.blog_url, target: '_blank', rel: 'noopener', text: '블로그' }) : '—'),
              el('td', { className: 'l' }, inp),
              el('td', {}, p.post_url ? el('a', { href: p.post_url, target: '_blank', rel: 'noopener', text: '열기' }) : el('span', { className: 'sub', text: r.deadline && r.deadline < today ? '마감 지남' : '대기' }))]);
          }))]) : el('div', { className: 'dr-empty', text: '명단이 없습니다. [명단 붙여넣기]로 블로거 정보를 넣으세요.' });
        const setState = (s) => async () => {
          const wasDone = r.state === '완료';
          const { error } = await sb.from('rounds').update({ state: s }).eq('id', r.id); if (error) { toast('저장 실패'); return; }
          r.state = s;
          const dlv = D.dl.find((d) => d.item === '체험단');
          if (dlv && (s === '완료') !== wasDone) { const done = Math.max(0, (Number(dlv.done) || 0) + (s === '완료' ? 1 : -1)); await sb.from('deliverables').update({ done }).eq('id', dlv.id); dlv.done = done; }
          await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `체험단 ${r.round_label || r.round_no}회차 → ${s}` });
          toast(`${r.round_label || r.round_no}회차 ${s}`); draw();
        };
        return el('div', { className: 'rd-open' }, [row,
          el('div', { className: 'rd-body' }, [
            el('div', { className: 'seg-tabs' }, ROUND_STATES.map((s) => el('button', { type: 'button', className: r.state === s ? 'on' : '', text: s, onclick: setState(s) }))),
            r.memo ? el('div', { className: 'sub', text: r.memo }) : null, tbl].filter(Boolean))]);
      }) : [el('div', { className: 'dr-empty', text: '등록된 회차가 없습니다. [+ 회차 추가] 또는 [명단 붙여넣기]로 시작하세요.' })]);
      box.replaceChildren(el('div', { className: 'sec-t', text: '체험단 회차 · 명단' }), head, addForm, pasteBox, list);
    };
    draw();
    return box;
  }

  // ── 가이드라인 7종 (행 = 버전, 종류별 최신이 현재본) ──
  // 종합·모집글은 칸 입력 → 체험단 참고사항과 합쳐 보낼 문구 자동 조립. 나머지는 양식 텍스트를 채워 저장
  const GUIDE_KINDS = ['종합', '모집글', '체험단', '영수증', '배포', '플레이스', '인스타 타겟'];
  const GUIDE_HINT = { 종합: '선정된 블로거에게 보내는 안내', 모집글: '체험단 모집 공고', 체험단: '본문에 어필할 참고사항 (종합·모집글에 자동 포함)', 영수증: '영수증 리뷰', 배포: '블로그 배포(기자단)', 플레이스: '플레이스·SA 세팅 자료', '인스타 타겟': '인스타그램 타겟 광고' };
  const GUIDE_TEMPLATE = {
    체험단: '※참고사항\n(아래 내용들을 참고해, 본문 내에 지속적으로 어필해 주세요 !)\n\n1. \n2. \n3. \n4. \n5. \n\n- 체험 시 제공 가능한 메뉴\n1. \n2. \n\n- 블로그 글 작성 시 주의할 점\n1. \n\n- 블로그 글 작성 시 반드시 포함해야 할 부분\n1. \n\n- 블로그 하단 태그\n#\n\n- 영업시간\nOPEN :\nBreak time :\nCLOSE :',
    영수증: '★영수증리뷰 가이드★\n\n1. 업체에 대한 장점/어필 내용\n- \n\n2. 경쟁업체 와의 차이점\n- \n\n3. 리뷰 작성에 대한 유의사항\n- \n\n4. 기타 요청사항\n- ',
    배포: '※ 블로그 배포 가이드라인\n<기본 설명>\n - 실제로 체험하지 않고, 사진+가이드라인을 전달하여 포스팅을 올리는 방식입니다.\n - 기자단 캠페인은 최소 배포 단위가 10건입니다.\n\n<포스팅 사진 관련>\n - 1개의 포스팅 당 10장의 사진이 필요합니다.\n\n<포스팅 내용 관련>\n★ 체험단 가이드라인과 내용이 같으면 "체험단과 동일"로 적어주세요.\n\n - 업체의 특징 (10개 이상)\n 1. \n\n - 강조 / 필수 기재 사항\n 1. \n\n - 금지 단어 및 주의 사항\n 1. \n\n - 포스팅 하단 태그\n #',
    플레이스: '※ 네이버 플레이스 및 SA 광고 세팅 가이드라인\n\n 1. 네이버 아이디 : \n 2. 비밀번호 : \n\n 3. 네이버 광고 아이디 : \n 4. 네이버 광고 비밀번호 : \n 5. 기초 정보 외 수정, 등록할 사항 (텍스트, 이미지) : \n 6. 사업자 등록증 사본 : ',
    '인스타 타겟': '※ 인스타그램 타겟팅 광고 가이드라인\n\n<썸네일 이미지 관련>\n 1. 썸네일로 사용될 사진 (가장 매력적인 사진 3~5장)\n 2. 원하는 컬러톤 : \n 3. 썸네일 문구 (1문장 + 업체명) : \n\n<광고 피드의 텍스트 관련>\n - ',
  };
  const FORM_FIELDS = {
    종합: [['store', '업체명'], ['address', '업체 주소'], ['booking', '예약 번호'], ['price', '체험권'], ['kw1', '필수 키워드'], ['kw2', '선택 키워드'], ['note', '특이사항 (줄마다 하나)', true]],
    모집글: [['area', '지역 명칭'], ['sub', '부제목'], ['store', '업체명'], ['address', '업체 주소'], ['price', '체험권'], ['kw1', '필수 키워드'], ['kw2', '선택 키워드'], ['note', '특이사항 (줄마다 하나)', true]],
  };
  function assemble(kind, v, campBody) {
    const notes = String(v.note || '').split('\n').map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith('-') ? x : '- ' + x)).join('\n');
    const camp = String(campBody || '').trim();
    if (kind === '종합') return [
      '안녕하세요 선정되신 것 축하드립니다!', '리뷰노트 선정 업체 참고사항 발송해 드립니다!', '', '＊참고사항', '',
      `업체명\t\t: ${v.store || ''}`, `업체 주소\t\t: ${v.address || ''}`, `예약 번호\t\t: ${v.booking || ''}`, `체험 금액\t\t: ${v.price || ''}`, '',
      `필수 키워드 : ${v.kw1 || ''}`, `선택 키워드 : ${v.kw2 || ''}`, '', '*특이사항 : ', notes, '', camp].join('\n').trim();
    return [`[지역 명칭]${v.area || ''}`, '', `부제목\t\t: ${v.sub || ''}`, `업체명\t\t: ${v.store || ''}`, `업체 주소\t\t: ${v.address || ''}`, `체험 금액\t\t: ${v.price || ''}`, '',
      `필수 키워드 : ${v.kw1 || ''}`, `선택 키워드 : ${v.kw2 || ''}`, '', '*특이사항 : ', notes, '', camp].join('\n').trim();
  }
  let guideKind = '종합';
  function guidesView(co, D) {
    const box = el('div', { className: 'dr-sec' });
    const draw = () => {
      const versions = D.gl.filter((g) => g.kind === guideKind);
      const cur = versions[0];
      const camp = D.gl.find((g) => g.kind === '체험단');
      const kinds = el('div', { className: 'gk' }, GUIDE_KINDS.map((k) => {
        const n = D.gl.filter((g) => g.kind === k).length;
        return el('button', { type: 'button', className: k === guideKind ? 'on' : '', onclick: () => { guideKind = k; draw(); } }, [k, el('span', { className: 'n', text: n ? 'v' + n : '—' })]);
      }));
      const status = el('div', { className: 'sub' }, cur ? `현재 v${versions.length} · ${kst(cur.created_at)} · ${admins[cur.created_by] || '관리자'}` : `아직 없음 · ${GUIDE_HINT[guideKind]}`);
      const save = async (body, fields) => {
        if (!String(body || '').trim()) { toast('내용을 입력하세요'); return; }
        if (cur && cur.body === body) { toast('바뀐 내용이 없습니다'); return; }
        const { data, error } = await sb.from('guidelines').insert({ company_id: co.id, kind: guideKind, body, fields: fields || null, created_by: me }).select().single();
        if (error) { toast('저장 실패: ' + error.message); return; }
        D.gl.unshift(data);
        await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `가이드라인(${guideKind}) v${versions.length + 1} 저장` });
        toast(`${guideKind} v${versions.length + 1} 저장됨`); draw();
      };
      const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('복사됨 — 카톡·메일에 붙여넣으세요'); } catch { toast('복사 실패: 글을 직접 선택해 복사하세요'); } };
      let editor;
      if (FORM_FIELDS[guideKind]) {
        const v = { store: co.name, address: co.address || '', booking: co.store_phone || co.phone || '', ...(cur?.fields || {}) };
        const inputs = {};
        const preview = el('textarea', { className: 'fi gd-preview', readOnly: true, rows: 14 });
        const refresh = () => { Object.entries(inputs).forEach(([k, i]) => { v[k] = i.value; }); preview.value = assemble(guideKind, v, camp?.body); };
        const grid = el('div', { className: 'dr-grid' }, FORM_FIELDS[guideKind].map(([k, label, area]) => {
          inputs[k] = el(area ? 'textarea' : 'input', { className: 'fi', value: v[k] || '', oninput: refresh, ...(area ? { rows: 3 } : {}) });
          return el('label', { className: area ? 'wide' : '' }, [el('span', { className: 'lbl', text: label }), inputs[k]]);
        }));
        refresh();
        editor = [grid,
          el('div', { className: 'lbl', text: camp ? `보낼 문구 (체험단 참고사항 v${D.gl.filter((g) => g.kind === '체험단').length} 포함)` : '보낼 문구 (체험단 참고사항을 먼저 작성하면 아래에 자동으로 붙습니다)' }),
          preview,
          el('div', { className: 'gd-btns' }, [el('button', { className: 'btn', type: 'button', text: '📋 복사', onclick: () => copy(preview.value) }),
            el('button', { className: 'btn primary', type: 'button', text: '새 버전으로 저장', onclick: () => { refresh(); save(preview.value, { ...v }); } })])];
      } else {
        const ta = el('textarea', { className: 'fi gd-text', rows: 16, value: cur?.body ?? GUIDE_TEMPLATE[guideKind] ?? '' });
        editor = [ta, el('div', { className: 'gd-btns' }, [
          !cur && el('span', { className: 'sub', text: '기본 양식이 채워져 있습니다. 빈칸을 채워 저장하세요.' }),
          el('button', { className: 'btn', type: 'button', text: '📋 복사', onclick: () => copy(ta.value) }),
          el('button', { className: 'btn primary', type: 'button', text: '새 버전으로 저장', onclick: () => save(ta.value) })].filter(Boolean))];
      }
      const history = versions.length > 1 && el('details', { className: 'gd-hist' }, [el('summary', { text: `이전 버전 ${versions.length - 1}개 (날짜별 보관)` }),
        ...versions.slice(1).map((g, i) => el('div', { className: 'gd-v' }, [
          el('div', { className: 'gd-vh' }, [el('b', { text: `v${versions.length - 1 - i}` }), el('span', { className: 'sub', text: `${kst(g.created_at)} · ${admins[g.created_by] || '관리자'}` }),
            el('button', { className: 'btn', type: 'button', text: '복사', onclick: () => copy(g.body) }),
            el('button', { className: 'btn', type: 'button', text: '이 버전으로 되돌리기', onclick: () => save(g.body, g.fields) })]),
          el('pre', { className: 'gd-pre', text: g.body })]))]);
      box.replaceChildren(el('div', { className: 'sec-t', text: '가이드라인' }), kinds, status, ...editor, history || el('span'));
    };
    draw();
    return box;
  }

  // ── 결제 체크리스트 (데이터로 자동 판정) ──
  function checksAll(co, D) {
    const last = D.ct[0];
    const cash = /현금|계좌|이체/.test(last?.pay_method || '');
    const hasDoc = (re) => D.dc.some((d) => re.test(d.kind));
    return [
      ['카드 정보 입력', cash ? null : D.cd.length > 0, cash ? '현금 결제 — 해당 없음' : '서류 탭에서 입력', 'docs'],
      ['견적서 업로드', hasDoc(/견적/), '[입력]으로 PDF 업로드 (글자만 저장)', 'docs'],
      ['모집글 가이드라인 작성', D.gl.some((g) => g.kind === '모집글' || g.kind === '종합'), '가이드라인 탭', 'docs'],
      ['사업자등록증 업로드', cash ? hasDoc(/사업자/) : (hasDoc(/사업자/) || null), cash ? '현금 결제 시 필수' : '현금 결제 시 필수 (카드면 선택)', 'docs'],
      ['세금계산서 발행', !last?.tax_invoice ? null : last.tax_invoice !== '발행 필요', last?.tax_invoice === '발행 완료' ? `발행 ${day(last.tax_invoice_at)}` : last?.tax_invoice || ''],
      ['인수인계 확인', !!last?.handover_at, last?.handover_at ? `${kst(last.handover_at)} 확인` : '관리 담당이 확인'],
    ];
  }
  // 지운 항목(companies.ck_hidden)은 판정·진행률에서 뺀다 — 체크리스트 아래 [되살리기]로 복구
  const DOC_PICK = { '견적서 업로드': '견적서', '사업자등록증 업로드': '사업자등록증' }; // 체크리스트에서 바로 파일 고르기
  const hiddenCk = (co) => co.ck_hidden || [];
  const checks = (co, D) => checksAll(co, D).filter(([label]) => !hiddenCk(co).includes(label));
  function checklistView(co, D) {
    const list = checks(co, D).filter(([, v]) => v !== null);
    const done = list.filter(([, v]) => v).length;
    const last = D.ct[0];
    const setHidden = async (arr, msg) => {
      const { error } = await sb.from('companies').update({ ck_hidden: arr }).eq('id', co.id);
      if (error) { toast('저장 실패: ' + error.message); return; }
      co.ck_hidden = arr; toast(msg); open(co.id, 'info');
    };
    const items = el('div', { className: 'ck-list' }, list.map(([label, ok, hint, go]) => el('div', { className: 'ck' + (ok ? ' ok' : '') }, [el('span', { className: 'ck-box', text: ok ? '✓' : '' }), el('b', { text: label }), el('small', { text: hint }),
      !ok && go ? el('button', { className: 'btn sm', type: 'button', text: '입력', onclick: () => (DOC_PICK[label] ? docsView(co, D, 'info').pick(DOC_PICK[label]) : open(co.id, go)) }) : el('span'),
      el('button', { className: 'icon-btn ck-x', type: 'button', title: '이 업체는 필요 없는 항목 — 지우기', text: '✕', onclick: () => setHidden([...hiddenCk(co), label], `'${label}' 지움`) })])));
    const gone = checksAll(co, D).filter(([label]) => hiddenCk(co).includes(label));
    const goneBox = gone.length ? el('div', { className: 'ck-gone' }, [el('small', { text: `지운 항목 ${gone.length}개` }), ...gone.map(([label]) => el('button', { className: 'btn sm', type: 'button', text: `↩ ${label}`, onclick: () => setHidden(hiddenCk(co).filter((x) => x !== label), `'${label}' 되살림`) }))]) : null;
    const taxBtn = last && last.tax_invoice === '발행 필요' && el('button', { className: 'btn', type: 'button', text: '세금계산서 발행 완료', onclick: async () => {
      const { error } = await sb.from('contracts').update({ tax_invoice: '발행 완료', tax_invoice_at: todayKst() }).eq('id', last.id);
      if (error) { toast('저장 실패: ' + error.message); return; }
      await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: '세금계산서 발행 완료' });
      toast('세금계산서 발행 완료'); open(co.id, 'info');
    } });
    const hand = last && !last.handover_at && el('button', { className: 'btn', type: 'button', text: '인수인계 확인 완료', onclick: async () => {
      const { error } = await sb.from('contracts').update({ handover_at: new Date().toISOString(), handover_by: me }).eq('id', last.id);
      if (error) { toast('저장 실패: ' + error.message); return; }
      await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: '인수인계 확인' });
      toast('인수인계 확인됨'); open(co.id, 'info');
    } });
    return sec(`결제 체크리스트 ${done}/${list.length}`, [el('div', { className: 'ck-bar' }, el('i', { style: `width:${list.length ? done / list.length * 100 : 0}%` })), items, goneBox, (taxBtn || hand) && el('div', { className: 'ck-btns' }, [taxBtn, hand].filter(Boolean))].filter(Boolean));
  }

  // ── 결제 등록 / 재계약 등록 (결제양식) ──
  const ITEM_GROUPS = [
    ['체험단 패키지 기본', ['체험단', '영수증', '기자단', '타겟팅', 'SA', 'SEO']],
    ['플레이스', ['저장', '트래픽', '길찾기', 'CPA']],
    ['네이버', ['SA (세팅)', 'SA (세팅&운영)', 'SEO (세팅&운영)', '배포 (AI)', '배포 (준최2)', '촬영 (배포용)', '촬영 (콘텐츠용)']],
    ['인스타그램', ['부스팅 (피드)', '부스팅 (릴스)', '릴그램 배포', '계정 자동화 운영', '파싱', '활성 팔로워 1000']],
    ['메타', ['메타 광고 세팅 및 운영', '메타 리타겟팅', '메타 DA 광고', '메타 캠페인 기획']],
    ['기타', ['당근비즈니스 세팅', '카카오채널 세팅', '유튜브 채널 운영', '홈페이지 관리', '종합 컨설팅', '기타']],
  ];
  const PKG_DEFAULT = ['체험단', '영수증', '기자단', '타겟팅', 'SA', 'SEO'];
  function payModal(co, D) {
    const renew = co.stage === '결제' && (D?.ct?.length || 0) > 0; // 직접 등록한 계약 업체의 첫 결제는 신규 결제
    const today = todayKst();
    const addMonths = (d, n) => monthAdd(d, n);
    const f = (tag, props, kids) => el(tag, { className: 'fi', ...props }, kids || []);
    const F = {
      owner: f('select', {}),
      paid: f('input', { type: 'date', value: today }), months: f('input', { type: 'number', min: 1, value: 12 }), renew: f('input', { type: 'date' }),
      phone: f('input', { type: 'tel', value: co.phone || '', placeholder: '010-0000-0000' }), email: f('input', { value: co.email || '', placeholder: '없으면 비워두세요' }),
      amount: f('input', { inputMode: 'numeric', placeholder: '1,584,000' }), price: f('select', {}, ['정상', '할인', '프로모션', '서비스'].map((v) => el('option', { value: v, text: v }))),
      product: f('input', { placeholder: '예: 체험단 패키지 15개월 (블15)' }),
      svc: f('select', {}, SVC.map((v) => el('option', { value: v, text: svcName(v), selected: v === (co.service_type || '체험단 패키지') }))),
      method: f('select', {}, ['개인 카드', '개인 현금', '법인 카드', '법인 현금'].map((v) => el('option', { value: v, text: v }))),
      tax: f('select', {}, ['발행 필요', '발행 완료', '해당 없음'].map((v) => el('option', { value: v, text: v }))),
      memo: f('textarea', { rows: 2, placeholder: '특이사항 (인수인계에 함께 표시)' }),
    };
    const ownerOpts = (sel, cur) => sel.replaceChildren(el('option', { value: '', text: '미배정' }), ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === cur })));
    ownerOpts(F.owner, co.sales_owner || me);
    let roundsTouched = false;
    const syncRenew = () => { if (F.paid.value && F.months.value) F.renew.value = addMonths(F.paid.value, F.months.value); if (!roundsTouched && items.has('체험단')) { items.set('체험단', F.months.value); drawItems(); } };
    F.paid.oninput = syncRenew; F.months.oninput = syncRenew;
    F.amount.oninput = () => { const d = F.amount.value.replace(/\D/g, ''); F.amount.value = d ? Number(d).toLocaleString() : ''; };
    // 진행 항목: 기본 패키지 체크 + 수량
    const items = new Map();
    const itemsBox = el('div', { className: 'pi-list' });
    const drawItems = () => itemsBox.replaceChildren(...[...items.entries()].map(([name, qty]) => el('div', { className: 'pi' }, [
      el('b', { text: name }), (() => { const q = f('input', { type: 'number', min: 0, value: qty ?? '', placeholder: name === '체험단' ? '회차' : '수량' }); q.oninput = () => { items.set(name, q.value); if (name === '체험단') roundsTouched = true; }; return q; })(),
      el('button', { className: 'icon-btn', type: 'button', text: '✕', title: '빼기', onclick: () => { items.delete(name); drawItems(); } })])));
    PKG_DEFAULT.forEach((n) => items.set(n, n === '체험단' ? F.months.value : ''));
    const addSel = f('select', { onchange: (e) => { const v = e.target.value; if (v === '__custom') { const n = prompt('항목 이름'); if (n) items.set(n.trim(), ''); } else if (v) items.set(v, ''); e.target.value = ''; drawItems(); } },
      [el('option', { value: '', text: '+ 항목 추가' }), ...ITEM_GROUPS.map(([g, list]) => el('optgroup', { label: g }, list.map((n) => el('option', { value: n, text: n })))), el('option', { value: '__custom', text: '직접 입력…' })]);
    drawItems(); syncRenew();
    const cardBox = el('div', { className: 'hint', text: '카드 정보(카드사·번호·유효기간·할부)는 저장 후 상세의 [가이드라인·서류] 탭 → 결제 체크리스트에서 입력합니다. (암호화 저장, 마스터만 열람)' });
    const cashHint = el('div', { className: 'hint', text: '현금 결제는 사업자등록증 업로드가 필수입니다 (체크리스트에 표시).' });
    const syncMethod = () => { const cash = /현금/.test(F.method.value); cardBox.hidden = cash; cashHint.hidden = !cash; };
    F.method.onchange = syncMethod; syncMethod();
    const err = el('div', { className: 'err' });
    const saveBtn = el('button', { className: 'btn primary lg', type: 'button', text: renew ? '재계약 등록' : '결제 등록', onclick: save });
    const layer = el('div', { className: 'pm-layer' }, el('div', { className: 'pm' }, [
      el('div', { className: 'pm-h' }, [el('h3', { text: `${renew ? '재계약' : '결제'} 등록 · ${co.name}` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => layer.remove() })]),
      el('div', { className: 'pm-b' }, [
        sec('결제양식', el('div', { className: 'dr-grid' }, [lab('결제 담당 (가망 제공자)', F.owner),
          lab('결제일자', F.paid), lab('기간 (개월)', F.months), lab('재계약 예정일 (자동)', F.renew), lab('가격 구분', F.price),
          lab('구분', F.svc), lab('결제금액 (원, VAT 포함)', F.amount), lab('상품', F.product), lab('대표 핸드폰번호', F.phone), lab('대표 이메일', F.email)])),
        sec('진행 항목', [itemsBox, addSel]),
        sec('결제 방식', [el('div', { className: 'dr-grid' }, [lab('결제 방식', F.method), lab('세금계산서', F.tax)]), cardBox, cashHint]),
        sec('특이사항', F.memo),
        el('div', { className: 'hint', text: `저장하면: 계약 이력 추가 · 진행 항목 생성 · ${renew ? '' : "업체가 '계약 업체(진행 중)'로 이동 · "}카카오워크 알림` }),
        err,
      ]),
      el('div', { className: 'pm-f' }, [el('button', { className: 'btn lg', type: 'button', text: '취소', onclick: () => layer.remove() }), saveBtn]),
    ]));
    document.body.append(layer); F.amount.focus();
    async function save() {
      err.textContent = '';
      const amount = Number(F.amount.value.replace(/\D/g, '')) || null;
      if (!F.paid.value) { err.textContent = '결제일자를 입력하세요'; return; }
      if (!amount) { err.textContent = '결제금액을 입력하세요'; return; }
      const cash = /현금/.test(F.method.value);
      saveBtn.disabled = true; saveBtn.textContent = '저장 중…';
      try {
        const owner = F.owner.value || null;
        const { data: ct, error: e1 } = await sb.from('contracts').insert({
          company_id: co.id, kind: renew ? '재계약' : '신규계약', status: '진행 중', amount_won: amount, paid_at: F.paid.value, period_months: Number(F.months.value) || null,
          period_text: F.months.value ? F.months.value + '개월' : null, renew_due: F.renew.value || null, product: F.product.value.trim() || null, pay_method: F.method.value,
          tax_invoice: F.tax.value, tax_invoice_at: F.tax.value === '발행 완료' ? F.paid.value : null,
          owner_name: owner ? admins[owner] : null, memo: [F.price.value !== '정상' ? F.price.value : '', F.memo.value.trim()].filter(Boolean).join(' / ') || null,
        }).select().single();
        if (e1) throw new Error('계약 저장 실패: ' + e1.message);
        // 재계약(2026-12-10~): 예전 계약에서 남은 사이드 수량(체험단 제외)은 새 줄에 더해 한 줄로 보이게 — 예전 줄은 한 만큼으로 닫음(남은 0)
        const carry = renew ? ((await sb.from('deliverables').select('id,item,planned,done').eq('company_id', co.id).neq('contract_id', ct.id)).data || [])
          .filter((d) => itemLabel(d.item) !== '체험단' && Number(d.planned) > Number(d.done || 0)) : [];
        // 잔여는 라벨 기준으로 묶음('영수증 리뷰' 잔여 → 새 '영수증' 줄) · 수량이 비었거나 0이면 저장 안 함(2026-12-18~)
        const left = {}; carry.forEach((d) => { const k = itemLabel(d.item); left[k] = (left[k] || 0) + Number(d.planned) - Number(d.done || 0); });
        const want = new Map(); items.forEach((q, item) => { const k = itemLabel(item); want.set(k, (want.get(k) || 0) + (Number(q) || 0)); });
        Object.keys(left).forEach((k) => want.set(k, (want.get(k) || 0) + left[k]));
        const rows = [...want.entries()].filter(([, n]) => n > 0).map(([item, planned]) => ({ company_id: co.id, contract_id: ct.id, item, planned, done: 0 }));
        if (rows.length) { const { error } = await sb.from('deliverables').insert(rows); if (error) throw new Error('진행 항목 저장 실패: ' + error.message); }
        for (const d of carry) await sb.from('deliverables').update({ planned: Number(d.done || 0) }).eq('id', d.id);
        const carried = Object.entries(left).map(([k, n]) => `${k} ${n}`).join(', ');
        const patch = { stage: '결제', run_status: '진행 중', service_type: F.svc.value, ...(co.customer_type ? {} : { customer_type: 'B2C' }), archived: false, phone: F.phone.value.trim() || co.phone || null, email: F.email.value.trim() || co.email || null };
        if (owner) { patch.sales_owner = owner; patch.sales_owner_name = admins[owner]; }
        const { error: e2 } = await sb.from('companies').update(patch).eq('id', co.id);
        if (e2) throw new Error('업체 저장 실패: ' + e2.message);
        // 체험단 회차 넘김 (2026-12-16~): 재계약(또는 체험단을 했던 업체의 새 결제)이면 선재계약 자동 등록 = 다음 계약 회차 + 결제일
        //  → 캘린더가 지금 계약 회차를 다 쓴 다음 모집부터 새 계약 1회차로 셈(applyPreRenew). 계약 회차 0(영구 지점)은 제외
        const nq = Number(items.get('체험단')) || 0;
        if (nq > 0 && F.svc.value === '체험단 패키지') {
          const { data: cc } = await sb.from('companies').select('recruit_days,camp_round_total,camp_memo').eq('id', co.id).maybeSingle();
          if (cc && cc.camp_round_total !== 0 && (renew || (cc.recruit_days || []).length)) {
            const line = `${F.paid.value.slice(5).replace('-', '/')} 선재계약 +${nq}회 (${renew ? '재계약' : '결제'} 등록 자동 — 지금 계약 회차를 다 쓰면 1회차부터)`;
            await sb.from('companies').update({ camp_renew_next: nq, camp_renew_next_on: F.paid.value, camp_memo: [String(cc.camp_memo || '').trim(), line].filter(Boolean).join('\n'), camp_memo_at: new Date().toISOString(), camp_memo_by: me }).eq('id', co.id);
          }
        }
        await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `${renew ? '재계약' : '결제'} 등록${carried ? ' (이월 ' + carried + ')' : ''}: ${amount.toLocaleString()}원 · ${F.months.value || '-'}개월 · ${F.method.value}` });
        sb.functions.invoke('crm-notify', { body: { type: 'payment', contract_id: ct.id } }).then(({ error }) => { if (error) toast('카카오워크 알림 실패 — 담당자에게 직접 알려주세요'); });
        layer.remove(); toast(`${renew ? '재계약' : '결제'} 등록됨`); reload(); open(co.id, 'info');
      } catch (e) { err.textContent = e.message; saveBtn.disabled = false; saveBtn.textContent = renew ? '재계약 등록' : '결제 등록'; }
    }
  }
  // 계약 업체 등록 창 브랜드 칸 자동완성: 기존 브랜드 목록(<datalist id=crm-brand-list>)을 창을 열 때 채움
  async function brandList(input) {
    input.setAttribute('list', 'crm-brand-list');
    let dl = document.getElementById('crm-brand-list');
    if (!dl) { dl = el('datalist', { id: 'crm-brand-list' }); document.body.append(dl); }
    brandCache ||= (async () => {
      const out = [];
      for (let from = 0; ; from += 1000) { // Supabase 1,000줄 상한 → 이어 읽기
        const { data, error } = await sb.from('companies').select('brand').not('brand', 'is', null).order('id').range(from, from + 999);
        if (error || !data) break;
        out.push(...data); if (data.length < 1000) break;
      }
      return [...new Set(out.map((r) => String(r.brand || '').trim()).filter(Boolean))].sort();
    })();
    dl.replaceChildren(...(await brandCache).map((b) => el('option', { value: b })));
  }
  // ── 가망 등록 / 현장 상담 (휴대폰에서도 빠르게) ──
  function layerOf(title, bodyKids, footKids) {
    const layer = el('div', { className: 'pm-layer' }, el('div', { className: 'pm sm' }, [
      el('div', { className: 'pm-h' }, [el('h3', { text: title }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => layer.remove() })]),
      el('div', { className: 'pm-b' }, bodyKids),
      el('div', { className: 'pm-f' }, footKids),
    ]));
    layer.addEventListener('keydown', (e) => { if (e.key === 'Escape') layer.remove(); });
    document.body.append(layer); return layer;
  }
  // ── 등록: 가망(매장 영업·박람회·프로젝트 의뢰) / 계약 업체. 같은 칸 구성 ──
  // 매장 영업: 네이버 지도 링크·대표 연락처 필수 · 박람회: 연락처 필수 · 프로젝트: 연락처·의뢰 내용 필수. 영업 담당은 마스터만 고름(그 외 본인 고정)
  const KINDS = [['store', '매장 영업', 'var(--accent)'], ['expo', '박람회', '#EE4E00'], ['project', '프로젝트 의뢰', '#7C3AED']];
  async function leadModal(kind = 'store', keep = {}) { return regModal({ client: false, kind, keep }); }
  async function clientModal(svc) { return regModal({ client: true, kind: 'store', keep: { svc } }); }
  async function regModal({ client, kind, keep }) {
    await masterReady;
    const expo = !client && kind === 'expo', project = !client && kind === 'project', store = !expo && !project;
    if (expo && !EVENTS.length) await loadEvents();
    const f = (tag, props, kids) => el(tag, { className: 'fi', ...props }, kids || []);
    let lastEv = ''; try { lastEv = localStorage.getItem('crm-last-event') || ''; } catch {}
    const today = todayKst();
    const todayEv = EVENTS.find((e) => e.starts_on && e.starts_on <= today && (e.ends_on || e.starts_on) >= today);
    const F = {
      name: f('input', { value: keep.name || '', placeholder: expo ? '업체명 (없으면 비워두세요)' : project ? '업체·기관명' : '업체명 (네이버 링크로 자동)' }),
      brand: f('input', { placeholder: '브랜드 (없으면 비워두세요)' }),
      rep_name: f('input', { value: keep.rep_name || '', placeholder: expo ? '성함' : project ? '담당자 성함' : '대표자' }),
      phone: f('input', { type: 'tel', inputMode: 'tel', value: keep.phone || '', placeholder: '010-0000-0000' }),
      store_phone: f('input', { type: 'tel', placeholder: '매장 연락처 (네이버에서 자동)' }),
      map_url: f('input', { value: keep.map_url || '', placeholder: 'https://naver.me/… 붙여넣으면 업체명·주소·업종 자동' }),
      address: f('input', { placeholder: '주소 (검색 또는 네이버에서 자동)' }),
      wish: f('input', { placeholder: '예: 카페 · 수원 영통' }),
      notes: f('textarea', { rows: 3, value: keep.notes || '', placeholder: expo ? '현장에서 들은 내용' : project ? '의뢰 내용 (무엇을·언제까지·예산)' : '메모' }),
      owner: f('select', { className: 'fi master', disabled: !IS_MASTER }, [el('option', { value: '', text: '미배정' }), ...Object.entries(admins).map(([id, n]) => el('option', { value: id, text: n, selected: id === me }))]),
      event: f('select', {}, [el('option', { value: '', text: '행사 미지정' }), ...EVENTS.map((e) => el('option', { value: e.id, text: evLabel(e), selected: e.id === (todayEv?.id || (EVENTS.some((x) => x.id === lastEv) ? lastEv : EVENTS[0]?.id)) }))]),
    };
    F.category = { value: '' }; // 네이버 자동 채움 대상 (아래 catPicker로 반영)
    const cat = catPicker('');
    F.category = { get value() { return cat.value || ''; }, set value(v) { cat.set(v); }, classList: { add() {} }, dispatchEvent() {} };
    let founder = '', svc = keep.svc || '체험단 패키지';
    const fsBox = el('div', { className: 'fs-btns' }, FOUNDER.map((v) => el('button', { type: 'button', className: 'chip', text: v, onclick: () => { founder = founder === v ? '' : v; [...fsBox.children].forEach((b) => b.classList.toggle('on', b.textContent === founder)); } })));
    let ctype = keep.ct || 'B2C';
    const ctBox = el('div', { className: 'fs-btns' }, CT.map((v) => el('button', { type: 'button', className: 'chip' + (v === ctype ? ' on' : ''), text: v, title: CT_HINT[v], onclick: () => { ctype = v; [...ctBox.children].forEach((b) => b.classList.toggle('on', b.textContent === ctype)); } })));
    const svcBox = el('div', { className: 'fs-btns' }, SVC.map((v) => el('button', { type: 'button', className: 'chip' + (v === svc ? ' on' : ''), text: svcName(v), onclick: () => { svc = v; [...svcBox.children].forEach((b) => b.classList.toggle('on', b.textContent === svcName(svc))); } })));
    const nv = naverButton(() => F.map_url.value, F, () => {}, { autoApply: true });
    F.map_url.addEventListener('paste', () => setTimeout(() => /naver/i.test(F.map_url.value) && nv.btn.click(), 0));
    const dup = el('div', { className: 'hint' });
    F.phone.addEventListener('blur', async () => {
      const p = F.phone.value.replace(/\D/g, ''); dup.textContent = ''; dup.className = 'hint';
      if (p.length < 9) return;
      const fmt = fmtPhone(p);
      const { data } = await sb.from('companies').select('id,name,stage').or(`phone.eq.${fmt},phone.eq.${p},store_phone.eq.${fmt}`).limit(3);
      if (data?.length) { dup.className = 'hint warn'; dup.textContent = `이미 등록된 번호: ${data.map((x) => `${x.name}(${x.stage === '결제' ? '계약' : '가망'})`).join(', ')}`; }
    });
    const err = el('div', { className: 'err' });
    const req = (t) => el('span', { className: 'lbl' }, [t, el('b', { className: 'req', text: ' *' })]);
    const L = (label, input, opt = {}) => el('label', { className: opt.wide ? 'wide' : '' }, [opt.req ? req(label) : el('span', { className: 'lbl', text: label }), input]);
    const ownerL = el('label', {}, [el('span', { className: 'lbl' }, ['영업 담당', masterTag()]), F.owner]);
    const mapL = el('label', { className: 'wide' }, [store ? req('네이버 지도 링크') : el('span', { className: 'lbl', text: '네이버 지도 링크' }), el('div', { className: 'nv-line' }, [F.map_url, nv.btn])]);
    const addrL = el('label', { className: 'wide' }, [el('span', { className: 'lbl', text: '주소' }), el('div', { className: 'nv-line' }, [F.address, addrButton(F.address)])]);
    const catL = el('div', { className: 'wide' }, [el('span', { className: 'lbl', text: '업종 (네이버 기준 · 하나 선택)' }), cat.el]);
    // 종류 고르기 (가망만): 바꾸면 쓰던 이름·연락처·메모는 그대로 가져감
    const kindBar = client ? null : el('div', { className: 'reg-kind' }, KINDS.map(([k, t, c]) => { const b = el('button', { type: 'button', className: k === kind ? 'on' : '', text: t, onclick: () => { if (k === kind) return; layer.remove(); leadModal(k, { name: F.name.value, rep_name: F.rep_name.value, phone: F.phone.value, notes: F.notes.value, map_url: F.map_url.value }); } }); b.style.setProperty('--c', c); return b; }));
    const body = [
      kindBar,
      client ? el('div', {}, [req('구분'), svcBox]) : null,
      client ? el('div', {}, [req('고객 유형'), ctBox]) : null,
      expo ? el('div', { className: 'dr-grid' }, [L('행사', F.event), ownerL, L('성함', F.rep_name), L('연락처', F.phone, { req: true })]) : null,
      expo ? el('div', {}, [el('span', { className: 'lbl', text: '창업 상태' }), fsBox]) : null,
      expo ? el('div', { className: 'dr-grid' }, [L('업체명', F.name), L('희망 업종·지역', F.wish)]) : null,
      expo ? L('현장 메모', F.notes, { wide: true }) : null,
      expo ? el('details', { className: 'more-f' }, [el('summary', { text: '매장이 있으면: 네이버 링크·주소·업종' }), el('div', { className: 'dr-grid' }, [mapL, nv.box, addrL, catL, L('매장 연락처', F.store_phone)])]) : null,
      !expo ? mapL : null, !expo ? nv.box : null,
      !expo ? el('div', { className: 'dr-grid' }, [L(project ? '업체·기관명' : '업체명', F.name, { req: true }), client ? L('브랜드', F.brand) : null, L(project ? '담당자' : '대표자', F.rep_name), L('대표 연락처', F.phone, { req: true }), L('매장 연락처', F.store_phone), ownerL].filter(Boolean)) : null,
      dup,
      !expo ? addrL : null, !expo ? catL : null,
      !expo ? L(project ? '의뢰 내용' : '메모', F.notes, { wide: true, req: project }) : null,
      err,
    ].filter(Boolean);
    const title = client ? '계약 업체 등록' : expo ? '박람회 · 현장 상담 등록' : project ? '프로젝트 의뢰 등록' : '가망 등록 · 매장 영업';
    const saveBtn = el('button', { className: 'btn primary lg', type: 'button', text: client ? '저장하고 결제 등록 ›' : '저장', onclick: () => save(false) });
    const nextBtn = el('button', { className: 'btn lg', type: 'button', text: '저장하고 다음 상담', onclick: () => save(true) });
    const layer = layerOf(title, body, [el('button', { className: 'btn lg ghost', type: 'button', text: '취소', onclick: () => layer.remove() }), expo ? nextBtn : null, saveBtn].filter(Boolean));
    layer.querySelector('.pm')?.classList.add('reg-pm'); if (client) brandList(F.brand);
    (expo ? F.rep_name : store && !F.map_url.value ? F.map_url : F.name).focus();
    async function save(again) {
      err.textContent = '';
      const v = (k) => String(F[k].value || '').trim() || null;
      const name = v('name') || (expo ? v('rep_name') || (v('phone') ? '박람회 ' + v('phone') : null) : null);
      const miss = [
        store && !/naver/i.test(v('map_url') || '') && '네이버 지도 링크',
        !name && (expo ? '성함 또는 업체명' : '업체명'),
        !(v('phone') || '').replace(/\D/g, '').match(/^\d{9,11}$/) && (expo ? '연락처' : '대표 연락처'),
        project && !v('notes') && '의뢰 내용',
      ].filter(Boolean);
      if (miss.length) { err.textContent = `필수 항목을 입력하세요: ${miss.join(' · ')}`; return; }
      const owner = IS_MASTER ? F.owner.value || null : me;
      const row = { name, name_key: keyOf(name), stage: client ? '결제' : '가망', lead_source: client ? 'manual' : expo ? 'expo' : project ? 'project' : 'manual', tags: expo ? ['박람회'] : project ? ['프로젝트 의뢰'] : [],
        rep_name: v('rep_name'), phone: fmtPhone(v('phone')), store_phone: fmtPhone(v('store_phone')), map_url: v('map_url'), address: v('address'), category: cat.value, notes: v('notes'),
        sales_owner: owner, sales_owner_name: owner ? admins[owner] : null };
      if (expo) Object.assign(row, { expo_event_id: F.event.value || null, founder_status: founder || null, wish: v('wish') });
      if (client) Object.assign(row, { brand: v('brand'), service_type: svc, customer_type: ctype, run_status: '진행 중' });
      saveBtn.disabled = nextBtn.disabled = true;
      const { data, error } = await sb.from('companies').insert(row).select('id').single();
      saveBtn.disabled = nextBtn.disabled = false;
      if (error) { err.textContent = '저장 실패: ' + error.message; return; }
      bust();
      await sb.from('company_events').insert({ company_id: data.id, actor: me, kind: 'system', body: client ? `계약 업체 직접 등록 · ${svc}` : expo ? `현장 상담 등록 · ${evLabel(evById(row.expo_event_id))}` : project ? '프로젝트 의뢰 등록' : '가망 등록' });
      if (expo) try { localStorage.setItem('crm-last-event', F.event.value); } catch {}
      toast(`${name} 등록됨`);
      if (again) { ['name', 'rep_name', 'phone', 'wish', 'notes', 'map_url', 'address'].forEach((k) => { F[k].value = ''; }); cat.set(''); founder = ''; [...fsBox.children].forEach((b) => b.classList.remove('on')); dup.textContent = ''; F.rep_name.focus(); reload(); return; }
      layer.remove(); reload();
      await open(data.id);
      if (client) drawer?.querySelector('.dr-top .btn.brand')?.click(); // 계약 업체는 바로 결제 등록으로
    }
  }
  function eventModal() {
    const f = (props) => el('input', { className: 'fi', ...props });
    const F = { name: f({ placeholder: '예: 코엑스 IFS' }), venue: f({ placeholder: '장소 (선택)' }), starts: f({ type: 'date' }), ends: f({ type: 'date' }) };
    F.starts.oninput = () => { if (!F.ends.value || F.ends.value < F.starts.value) F.ends.value = F.starts.value; };
    const err = el('div', { className: 'err' });
    const list = el('div', { className: 'ev-list' }, EVENTS.map((e) => {
      const s = f({ type: 'date', value: e.starts_on || '' }), t = f({ type: 'date', value: e.ends_on || '' });
      const sv = el('button', { className: 'btn sm', type: 'button', text: '날짜 저장', onclick: async () => {
        const { error } = await sb.from('expo_events').update({ starts_on: s.value || null, ends_on: t.value || s.value || null }).eq('id', e.id);
        if (error) toast('저장 실패: ' + error.message); else { toast(`${e.name} 날짜 저장됨`); await loadEvents(); reload(); } } });
      return el('div', { className: 'ev-row' }, [el('b', { text: e.name }), s, t, sv]);
    }));
    const save = el('button', { className: 'btn primary lg', type: 'button', text: '행사 추가', onclick: async () => {
      if (!F.name.value.trim()) { err.textContent = '행사명을 입력하세요'; return; }
      const { error } = await sb.from('expo_events').insert({ name: F.name.value.trim(), venue: F.venue.value.trim() || null, starts_on: F.starts.value || null, ends_on: F.ends.value || F.starts.value || null, created_by: me });
      if (error) { err.textContent = '저장 실패: ' + error.message; return; }
      layer.remove(); toast('행사 추가됨'); await loadEvents(); reload();
    } });
    const layer = layerOf('박람회 행사', [
      el('div', { className: 'dr-grid' }, [lab('행사명 *', F.name), lab('장소', F.venue), lab('시작일', F.starts), lab('종료일', F.ends)]), err,
      EVENTS.length ? sec('등록된 행사 · 날짜 수정', list) : null,
    ].filter(Boolean), [el('button', { className: 'btn lg ghost', type: 'button', text: '닫기', onclick: () => layer.remove() }), save]);
    F.name.focus();
  }
  const lab = (label, input) => el('label', {}, [el('span', { className: 'lbl', text: label }), input]);

  const addrButton = (input) => el('button', { className: 'btn sm', type: 'button', text: '주소 검색', onclick: () => window.addrSearch(input) });
  const fmtPhone = (v) => window.fmtPhone ? window.fmtPhone(v) : (v || null);
  // 마스터 전용 표시 (영업 담당)
  const masterTag = () => el('span', { className: 'm-tag', text: IS_MASTER ? '👑 마스터 전용' : '🔒 마스터만 변경', title: '영업 담당은 마스터만 지정·변경할 수 있습니다. 다른 사람이 등록하면 등록한 사람으로 고정됩니다.' });
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  window.CRM_COMPANIES = { mount, guard, openOverlay, closeOverlay };
})();
