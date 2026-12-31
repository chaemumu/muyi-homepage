// ── 캘린더: 체험단(모집 → 발표 → 마감 → 2차마감) · 계약(재계약 · 실행 소진) ──
// admin.html의 sb·el·admins·me·toast·todayKst·kstDay·openCompanyFromToday 사용. window.CRM_CALENDAR = { mount(box), todayCamp(), execAlerts() }
// 체험단 일정은 업체의 '매월 모집일'(companies.recruit_days)로 만들고, 완료·날짜 변경만 camp_tasks에 저장한다.
// 단계 간격(모집일 기준 +일)은 crm_settings.camp_offsets. 추적 시작일(camp_start) 이전 일정은 지난 미완료로 세지 않는다.
(function () {
  const STEPS = ['모집', '발표', '마감', '2차마감'];
  const STEP_COLOR = { 모집: '#3B6FC4', 발표: '#B7791F', 마감: '#D9572B', '2차마감': '#A23E62' }; // crm-camp.js STEP_C와 같은 색
  const DOW = ['일', '월', '화', '수', '목', '금', '토']; // 달력은 일요일 시작 (2026-12-23~)
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const dayDiff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
  const monthOf = (s) => s.slice(0, 7);
  const addMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
  const mdw = (s) => `${md(s)}(${DOW_KO[new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8)).getDay()]})`;
  const DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];

  if (!document.getElementById('crm-cal-css')) {
    const st = document.createElement('style'); st.id = 'crm-cal-css';
    st.textContent = `
.cal-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cal-seg{display:inline-flex;gap:2px;padding:3px;background:var(--muted);border-radius:10px}
.cal-seg button{height:32px;padding:0 14px;border:0;border-radius:8px;background:none;font-weight:600;font-size:13px;color:var(--t2)}
.cal-seg button.on{background:var(--surface);color:var(--t1);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.cal-month{display:inline-flex;align-items:center;gap:4px;margin-left:auto}
.cal-mbar{position:sticky;top:56px;z-index:4;display:flex;align-items:center;justify-content:center;gap:6px;height:44px;background:var(--surface);border-bottom:1px solid var(--line);border-radius:var(--r-lg) var(--r-lg) 0 0}
.cal-mbar b{min-width:100px;text-align:center;font-size:16px;font-weight:800;font-variant-numeric:tabular-nums}
.cal-mbar .icon-btn{width:32px;height:32px;font-size:18px}
.cal-mbar .btn{position:absolute;right:10px}
.ct-two-r{position:absolute;right:8px;display:flex;align-items:center;gap:8px}.cal-mbar .ct-two-r .btn{position:static}.ct-two button{height:26px;padding:0 10px;font-size:12px;white-space:nowrap}
.li-box{display:grid}.li-row{display:grid;grid-template-columns:24px minmax(0,1fr) 24px;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid var(--line-2)}.li-in{width:100%;min-width:0;height:30px;padding:0;border:0;outline:0;background:none;color:var(--t1);font:inherit;font-size:14px}.li-in::placeholder{color:var(--t4)}.li-row:focus-within{border-bottom-color:var(--accent)}.li-row.done .li-in{color:var(--t3);text-decoration:line-through}
.li-row .ck{width:24px;height:24px;padding:0;border:1.5px solid var(--line);border-radius:7px;background:var(--surface);color:#fff;font-size:13px;font-weight:800;line-height:1;cursor:pointer}.li-row.done .ck{background:var(--green);border-color:var(--green)}
.ct-pm .ct-sub.on{border-color:var(--accent);color:var(--accent);background:var(--accent-50)}
@media (max-width:720px){.cal-mbar.two{justify-content:flex-start;gap:0}.cal-mbar.two b{min-width:76px;font-size:14px}.ct-two-r{right:6px;gap:4px}.ct-two button{padding:0 7px;font-size:11.5px}}
.cal-month b{min-width:96px;text-align:center;font-size:15px;font-variant-numeric:tabular-nums}
.cal-month .icon-btn{width:30px;height:30px}
.cal-legend{display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--t3);align-items:center}
.cal-legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px;vertical-align:middle}
.cal-wrap{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:12px;align-items:start}
.cal-wrap>.stack,.cal-wrap>.stack>.card{min-width:0}
.cg-wrap{overflow-x:auto}
.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-top:1px solid var(--line);border-left:1px solid var(--line)}
.cal-dow{padding:8px;font-size:11px;font-weight:600;color:var(--t3);border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--muted)}
.cal-day{min-height:118px;padding:6px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:3px;cursor:pointer;background:var(--surface);min-width:0}
.cal-day:hover{background:var(--surface-2)}
.cal-day.out{background:var(--muted);opacity:.55}
.cal-day.sel{box-shadow:inset 0 0 0 2px var(--accent)}
.cal-day .dn{font-size:12px;font-weight:700;color:var(--t2);display:flex;align-items:center;gap:4px}
.cal-day.today .dn,.ct-day.today .dn{margin:-6px -6px 2px;padding:4px 6px;background:var(--accent);color:#fff}
.cal-day.today .dn b,.ct-day.today .dn b{color:#fff!important;font-weight:900}
.cal-day.today .dn::after,.ct-day.today .dn::after{content:'오늘';font-size:10.5px;font-weight:700;opacity:.9}
.cal-day .dn .late{margin-left:auto;font-size:10px;font-weight:700;color:var(--red)}
.chip-ev{display:flex;align-items:center;gap:4px;width:100%;min-width:0;height:22px;padding:0 6px;border-radius:6px;border:1px solid color-mix(in srgb,var(--c) 30%,var(--line));background:color-mix(in srgb,var(--c) 8%,var(--surface));font-size:11px;color:var(--t1);text-align:left;cursor:pointer}
.chip-ev .s{flex:none;font-weight:700;color:var(--c)}
.chip-ev .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip-ev.done{--c:var(--green)!important;background:color-mix(in srgb,var(--green) 14%,var(--surface));color:var(--t3)}
.chip-ev.done .n{text-decoration:line-through}
.chip-ev.late{border-color:var(--red);box-shadow:inset 3px 0 0 var(--red)}
.chip-ev.muted{opacity:.55}
.cal-more{font-size:11px;font-weight:600;color:var(--t3);padding:0 4px;border:0;background:none;text-align:left;cursor:pointer}
.cal-more:hover{color:var(--accent)}
.cal-side{display:grid;gap:12px;position:sticky;top:12px}
.cal-side .card{overflow:hidden}
.cs-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line)}
.cs-h h3{font-size:14px;font-weight:700;margin-right:auto}
.cs-h .n{font-size:12px;font-weight:700;color:var(--t3)}
.cs-g{padding:6px 14px 2px;font-size:11px;font-weight:700;color:var(--t3);display:flex;gap:6px;align-items:center}
.cs-g i{width:8px;height:8px;border-radius:2px;background:var(--c)}
.cs-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:center;padding:7px 14px;border-bottom:1px solid var(--line-2);font-size:13px}
.cs-row:last-child{border-bottom:0}
.cs-list{display:grid}
.cal-busy>.stack{opacity:.55;pointer-events:none;transition:opacity .15s}
.cs-list.open{max-height:420px;overflow-y:auto}
.cs-line{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8px;align-items:center;width:100%;padding:8px 14px;border:0;border-bottom:1px solid var(--line-2);background:none;text-align:left;cursor:pointer;font:inherit}
.cs-line:hover{background:var(--surface-2)}
.cs-line b{grid-column:1;font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-line small{grid-column:1;font-size:11px;color:var(--t3);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-line small.late{color:var(--red)}
.cs-line .go{grid-column:2;grid-row:1/3;color:var(--t4);font-size:16px}
.cs-more{width:100%;height:36px;border:0;background:none;font-size:12px;font-weight:700;color:var(--accent);cursor:pointer}
.cs-more:hover{background:var(--surface-2)}
.cs-row .ck{width:24px;height:24px;padding:0;border-radius:7px;border:1.5px solid var(--line-strong);background:var(--surface);display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff;cursor:pointer}
.cs-row.done .ck{background:var(--green);border-color:var(--green)}
.cs-row.done .nm{color:var(--t3);text-decoration:line-through}
.cs-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.cs-row small{display:block;font-size:11px;color:var(--t3);font-weight:500;text-decoration:none}
.cs-row .late{color:var(--red)}
.cs-row .acts{display:flex;gap:4px;align-items:center}
.cs-row .acts input{height:26px;width:118px;font-size:12px}
.cs-empty{padding:14px;font-size:12px;color:var(--t3);text-align:center}
.cs-set{display:grid;gap:8px;padding:12px 14px}
.cs-set label{display:flex;align-items:center;gap:8px;font-size:13px}
.cs-set label span{flex:1}
.cs-set input{width:70px;height:30px;text-align:right}
.rn-chip{--c:var(--amber);height:auto;min-height:22px;flex-direction:column;align-items:flex-start;gap:0;padding:3px 6px;text-align:left}
.rn-chip .s{font-size:10px;line-height:1.3}
.rn-chip .n{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3;font-size:11.5px;word-break:keep-all}
.rn-chip.hot{--c:var(--red)}
.rn-chip.cold{--c:var(--t4)}
.rn-chip.hold{--c:#B7791F}
.rn-chip.end{--c:var(--t4);opacity:.75}
.rn-chip.end .n{text-decoration:line-through}
.cnt{display:flex;align-items:center;gap:5px;width:100%;height:24px;padding:0 6px;border-radius:6px;border:1px solid color-mix(in srgb,var(--c) 30%,var(--line));background:color-mix(in srgb,var(--c) 8%,var(--surface));font-size:12px;cursor:pointer;text-align:left}
.cal-tools{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.cal-tools .cal-legend{flex:1;min-width:0}
.cal-tools .sp{flex:1}
.ct-grid{user-select:none}
.ct-grid.dragging .ct-bar{pointer-events:none}
.ct-grid.dragging{cursor:grabbing}.ct-bar.lift{opacity:.35}
.ct-bar.ghost{position:fixed;z-index:9999;margin:0;pointer-events:none;cursor:grabbing;border-radius:5px;box-shadow:0 6px 18px rgba(0,0,0,.22);transform:rotate(1deg)}
.ct-dows{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid var(--line)}
.ct-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:28px repeat(var(--n,2),23px) minmax(8px,1fr);min-height:100px;position:relative;border-bottom:1px solid var(--line)}
.ct-day{grid-row:1 / -1;border-right:1px solid var(--line);padding:6px;cursor:cell;display:flex;flex-direction:column;justify-content:space-between;background:var(--surface)}
.ct-day:nth-child(7){border-right:0}
.ct-day.out{background:var(--surface-2)}
.ct-day.out .dn b{color:var(--t4)}
.ct-day .dn b{font-size:12px}
.ct-cols{display:flex;flex-wrap:wrap;gap:8px}.ct-col{width:28px;height:28px;padding:0;border:0;border-radius:50%;background:var(--c);cursor:pointer}.ct-col.on{box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--c)}.ct-priv-r{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.ct-priv:disabled{opacity:.5;cursor:not-allowed}
.ct-rep-er{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.ct-rep-er .fi{width:auto;min-width:0}
.cal-dow.hol{color:var(--red)}
.cal-day .dn.hol b,.ct-day .dn.hol b,.mk.mk-on .dn.hol b{color:var(--red)}
.ct-day.out .dn.hol b{color:color-mix(in srgb,var(--red) 50%,var(--surface-2))}
.ct-day.pick{background:color-mix(in srgb,var(--accent) 12%,var(--surface))}
.ct-bar{position:relative;z-index:1;margin:1px 3px;height:21px;display:flex;align-items:center;gap:4px;min-width:0;padding:0 7px;border:0;border-radius:5px;background:color-mix(in srgb,var(--c) 16%,var(--surface));color:color-mix(in srgb,var(--c) 80%,var(--t1));font-size:11.5px;font-weight:600;text-align:left;cursor:grab}
.ct-bar:hover{background:color-mix(in srgb,var(--c) 26%,var(--surface))}
.ct-bar.cont-l{border-top-left-radius:0;border-bottom-left-radius:0;margin-left:0;box-shadow:none}
.ct-bar.cont-r{border-top-right-radius:0;border-bottom-right-radius:0;margin-right:0}
.ct-bar.done{opacity:.55}
.ct-bar.done .tt{text-decoration:line-through}
.ct-bar .st{flex:none;font-size:10px;font-weight:800;opacity:.85}
.ct-bar .tt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ct-bar.list{width:100%;height:34px;margin:0 0 6px;font-size:13px;cursor:pointer}
.ck-side{display:flex;flex-direction:column;max-height:calc(var(--vh,100vh) - 190px);min-height:420px}.ck-side>*{flex:none}.ck-side>.ck-card{flex:0 1 auto;min-height:150px;display:flex;flex-direction:column}
.ck-list{flex:1 1 auto;min-height:0;overflow-y:auto}.ck-list[hidden]{display:none}.ck-side>.ck-card.fold{min-height:0}.ck-card.fold .cs-h{border-bottom:0}
.mm-card{user-select:none}.mm-list{min-height:64px}.mm-row{grid-template-columns:24px minmax(0,1fr) auto!important;align-items:start!important;padding:6px 10px 6px 14px!important}
.mm-t,.mm-in{display:block;width:100%;min-width:0;margin:0;padding:2px 0;border:0;background:none;color:var(--t1);font:inherit;font-size:13px;line-height:20px;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere}
.mm-t{cursor:text}.mm-in{resize:none;overflow:hidden;outline:0}.mm-row.done .mm-t{color:var(--t3);text-decoration:line-through}
.mm-row:focus-within{background:var(--surface-2)}.mm-new{padding:8px 14px 10px;border-top:1px solid var(--line-2)}.mm-new:focus-within{box-shadow:inset 0 -2px 0 var(--accent)}.mm-in::placeholder{color:var(--t4)}
.mm-es{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:2px 0;margin:6px -4px 0}.mm-e{width:100%;min-width:0;height:26px;padding:0;border:0;border-radius:6px;background:none;font-size:15px;line-height:26px;text-align:center;cursor:pointer}.mm-e:hover{background:var(--surface-2)}
.em-ph{display:inline-block;text-decoration:inherit;filter:brightness(0) invert(36%) sepia(93%) saturate(2600%) hue-rotate(212deg)}
.mm-bs{display:flex}.mm-b{width:24px;height:24px;padding:0;border:0;border-radius:6px;background:none;color:var(--t3);font-size:13px;cursor:pointer}.mm-b:hover{background:var(--surface-2);color:var(--t1)}.mm-go{font-size:17px}.mm-pv{filter:grayscale(1);opacity:.35}.mm-pv:hover{opacity:.7}.mm-pv.on{filter:none;opacity:1}.mm-pvn{margin-top:8px}.mm-pvn.on{border-color:var(--accent);color:var(--accent);background:var(--accent-50)}
.ck-d{padding:10px 14px 4px;font-size:12px}.ck-d.today{color:var(--accent)}.ck-end{margin-top:8px;border-top:1px solid var(--line)}
.ck-row{grid-template-columns:24px minmax(0,1fr)!important;padding:0 14px!important}
.ck-row .ck:disabled{opacity:.5}.ck-t{display:block;width:100%;min-width:0;padding:8px 0;border:0;background:none;text-align:left;cursor:pointer;font:inherit;color:inherit}
.ck-t{display:flex!important;align-items:baseline;gap:8px;padding:5px 0!important}.ck-t .nm{display:flex!important;align-items:baseline;gap:5px;flex:1;min-width:0}.ck-t .nm .nt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ck-t .nm .ic{flex:none;font-size:12px}.ck-t small{flex:none;max-width:45%}.ck-row .ck{width:20px;height:20px;font-size:12px}.ck-d{padding:6px 14px 2px!important}.ck-t small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ck-t:hover .nm{color:var(--accent)}
.ct-tl{padding:16px 16px 24px}.tl-day{display:grid;grid-template-columns:92px minmax(0,1fr)}
.tl-d{padding-top:10px;font-size:13px;font-weight:700;color:var(--t2)}.tl-day.today .tl-d{color:var(--accent)}
.tl-i{position:relative;display:grid;gap:8px;padding:0 0 16px 20px;border-left:2px solid var(--line)}
.tl-i::before{content:'';position:absolute;left:-6px;top:14px;width:10px;height:10px;border-radius:50%;background:var(--t4)}.tl-day.today .tl-i::before{background:var(--accent)}
.tl-c{display:grid;gap:2px;width:100%;min-width:0;padding:9px 12px;border:0;border-left:3px solid var(--c);border-radius:8px;background:color-mix(in srgb,var(--c) 10%,var(--surface));text-align:left;cursor:pointer;font:inherit;color:var(--t1)}
.tl-c:hover{background:color-mix(in srgb,var(--c) 18%,var(--surface))}.tl-c b{font-size:13.5px;overflow-wrap:anywhere}.tl-c small{font-size:12px;color:var(--t3)}.tl-c small:empty{display:none}.tl-c small.late{color:var(--red)}.tl-c.done b{text-decoration:line-through;color:var(--t3)}
@media (max-width:1100px){.ck-side{max-height:none;min-height:0}.mm-list{max-height:none}}
.ct-top{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.ct-top .ct-seg{margin-left:auto;max-width:100%;overflow-x:auto}.ct-top .ct-chw{margin-left:auto;display:flex;align-items:center;gap:2px;max-width:100%;min-width:0}.ct-top .ct-chw .ct-seg{margin-left:0}
/* 콘텐츠 캘린더 (2026-12-29~): 오늘 할 일 띠 · 오늘 칸 강조 · 좁은 화면에서 메모를 달력 위로 */
.ck-hd{cursor:pointer;user-select:none;border-radius:14px 14px 0 0;transition:background .12s}.ck-hd:hover{background:var(--surface-2)}.ck-hd:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.ck-card.fold .ck-hd{border-radius:14px}.ck-card .cs-h .n{line-height:24px}.cg-seg button{white-space:nowrap}.ct-bar[data-sh]{background:#fff;color:#1E3A8A;box-shadow:inset 0 0 0 1.5px #2563EB}.ct-bar[data-sh]:hover{background:#EFF6FF}.cg-seg button[data-c="#FFFFFF"] i,.cn-row i[style*="#FFFFFF"]{box-shadow:inset 0 0 0 1.5px #2563EB}.cs-row[style*="#FFFFFF"]{--c:#2563EB}.tl-c[style*="#FFFFFF"]{--c:#2563EB}.ct-lks{display:grid;gap:8px}.ct-lk{display:flex;align-items:center;gap:4px;min-width:0;padding:0 6px 0 11px;height:36px;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);font-size:13px}.ct-lk a,.ct-lk span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ct-lk a{color:var(--accent);font-weight:600;text-decoration:none}.ct-lk a:hover{text-decoration:underline}.ct-lk-in{display:flex;align-items:center;gap:8px}.ct-lk-in .fi{flex:1;min-width:0}.ct-lk-in .chip{flex:none}.ct-lk-in .ct-lk-t{flex:0 1 34%}@media(max-width:600px){.ct-lk-in{flex-wrap:wrap}.ct-lk-in .ct-lk-t{flex:1 0 100%}}.td-bar{position:relative;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;min-height:44px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg)}.td-bar .icon-btn{width:32px;height:32px;font-size:18px}.td-bar b{min-width:110px;text-align:center;font-size:16px;font-weight:800}.td-r{position:absolute;right:10px;display:flex;align-items:center;gap:8px}@media (max-width:720px){.td-r{position:static}}.cal-fold{width:32px;height:32px;padding:0;border:0;border-radius:6px;background:none;color:var(--t3);font-size:17px;line-height:32px;cursor:pointer}.cal-fold:hover{background:var(--surface-2);color:var(--accent)}.cg-edit{align-self:center;flex:none;margin-left:6px;margin-right:6px;width:28px;padding:0;height:28px;line-height:28px;text-align:center;font-size:15px;border:0;border-radius:6px;background:none;color:var(--t3);font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}.cg-edit:hover{background:var(--surface-2);color:var(--accent)}.ct-pm.cn-pm .pm-b{gap:10px;padding-top:16px;padding-bottom:18px}.cn-row{display:flex;align-items:center;gap:10px;margin:0}.cn-row i{flex:none;width:18px;height:18px;border-radius:50%;background:var(--c)}.cn-row .fi{flex:1;min-width:0}.ct-cals .cal-all{background:color-mix(in srgb,var(--t3) 22%,var(--surface-2));color:var(--t1)}.ct-cals .cal-all.on{background:color-mix(in srgb,var(--t3) 34%,var(--surface-2));color:var(--t1);box-shadow:0 1px 2px rgba(0,0,0,.12)}.mm-row .mm-bs.ask{opacity:1;align-items:center;gap:4px}.mm-q{font-size:12px;font-weight:700;color:var(--red);white-space:nowrap}.mm-yes,.mm-no{height:24px;padding:0 8px;border:1px solid var(--line-strong);border-radius:6px;background:var(--surface);color:var(--t1);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.mm-yes{background:var(--red);border-color:var(--red);color:#fff}.cs-row.flip .ck{transition:background .15s,border-color .15s}.cs-row.done.flip{opacity:.75;transition:opacity .4s}.ct-day.mk.mk-on{background:var(--surface)}.ct-day.out.mk.mk-on{background:var(--surface-2)}.ct-day.mk.mk-on .dn b{color:inherit;font-weight:700}.ct-day.mk.mk-on .dn.hol b{color:var(--red)}.ct-day.out.mk.mk-on .dn b{color:var(--t4)}.ct-day.out.mk.mk-on .dn.hol b{color:color-mix(in srgb,var(--red) 50%,var(--surface-2))}.ct-day.now.mk.mk-on .dn b{font-weight:800}.ck-d.past{color:var(--red)}.ck-d.today{font-weight:800}@media (hover:hover){.mm-row .mm-bs{opacity:0;transition:opacity .12s}.mm-row:hover .mm-bs,.mm-row:focus-within .mm-bs{opacity:1}}.mm-ir{display:grid;grid-template-columns:minmax(0,1fr) 26px;gap:4px;align-items:start}.mm-eb{width:26px;height:26px;padding:0;border:0;border-radius:6px;background:none;color:var(--t3);font-size:17px;line-height:26px;cursor:pointer}.mm-eb:hover,.mm-eb.on{background:var(--surface-2);color:var(--accent)}.mm-done.on{background:var(--accent);border-color:var(--accent);color:#fff}.mm-card .cs-h .btn.sm{height:26px;flex:none}
.ck-t .nm{font-weight:500}
.ct-day.now .dn{margin:-2px 0 0!important;padding:0!important;background:none!important}
.ct-day.now .dn b{display:inline-grid;place-items:center;min-width:22px;height:22px;border-radius:50%;background:#1A73E8;color:#fff!important;font-size:13px;font-weight:800}
.ct-day.now .dn::after{content:none!important}
.cal-wrap>.ck-side{position:static;max-height:none;min-height:0}.cal-wrap>.ck-side .ck-list{max-height:300px}.cal-wrap>.ck-side{gap:8px}.cal-wrap>.ck-side .cs-h{padding:8px 14px}.cal-wrap>.ck-side .mm-row{padding-top:6px!important;padding-bottom:6px!important;border-bottom-color:var(--line)}.cal-wrap>.ck-side .mm-new{padding:6px 14px 8px}.cal-wrap>.ck-side .ck-t{padding:8px 0!important}.cal-wrap>.ck-side .ck-d{padding:12px 14px 4px!important}.cal-wrap>.ck-side .ck-card .btn.sm{height:26px}.cal-wrap>.ck-side .cs-row .ck{width:18px;height:18px;border-radius:5px;font-size:11px}.cal-wrap>.ck-side .ck-row .ck{width:18px;height:18px}.cal-wrap>.ck-side .mm-row .ck{margin-top:3px}.cal-wrap>.ck-side .mm-row{grid-template-columns:18px minmax(0,1fr) auto!important}.cal-wrap>.ck-side .ck-row{grid-template-columns:18px minmax(0,1fr)!important}
@media (max-width:1100px){.cal-wrap>.ck-side{display:contents}.cal-wrap>.ck-side>.mm-card{order:-1}.cal-wrap>.ck-side>.ck-card{order:1}.cal-wrap>.ck-side>.btn{order:2}}
@media (max-width:720px){.ct-tl{padding:12px 10px 16px}.tl-day{grid-template-columns:76px minmax(0,1fr)}.tl-d{font-size:12px}}
.ct-st-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ct-pm .chip.ct-ok.on{border-color:var(--green);color:var(--green);background:color-mix(in srgb,var(--green) 10%,var(--surface))}
.ct-pm{width:min(560px,100%)!important}
.ct-pm .pm-b{gap:28px;padding-top:22px;padding-bottom:28px}.ct-pm .lbl{margin-bottom:9px}.ct-pm .lbl,.ct-pm .ct-cols,.ct-pm .ct-rep-n,.ct-pm .li-box{padding-left:var(--in,11px)}.ct-pm .ct-priv-r .ct-rep-n{padding-left:0}.ct-pm .pm-b>.err:empty{display:none}.ct-pm .pm-f .sp{flex:1}.ct-pm .ct-memo{resize:none;overflow:hidden}
.ct-pm .fs-btns .chip.on{border-color:var(--c,var(--accent));color:var(--c,var(--accent));background:color-mix(in srgb,var(--c,var(--accent)) 10%,var(--surface))}
.ct-rep{display:flex;flex-direction:column;gap:14px}.ct-rep-d{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:4px}.ct-rep-d .chip{padding:0;justify-content:center;text-align:center;min-width:0}.ct-pm .ct-rep .chip.on{border-color:var(--accent);color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--surface))}.ct-rep-e{max-width:200px}.ct-rep-n{font-size:12px;color:var(--t3)}
.ct-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:26px 14px}.ct-form .ct-tm{flex-direction:column;align-items:flex-start;gap:6px}.ct-form .ct-tm .fs-btns{min-height:34px;align-items:center}.ct-two-col{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.ct-ok-c{flex:none;display:flex;flex-direction:column;align-items:center}.ct-ok-c .lbl{padding-left:0!important;margin-left:0!important}.ct-day-r{display:flex;align-items:flex-start;gap:28px}.ct-day-r>div:first-child{flex:none}.ct-day-r>div:last-child{min-width:0}.ct-rep:empty{display:none}.ct-bar .st:empty{display:none}.ct-tm{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.ct-tm-r{display:flex;align-items:center;gap:6px}.ct-tm-r .fi{width:auto;min-width:0}.ct-pm [hidden]{display:none!important}.ct-pm .ct-nd .chip.on{border-color:var(--accent);color:var(--accent);background:var(--accent-50)}.ct-pm .ct-tm .chip.on{border-color:var(--accent);color:var(--accent);background:var(--accent-50)}
@media (max-width:720px){.ct-seg{flex-wrap:wrap;max-width:100%}.ct-seg button{white-space:nowrap;padding-left:10px;padding-right:10px}.ct-week{grid-template-rows:24px repeat(var(--n,2),18px) minmax(6px,1fr);min-height:84px}.ct-day.now .dn{margin:-3px 0 0!important}.ct-day.now .dn b{min-width:18px;height:18px;font-size:11px}.ct-bar{height:16px;font-size:10px;padding:0 4px}.ct-form{grid-template-columns:1fr 1fr}.ct-form>div{grid-column:1/-1}}
.cal-set{justify-self:start;align-self:flex-start;padding:4px 2px;border:0;background:none;font-size:12px;color:var(--t3);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.cal-set:hover{color:var(--t1)}
.ci-pm{width:min(640px,100%)!important}
.cg-tbl td.today{color:var(--accent);font-weight:700}
.cg-tbl td.ok{color:var(--green)}
.cg-seg button{display:inline-flex;align-items:center;gap:6px}
.cg-seg button i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.ct-seg button i{width:14px;height:14px}
.cg-seg button .n{font-size:11px;font-weight:700;color:var(--t3)}
.cg-wrap{max-height:520px;overflow:auto}
.cg-tbl td{font-size:13px}
.cs-h h3{white-space:nowrap}
.cs-h select{width:auto;margin-left:auto}
.cg-tbl tr.click{cursor:pointer}
.cg-tbl tr.click:hover td{background:var(--muted)}
.cg-miss{font-size:11px;font-weight:700;color:#7C3AED;background:color-mix(in srgb,#7C3AED 10%,var(--surface));padding:2px 8px;border-radius:10px;white-space:nowrap}
.cs-char{display:grid;justify-items:center;gap:8px}
.cs-char img{width:84px;height:auto}
.cnt b{color:var(--c);font-weight:700;white-space:nowrap;flex:none}
.cnt .n{margin-left:auto;font-weight:700;color:var(--t2);font-variant-numeric:tabular-nums}
.cnt .ck{width:14px;height:14px;border-radius:4px;border:1.5px solid color-mix(in srgb,var(--c) 50%,var(--line));display:grid;place-items:center;font-size:10px;font-weight:800;color:#fff;flex:none}
.cnt.done{border-color:color-mix(in srgb,var(--green) 40%,var(--line));background:color-mix(in srgb,var(--green) 10%,var(--surface))}
.cnt.done .ck{background:var(--green);border-color:var(--green)}
.cnt.late{box-shadow:inset 3px 0 0 var(--red);border-color:var(--red)}
.cal-grid.camp .cal-day{cursor:default;gap:2px}
.cc{display:flex;align-items:center;min-width:0;height:21px;border-radius:5px;background:color-mix(in srgb,var(--c) 13%,var(--surface));cursor:grab;flex:none}
.cc.dragging{opacity:.4}
.cc-n{flex:1;min-width:0;height:100%;padding:0 4px 0 7px;border:0;background:none;text-align:left;font-size:11.5px;font-weight:600;color:color-mix(in srgb,var(--c) 75%,var(--t1));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.cc-x{flex:none;height:17px;min-width:17px;margin-right:2px;padding:0 3px;border:0;border-radius:4px;background:color-mix(in srgb,var(--c) 18%,var(--surface));font-size:10px;font-weight:800;color:color-mix(in srgb,var(--c) 80%,var(--t1));cursor:pointer;line-height:17px}
.cc-x:hover{background:var(--c);color:#fff}
@media (hover:hover){.cc-x{display:none}.cc:hover .cc-x{display:block}.cc:hover .cc-n{padding-right:2px}}
.cc.done{--c:var(--green);background:color-mix(in srgb,var(--green) 22%,var(--surface))}
.cc.done .cc-n::before{content:'✓ ';font-weight:800}
.cc-lb{flex:none;margin-left:4px;padding:0 5px;height:15px;line-height:15px;border-radius:4px;font-size:10px;font-weight:800;background:var(--surface);color:var(--t1);box-shadow:0 0 0 1px var(--line)}
.cc-lb.mo{background:var(--accent);color:#fff;box-shadow:none}
.cc-lb.wan{background:var(--green);color:#fff;box-shadow:none}
.cc-lb.renew,.cc-lb.renew.auto{background:#DC2626;color:#fff;box-shadow:none}
.btn.rc-ack{background:#DC2626;border-color:#DC2626;color:#fff}.btn.rc-ack.on{background:transparent;border-color:#16A34A;color:#16A34A}.rc-ack-memo{width:100%;margin-top:8px;resize:vertical}
.rc-acts{display:contents}@media (min-width:641px){.rc-guide .gv .ca-sec{flex-wrap:nowrap}.rc-guide .gv .ca-sec select.fi{flex:1 1 0;min-width:80px;width:0}.rc-guide .gv .ca-sec .sp{flex:0}.rc-guide .gv .ca-sec .btn,.rc-guide .gv .ca-sec b{flex:none;white-space:nowrap}}.btn.rc-pre.on{background:#ECFDF5;border-color:#16A34A;color:#15803D;font-weight:700}
.rc-lb{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rc-lb .fi{width:auto;min-width:130px}
.rc-ph{display:flex;gap:6px}
.rc-pm{width:min(600px,100%)!important}
.rc-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rc-row .rc-sel{width:auto;min-width:0;height:36px;font-weight:600}
.rc-slash{color:var(--t4);font-weight:600}
.rc-seg{display:inline-flex;margin-left:auto;padding:3px;border-radius:9px;background:var(--muted);gap:2px}
.rc-seg button{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;border:0;border-radius:7px;background:none;font-size:13px;font-weight:800;color:var(--t3);cursor:pointer}
.rc-seg button span{font-size:12px;font-weight:600}
.rc-seg button:hover{color:var(--t1)}
.rc-seg button.mo.on{background:var(--accent);color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.rc-seg button.wan.on{background:var(--green);color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.12)}
@media (max-width:520px){.rc-seg{margin-left:0}}
.rc-pb{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);font-size:13px;font-weight:600;color:var(--t2);cursor:pointer}
.rc-pb b{display:grid;place-items:center;width:20px;height:20px;border-radius:5px;font-size:11px;background:var(--muted);color:var(--t2)}
.rc-pb.mo.on{border-color:var(--accent);background:var(--accent-50);color:var(--accent)}.rc-pb.mo.on b{background:var(--accent);color:#fff}
.rc-pb.wan.on{border-color:var(--green);background:color-mix(in srgb,var(--green) 10%,var(--surface));color:var(--green)}.rc-pb.wan.on b{background:var(--green);color:#fff}
.cc-lb.auto{box-shadow:0 0 0 1px var(--line);color:var(--t3);background:transparent}
.hb-wrap{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:12px}
.hb-rt{grid-column:2;font-size:11px;font-weight:800;color:#fff;background:#DC2626;border-radius:4px;padding:0 5px;line-height:16px}
.hb-foot{margin-top:auto;padding:8px 14px;border-top:1px solid var(--line-2);font-size:12px;color:var(--t3)}
.hb{display:flex;flex-direction:column;min-width:0}
.hb-h{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line)}
.hb-h i{width:9px;height:9px;border-radius:3px;background:var(--c)}
.hb-h h3{font-size:14px;font-weight:700;margin-right:auto}
.hb-h .n{font-size:12px;font-weight:700;color:var(--t3)}
.hb-list{display:grid;gap:4px;padding:8px 10px;max-height:220px;overflow-y:auto;align-content:start;min-height:52px}
.hb-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:center;padding:6px 8px;border-radius:7px;cursor:pointer}
.hb-row:hover{background:var(--surface-2)}
.hb-row b{font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hb-row small{grid-column:1;font-size:12px;color:var(--t3);white-space:pre-wrap}
.hb-row .x{grid-row:1/span 2;grid-column:2;border:0;background:none;color:var(--t4);font-size:13px;cursor:pointer;padding:2px 4px;visibility:hidden}
.hb-row:hover .x{visibility:visible}.hb-row .x:hover{color:var(--red)}
.hb-empty{padding:10px 8px;font-size:12px;color:var(--t4)}
.hb-add{display:flex;gap:6px;padding:8px 10px;border-top:1px solid var(--line-2)}
.hb-add .fi{height:30px;font-size:12.5px}.hb-add .nm{flex:0 0 42%}
@media (max-width:900px){.hb-wrap{grid-template-columns:1fr}}
.cc.late .cc-n{text-decoration:underline wavy color-mix(in srgb,var(--red) 60%,transparent);text-underline-offset:3px}
.cc-more{border:0;background:none;padding:0 4px;text-align:left;font-size:11px;font-weight:700;color:var(--t3);cursor:pointer}
.cc-more:hover{color:var(--accent)}
.cal-grid.camp:not(.expand) .cal-day{max-height:118px;overflow:hidden}
.cal-grid.camp:not(.expand) .cal-day .cc:nth-of-type(n+6){display:none}
.cal-grid.camp.expand .cc-more{display:none}
.cs-pend{display:grid;grid-template-columns:auto minmax(0,1fr) 128px;gap:8px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line-2);cursor:grab}
.cs-pend:last-child{border-bottom:0}
.cs-pend .nm{font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-pend small{display:block;font-size:11px;color:var(--t3);font-weight:500}
.cs-pend input{height:28px;font-size:12px}
.cs-hint{padding:8px 14px 0;font-size:11.5px}
.cg-tbl .btn.ok{color:var(--green);border-color:color-mix(in srgb,var(--green) 40%,var(--line))}
.cs-late{display:flex;gap:8px;align-items:center;width:100%;padding:8px 14px;border:0;border-bottom:1px solid var(--line-2);background:none;text-align:left;font-size:13px;cursor:pointer}
.cs-late:hover{background:var(--surface-2)}
.cs-late b{color:var(--red);min-width:40px}
.cs-late .go{margin-left:auto;color:var(--t3);font-size:12px}
.pm-layer{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60;display:grid;place-items:center;padding:16px}
.pm{background:var(--surface);border-radius:14px;width:min(720px,100%);max-height:calc(var(--vh, 100vh) - 32px);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}
.pm-h{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--line)}
.pm-h h3{font-size:16px;font-weight:700}
.pm-b{overflow-y:auto;min-height:0;flex:1;padding:12px 20px 20px;display:grid;gap:6px;align-content:start}
.pm-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--line)}
.cp-h{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px}
.cp-h i{width:10px;height:10px;border-radius:3px;background:var(--c)}
.cp-h b{color:var(--c)}
.cp-h span{color:var(--t3);font-size:12px}
.cp-h .n{margin-left:auto;font-weight:700}
.cp-drag{cursor:grab;color:var(--t3);font-size:18px;line-height:1;user-select:none;padding:2px 3px;border-radius:4px}
.cp-drag:hover{background:var(--muted);color:var(--t1)}
.cp-drag:active{cursor:grabbing}
.pm-layer.dragging{pointer-events:none;background:transparent}
.pm-layer.dragging .pm{opacity:.18}
.cal-day.drop{outline:2px dashed var(--accent);outline-offset:-3px;background:color-mix(in srgb,var(--accent) 8%,var(--surface))}
.cal-day.flash{animation:calFlash 1.6s ease-out 2}
.ck-cheer{position:fixed;inset:0;z-index:2600;display:grid;place-items:center;pointer-events:none;overflow:hidden}
.ck-cheer>*{grid-area:1/1}.ck-cheer b{z-index:1;padding:14px 24px;border-radius:999px;background:var(--surface);color:var(--ink);border:1px solid var(--line);box-shadow:0 12px 36px rgba(0,0,0,.18);font-size:20px;font-weight:700;white-space:nowrap;animation:ckPop 2.4s ease both}
.ck-cheer i{width:9px;height:14px;border-radius:2px;opacity:0;animation:ckBit 2s cubic-bezier(.15,.7,.35,1) var(--d) both}
@keyframes ckPop{0%{opacity:0;transform:scale(.7)}12%{opacity:1;transform:scale(1.06)}20%,82%{opacity:1;transform:none}100%{opacity:0;transform:none}}
@keyframes ckBit{0%{opacity:1;transform:none}60%{opacity:1}100%{opacity:0;transform:translate(var(--x),calc(var(--y) + 160px)) rotate(var(--r))}}
@media (prefers-reduced-motion:reduce){.ck-cheer b{animation:none}}
.cal-wrap>.ck-side .has-ic .mm-row{grid-template-columns:18px minmax(0,1fr) auto 20px!important}.mm-ic{font-size:15px;line-height:24px;text-align:center;white-space:nowrap}.mm-list:not(.has-ic) .mm-ic{display:none}.mm-row.done .mm-ic{opacity:.45}
@keyframes calFlash{0%{box-shadow:inset 0 0 0 3px var(--accent)}100%{box-shadow:inset 0 0 0 3px transparent}}
.rn-chip[draggable=true]{cursor:grab}
.cp-lead{display:flex;gap:6px;align-items:center}
.cp-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface)}
.cp-row.done{background:color-mix(in srgb,var(--green) 6%,var(--surface));border-color:color-mix(in srgb,var(--green) 30%,var(--line))}
.cp-row.done .cp-nm b{color:var(--t3);text-decoration:line-through}
.cp-row.late{border-color:var(--red)}
.cp-ck{width:20px;height:20px;accent-color:var(--green);cursor:pointer}
.cp-nm{min-width:0}
.cp-nm b{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cp-nm small{font-size:11px;color:var(--t3)}
.cp-nm small.late{color:var(--red)}
.cp-close{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--t2)}
.cp-close .fi{width:56px;height:28px;text-align:right}
.cp-acts{display:flex;gap:4px}
.cp-acts .fi{height:28px;width:130px}
@media (max-width:720px){.cp-row{grid-template-columns:22px minmax(0,1fr)}.cp-close,.cp-acts{grid-column:2}.cnt b{display:none}.cnt{height:18px;padding:0 3px;font-size:10px}.pm-layer{padding:0;place-items:stretch}.pm{width:100%;max-height:none;height:var(--vh,100vh);border-radius:0}}
@media (max-width:1100px){.cal-wrap{grid-template-columns:minmax(0,1fr)}.cal-side{position:static}}
/* 업체명 칩: 색 없이 (2026-11-19) · 칸 표시: 빈 곳 클릭 = 분류 색 배경, 두 번 클릭 = 메모 */
.cc{--c:var(--t3);background:var(--surface);box-shadow:none;border:1px solid var(--line)}
.cc-n{color:var(--t1)}
.cc:hover{border-color:var(--accent)}
.cc.pend{border-style:dashed}
.rn-chip,.rn-chip.hot,.rn-chip.cold,.rn-chip.hold,.rn-chip.end{--c:var(--t3)}
.mk{cursor:cell}
.mk.mk-on,.cal-day.mk.mk-on:hover{background:color-mix(in srgb,var(--mk) 34%,var(--surface))}
.mk.mk-on .dn b{color:color-mix(in srgb,var(--mk) 70%,#000);font-weight:900}
.mk-notes{display:flex;flex-direction:column;gap:2px;margin-top:auto;min-width:0}
.mk-note{height:20px;padding:0 6px;border:1px dashed var(--line-strong);border-radius:5px;background:var(--surface);font-size:11px;font-weight:600;color:var(--t1);text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;flex:none}
.mk-note:hover{border-color:var(--accent)}
.mk-in{height:24px!important;font-size:12px;padding:0 6px!important;min-width:0}
.td-wrap{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:stretch}
.td-col{display:flex;flex-direction:column;min-height:460px;overflow:hidden}
.td-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line)}
.td-h i{width:10px;height:10px;border-radius:3px;background:var(--c)}
.td-h h3{font-size:15px;font-weight:800;margin-right:auto}
.td-h .n{font-size:13px;font-weight:700;color:var(--t3)}
.td-body{flex:1;display:flex;flex-direction:column;gap:6px;padding:10px;transition:background .15s}
.td-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:center;padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:var(--surface);text-align:left;cursor:pointer;font:inherit;flex:none}
.td-item:hover{border-color:var(--accent)}
.td-item b{font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.td-item small{grid-column:1/-1;font-size:11.5px;color:var(--t3)}
.td-tag{font-size:10.5px;font-weight:800;color:var(--c)}
.td-empty{padding:18px;text-align:center;color:var(--t4);font-size:12px}
.rc-f .sp{flex:1}
.ca-extra{display:flex;gap:6px}
.td-d{font-size:10.5px;font-weight:800;color:var(--t2);background:var(--muted);border-radius:5px;padding:1px 6px;margin-right:4px}
.td-item.off-day{background:color-mix(in srgb,var(--c) 5%,var(--surface))}
.td-h h3{white-space:nowrap}
.td-from{min-width:0;font-size:11.5px;font-weight:700;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.td-span{font-size:12px;font-weight:700;color:var(--t3)}
.od-list{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 12px}
.od-list button{height:26px;padding:0 10px;border:1px solid var(--line);border-radius:13px;background:var(--surface);font-size:12px;cursor:pointer}
.od-list button:hover{border-color:var(--red);color:var(--red)}
.od-add{display:flex;gap:6px;align-items:center;padding:12px 14px;flex-wrap:wrap}
.od-add .fi{width:auto}
.rc-del{color:var(--red)!important}
@media (max-width:900px){.td-wrap{grid-template-columns:minmax(0,1fr)}.td-col{min-height:0}.td-body{min-height:90px}}
@media (max-width:720px){.cal-day.today .dn,.ct-day.today .dn{margin:-3px -3px 2px;padding:2px 4px}.cal-day.today .dn::after,.ct-day.today .dn::after{display:none}.cal-day{min-height:64px;padding:3px}.chip-ev .n{display:none}.chip-ev{height:16px;padding:0 3px;font-size:9px}.cal-dow{padding:4px;text-align:center}}
`;
    document.head.appendChild(st);
  }

  const S = { box: null, tab: 'camp', month: null, sel: null, cfg: null, drag: null };
  // ── 휴무일: 주말 + 법정공휴일(대체공휴일 포함) + 맨 아래 [체험단 설정]의 특별 휴무(샌드위치 등) − 출근일(공휴일인데 일하는 날) ──
  //  [오늘 업무] = 오늘 + 다음 근무일 전까지 쉬는 날 (금요일 → 금·토·일). 공휴일 목록은 해마다 추가 (월력요항 기준, 2026년부터 노동절·제헌절 포함 — 2026-12-23)
  const KR_HOL = new Map(Object.entries({
    '2026-01-01': '신정', '2026-02-16': '설 연휴', '2026-02-17': '설날', '2026-02-18': '설 연휴', '2026-03-01': '삼일절', '2026-03-02': '대체공휴일(삼일절)', '2026-05-01': '노동절', '2026-05-05': '어린이날', '2026-05-24': '부처님오신날', '2026-05-25': '대체공휴일(부처님오신날)', '2026-06-03': '지방선거', '2026-06-06': '현충일', '2026-07-17': '제헌절', '2026-08-15': '광복절', '2026-08-17': '대체공휴일(광복절)', '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴', '2026-10-03': '개천절', '2026-10-05': '대체공휴일(개천절)', '2026-10-09': '한글날', '2026-12-25': '성탄절',
    '2027-01-01': '신정', '2027-02-06': '설 연휴', '2027-02-07': '설날', '2027-02-08': '설 연휴', '2027-02-09': '대체공휴일(설날)', '2027-03-01': '삼일절', '2027-05-01': '노동절', '2027-05-03': '대체공휴일(노동절)', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일', '2027-07-17': '제헌절', '2027-07-19': '대체공휴일(제헌절)', '2027-08-15': '광복절', '2027-08-16': '대체공휴일(광복절)', '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴', '2027-10-03': '개천절', '2027-10-04': '대체공휴일(개천절)', '2027-10-09': '한글날', '2027-10-11': '대체공휴일(한글날)', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일(성탄절)',
  }));
  async function loadOffdays() {
    if (S.offd) return S.offd;
    const { data } = await sb.from('crm_settings').select('value').eq('key', 'cal_offdays').maybeSingle();
    const v = data?.value && typeof data.value === 'object' ? data.value : {};
    S.offd = { off: Array.isArray(v.off) ? v.off : [], work: Array.isArray(v.work) ? v.work : [] };
    return S.offd;
  }
  const isOff = (d, o) => !o.work.includes(d) && (o.off.includes(d) || KR_HOL.has(d) || [0, 6].includes(parse(d).getDay()));
  // 연휴에 걸린 마감 → 다음 근무일 (2026-12-23~). 자동 계산 마감·새로 생기는 2차마감만, 직접 넣은 날짜·북마크 마감일은 그대로
  //  연휴 = 공휴일·특별 휴무일이거나, 평일 휴일과 이어진 주말. 평범한 주말은 그대로 · since(발표일)가 HOL_FROM 전이면 이미 안내했을 수 있어 그대로
  const HOL_FROM = '2026-12-24';
  function holShift(d, since) {
    const o = S.offd; if (!d || !o || since < HOL_FROM || !isOff(d, o)) return d;
    const hol = (x) => !o.work.includes(x) && (o.off.includes(x) || KR_HOL.has(x)), run = [d];
    let nx = addDays(d, 1); for (; isOff(nx, o) && run.length < 20; nx = addDays(nx, 1)) run.push(nx);
    for (let x = addDays(d, -1); isOff(x, o) && run.length < 40; x = addDays(x, -1)) run.push(x);
    return hol(d) || run.some((x) => hol(x) && ![0, 6].includes(parse(x).getDay())) ? nx : d;
  }
  const spanDays = (d, o) => { const out = [d]; for (let x = addDays(d, 1); isOff(x, o) && out.length < 12; x = addDays(x, 1)) out.push(x); return out; };
  // 끌어다 놓기: 칸(cal-day)에 data-d 날짜 → S.drag(옮길 대상)를 그 날짜로. 팝업에서 끌면 팝업이 투명해져 아래 달력에 놓을 수 있다
  const dropZone = (cell, d, onDrop) => {
    cell.dataset.d = d;
    cell.addEventListener('dragover', (x) => { if (!S.drag) return; x.preventDefault(); x.dataTransfer.dropEffect = 'move'; cell.classList.add('drop'); });
    cell.addEventListener('dragleave', () => cell.classList.remove('drop'));
    cell.addEventListener('drop', (x) => { x.preventDefault(); cell.classList.remove('drop'); const g = S.drag; S.drag = null; if (g) onDrop(g, d); });
  };
  const startDrag = (x, payload, layer) => {
    S.drag = payload; x.dataTransfer.effectAllowed = 'move'; try { x.dataTransfer.setData('text/plain', payload.label || ''); } catch {}
    if (layer) setTimeout(() => layer.classList.add('dragging'), 0);
  };
  const endDrag = (layer) => { layer?.classList.remove('dragging'); document.querySelectorAll('.cal-day.drop').forEach((c) => c.classList.remove('drop')); setTimeout(() => { S.drag = null; }, 50); };
  const flash = (dates) => setTimeout(() => dates.forEach((d) => S.box.querySelector(`.cal-day[data-d="${d}"]`)?.classList.add('flash')), 50);

  async function loadCfg() {
    if (S.cfg) return S.cfg;
    const { data } = await sb.from('crm_settings').select('key,value').in('key', ['camp_offsets', 'camp_start']);
    const m = Object.fromEntries((data || []).map((x) => [x.key, x.value]));
    let start = m.camp_start;
    if (!start) { start = todayKst(); await sb.from('crm_settings').upsert({ key: 'camp_start', value: start }); }
    const off = { 발표: 7, 마감: 21, '2차마감': 7, ...(m.camp_offsets || {}) }; delete off.노출보고;
    await loadOffdays();
    // dlRaw = 발표 + 간격, dlOf = 거기서 연휴면 다음 근무일 (자동 마감일은 모두 dlOf로)
    const dlRaw = (ann) => addDays(ann, (off.마감 || 0) - (off.발표 || 0));
    S.cfg = { off, start: String(start).replace(/"/g, ''), dlRaw, dlOf: (ann) => holShift(dlRaw(ann), ann) };
    return S.cfg;
  }

  // 모집일 없는 추가·보충 명단의 회차 = 마감일 이전(그날 포함) 가장 최근 모집일 (매월 모집일 + 직접 넣은 모집, 지운 모집 제외) · 없으면 마감일
  const extraCycle = (c, dl, tks) => {
    const cs = new Set(tks.filter((t) => t.company_id === c.id && t.step === '모집' && !t.skipped).map((t) => t.cycle_on));
    for (let i = 0; i < 3; i++) { const m = addMonth(monthOf(dl), -i), [y, mo] = m.split('-').map(Number), dim = new Date(y, mo, 0).getDate(); (c.recruit_days || []).forEach((x) => cs.add(`${m}-${pad(Math.min(Number(x) || 1, dim))}`)); }
    const skip = new Set(tks.filter((t) => t.company_id === c.id && t.step === '모집' && t.skipped).map((t) => t.cycle_on));
    return [...cs].filter((x) => x && x <= dl && !skip.has(x)).sort().pop() || dl;
  };
  // ── 체험단 일정 만들기: [from, to] 사이에 날짜가 걸리는 단계 (모집·발표·마감은 모집일에서, 2차마감은 마감 인원 부족 시 저장된 행) ──
  const CO_COLS = 'id,name,brand,recruit_days,camp_teams,camp_round_done,camp_round_cycle,camp_round_total,camp_renew_ack,camp_renew_next,camp_renew_next_on,phone,store_phone,rep_name,sales_owner,sales_owner_name,service_type,run_status';
  async function campEvents(from, to) {
    const cfg = await loadCfg();
    const maxOff = Math.max(cfg.off.발표 || 0, (cfg.off.마감 || 0) + (cfg.off['2차마감'] || 0), 0);
    const [co0, perm, tk, rc] = await Promise.all([
      sb.from('companies').select(CO_COLS).eq('stage', '결제').eq('run_status', '진행 중').limit(2000),
      // 영구 지점(계약 회차 0, 용강림·가야국수) = 계약과 관계없음 → 계약 상태·단계와 상관없이 매월 모집 유지 (2026-12-16~, 상태가 '계약종료'로 바뀌면 통째로 사라지던 문제)
      sb.from('companies').select(CO_COLS).eq('camp_round_total', 0).limit(500),
      sb.from('camp_tasks').select('*').gte('cycle_on', addDays(from, -maxOff - 31)).lte('cycle_on', to).limit(5000),
      sb.from('rounds').select('company_id,cycle_on').not('cycle_on', 'is', null).gte('cycle_on', addDays(from, -maxOff - 31)).lte('cycle_on', to).limit(5000),
    ]);
    const co = { data: [...(co0.data || []), ...(perm.data || []).filter((c) => c.camp_round_total === 0 && !(co0.data || []).some((x) => x.id === c.id))] };
    const tasks = new Map((tk.data || []).map((t) => [`${t.company_id}|${t.cycle_on}|${t.step}`, t]));
    const camp = (co.data || []).filter((c) => (c.recruit_days || []).length);
    const byId = new Map((co.data || []).map((c) => [c.id, c]));
    const noDays = (co.data || []).filter((c) => !(c.recruit_days || []).length && c.service_type === '체험단 패키지');
    const ev = [], pending = [], gen = new Set();
    S.coAll = co.data || [];
    let m = addMonth(monthOf(addDays(from, -maxOff)), 0);
    const last = monthOf(to);
    for (; m <= last; m = addMonth(m, 1)) {
      const [y, mo] = m.split('-').map(Number), dim = new Date(y, mo, 0).getDate();
      for (const c of camp) for (const d of new Set(c.recruit_days.map((x) => Math.min(Number(x) || 1, dim)))) {
        const cycle = `${m}-${pad(d)}`; gen.add(`${c.id}|${cycle}`);
        if (tasks.get(`${c.id}|${cycle}|모집`)?.skipped) continue; // 이번 회차만 삭제한 모집
        // 모집은 혼자 움직임(모집 기간이 업체마다 다름). 발표는 날짜를 정해야 생김(그 전엔 '발표일 미정').
        // 마감 = 발표 + (마감 간격 − 발표 간격, 기본 14일). 추적 시작일 이전 회차는 예전처럼 간격으로 계산.
        const tM = tasks.get(`${c.id}|${cycle}|모집`), tA = tasks.get(`${c.id}|${cycle}|발표`), tD = tasks.get(`${c.id}|${cycle}|마감`);
        const legacy = cycle < cfg.start || (tA && !tA.due_on);
        const aOff = !!tA?.skipped; // 발표 달력에서 삭제한 회차: 발표·마감 없음 (모집은 그대로)
        const ann = aOff ? null : tA?.due_on || (legacy ? addDays(cycle, cfg.off.발표 || 0) : null);
        const dl = tD?.skipped ? null : tD?.due_on || (ann ? cfg.dlOf(ann) : null); // 마감 삭제(발표 삭제 때도 같이 skipped)면 없음 · 직접 넣은 마감은 발표가 없어도 표시
        const push = (step, due, t) => { if (due && due >= from && due <= to) ev.push({ co: c, cycle, step, due, task: t, rec: tM, done: !!t?.done_at, ann, dl }); };
        push('모집', tM?.due_on || cycle, tM);
        push('발표', ann, tA); push('마감', dl, tD);
        if (!ann && !aOff && cycle >= cfg.start && cycle <= to) pending.push({ co: c, cycle, step: '발표', due: null, recruit: tM?.due_on || cycle, task: tA, done: false });
      }
    }
    // 계약 종료·홀딩 업체(2026-12-16~): 매월 모집은 안 만들고, 달력에 직접 추가한 회차(보상 회차 등)만 표시 — 그 업체 정보를 따로 불러옴
    //  지난 기록은 계약 상태·매월 모집일과 상관없이 그대로 보임: 저장된 일정(camp_tasks) + 명단 저장된 회차(rounds.cycle_on) (지난 데이터는 안 고침)
    const ended = [...new Set([...(tk.data || []).filter((t) => !t.skipped), ...(rc.data || [])].map((t) => t.company_id).filter((id) => !byId.has(id)))];
    for (let i = 0; i < ended.length; i += 150) {
      const { data } = await sb.from('companies').select(CO_COLS).in('id', ended.slice(i, i + 150)).eq('stage', '결제');
      (data || []).forEach((c) => { c._ended = true; byId.set(c.id, c); });
    }
    // 달력에서 두 번 클릭해 직접 추가한 회차 (매월 모집일과 다른 날·모집일 없는 업체·계약 종료 업체): camp_tasks 행만으로 일정
    const adhoc = new Map();
    const skip = new Set((tk.data || []).filter((t) => t.skipped).map((t) => `${t.company_id}|${t.cycle_on}`));
    (tk.data || []).filter((t) => ['모집', '발표', '마감'].includes(t.step) && byId.has(t.company_id) && !gen.has(`${t.company_id}|${t.cycle_on}`) && !skip.has(`${t.company_id}|${t.cycle_on}`))
      .forEach((t) => { const k = `${t.company_id}|${t.cycle_on}`; if (!adhoc.has(k)) adhoc.set(k, {}); adhoc.get(k)[t.step] = t; });
    (rc.data || []).filter((r) => byId.has(r.company_id) && !gen.has(`${r.company_id}|${r.cycle_on}`) && !skip.has(`${r.company_id}|${r.cycle_on}`)) // 명단만 있는 회차(모집일을 바꾸거나 없앤 뒤의 지난 회차)
      .forEach((r) => { const k = `${r.company_id}|${r.cycle_on}`; if (!adhoc.has(k)) adhoc.set(k, {}); adhoc.get(k).r = true; });
    adhoc.forEach((g, k) => {
      const c = byId.get(k.split('|')[0]), cycle = k.split('|')[1];
      const aOff = !!g.발표?.skipped, ann = aOff ? null : g.발표?.due_on || null, dl = g.마감?.skipped ? null : g.마감?.due_on || (ann ? cfg.dlOf(ann) : null);
      const push = (step, due, t) => { if (due && due >= from && due <= to) ev.push({ co: c, cycle, step, due, task: t, rec: g.모집, done: !!t?.done_at, ann, dl, adhoc: true }); };
      if (g.모집 || g.r) push('모집', g.모집?.due_on || cycle, g.모집);
      push('발표', ann, g.발표); push('마감', dl, g.마감);
    });
    // 2차마감: 마감에서 인원이 모자라면 생긴 행
    (tk.data || []).filter((t) => t.step === '2차마감' && !t.skipped && byId.has(t.company_id) && t.due_on >= from && t.due_on <= to && !skip.has(`${t.company_id}|${t.cycle_on}`))
      .forEach((t) => ev.push({ co: byId.get(t.company_id), cycle: t.cycle_on, step: '2차마감', due: t.due_on, task: t, rec: tasks.get(`${t.company_id}|${t.cycle_on}|모집`), done: !!t.done_at }));
    // 추가 명단 마감 (2026-11-26~): rounds state '추가' = 회차 없이 마지막 회차에 붙인 명단 · 마감일 = 북마크 일정 → 그날 '추가' 마감 칩 (누르면 그 회차 상세)
    //  2026-11-27~ 붙인 회차가 텍스트 회차(모집일 없음)면 recruit_on이 비어 있음 → 마감일 이전 가장 최근 모집일로 묶어서 표시 (예전엔 빠져서 마감 달력에 안 보였음)
    const { data: xr } = await sb.from('rounds').select('id,company_id,recruit_on,round_no,round_label,deadline,teams').eq('state', '추가').gte('deadline', from).lte('deadline', to).limit(500);
    (xr || []).filter((r) => byId.has(r.company_id)).forEach((r) => { const cycle = r.recruit_on || extraCycle(byId.get(r.company_id), r.deadline, tk.data || []);
      ev.push({ co: byId.get(r.company_id), cycle, step: '마감', due: r.deadline, task: null, rec: tasks.get(`${r.company_id}|${cycle}|모집`), done: false, ann: null, dl: r.deadline, extra: r }); });
    // 2차마감에도 발표·마감 날짜를 붙여둠 (링크 확인·연장 안내용)
    ev.filter((e) => e.step === '2차마감').forEach((e) => { const d = ev.find((x) => x.step === '마감' && !x.extra && x.co.id === e.co.id && x.cycle === e.cycle); if (d) { e.ann = d.ann; e.dl = d.dl; } });
    // 계약 회차를 다 쓰면 다음 매월 모집은 안 만듦 (2026-12-18~, 두두푸드: 13/13회차 마감 12/18 뒤 12/20 모집이 생기던 문제)
    //  대상 = 매월 모집일로 자동 생긴 칩 중 저장된 회차·명단이 없고, 업체의 마지막 저장 회차보다 뒤인 것. 재계약·선재계약이 들어가면 다시 생김
    //  영구 지점·직접 추가한 회차(보상 회차)·저장된 지난 기록은 그대로
    const hasRc = new Set((rc.data || []).map((r) => `${r.company_id}|${r.cycle_on}`));
    const cand = ev.filter((e) => e.step === '모집' && !e.adhoc && !hasOwn(e) && !hasRc.has(`${e.co.id}|${e.cycle}`) && e.co.camp_round_total !== 0 && !preQ(e.co));
    if (!cand.length) return { ev, noDays, cfg, pending };
    await fillRounds(cand);
    const over = new Set(cand.filter((e) => !e.renewed && !!e.total && !!e.rno && e.rno >= e.total && !!e.lastCyc && e.cycle > e.lastCyc).map((e) => `${e.co.id}|${e.cycle}`));
    if (!over.size) return { ev, noDays, cfg, pending };
    const keep = (e) => !over.has(`${e.co.id}|${e.cycle}`) || e.adhoc || e.extra || e.step === '2차마감';
    return { ev: ev.filter(keep), noDays, cfg, pending: pending.filter(keep) };
  }
  async function saveTask(e, patch) {
    const row = { company_id: e.co.id, cycle_on: e.cycle, step: e.step, due_on: e.task?.due_on || null, done_at: e.task?.done_at || null, done_by: e.task?.done_by || null,
      target: e.task?.target ?? null, closed: e.task?.closed ?? null, ...patch };
    const { data, error } = await sb.from('camp_tasks').upsert(row, { onConflict: 'company_id,cycle_on,step' }).select().single();
    if (error) { toast('저장 실패: ' + error.message); return false; }
    e.task = data; e.done = !!data.done_at; return true;
  }
  const toggle = (e) => saveTask(e, { done_at: e.done ? null : new Date().toISOString(), done_by: e.done ? null : me });
  const holTxt = (cfg, ann) => (cfg.dlOf(ann) === cfg.dlRaw(ann) ? '' : ` (연휴라 ${md(cfg.dlRaw(ann))}에서 미룸)`);
  // 날짜 옮기기: 모집·마감·2차마감은 그것만, 발표는 마감도 같은 일수만큼 (마감을 따로 옮겨뒀으면 그 날짜도 같이)
  async function moveStep(e, to) {
    const from = e.due;
    if (from === to) return true;
    const get = async (step) => (await sb.from('camp_tasks').select('*').eq('company_id', e.co.id).eq('cycle_on', e.cycle).eq('step', step).maybeSingle()).data;
    const put = async (step, cur, patch) => {
      const row = { company_id: e.co.id, cycle_on: e.cycle, step, due_on: cur?.due_on || null, done_at: cur?.done_at || null, done_by: cur?.done_by || null, target: cur?.target ?? null, closed: cur?.closed ?? null, skipped: false, ...patch };
      const { error } = await sb.from('camp_tasks').upsert(row, { onConflict: 'company_id,cycle_on,step' });
      if (error) { toast('저장 실패: ' + error.message); return false; } return true;
    };
    if (!(await put(e.step, await get(e.step), { due_on: to }))) return false;
    let dlTxt = '';
    if (e.step === '발표') {
      const d = await get('마감');
      if (d?.skipped) { if (!(await put('마감', d, { due_on: null }))) return false; const cfg = await loadCfg(); dlTxt = ` · 마감 ${md(cfg.dlOf(to))}${holTxt(cfg, to)}`; } // 발표를 지웠다 다시 넣으면 마감도 다시
      else if (d?.due_on && from) { const nd = addDays(d.due_on, dayDiff(to, from)); if (!(await put('마감', d, { due_on: nd }))) return false; dlTxt = ` · 마감 ${md(nd)}`; }
      else { const cfg = await loadCfg(); dlTxt = ` · 마감 ${md(cfg.dlOf(to))}${holTxt(cfg, to)}`; }
    }
    toast(`${e.co.name} ${e.step} → ${md(to)}${dlTxt}`);
    return true;
  }
  const parseDays = (v) => [...new Set(String(v).split(/[^\d]+/).map(Number).filter((x) => x >= 1 && x <= 31))].sort((a, b) => a - b);
  async function saveDays(co, ds) {
    const { error } = await sb.from('companies').update({ recruit_days: ds.length ? ds : null }).eq('id', co.id);
    if (error) { toast('저장 실패: ' + error.message); return false; }
    const cfg = await loadCfg(), m = S.month;
    const dates = ds.flatMap((d) => { const c = `${m}-${pad(Math.min(d, new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()))}`; return [['모집', c], ['발표', addDays(c, cfg.off.발표 || 0)], ['마감', cfg.dlOf(addDays(c, cfg.off.발표 || 0))]]; });
    toast(ds.length ? `${co.name} 매월 ${ds.join(', ')}일 모집 → 이번 달 ${dates.map(([s, d]) => `${s} ${md(d)}`).join(' · ')} (칸 숫자에 포함)` : `${co.name} 모집일 해제`);
    await draw(); flash(dates.map(([, d]) => d));
    return true;
  }
  function editDays(co) {
    const inp = el('input', { className: 'fi', value: (co.recruit_days || []).join(', '), placeholder: '예: 1, 16' });
    const P = popup(`${co.name} · 매월 모집일`, [
      el('div', { className: 'hint', text: '매월 이 날짜에 모집 → 발표 → 마감 일정이 자동으로 생깁니다. 한 번만 날짜가 바뀌는 경우는 달력에서 끌어서 옮기세요.' }), inp,
    ], [el('button', { className: 'btn ghost', type: 'button', text: '모집일 해제', onclick: async () => { if (confirm(`${co.name}을 체험단 달력에서 뺄까요?`) && await saveDays(co, [])) P.close(); } }),
      el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: async () => { const ds = parseDays(inp.value); if (!ds.length) { toast('1~31 사이 날짜를 넣어주세요'); return; } if (await saveDays(co, ds)) P.close(); } })]);
    inp.focus();
  }
  // 체험단 설정: 달력 맨 아래 글자 링크 (사용법 ⓘ 창은 2026-12-23 없앰)
  async function showSettings() {
    const cfg = await loadCfg();
    popup('체험단 설정', [S.noDays?.length ? noDaysCard(S.noDays) : null, settingsCard(cfg), offdayCard()].filter(Boolean)).layer.firstChild.classList.add('ci-pm');
  }
  async function dropCamp(e, d) {
    if (d === e.due) return;
    const r = e.step === '모집' ? await moveRecruit(e, d) : null;
    if (r === false) return;
    if (r || await moveStep(e, d)) { await draw(); flash([d]); }
  }
  // 모집 칩을 같은 달 다른 날로 끌면 (2026-11-30~): 매월 모집일도 그 날로 바꾸고 이 회차를 새 날짜로 옮김
  //  → 다른 달 자동 모집일도 새 날짜 · 이 회차의 모|완·모집 팀·회차·발표·마감·명단은 그대로 따라감 (예전엔 날짜만 옮겨져 모집일을 바꾸면 새 날짜에 빈 회차가 생겼음)
  //  회차 번호: 이 회차 번호를 기준점(label)으로 남겨 다음 달부터 +1 · 다른 달로 끌거나, 매월 모집일이 아닌 회차·그 날짜에 이미 회차가 있으면 예전처럼 이번 회차 날짜만
  async function moveRecruit(e, d) {
    const co = e.co, days = (co.recruit_days || []).map(Number), dim = (c) => new Date(+c.slice(0, 4), +c.slice(5, 7), 0).getDate();
    if (e.extra || monthOf(d) !== monthOf(e.cycle) || !days.length) return null;
    const oldDay = days.find((x) => Math.min(x, dim(e.cycle)) === +e.cycle.slice(8)), newDay = +d.slice(8);
    if (oldDay == null || days.some((x) => Math.min(x, dim(d)) === newDay)) return null;
    const { data: busy } = await sb.from('camp_tasks').select('id').eq('company_id', co.id).eq('cycle_on', d).limit(1);
    if ((busy || []).length) return null;
    const nd = [...new Set(days.map((x) => (x === oldDay ? newDay : x)))].sort((a, b) => a - b);
    const tk = await sb.from('camp_tasks').update({ cycle_on: d }).eq('company_id', co.id).eq('cycle_on', e.cycle);
    if (tk.error) { toast('저장 실패: ' + tk.error.message); return false; }
    const lb = String(e.task?.label ?? ''), keep = lb === '-' || /^\d+$/.test(lb) ? lb : e.rno && !e.renewed ? String(e.rno) : null; // 회차 기준점 (모집일이 바뀌어도 다음 달 번호가 이어지게)
    const { error } = await sb.from('camp_tasks').upsert({ company_id: co.id, cycle_on: d, step: '모집', due_on: null, skipped: false, label: keep, phase: e.task?.phase ?? e.cur?.phase ?? null, target: e.task?.target ?? null, done_at: e.task?.done_at || null, done_by: e.task?.done_by || null }, { onConflict: 'company_id,cycle_on,step' }); // 저장값 없는 칩(지금 회차 표시)을 끌어도 보이던 모|완 그대로 (2026-12-01)
    if (error) { toast('저장 실패: ' + error.message); return false; }
    await sb.from('rounds').update({ cycle_on: d, recruit_on: d }).eq('company_id', co.id).eq('cycle_on', e.cycle); // 명단 내용·회차 번호는 그대로, 모집일만
    const patch = { recruit_days: nd }; if (co.camp_round_cycle === e.cycle) patch.camp_round_cycle = d;
    const up = await sb.from('companies').update(patch).eq('id', co.id);
    if (up.error) { toast('저장 실패: ' + up.error.message); return false; }
    [co, ...(S.coAll || []).filter((c) => c.id === co.id && c !== co)].forEach((c) => Object.assign(c, patch));
    toast(`${co.name} 모집 ${md(e.cycle)} → ${md(d)} · 매월 모집일 ${nd.join(', ')}일로 변경`);
    return true;
  }

  // 마감 연장 → 마감일을 +14일로 옮김 (2026-11-24~, 예전엔 2차마감을 따로 만들었음). 리뷰노트가 참여자 전원에게 연장 연락을 보내므로,
  // 이미 글을 올린(해당 없는) 블로거에게 보낼 안내 문자를 바로 연다 (문자는 알리고 연동 후 발송)
  const CH = [['유튜브', '#E11D48'], ['인스타', '#C026D3'], ['숏폼·릴스', '#EA580C'], ['영상', '#2563EB'], ['블로그', '#16A34A'], ['기타', '#71717A']];
  const EXTEND_DAYS = 14;
  async function extendClose(e) {
    const due = addDays(e.due, EXTEND_DAYS);
    if (!confirm(`${e.co.name} 마감 연장\n${md(e.due)} → ${md(due)} 로 마감을 옮길까요?`)) return;
    if (!(await moveStep({ ...e, step: '마감' }, due))) return; // 마감 일정 자체를 +14일로 이동 (2차마감 따로 안 만듦)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await draw({ quiet: true }); flash([due]);
    const { data: round } = await sb.from('rounds').select('id,round_no,cycle_on').eq('company_id', e.co.id).eq('cycle_on', e.cycle).maybeSingle();
    const ros = round ? await campLib().then(() => window.CRM_CAMP.rosterOf(e.co.id, round)) : []; // 발표 창과 같은 명단(텍스트 명단 포함)
    const done = (ros || []).filter((r) => r.post_url && !r.cancelled && r.phone);
    if (!done.length) { toast(round ? '글을 이미 올린 블로거가 없어 따로 보낼 안내가 없습니다' : '저장된 명단이 없어 안내 대상을 찾지 못했습니다 (발표 상세에서 명단 저장)'); return; }
    await loadScript('/assets/crm-sms.js?v=6');
    window.CRM_SMS.open({ title: `${e.co.name} 연장 안내 · 이미 등록한 블로거 ${done.length}명`, ad: false,
      text: `안녕하세요, 무이(MUYI)입니다.\n${e.co.name} 체험단 리뷰 마감 연장 안내를 받으셨다면, 이미 리뷰를 등록해주셔서 해당되지 않습니다.\n참여해주셔서 감사합니다 :)`,
      load: async () => done.map((r) => ({ company_id: e.co.id, name: r.nickname || r.name, phone: r.phone })) });
  }
  const second = (e, cfg) => holShift(addDays(e.due, cfg.off['2차마감'] || 7), e.due); // 2차마감일 (연휴면 다음 근무일)
  // 마감 인원 저장 → 다 찼으면 완료, 모자라면 +7일 2차마감(남은 인원) 생성·갱신
  async function saveClose(e, closed, target, cfg) {
    const full = target > 0 && closed >= target;
    if (!(await saveTask(e, { closed, target, done_at: full ? (e.task?.done_at || new Date().toISOString()) : null, done_by: full ? me : null }))) return false;
    if (e.step !== '마감') return true;
    const key = { company_id: e.co.id, cycle_on: e.cycle, step: '2차마감' };
    if (!full && target > 0) {
      const { error } = await sb.from('camp_tasks').upsert({ ...key, due_on: second(e, cfg), target: target - closed }, { onConflict: 'company_id,cycle_on,step' });
      if (error) { toast('2차 마감 생성 실패: ' + error.message); return false; }
    } else {
      await sb.from('camp_tasks').delete().eq('company_id', e.co.id).eq('cycle_on', e.cycle).eq('step', '2차마감').is('done_at', null);
    }
    return true;
  }

  // 사이드 = 계약 업체별 진행 항목(영수증·기자단·SEO·SA·인스타) 상태표 (crm-cal-side.js, 2026-12-10~)
  const TABS = [['camp', '체험단'], ['contract', '계약'], ['side', '사이드']];
  // only = 'content': 사이드바 [캘린더] 화면 — 콘텐츠 달력만 (2026-12-24~, 나머지는 [체험단] 화면)
  function mount(box, only) {
    if (S.box && S.box !== box) S.box.replaceChildren(); // 두 화면이 같은 상태(S)를 쓰므로 안 보는 쪽은 비움
    S.box = box;
    if (!S.month) { S.month = monthOf(todayKst()); S.sel = todayKst(); }
    // 탭 = 마지막에 보던 것 (처음이면 체험단) · 예전 #today 주소로 오면 사이드 (2026-12-10~ 로그인 첫 화면)
    let t0 = null; try { t0 = localStorage.getItem('crm-cal-tab'); } catch {}
    S.tab = only || window.__calTab || (TABS.some(([k]) => k === t0) ? t0 : 'camp'); delete window.__calTab;
    const link = window.__openCamp; delete window.__openCamp;
    if (link) { S.tab = 'camp'; S.month = monthOf(link.cycle); }
    draw().then(() => link && openCampLink(link.id, link.cycle));
  }
  // 바깥 링크(#camp-업체_회차, 리뷰노트 북마크 결과)로 그 회차의 명단 변환 열기 — 실제 발표·마감 날짜로
  async function openCampLink(id, cycle) {
    const cfg = await loadCfg();
    const { data: co } = await sb.from('companies').select('id,name,brand,recruit_days,camp_teams,phone,store_phone,rep_name,sales_owner,sales_owner_name,service_type').eq('id', id).maybeSingle();
    if (!co) { toast('업체를 찾을 수 없습니다'); return; }
    const { ev } = await campEvents(cycle, addDays(cycle, 90));
    const e = ev.find((x) => x.co.id === id && x.cycle === cycle);
    if (e) await fillRounds([e]);
    openCamp({ co, cycle, cfg, announce: e?.ann || undefined, deadline: e?.dl || undefined, rno: e?.rno, rnoNone: e?.rnoNone });
  }

  // 월 이동: 달력 바로 위 줄 (스크롤해도 화면 위에 붙어 있음)
  const monthBar = () => el('div', { className: 'cal-mbar' }, [
    el('button', { className: 'icon-btn', type: 'button', text: '‹', title: '이전 달', onclick: () => { S.month = addMonth(S.month, -1); draw({ quiet: true }); } }),
    el('b', { text: S.month.replace('-', '. ') }),
    el('button', { className: 'icon-btn', type: 'button', text: '›', title: '다음 달', onclick: () => { S.month = addMonth(S.month, 1); draw({ quiet: true }); } }),
    S.month !== monthOf(todayKst()) ? el('button', { className: 'btn sm', type: 'button', text: '오늘', onclick: () => { S.month = monthOf(todayKst()); S.sel = todayKst(); draw({ quiet: true }); } }) : null,
  ].filter(Boolean));
  async function draw(opt = {}) {
    const seg = el('div', { className: 'cal-seg' }, TABS.map(([k, t]) => el('button', { type: 'button', className: S.tab === k ? 'on' : '', text: t, onclick: () => { S.tab = k; try { localStorage.setItem('crm-cal-tab', k); } catch {} draw(); } })));
    // 다시 그릴 때 화면을 비우지 않는다: 새 내용이 준비되면 한 번에 교체 (깜빡임·스크롤 튐 방지)
    const top = el('div', { className: 'cal-top' }, [seg]); // 월 이동은 달력 바로 위(monthBar)
    const head = S.tab === 'content' ? [] : [top];
    if (!S.box.childElementCount) S.box.replaceChildren(...head, el('div', { className: 'stack' }, el('div', { className: 'hint', text: '불러오는 중…' })));
    const tok = (S.drawTok = (S.drawTok || 0) + 1);
    if (!opt.quiet) S.box.classList.add('cal-busy'); // 팝업 닫고 다시 그릴 땐 흐리게 하지 않음
    let kids;
    try { kids = S.tab === 'side' ? await (await sideLib()).sideView() : S.tab === 'camp' ? [...(await campView()), el('button', { className: 'cal-set', type: 'button', text: '체험단 설정 (휴무일 · 단계 간격 · 모집일 미설정)', onclick: () => showSettings() })] : S.tab === 'contract' ? await (await contractLib()).contractView() : await (await contentLib()).contentView(); }
    catch (e) { kids = [el('div', { className: 'err', text: '불러오기 실패: ' + e.message })]; }
    if (tok !== S.drawTok) return; // 더 최신 draw가 있으면 버림
    S.box.classList.remove('cal-busy');
    const y = window.scrollY;
    S.box.replaceChildren(...head, el('div', { className: 'stack' }, kids));
    window.scrollTo(0, y);
  }

  // 달력 칸 (일요일 시작, 6주)
  function gridDays() {
    const first = parse(S.month + '-01'); const lead = first.getDay();
    const start = new Date(first); start.setDate(1 - lead);
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return iso(d); });
  }

  // 날짜 숫자: 일요일·공휴일이면 빨간색 (공휴일 이름은 마우스를 올리면 보임)
  const dayNum = (d) => { const h = KR_HOL.get(d), red = h || parse(d).getDay() === 0; return el('div', { className: 'dn' + (red ? ' hol' : ''), ...(h ? { title: h } : {}) }, el('b', { text: String(+d.slice(8)) })); };
  // 요일 줄 (일요일 빨간색)
  const dowRow = () => DOW.map((w, i) => el('div', { className: 'cal-dow' + (i === 0 ? ' hol' : ''), text: w }));

  // ── 체험단 ──
  function popup(title, kids, foot) {
    const layer = el('div', { className: 'pm-layer' }, el('div', { className: 'pm cal-pm' }, [
      el('div', { className: 'pm-h' }, [el('h3', { text: title }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => close() })]),
      el('div', { className: 'pm-b' }, kids), foot ? el('div', { className: 'pm-f' }, foot) : null,
    ].filter(Boolean)));
    let changed = false;
    const onKey = (e) => { if (e.key === 'Escape' && document.body.lastElementChild === layer) close(); };
    const close = () => { document.removeEventListener('keydown', onKey); layer.remove(); if (changed) draw({ quiet: true }); };
    document.addEventListener('keydown', onKey);
    document.body.append(layer);
    return { layer, close, mark: () => { changed = true; } };
  }
  // ── 칸 표시 (세 달력 공통): 빈 곳 한 번 클릭 = 그날 그 분류 업무 완료(분류 색 배경) · 두 번 클릭 = 메모 이벤트 직접 입력 ──
  async function loadMarks(cal, from, to) {
    const { data } = await sb.from('cal_marks').select('*').eq('cal', cal).gte('day', from).lte('day', to).limit(3000);
    return new Map((data || []).map((r) => [`${r.cat}|${r.day}`, r]));
  }
  async function saveMark(cal, cat, day, cur, patch) {
    const row = { cal, cat, day, filled: cur?.filled || false, notes: cur?.notes || [], ...patch, updated_by: me, updated_at: new Date().toISOString() };
    if (!row.filled && !row.notes.length) {
      const { error } = await sb.from('cal_marks').delete().eq('cal', cal).eq('cat', cat).eq('day', day);
      if (error) { toast('저장 실패: ' + error.message); return undefined; } return null;
    }
    const { data, error } = await sb.from('cal_marks').upsert(row, { onConflict: 'cal,cat,day' }).select().single();
    if (error) { toast('저장 실패: ' + error.message); return undefined; }
    return data;
  }
  // 자동 완성 후보: 업체명(진행 중 계약 업체) 먼저 + 예전에 적은 메모(많이 쓴 순)
  async function suggestList() {
    if (!S.sugg || Date.now() - S.sugg.at > 120000) {
      const [n, c] = await Promise.all([sb.from('cal_marks').select('notes').limit(3000), sb.from('companies').select('name,run_status').eq('stage', '결제').limit(3000)]);
      const cnt = new Map(); (n.data || []).forEach((r) => (r.notes || []).forEach((t) => cnt.set(t, (cnt.get(t) || 0) + 1)));
      const cos = (c.data || []).sort((a, b) => (a.run_status !== '진행 중') - (b.run_status !== '진행 중') || a.name.localeCompare(b.name)).map((r) => r.name);
      S.sugg = { at: Date.now(), list: [...new Set([...cos, ...[...cnt.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t)])] };
    }
    let dl = document.getElementById('cal-sugg');
    if (!dl) { dl = el('datalist', { id: 'cal-sugg' }); document.body.append(dl); }
    if (dl.childElementCount !== S.sugg.list.length) dl.replaceChildren(...S.sugg.list.slice(0, 3000).map((v) => el('option', { value: v })));
  }
  // add(text): 업체명이면 그 업체 일정으로 등록 + 상세 열기 → true, 아니면 false(메모로 남김) · onDbl: 두 번 클릭을 직접 처리(콘텐츠 등록 창)
  // noFill: 한 번 클릭으로 색칠하지 않음(캘린더 메뉴) — 예전에 칠한 색은 보이기만
  function markCell(cell, { cal, cat, day, color, marks, add, onDbl, noFill }) {
    const key = `${cat}|${day}`; let cur = marks.get(key);
    cell.classList.add('mk'); cell.style.setProperty('--mk', color);
    const notes = el('div', { className: 'mk-notes' });
    const paint = () => {
      cell.classList.toggle('mk-on', !!cur?.filled);
      const dbl = onDbl ? '두 번 클릭 = 등록' : add ? '두 번 클릭 = 일정 추가(업체명) · 메모' : '두 번 클릭 = 메모';
      cell.title = noFill ? dbl : cur?.filled ? `완료 표시됨 · 빈 곳 클릭 = 해제 · ${dbl}` : `빈 곳 클릭 = 완료 표시 · ${dbl}`;
      notes.replaceChildren(...(cur?.notes || []).map((t, i) => el('button', { type: 'button', className: 'mk-note', text: t, title: '직접 적은 메모 — 누르면 수정·삭제', onclick: (x) => { x.stopPropagation(); editNote(i); } })));
    };
    const put = async (patch) => { const r = await saveMark(cal, cat, day, cur, patch); if (r === undefined) return; cur = r || null; if (r) marks.set(key, r); else marks.delete(key); paint(); };
    const editNote = (i) => { const v = prompt('메모 수정 (비우면 삭제)', cur.notes[i]); if (v === null) return; const n = [...cur.notes]; if (v.trim()) n[i] = v.trim(); else n.splice(i, 1); put({ notes: n }); };
    const input = () => {
      if (notes.querySelector('.mk-in')) return;
      const inp = el('input', { className: 'fi mk-in', placeholder: add ? '업체명 (그 외 글자는 메모)' : '메모', autocomplete: 'off' }); inp.setAttribute('list', 'cal-sugg');
      suggestList();
      let fin = false;
      const done = async (ok) => {
        if (fin) return; fin = true; const v = inp.value.trim(); inp.remove();
        if (!ok || !v) return;
        if (add && await add(v)) return;
        put({ notes: [...(cur?.notes || []), v] }); if (S.sugg && !S.sugg.list.includes(v)) S.sugg.list.push(v);
      };
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) done(true); if (e.key === 'Escape') done(false); });
      inp.addEventListener('blur', () => done(true));
      ['click', 'dblclick', 'pointerdown'].forEach((t) => inp.addEventListener(t, (e) => e.stopPropagation()));
      notes.append(inp); inp.focus();
    };
    let t = null;
    const empty = (x) => !x.target.closest('button, a, input, select, .cc');
    cell.addEventListener('click', (x) => { if (noFill || !empty(x)) return; clearTimeout(t); t = setTimeout(() => put({ filled: !cur?.filled }), 240); });
    cell.addEventListener('dblclick', (x) => { if (!empty(x)) return; clearTimeout(t); if (onDbl) onDbl(); else input(); });
    cell.append(notes); paint();
  }

  // 두 번 클릭 → 업체명 입력 → 그 단계 일정으로 등록하고 바로 상세
  //  모집: 그날 새 회차(모집일 = 그날) · 발표/마감/2차마감: 그날 이전 가장 최근 회차의 그 단계 날짜를 그날로 (회차가 없으면 그날로 새 회차)
  const findCo = (name, list) => { const k = (x) => String(x || '').replace(/\s+/g, '').toLowerCase(); const q = k(name); return (list || []).find((c) => k(c.name) === q) || null; };
  async function addCamp(step, name, d) {
    const cfg = await loadCfg();
    if (!S.coAll) await campEvents(d, d);
    let co = findCo(name, S.coAll);
    if (!co) { // 계약 종료·홀딩 업체도 보상 회차 등으로 등록 가능 (2026-12-16~, 매월 모집은 안 생기고 이 회차만)
      const { data } = await sb.from('companies').select(CO_COLS).eq('stage', '결제').limit(3000);
      const f = findCo(name, (data || []).filter((c) => c.run_status !== '진행 중'));
      if (f) {
        if (!confirm(`${f.name}은(는) '${f.run_status || '진행 중 아님'}' 업체입니다.\n보상 회차 등으로 ${md(d)} ${step} 일정을 추가할까요?\n(매월 모집은 생기지 않고 이 회차만 달력에 표시)`)) return true;
        f._ended = true; co = f;
      }
    }
    if (!co) { toast(`'${name}' — 계약 업체에서 찾지 못해 메모로 남겼습니다 (업체명 확인)`); return false; } // 업체가 아니면 메모로
    const { ev } = await campEvents(addDays(d, -90), addDays(d, 60));
    const cycles = [...new Set(ev.filter((e) => e.co.id === co.id).map((e) => e.cycle))].filter((c) => c <= d).sort();
    const cycle = step === '모집' ? d : (cycles[cycles.length - 1] || d);
    const cur = ev.find((e) => e.co.id === co.id && e.cycle === cycle && e.step === step);
    if (step === '모집') {
      const { error } = await sb.from('camp_tasks').upsert({ company_id: co.id, cycle_on: d, step: '모집', due_on: d }, { onConflict: 'company_id,cycle_on,step' });
      if (error) { toast('저장 실패: ' + error.message); return true; }
      toast(`${co.name} ${md(d)} 모집 추가`);
    } else if (!(await moveStep({ co, cycle, step, due: cur?.due || null }, d))) return true;
    await draw({ quiet: true }); flash([d]);
    return true; // 추가만 (상세 팝업 없음 — 필요하면 칩을 눌러 열기)
  }
  // 계약 달력: 업체명 → 그날을 재계약일로 + 업체 상세
  async function addRenew(name, d, list) {
    const c = findCo(name, list);
    if (!c) return false;
    if (!confirm(`${c.name} 재계약일을 ${md(d)}로 정할까요?${c.next_renew_due ? `\n(지금 ${c.next_renew_due})` : ''}`)) return true;
    const { error } = await sb.from('companies').update({ next_renew_due: d }).eq('id', c.id);
    if (error) { toast('저장 실패: ' + error.message); return true; }
    toast(`${c.name} 재계약일 → ${md(d)}`); S.cc = null; await draw({ quiet: true }); flash([d]); // 추가만 (상세는 칩을 눌러서)
    return true;
  }

  // 상세 열기: 모집 = 발표일·모집일 정하기 / 발표·마감·2차마감 = 같은 상세(명단·안내·가이드) + 링크 확인 · +14 연장
  async function openDetail(e, cfg) {
    if (e.step === '모집') return recruitLib().then((m) => m.recruitPopup(e, cfg));
    if (e.extra) { const { data: ts } = await sb.from('camp_tasks').select('step,due_on').eq('company_id', e.co.id).eq('cycle_on', e.cycle).in('step', ['발표', '마감']); const due = (st) => (ts || []).find((t) => t.step === st)?.due_on || undefined; return openCamp({ co: e.co, cycle: e.cycle, cfg, announce: due('발표'), deadline: due('마감'), rno: e.rno, rnoNone: e.rnoNone, xid: e.extra.id }); } // 추가 명단 마감 → 그 추가 명단만 따로 연 상세(2026-11-30~) — 연장·삭제·링크 확인은 회차 마감 칩에서
    let close = e.step === '마감' ? e : null;
    if (!close) {
      const { data: t } = await sb.from('camp_tasks').select('*').eq('company_id', e.co.id).eq('cycle_on', e.cycle).eq('step', '마감').maybeSingle();
      close = { co: e.co, cycle: e.cycle, step: '마감', due: t?.due_on || e.dl, task: t, done: !!t?.done_at, ann: e.ann, dl: t?.due_on || e.dl };
    }
    const chk = e.step === '2차마감' ? e : close;
    const extra = [
      chk.due && el('button', { className: 'btn sm', type: 'button', text: `🔍 ${chk.step} 링크 확인`, title: '블로그 글 링크 자동 확인 → 마감 인원 반영 (부족하면 2차마감)', onclick: () => campLib().then(() => window.CRM_CAMP.closeCheck({ co: e.co, cycle: e.cycle, cfg, step: chk.step, announce: e.ann, deadline: chk.due,
        onCount: async (n, tg) => { if (await saveClose(chk, n, tg, cfg)) { toast(n >= tg ? `${e.co.name} 마감 완료 (${n}/${tg})` : `${e.co.name} ${tg - n}명 부족 → ${md(second(chk, cfg))} 2차마감`); draw(); } } })) }),
      close.due && el('button', { className: 'btn sm', type: 'button', text: `+${EXTEND_DAYS} 연장`, title: `마감 연장 → 마감일을 +${EXTEND_DAYS}일로 옮김 (이미 등록한 블로거 안내 문자)`, onclick: () => extendClose(close) }),
    ].filter(Boolean);
    // 발표·마감 삭제: 그 단계를 달력에서 뺌 — camp_tasks 그 단계 skipped (발표를 지우면 마감도 같이). 모집·저장된 명단은 그대로. 다시 넣으려면 그 달력에서 두 번 클릭
    if (e.step === '발표' || e.step === '마감') extra.push(el('button', { className: 'btn sm rc-del', type: 'button', text: '삭제', title: `이 회차 ${e.step} 일정 삭제`, onclick: async () => {
      if (!confirm(`${e.co.name} ${md(e.due)} ${e.step === '발표' ? '발표를' : '마감을'} 삭제할까요?\n${e.step === '발표' ? '이 회차 마감 일정도 같이 사라집니다. ' : ''}(모집·명단은 그대로)`)) return;
      const { error } = await sb.from('camp_tasks').upsert({ company_id: e.co.id, cycle_on: e.cycle, step: e.step, due_on: e.due, skipped: true }, { onConflict: 'company_id,cycle_on,step' });
      if (error) { toast('삭제 실패: ' + error.message); return; }
      if (e.step === '발표') { const { data: d } = await sb.from('camp_tasks').select('due_on').eq('company_id', e.co.id).eq('cycle_on', e.cycle).eq('step', '마감').maybeSingle(); await sb.from('camp_tasks').upsert({ company_id: e.co.id, cycle_on: e.cycle, step: '마감', due_on: d?.due_on || null, skipped: true }, { onConflict: 'company_id,cycle_on,step' }); }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); // 상세 창 닫기
      toast(`${e.co.name} ${md(e.due)} ${e.step} 삭제`); draw({ quiet: true });
    } }));
    const args = { co: e.co, cycle: e.cycle, cfg, announce: e.ann || undefined, deadline: close.due || e.dl || undefined, rno: e.rno, rnoNone: e.rnoNone };
    // 2차마감 = 리뷰 다시 확인(태그 누락 등) → 수정 요청 화면. 전체 상세는 버튼으로
    if (e.step === '2차마감') return campLib().then(() => window.CRM_CAMP.fixReq({ co: e.co, cycle: e.cycle, task: e.task, onDelete: async () => {
      const { error } = await sb.from('camp_tasks').update({ skipped: true }).eq('company_id', e.co.id).eq('cycle_on', e.cycle).eq('step', '2차마감');
      if (error) { toast('삭제 실패: ' + error.message); return false; } toast(`${e.co.name} ${md(e.due)} 2차마감 삭제`); draw({ quiet: true }); return true;
    }, extra: [extra[0], el('button', { className: 'btn sm', type: 'button', text: '발표 상세', onclick: () => openCamp({ ...args, extra: extra.slice(1) }) })].filter(Boolean) })).catch((x) => toast('화면을 불러오지 못했습니다: ' + x.message));
    openCamp({ ...args, extra });
  }
  // 회차 (모든 단계 통일 — 모집·발표·마감·2차마감 칩이 같은 번호, 상세 우상단·메시지도 같은 번호)
  //  저장된 회차(모집 label, '-' = 회차 없음) > 이 회차 명단(rounds) > 지난 기준점 + 그 뒤 모집 수 > 끝난 회차(camp_round_done @ camp_round_cycle) + 그 뒤 모집 수
  // 회차를 바꾸면 그 뒤(오늘 이후) 모집 회차에 굳어 있던 번호(label)를 지워 이 회차 기준으로 다시 계산 → 어느 달·어느 달력에서 봐도 같은 번호 (2026-11-30)
  //  명단이 있는 회차(rounds.round_no)와 '회차 없음'(-)은 그대로 둠
  async function clearLater(coId, cycle) {
    const from = cycle > todayKst() ? cycle : todayKst();
    const [{ data: tk }, { data: rs }] = await Promise.all([
      sb.from('camp_tasks').select('id,cycle_on,label').eq('company_id', coId).eq('step', '모집').limit(1000),
      sb.from('rounds').select('cycle_on,round_no').eq('company_id', coId).limit(1000),
    ]);
    const held = new Set((rs || []).filter((r) => r.round_no != null && r.cycle_on).map((r) => r.cycle_on));
    const ids = (tk || []).filter((t) => t.cycle_on > from && /^\d+$/.test(t.label || '') && !held.has(t.cycle_on)).map((t) => t.id);
    if (ids.length) await sb.from('camp_tasks').update({ label: null }).in('id', ids);
    return ids.length;
  }
  const ownRec = (e) => (e.step === '모집' ? e.task : e.rec); // 그 회차 모집 행 (회차·모|완 저장값)
  const hasOwn = (e) => { const t = ownRec(e); return !!t && !t.skipped && !!(t.label || t.phase); };
  const recLabel = (e) => String((e.step === '모집' ? e.task : e.rec)?.label || '');
  async function fillRounds(evs) {
    if (!evs.length) return;
    await loadScript('/assets/crm-rounds.js?v=2');
    const rec = evs.filter((e) => e.step === '모집');
    const ids = [...new Set(evs.map((e) => e.co.id))];
    const rows = []; for (let i = 0; i < ids.length; i += 150) { const { data } = await sb.from('rounds').select('company_id,cycle_on,round_no').in('company_id', ids.slice(i, i + 150)); rows.push(...(data || []).filter((r) => r.round_no != null && r.cycle_on)); }
    // 모집 달력에서 직접 정한 회차(label)·직접 추가한 회차는 화면에 보이는 칩만이 아니라 업체 전체에서 가져옴
    //  → 발표·마감·2차마감 달력, 오늘 업무, 상세(바깥 링크)도 모집 달력과 같은 기준점·같은 모집 수로 계산 (2026-11-27)
    const mt = []; for (let i = 0; i < ids.length; i += 150) { const { data } = await sb.from('camp_tasks').select('company_id,cycle_on,due_on,label,phase,target,skipped').eq('step', '모집').in('company_id', ids.slice(i, i + 150)).limit(5000); mt.push(...(data || [])); }
    const coBy = new Map(evs.map((e) => [e.co.id, e.co]));
    const regular = window.CRM_ROUNDS.isRegular;
    const labeled = new Set();
    mt.filter((t) => !t.skipped && /^\d+$/.test(t.label || '')).forEach((t) => { labeled.add(`${t.company_id}|${t.cycle_on}`); rows.push({ company_id: t.company_id, cycle_on: t.cycle_on, round_no: +t.label, lb: true }); });
    evs.forEach((e) => { if (/^\d+$/.test(recLabel(e)) && !labeled.has(`${e.co.id}|${e.cycle}`)) rows.push({ company_id: e.co.id, cycle_on: e.cycle, round_no: +recLabel(e), lb: true }); }); // 직접 정한 회차도 기준점 (명단보다 우선)
    const by = new Map(); rows.forEach((r) => { if (!by.has(r.company_id)) by.set(r.company_id, []); by.get(r.company_id).push(r); });
    by.forEach((rs) => rs.sort((a, b) => (b.lb ? 1 : 0) - (a.lb ? 1 : 0))); // 같은 모집일이면 label이 명단보다 우선
    // 이번 회차만 삭제한 모집일: 모집 수에서 빼고 그날 명단 번호도 기준점에서 뺌 → 어느 달을 봐도 같은 번호 (2026-12-01)
    const skips = new Map(); mt.filter((t) => t.skipped).forEach((t) => { if (!skips.has(t.company_id)) skips.set(t.company_id, []); skips.get(t.company_id).push(t.cycle_on); });
    const cyc = new Map(); evs.forEach((e) => { if (!cyc.has(e.co.id)) cyc.set(e.co.id, new Set()); cyc.get(e.co.id).add(e.cycle); });
    mt.filter((t) => !t.skipped && coBy.has(t.company_id) && !regular(coBy.get(t.company_id), t.cycle_on)).forEach((t) => { if (!cyc.has(t.company_id)) cyc.set(t.company_id, new Set()); cyc.get(t.company_id).add(t.cycle_on); }); // 직접 추가한 모집 회차도 모집 수에
    // 계약 회차: 업체에 직접 정한 값 > 최근 계약 기간(개월 + 연장) × 매월 모집 횟수
    const cts = []; for (let i = 0; i < ids.length; i += 150) { const { data } = await sb.from('contracts').select('company_id,paid_at,period_months,extension_text').in('company_id', ids.slice(i, i + 150)); cts.push(...(data || [])); }
    // 선재계약이 있으면 '지금 계약' = 선재계약일 이전 최근 계약 (선재계약을 결제 등록하면 새 계약이 최근 계약이 돼 소진을 못 잡던 문제, 2026-11-30)
    const lastCt = (co) => { const on = preQ(co) && co.camp_renew_next_on, all = cts.filter((c) => c.company_id === co.id && Number(c.period_months) > 0);
      const pick = (xs) => xs.reduce((l, c) => (!l || String(c.paid_at || '') > String(l.paid_at || '') ? c : l), null);
      return (on && pick(all.filter((c) => c.paid_at && String(c.paid_at).slice(0, 10) < on))) || pick(all); };
    const totalOf = (co) => { if (co.camp_round_total === 0) return [null, false]; if (co.camp_round_total) return [co.camp_round_total, false]; const c = lastCt(co), ext = Number(String(c?.extension_text || '').match(/\d+/)?.[0] || 0); const t = c ? Math.round((Number(c.period_months) + ext) * Math.max(1, (co.recruit_days || []).length)) : null; return [t, !!t]; };
    evs.forEach((e) => { [e.total, e.totalAuto] = totalOf(e.co); e.perm = e.co.camp_round_total === 0; }); // 발표·마감 칩도 같은 '회차/계약 회차' 표시 (2026-12-01) // 영구 지점 = 계약 회차 없음 → 재계약 임박 대상 아님
    evs.forEach((e) => { // 회차 규칙 = assets/crm-rounds.js (rn-import와 같은 파일)
      const rs = by.get(e.co.id) || [], seen = cyc.get(e.co.id) || new Set();
      const r = window.CRM_ROUNDS.roundNo({ co: e.co, cycle: e.cycle, label: recLabel(e), own: rs.find((x) => x.cycle_on === e.cycle)?.round_no, anchors: rs, extra: [...seen], seen, skip: skips.get(e.co.id) || [] });
      e.rno = r.no; e.rnoAuto = r.auto; if (r.none) e.rnoNone = true;
      e.lastCyc = rs.reduce((m, x) => (x.cycle_on > m ? x.cycle_on : m), ''); // 마지막으로 저장된 회차(명단·직접 정한 회차) 모집일
    });
    await applyPreRenew(evs, totalOf);
    // 모집 칩 = 업체의 지금 회차 (2026-12-01): 회차·모|완을 직접 저장한 칩은 그 값 그대로(11월 입력값 유지),
    //  저장값이 없는 칩(다음 달 등)은 업체의 '지금 회차' = 저장값이 있는 모집 회차 중 칩 날짜(due_on)가 가장 늦은 것을 그대로 보여 줌
    //  북마크로 새 회차가 저장되면(+1) 그때 함께 바뀜. 저장값 없는 칩의 팝업에서 바꾸면 지금 회차에 저장 → 모든 달 연동
    const saved = (t) => !!t && !t.skipped && (/^\d+$/.test(t.label || '') || !!t.phase);
    const dueOf = (t) => t.due_on || t.cycle_on;
    const curBy = new Map(); mt.filter(saved).forEach((t) => { const c = curBy.get(t.company_id); if (!c || dueOf(t) > dueOf(c) || (dueOf(t) === dueOf(c) && t.cycle_on > c.cycle_on)) curBy.set(t.company_id, t); });
    curBy.forEach((t, coId) => {
      const es = evs.filter((e) => e.co.id === coId && !e.extra && !hasOwn(e)); if (!es.length) return; // 발표·마감·2차마감 칩도 그 회차 모집 칩과 같은 값
      const at = rec.find((e) => e.co.id === coId && e.cycle === t.cycle_on) || evs.find((e) => e.co.id === coId && e.cycle === t.cycle_on);
      const no = /^\d+$/.test(t.label || '') ? +t.label : at ? at.rno : window.CRM_ROUNDS.roundNo({ co: es[0].co, cycle: t.cycle_on, label: '', anchors: by.get(coId) || [], extra: [...(cyc.get(coId) || [])], seen: cyc.get(coId) || new Set(), skip: skips.get(coId) || [] }).no;
      const auto = !t.label && !!at?.rnoAuto, renewed = at ? !!at.renewed : es[0].renewed;
      es.forEach((e) => { e.cur = t; e.rno = no; e.rnoAuto = auto; e.renewed = renewed; if (at) { e.total = at.total; e.totalAuto = at.totalAuto; } });
    });
  }
  // 선재계약 (2026-11-27~): companies.camp_renew_next(다음 계약 회차) · camp_renew_next_on(계약일)
  //  있으면 빨간 표시·'재계약 임박' 칸에서 빠짐. 지금 계약 회차를 넘는 회차부터 새 계약 1회차로 보여 주고(재계약 = 1회차부터)
  //  그 첫 회차 모집일이 오늘 이하가 되면 자동 갱신: 그 모집 label = 새 회차 · camp_round_total = 다음 계약 · 선재계약 비움 · 업체 메모에 기록
  const preQ = (co) => Number(co?.camp_renew_next) > 0 ? Number(co.camp_renew_next) : 0;
  async function applyPreRenew(evs, totalOf) {
    const today = todayKst(), first = new Map();
    evs.forEach((e) => {
      const q = preQ(e.co); if (!q || !e.rno) return;
      const [t] = totalOf(e.co); if (!t || e.rno <= t) return;
      e.rno -= t; e.renewed = true; e.total = q; e.totalAuto = false;
      if (e.step === '모집' && e.cycle <= today) { const f = first.get(e.co.id); if (!f || e.cycle < f.cycle) first.set(e.co.id, e); }
    });
    for (const e of first.values()) {
      const co = e.co, q = preQ(co), on = co.camp_renew_next_on;
      const { data: tk, error } = await sb.from('camp_tasks').upsert({ company_id: co.id, cycle_on: e.cycle, step: '모집', due_on: e.task?.due_on || e.due || e.cycle, label: String(e.rno), phase: e.task?.phase ?? null }, { onConflict: 'company_id,cycle_on,step' }).select().single();
      if (error) continue;
      e.task = tk; await sb.from('rounds').update({ round_no: e.rno, round_label: String(e.rno) }).eq('company_id', co.id).eq('cycle_on', e.cycle);
      const patch = { camp_round_total: q, camp_renew_next: null, camp_renew_next_on: null, camp_renew_ack: null };
      if (!(await sb.from('companies').update(patch).eq('id', co.id)).error) {
        [co, ...(S.coAll || []).filter((c) => c.id === co.id && c !== co)].forEach((c) => Object.assign(c, patch));
        await addMemo(co, `${md(e.cycle)} 선재계약 적용 → ${e.rno}/${q}회차${on ? ` (${md(on)} 계약)` : ''}`);
      }
    }
  }
  async function addMemo(co, line, ta) {
    const { data } = await sb.from('companies').select('camp_memo').eq('id', co.id).maybeSingle();
    const v = [String(data?.camp_memo || '').trim(), line].filter(Boolean).join('\n');
    await sb.from('companies').update({ camp_memo: v, camp_memo_at: new Date().toISOString(), camp_memo_by: me }).eq('id', co.id);
    if (ta) ta.value = v;
  }

  // 재계약 임박 (2026-11-27~): 계약 회차 − 진행 회차 ≤ 1 → 모집 칩 회차 빨간색 · 모집 팝업 [확인 완료]로 끔(companies.camp_renew_ack = 그 계약 회차)
  //  해당 지점은 재계약 · 홀딩 칸 가운데 '재계약 임박' 칸에 표시 (저장 안 함, 확인 완료하면 빠짐)
  const renewNear = (e) => e.step === '모집' && !e.co._ended && !!e.rno && !!e.total && e.total - e.rno <= 1 && (e.renewed || !preQ(e.co)); // 선재계약 있으면 표시 안 함
  const renewRed = (e) => renewNear(e) && e.co.camp_renew_ack !== e.total;
  // 재계약 임박 칸: 업체마다 오늘까지 가장 최근 모집 회차 기준 (오늘 업무·다른 달을 봐도 같은 목록)
  async function renewSoon(today) {
    const { ev } = await campEvents(addDays(today, -62), today);
    const rec = ev.filter((e) => e.step === '모집'); await fillRounds(rec);
    const last = new Map(); rec.forEach((e) => { const l = last.get(e.co.id); if (!l || e.cycle > l.cycle) last.set(e.co.id, e); });
    return [...last.values()].filter(renewRed).sort((a, b) => (a.total - a.rno) - (b.total - b.rno) || a.co.name.localeCompare(b.co.name));
  }

  async function campView() {
    const today = todayKst();
    if (!['오늘', ...STEPS].includes(S.cstep)) S.cstep = '오늘';
    if (!S.day) S.day = today;
    if (S.expand === undefined) try { S.expand = localStorage.getItem('crm-cal-expand') === '1'; } catch { S.expand = false; }
    const isToday = S.cstep === '오늘';
    const days = gridDays();
    const offd = await loadOffdays();
    const span = isToday ? spanDays(S.day, offd) : null; // 오늘 + 이어지는 휴무일 (금요일이면 금·토·일)
    const prevWork = () => { let x = addDays(S.day, -1); for (let i = 0; i < 12 && isOff(x, offd); i++) x = addDays(x, -1); return x; };
    // 마감 · 2차마감은 전날 달력 몫을 오늘 처리: 이전 근무일 ~ 어제 (월요일 = 금·토·일, 연휴 다음날 = 연휴 전 근무일부터)
    const dlSpan = isToday ? (() => { const out = []; for (let x = prevWork(); x < S.day; x = addDays(x, 1)) out.push(x); return out; })() : null;
    const [from, to] = isToday ? [dlSpan[0] || S.day, span[span.length - 1]] : [days[0], days[41]];
    const [{ ev: all, noDays, cfg, pending: pendAll }, marks] = await Promise.all([campEvents(from, to), loadMarks('camp', from, to)]);
    await fillRounds(all);
    const soon = await renewSoon(today); const board = recruitLib().then((m) => m.holdBoard(soon, cfg));
    const ev = all;
    const pending = pendAll;
    const who = (e) => e.co.sales_owner_name || '미배정';
    const sub = (e) => [e.step === '모집' ? (e.ann ? `발표 ${md(e.ann)}` : '발표일 미정') : e.step === '발표' ? (e.dl ? `마감 ${md(e.dl)}` : '') : (e.ann ? `발표 ${md(e.ann)}` : ''),
      (e.step === '마감' || e.step === '2차마감') && e.task?.target ? `${e.task.closed ?? 0}/${e.task.target}명` : '', who(e)].filter(Boolean).join(' · ');
    const byName = (a, b) => a.co.name.localeCompare(b.co.name);

    // 단계 탭: 오늘 업무(모집·발표·마감 3열) · 모집 · 발표 · 마감 · 2차마감(그 단계 달력)
    const inMonth = ev.filter((e) => monthOf(e.due) === S.month);
    const stepSeg = el('div', { className: 'cal-seg cg-seg' }, [['오늘', '오늘 업무', 'var(--accent)'], ...STEPS.map((x) => [x, x, STEP_COLOR[x]])].map(([k, t, c]) => {
      const b = el('button', { type: 'button', className: S.cstep === k ? 'on' : '', onclick: () => { S.cstep = k; draw(); } }, [el('i'), t, isToday || k === '오늘' ? null : el('span', { className: 'n', text: inMonth.filter((e) => e.step === k).length })].filter(Boolean));
      b.style.setProperty('--c', c); return b; }));

    S.noDays = noDays; // [체험단 설정] 창의 '모집일 미설정' 목록 (예전 [⚙ 설정] 버튼은 2026-12-23 뺌)
    // 리뷰노트 북마크로 복사한 명단을 캘린더에서 Ctrl+V → 캠페인 제목으로 업체를 찾아 명단 변환을 바로 연다 (예비)
    document.removeEventListener('paste', S.rnPaste || (() => {}));
    S.rnPaste = async (x) => {
      if (S.tab !== 'camp' || !S.box?.isConnected || document.querySelector('.pm-layer') || /input|textarea/i.test(x.target?.tagName || '')) return;
      const t = x.clipboardData?.getData('text') || ''; if (!/^MUYI-RN:/.test(t)) return;
      x.preventDefault(); await campLib(); const rn = window.CRM_CAMP.parseRN(t);
      if (!rn) { toast('붙여넣은 명단을 읽지 못했습니다 — 북마크를 다시 눌러주세요'); return; }
      const { ev: near } = await campEvents(addDays(today, -60), addDays(today, 45));
      const anns = near.filter((e) => e.step === '발표'); const seen = new Set(anns.map((e) => e.co.id));
      near.filter((e) => e.step === '모집' && !seen.has(e.co.id)).forEach((e) => { seen.add(e.co.id); anns.push({ ...e, step: '발표', due: e.ann || null }); });
      pickCamp(anns, cfg, rn);
    };
    document.addEventListener('paste', S.rnPaste);

    // ── 오늘 업무: 모집 | 발표 | 마감(2차마감 포함) 3열 ──
    if (isToday) {
      const isDl = (e) => e.step === '마감' || e.step === '2차마감';
      const inDay = (e) => (isDl(e) ? dlSpan : span).includes(e.due);
      const nav = el('div', { className: 'td-bar' }, [
        el('button', { className: 'icon-btn', type: 'button', text: '‹', title: '이전 근무일', onclick: () => { S.day = isOff(S.day, offd) ? addDays(S.day, -1) : prevWork(); draw(); } }),
        el('b', { text: mdw(S.day) + (span.length > 1 ? ` ~ ${mdw(to)}` : '') + (S.day === today ? ' · 오늘' : '') }),
        el('button', { className: 'icon-btn', type: 'button', text: '›', title: '다음 근무일', onclick: () => { S.day = addDays(to, 1); draw(); } }),
        span.length > 1 || S.day !== today ? el('div', { className: 'td-r' }, [span.length > 1 ? el('span', { className: 'td-span', text: `휴무 포함 ${span.length}일치` }) : null,
        S.day !== today ? el('button', { className: 'btn sm', type: 'button', text: '오늘', onclick: () => { S.day = today; draw(); } }) : null].filter(Boolean)) : null,
      ].filter(Boolean));
      const col = (step) => {
        const dl = step === '마감', days = dl ? dlSpan : span;
        const list = ev.filter((e) => inDay(e) && (dl ? isDl(e) : e.step === step)).sort((a, b) => a.due.localeCompare(b.due) || (a.step === '2차마감') - (b.step === '2차마감') || byName(a, b));
        const body = el('div', { className: 'td-body' }, list.map((e) => { const b = el('button', { type: 'button', className: 'td-item' + (!dl && e.due !== S.day ? ' off-day' : ''), title: '눌러서 상세 열기', onclick: () => openDetail(e, cfg) }, [el('b', {}, [days.length > 1 ? el('span', { className: 'td-d', text: mdw(e.due) }) : null, e.co.name].filter(Boolean)), e.step === '2차마감' ? el('span', { className: 'td-tag', text: '2차마감' }) : el('span'), el('small', { text: sub(e) })]); b.style.setProperty('--c', STEP_COLOR[e.step]); return b; }));
        if (!list.length) body.append(el('div', { className: 'td-empty', text: '없음' }));
        markCell(body, { cal: 'camp', cat: step, day: S.day, color: STEP_COLOR[step], marks, add: (v) => addCamp(step, v, S.day) });
        const card = el('div', { className: 'card td-col' }, [el('div', { className: 'td-h' }, [el('i'), el('h3', { text: dl ? '마감 · 2차마감' : step }), dl && days.length ? el('span', { className: 'td-from', text: days.length > 1 ? `${md(days[0])}~${md(days[days.length - 1])}분` : `${mdw(days[0])}분`, title: '전날 달력의 마감 업체 (월요일 = 금·토·일)' }) : null, el('span', { className: 'n', text: list.length })]), body]);
        card.style.setProperty('--c', STEP_COLOR[step]);
        return card;
      };
      const tools = el('div', { className: 'cal-tools' }, [stepSeg]); // 날짜 이동은 재계약·홀딩 줄 아래 가운데 (2026-12-30~, 단계 달력의 월 이동 줄과 같은 자리)
      return [tools, await board, nav, el('div', { className: 'td-wrap' }, ['모집', '발표', '마감'].map(col))].filter(Boolean);
    }

    // ── 단계 달력: 그 단계 업체만 · 업체명 누르면 상세 · 끌어서 날짜 변경 ──
    const shown = ev.filter((e) => e.step === S.cstep);
    const byDay = {}; shown.forEach((e) => { (byDay[e.due] = byDay[e.due] || []).push(e); });
    const chip = (e) => {
      const b = el('div', { className: 'cc' + (e.step === '모집' && !e.ann ? ' pend' : '') + (e.extra ? ' xtra' : ''), draggable: !e.extra });
      if (e.extra) { const xn = /보충/.test(e.extra.round_label || '') ? '보충' : '추가'; b.append(el('span', { className: 'cc-lb', text: xn, title: `${e.extra.round_no}회차 ${xn} 명단 마감` })); }
      // 모집 칩 앞: 회차 + 진행 상태 (예: 3모 · 12완) = 업체의 지금 회차(e.cur) — 모든 달 같은 표시 (2026-12-01)
      // 회차 칩 (모집·발표·마감·2차마감 공통, 2026-12-01): 진행 회차 + 모|완 / 계약 회차 — 그 회차 모집 칩과 같은 값·같은 색
      const phs = !e.extra && ((e.cur ? e.cur.phase : ownRec(e)?.phase) || '');
      const red = !e.extra && renewRed({ ...e, step: '모집' });
      if (!e.extra && (e.rno || phs || e.total)) b.append(el('span', { className: 'cc-lb' + (red ? ' renew' : phs === '모' ? ' mo' : phs === '완' ? ' wan' : '') + (e.rnoAuto && !phs ? ' auto' : ''), text: `${e.rno || (e.total ? '–' : '')}${phs || ''}${e.total ? '/' + e.total : ''}${preQ(e.co) && !e.renewed ? '+' + preQ(e.co) : ''}`, title: `${e.rno ? e.rno + '회차' + (e.rnoAuto ? ' (자동)' : '') : ''}${phs ? ' · ' + (phs === '모' ? '모집 중' : '모집 완료') : ''}${e.total ? ` · 계약 ${e.total}회차` : e.perm ? ' · 영구 (회차 계속)' : ''}${preQ(e.co) && !e.renewed ? ` · 선재계약 +${preQ(e.co)}회차` : e.renewed && preQ(e.co) ? ' · 선재계약 새 계약' : ''}${red ? ' · 재계약 임박 (모집 팝업 [확인 완료]로 끄기)' : ''}${e.step !== '모집' ? ' — 모집 달력과 같음' : ''}` }));
      b.append(el('button', { type: 'button', className: 'cc-n', text: e.co.name + (e.co._ended ? ' (종료)' : ''), title: `${e.step} · ${e.co.name}${e.co._ended ? ` · ${e.co.run_status || '계약 종료'} (보상 회차 등 직접 추가한 회차)` : ''}\n${sub(e)}${e.step === '마감' && !e.extra && !e.task?.due_on && e.ann ? holTxt(cfg, e.ann) : ''}\n누르면 상세 · 끌어서 날짜 변경`, onclick: (x) => { x.stopPropagation(); openDetail(e, cfg); } }));
      if (!e.extra) b.addEventListener('dragstart', (x) => { x.stopPropagation(); startDrag(x, { kind: 'camp', e, label: e.co.name }, b.closest('.pm-layer')); b.classList.add('dragging'); }); // 추가 명단 마감은 끌어 옮기지 않음(회차 마감이 움직이지 않게)
      b.addEventListener('dragend', () => { b.classList.remove('dragging'); endDrag(b.closest('.pm-layer')); });
      return b;
    };
    const MAXC = 4;
    const cells = days.map((d) => {
      const list = (byDay[d] || []).sort(byName);
      const cell = el('div', { className: 'cal-day' + (monthOf(d) !== S.month ? ' out' : '') + (d === today ? ' today' : '') }, [
        dayNum(d),
        ...list.map(chip),
        list.length > MAXC ? el('button', { type: 'button', className: 'cc-more', text: `… +${list.length - MAXC}`, title: '전체 보기', onclick: (x) => { x.stopPropagation(); setExpand(true); } }) : null,
      ].filter(Boolean));
      markCell(cell, { cal: 'camp', cat: S.cstep, day: d, color: STEP_COLOR[S.cstep], marks, add: (v) => addCamp(S.cstep, v, d) });
      dropZone(cell, d, (g) => { if (g.kind !== 'camp') return; g.close?.(); dropCamp(g.e, d); });
      return cell;
    });
    const grid = el('div', { className: 'cal-grid camp' + (S.expand ? ' expand' : '') }, [...dowRow(), ...cells]);
    grid.style.setProperty('--sc', STEP_COLOR[S.cstep]);
    const expandBtn = el('button', { className: 'cal-fold', type: 'button' });
    const setExpand = (v) => { S.expand = v; grid.classList.toggle('expand', v); expandBtn.textContent = v ? '⤡' : '⤢'; expandBtn.title = v ? '접기' : '전체 보기'; expandBtn.setAttribute('aria-label', expandBtn.title); try { localStorage.setItem('crm-cal-expand', v ? '1' : '0'); } catch {} };
    expandBtn.onclick = () => setExpand(!S.expand); setExpand(S.expand);
    const goDay = (d) => { if (monthOf(d) !== S.month) { S.month = monthOf(d); draw().then(() => flash([d])); return; } setExpand(true); S.box.querySelector(`.cal-day[data-d="${d}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash([d]); };
    const listRows = shown.filter((e) => monthOf(e.due) === S.month).sort((a, b) => a.due.localeCompare(b.due) || byName(a, b));
    const list = el('div', { className: 'card' }, [
      el('div', { className: 'cs-h' }, [el('h3', { text: `${+S.month.slice(5)}월 ${S.cstep} ${listRows.length}건` })]),
      listRows.length ? el('div', { className: 'tbl-wrap cg-wrap' }, el('table', { className: 'tbl cg-tbl' }, [
        el('thead', {}, el('tr', {}, ['날짜', '업체', '일정', '담당', ''].map((h) => el('th', { text: h })))),
        el('tbody', {}, listRows.slice(0, 400).map((e) => el('tr', { className: 'click', onclick: () => goDay(e.due) }, [el('td', { className: e.due === today ? 'today' : 'sub', text: mdw(e.due) }), el('td', {}, el('b', { text: e.co.name })), el('td', { className: 'sub', text: sub(e) }), el('td', { className: 'sub', text: who(e) }),
          el('td', {}, el('button', { className: 'btn sm ghost', type: 'button', text: '상세', onclick: (x) => { x.stopPropagation(); openDetail(e, cfg); } }))]))),
      ])) : el('div', { className: 'cs-empty cs-char' }, [el('img', { src: '/assets/brand/muyi-char-idea.webp', alt: '' }), '이 달에 해당하는 일정이 없습니다.']),
    ]);
    const tools = el('div', { className: 'cal-tools' }, [stepSeg, el('span', { className: 'sp' }), expandBtn]);
    return [tools, await board, el('div', { className: 'stack' }, [el('div', { className: 'card cal-card' }, [monthBar(), grid]), list])];
  }
  const campLib = () => loadScript('/assets/crm-camp.js?v=57');
  const calMods = {}; // 분리된 탭 파일(crm-cal-*.js): 이 복사본의 헬퍼·상태(CRM_CAL)를 넘겨 한 번만 만듦
  const calLib = (src, k) => loadScript(src).then(() => calMods[k] || (calMods[k] = window.CRM_CAL_MODS[k](CRM_CAL)));
  const contentLib = () => calLib('/assets/crm-cal-content.js?v=46', 'content');
  const contractLib = () => calLib('/assets/crm-cal-contract.js?v=6', 'contract');
  const sideLib = () => calLib('/assets/crm-cal-side.js?v=5', 'side');
  const recruitLib = () => calLib('/assets/crm-cal-recruit.js?v=8', 'recruit');
  const openCamp = (a) => campLib().then(() => window.CRM_CAMP.open(a)).catch((e) => toast('발표 도우미를 불러오지 못했습니다: ' + e.message));
  const pickCamp = (evs, cfg, rn) => campLib().then(() => window.CRM_CAMP.pick(evs, cfg, rn)).catch((e) => toast('발표 도우미를 불러오지 못했습니다: ' + e.message));
  // 모집일 미설정 업체 → 매월 모집일 넣기
  const noDaysCard = (noDays) => el('div', { className: 'card' }, [el('div', { className: 'cs-h' }, [el('h3', { text: '모집일 미설정 (체험단 진행 중)' }), el('span', { className: 'n', text: noDays.length })]),
      ...noDays.slice(0, 60).map((c) => { const inp = el('input', { className: 'fi', placeholder: '예: 1, 16', title: '매월 모집일 (쉼표로 여러 날)' });
        const save = el('button', { className: 'btn sm', type: 'button', text: '저장', onclick: async () => { const ds = parseDays(inp.value); if (!ds.length) { toast('1~31 사이 날짜를 넣어주세요'); return; } save.disabled = true; await saveDays(c, ds); save.disabled = false; } });
        return el('div', { className: 'cs-row' }, [el('span'), el('div', { className: 'nm', text: c.name }), el('div', { className: 'acts' }, [inp, save])]); })]);
  function settingsCard(cfg) {
    const gap = Math.max(0, (cfg.off.마감 || 0) - (cfg.off.발표 || 0));
    const F = { 마감: el('input', { className: 'fi', type: 'number', min: 0, value: gap }), '2차마감': el('input', { className: 'fi', type: 'number', min: 0, value: cfg.off['2차마감'] }) };
    const d = el('details', {}, [el('summary', { className: 'cs-h', text: '⚙ 단계 간격 설정' }), el('div', { className: 'cs-set' }, [
      el('label', {}, [el('span', { text: '마감 = 발표 +' }), F.마감, '일']),
      el('label', {}, [el('span', { text: '2차마감(인원 부족) = 마감 +' }), F['2차마감'], '일']),
      el('div', { className: 'hint', text: `모집은 업체마다 달라 따로 움직이고, 발표일은 정해질 때 달력에 놓습니다. 연장은 항상 마감 +${EXTEND_DAYS}일.` }),
      el('button', { className: 'btn primary', type: 'button', text: '저장', onclick: async () => {
        const ann = cfg.off.발표 || 0, v = { 발표: ann, 마감: ann + Math.max(0, Number(F.마감.value) || 0), '2차마감': Math.max(0, Number(F['2차마감'].value) || 0) };
        const { error } = await sb.from('crm_settings').upsert({ key: 'camp_offsets', value: v, updated_at: new Date().toISOString() });
        if (error) { toast('저장 실패: ' + error.message); return; } S.cfg = null; toast('단계 간격 저장'); draw();
      } })])]);
    return el('div', { className: 'card' }, d);
  }

  // 휴무일 설정: 특별 휴무(샌드위치 등) 추가 · 공휴일인데 출근하는 날 지정 → [오늘 업무] 며칠치 보일지에 반영 (팀 공유)
  function offdayCard() {
    const box = el('div', {});
    const paint = async () => {
      const o = await loadOffdays(), today = todayKst();
      const save = async (v) => { const { error } = await sb.from('crm_settings').upsert({ key: 'cal_offdays', value: v, updated_at: new Date().toISOString() }); if (error) { toast('저장 실패: ' + error.message); return; } S.offd = v; paint(); draw(); };
      const list = (k, label) => { const arr = o[k].filter((d) => d >= addDays(today, -31)).sort(); return [el('div', { className: 'cs-g', text: `${label} ${arr.length}` }), el('div', { className: 'od-list' }, arr.length ? arr.map((d) => el('button', { type: 'button', text: `${mdw(d)} ✕`, title: '눌러서 빼기', onclick: () => save({ ...o, [k]: o[k].filter((x) => x !== d) }) })) : [el('span', { className: 'hint', text: '없음' })])]; };
      const inp = el('input', { className: 'fi', type: 'date', value: today });
      const add = (k) => { const d = inp.value; if (!d) return; const other = k === 'off' ? 'work' : 'off'; save({ ...o, [k]: [...new Set([...o[k], d])], [other]: o[other].filter((x) => x !== d) }); };
      const next = []; for (let x = today, i = 0; next.length < 8 && i < 120; i++, x = addDays(x, 1)) if (KR_HOL.has(x) && ![0, 6].includes(parse(x).getDay())) next.push(x);
      box.replaceChildren(
        el('div', { className: 'od-add' }, [inp, el('button', { className: 'btn sm', type: 'button', text: '휴무일 추가', onclick: () => add('off') }), el('button', { className: 'btn sm ghost', type: 'button', text: '출근일 지정 (공휴일 근무)', onclick: () => add('work') })]),
        ...list('off', '특별 휴무'), ...list('work', '출근일'),
        el('div', { className: 'hint od-hint', text: `주말·법정공휴일은 자동. 다가오는 평일 공휴일: ${next.map(mdw).join(', ') || '없음'}` }));
    };
    paint();
    return el('div', { className: 'card' }, el('details', {}, [el('summary', { className: 'cs-h', text: '📅 휴무일 설정 ([오늘 업무] 며칠치 보일지 · 자동 마감일)' }), box]));
  }

  // ── 계약: 재계약 달력 + 실행 소진 · 수량 입력 알림 ──
  async function execAlerts() {
    const { data: co } = await sb.from('companies').select('id,name,sales_owner,sales_owner_name,next_renew_due,run_status').eq('stage', '결제').eq('run_status', '진행 중').limit(2000);
    const ids = (co || []).map((c) => c.id);
    if (!ids.length) return { low: [], empty: [], stale: [], co: [] };
    const chunks = []; for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
    const [cts, dls] = await Promise.all([
      Promise.all(chunks.map((c) => sb.from('contracts').select('id,company_id,paid_at').in('company_id', c))),
      Promise.all(chunks.map((c) => sb.from('deliverables').select('id,company_id,contract_id,item,planned,done,updated_at').in('company_id', c).gt('planned', 0))),
    ]);
    const latest = {}; cts.flatMap((r) => r.data || []).forEach((c) => { const l = latest[c.company_id]; if (!l || String(c.paid_at || '') > String(l.paid_at || '')) latest[c.company_id] = c; });
    const byId = new Map((co || []).map((c) => [c.id, c]));
    const cur = dls.flatMap((r) => r.data || []).filter((d) => !latest[d.company_id] || !d.contract_id || d.contract_id === latest[d.company_id].id);
    const low = [], empty = [], lastTouch = {};
    cur.forEach((d) => {
      const left = (Number(d.planned) || 0) - (Number(d.done) || 0), c = byId.get(d.company_id);
      if (left <= 0) empty.push({ co: c, d, left }); else if (left <= Number(d.planned) * 0.2) low.push({ co: c, d, left });
      if (!lastTouch[d.company_id] || d.updated_at > lastTouch[d.company_id]) lastTouch[d.company_id] = d.updated_at;
    });
    const cut = new Date(Date.now() - 14 * 864e5).toISOString();
    const stale = Object.entries(lastTouch).filter(([, t]) => t < cut).map(([id, t]) => ({ co: byId.get(id), t }));
    return { low, empty, stale, co: co || [] };
  }
  // 오늘 할 일용: 오늘 + 지난 미완료 체험단 일정
  async function todayCamp() {
    const today = todayKst(); const cfg = await loadCfg();
    const { ev } = await campEvents(cfg.start < addDays(today, -60) ? addDays(today, -60) : cfg.start, today);
    return { ev: ev.filter((e) => !e.done), toggle };
  }

  // 분리된 탭 파일(crm-cal-*.js)이 쓰는 공통 헬퍼·상태
  const CRM_CAL = { CH, DOW, S, dayNum, dowRow, addDays, addMemo, addRenew, applyPreRenew, campLib, clearLater, dayDiff, draw, dropZone, editDays, endDrag, execAlerts, findCo, flash, gridDays, loadMarks, markCell, md, mdw, monthBar, monthOf, openDetail, popup, preQ, renewNear, renewRed, saveDays, startDrag, suggestList, toggle };
  window.CRM_CALENDAR = { mount, todayCamp, execAlerts, clearLater, refresh: () => { if (S.box?.isConnected && S.tab === 'camp') draw({ quiet: true }); } };
})();
