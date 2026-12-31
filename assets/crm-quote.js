// ── 견적서: 작성 · 자동 계산 · PDF 저장(인쇄) · 업체 문서함 보관 + 작성자 명함 ──
// 화면: 사이드바 [견적서] window.CRM_QUOTE.mount(box) (목록 + 작성) · window.CRM_QUOTE.open({ co?, doc?, onSaved }) — 업체 없이도 작성 가능
// 저장: documents(kind='견적서', data.mode='quote'). 작성자 명함은 admins.card_title/card_phone/card_email (RPC set_admin_card)
// admin.html의 sb·el·me·toast 사용
(function () {
  const css = `
.qt-top{display:flex;gap:8px;margin-bottom:10px}.qt-top .fi{flex:1}.qt-cores{display:flex;flex-wrap:wrap;gap:6px}.qt-cores:empty{display:none}
.pm-layer{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60;display:grid;place-items:center;padding:16px}.pm{background:var(--surface);border-radius:14px;width:min(520px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}.pm-h{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--line)}.pm-h h3{font-size:16px;font-weight:700;margin:0}.pm-b{overflow-y:auto;flex:1;padding:12px 20px 20px;display:grid;gap:6px;align-content:start}.pm-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--line)}
.qt-layer{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60;display:grid;place-items:center;padding:16px}
.qt-wrap{width:min(1180px,100%);height:min(900px,100%);background:var(--surface);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.25);display:flex;flex-direction:column;overflow:hidden}
.qt-h{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
.qt-h h3{margin:0;font-size:15px;flex:1}
.qt-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(360px,460px) 1fr}
.qt-ed{overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:14px;border-right:1px solid var(--line)}
.qt-pv{overflow:auto;background:#EEF0F4;padding:16px}
.qt-sec{display:flex;flex-direction:column;gap:8px}
.qt-sec>.qt-t{font-size:12px;font-weight:700;color:var(--t2)}
.qt-g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.qt-lb{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--t2)}
.qt-it{border:1px solid var(--line);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px}
.qt-it .r{display:grid;grid-template-columns:1fr 92px 60px;gap:6px}
.qt-it .r2{display:flex;gap:6px;align-items:center}
.qt-it .r2 .fi{flex:1;min-width:0}
.qt-it label.opt{font-size:12px;white-space:nowrap;display:flex;gap:4px;align-items:center}
.qt-sum{font-size:13px;line-height:1.7;background:var(--muted);border-radius:8px;padding:10px 12px}
.qt-sum b{font-size:15px}
.qt-f{display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--line);justify-content:flex-end;flex-wrap:wrap;align-items:center}
.qt-f .hint{margin-right:auto;font-size:12px}
.qt-card-warn{font-size:12px;color:#92400E;background:#FEF3C7;border-radius:8px;padding:8px 10px;display:flex;gap:8px;align-items:center;justify-content:space-between}
.qt-list .dc-row{align-items:center}
@media (max-width:820px){.qt-wrap{height:100%;border-radius:0}.qt-body{grid-template-columns:1fr;grid-auto-rows:auto;overflow:auto}.qt-ed{border-right:0;overflow:visible}.qt-pv{overflow:visible;padding:8px}.qt-it .r{grid-template-columns:1fr 84px 52px}.qt-it .r2{flex-wrap:wrap}.qt-it .r2 .fi{flex:1 1 100%}.qt-g2{grid-template-columns:1fr}}`;
  if (!document.getElementById('qt-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'qt-css', textContent: css }));

  // ── 단가표 (뜨돈 단가표 2026-02-20 기준 · 협의 단가는 견적마다 직접 수정) ──
  const PRICES = [
    ['네이버 플레이스', '플레이스 SEO 최적화 (1회)', 100000, '플레이스 정보 구조 및 검색 대응 최적화'],
    ['네이버 플레이스', '플레이스 SA 광고 세팅 + 관리 (월)', 300000, '검색 광고 1회 세팅 및 월 단위 효율 관리 (비즈머니 별도)'],
    ['네이버 플레이스', 'CPA 트래픽', 100, '플레이스 체류시간 확보 및 트래픽 유도 (건당)'],
    ['네이버 플레이스', 'CPA 저장하기', 200, '플레이스 저장하기 활성화 (건당)'],
    ['네이버 플레이스', 'CPA 길찾기', 200, '플레이스 길찾기 활성화 (건당)'],
    ['네이버 플레이스', '블로그 기자단 배포 (일반)', 6000, '사진 10장 / 600자 (건당)'],
    ['네이버 플레이스', '블로그 기자단 배포 (GPT)', 4000, '사진 1장↑ / 1,800자 이상 (건당)'],
    ['네이버 플레이스', '블로그 기자단 배포 (고급)', 8000, '사진 15장 / 1,000자 이상 (건당)'],
    ['네이버 플레이스', '영수증 리뷰 배포 (제작형)', 4500, '신뢰도 확보·키워드 강화 목적의 제작형 영수증 리뷰 (건당)'],
    ['네이버 플레이스', '카페/커뮤니티 침투 바이럴', 50000, '카페·커뮤니티 내 자연스러운 후기 확산 (건당)'],
    ['체험단', '블로그 체험단 10팀 (신규 가맹점 한정)', 100000, '신규 매장 초기 콘텐츠 및 리뷰 확보'],
    ['체험단', '블로그 체험단 12개월 (월 5팀)', 900000, '실고객 관점의 리뷰 누적, 월 최소 5팀 모집'],
    ['체험단', '클립 체험단', 40000, '실제 방문자 시점의 숏폼 영상 리뷰 (팀당)'],
    ['인스타그램', '활성 팔로워 1,000명', 350000, '실제 활동이 가능한 팔로워 유입'],
    ['인스타그램', '게시물(피드) 부스팅', 15000, '게시물 확산 작업 (건당)'],
    ['인스타그램', '릴스 부스팅', 30000, '릴스 확산 작업 (건당)'],
    ['인스타그램', '메타 타겟팅 광고 세팅 및 운영 (1개월)', 250000, '메타(인스타/페이스북) 타겟팅 광고 세팅 및 운영'],
    ['인스타그램', '계정 자동 활성화 (1개월)', 300000, '댓글·스토리·좋아요 등 소통 활동 자동화'],
    ['인스타그램', '검색 최적화 슬롯', 200000, '키워드 검색 시 상단 영역 노출 작업'],
    ['인스타그램', '리그램 배포', 15000, '광고주 계정을 태그한 리그램 콘텐츠 배포 (건당)'],
    ['촬영·영상', '배포용 촬영', 200000, '기자단·콘텐츠 배포용 이미지 촬영 (800장 이상, 교통비 별도)'],
    ['촬영·영상', '메뉴 사진 촬영 (10개 기준)', 200000, '메뉴 중심의 공식 이미지 촬영 (교통비 별도)'],
    ['촬영·영상', '쇼츠(릴스) 1건', 400000, '숏폼 콘텐츠 단일 영상 제작 (교통비 별도)'],
    ['촬영·영상', '쇼츠(릴스) 4건 패키지', 1000000, '숏폼 콘텐츠 다건 영상 제작 (교통비 별도)'],
    ['운영·기타', 'PM·운영관리비', 100000, '담당자 배치 및 진행 일정 조율'],
    ['운영·기타', '출장·진행비', 200000, '출장 진행비 (유류비, 장비 운송비, 이동비 등)'],
  ];
  const DEFAULT_NOTES = '순위·노출 등 결과는 목표 지표이며 특정 결과를 보장하지 않습니다.\n작업 수량 및 운영 일정에 따라 최종 금액은 일부 변동될 수 있습니다.';
  const ISSUER = { corp: '주식회사 무이코퍼레이션', rep: '이채원', brn: '481-81-02827', addr: '서울특별시 금천구 디지털로 178, 퍼블릭 가산 B동 1313호', bank: '기업은행 226-103495-04-012 (예금주: 주식회사 무이코퍼레이션)', biz: '전문, 과학 및 기술 서비스업', kind: '광고대행', tel: '070-8833-8210', mail: 'info@muyi.co.kr' };

  const n0 = (v) => Math.max(0, Math.round(Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0));
  const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
  const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (s, n) => { const x = new Date(s + 'T00:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  // 계산: 본 견적 항목 합계 − 할인 → 부가세 10% → 합계. 선택 옵션(opt)은 합계에 넣지 않음
  function calc(q) {
    const main = (q.items || []).filter((i) => !i.opt), opts = (q.items || []).filter((i) => i.opt);
    const line = (i) => n0(i.price) * (n0(i.qty) || 0);
    const supply = main.reduce((s, i) => s + line(i), 0);
    const d = q.discount || {};
    let disc = d.mode === 'pct' ? Math.round(supply * Math.min(100, n0(d.val)) / 100) : d.mode === 'won' ? n0(d.val) : 0;
    disc = Math.min(disc, supply);
    const net = supply - disc, vat = Math.round(net * 0.1);
    return { supply, disc, net, vat, total: net + vat, optSum: opts.reduce((s, i) => s + line(i), 0), line };
  }

  // ── 문서 HTML (미리보기·인쇄 공통) ──
  function cardHtml(a, origin) {
    const logo = `${origin}/assets/logo/muyi-mark-white.svg`;
    const has = a && (a.name || a.phone || a.email);
    return `<div class="q-card"><div class="q-cl"><b>견적 내용이 궁금하시면<br>편하게 문의해 주세요.</b><span>담당자가 상세히<br>안내해 드립니다.</span></div>
<div class="q-cr"><div class="q-lg"><img src="${logo}" alt="muyi"></div>${has ? `<div class="q-c"><b>${esc(a.name)}</b>${a.title ? `<span>${esc(a.title)}</span>` : ''}${a.phone ? `<strong>${esc(a.phone)}</strong>` : ''}</div><em>${a.email ? esc(a.email) : ''}<small>B-1313, 178, Digital-ro, Geumcheon-gu, Seoul, Republic of Korea <i>(Head Office)</i><br>4F, 174, Donggyo-ro, Mapo-gu, Seoul, Republic of Korea <i>(Branch Office)</i></small></em>` : '<div class="q-c"><span>담당자 명함 정보 없음</span></div>'}</div></div>`;
  }
  function docHtml(q, origin) {
    const c = calc(q), main = q.items.filter((i) => !i.opt), opts = q.items.filter((i) => i.opt);
    const rows = (arr) => arr.map((i, k) => `<tr><td class="n">${String(k + 1).padStart(2, '0')}</td><td><b>${esc(i.name)}</b></td><td class="kw">${esc(i.desc || '')}</td><td class="r">${fmt(n0(i.qty))}</td><td class="r">${fmt(n0(i.price))}</td><td class="r">${fmt(c.line(i))}</td><td class="r">${fmt(Math.round(c.line(i) * 0.1))}</td><td class="nt">${esc(i.note || '')}</td></tr>`).join('');
    const head = '<thead><tr><th class="n">No.</th><th>서비스명</th><th>키워드</th><th class="r">수량</th><th class="r">단가</th><th class="r">공급가액</th><th class="r">세액</th><th>비고</th></tr></thead>';
    const d = q.discount || {}, discLabel = d.mode === 'pct' ? `할인 (${n0(d.val)}%)` : '할인';
    const a = q.author || {};
    const terms = [['유효기간', `${q.valid} (발행일로부터 ${n0(q.validDays)}일)`], ['계약기간', q.terms.period], ['결제 조건', q.terms.payment], ['포함 사항', q.terms.include], ['불포함 사항', q.terms.exclude], ['입금 계좌', ISSUER.bank]].filter((r) => r[1]);
    const notes = lines(q.terms.notes);
    return `<div class="q-doc">
<div class="q-top"><img src="${origin}/assets/logo/muyi-mark.svg" alt="muyi" class="q-brand"><span class="q-en">MARKETING ESTIMATE</span></div>
<h1 class="q-h1">마케팅 견적서</h1>
<div class="q-meta"><div><span>견적번호</span><b>${esc(q.no)}</b></div><div><span>견적서 발행일</span><b>${esc(q.date)}</b></div><div><span>담당자</span><b>${esc(a.name || '')}</b><small>${esc([a.phone, a.email].filter(Boolean).join(' · '))}</small></div></div>
<div class="q-pt"><div><span>수신</span><b class="to">${esc(q.to)}</b><small>아래와 같이 견적합니다.</small></div><div><span>공급자</span><b>${esc(ISSUER.corp)}</b><small>사업자등록번호 ${esc(ISSUER.brn)} · 대표자 ${esc(ISSUER.rep)}</small><small>업태 ${esc(ISSUER.biz)} · 종목 ${esc(ISSUER.kind)}</small><small>${esc(ISSUER.addr)}</small><small>문의 ${esc(ISSUER.tel)} / ${esc(ISSUER.mail)}</small></div></div>
${q.title ? `<div class="q-pj">${esc(q.title)}</div>` : ''}
<div class="q-tot"><span>총액 (VAT 포함)</span><b>${fmt(c.total)}원</b></div>
<table class="q-t">${head}<tbody>${rows(main) || '<tr><td colspan="8" class="n">항목 없음</td></tr>'}</tbody></table>
<div class="q-sumw"><table class="q-sum"><tr><th>공급가액</th><td>${fmt(c.supply)}원</td></tr>${c.disc ? `<tr><th>${esc(discLabel)}${d.reason ? ` · ${esc(d.reason)}` : ''}</th><td>-${fmt(c.disc)}원</td></tr><tr><th>할인 후 공급가액</th><td>${fmt(c.net)}원</td></tr>` : ''}<tr><th>세액 (부가세 10%)</th><td>${fmt(c.vat)}원</td></tr><tr class="tt"><th>총계</th><td>${fmt(c.total)}원</td></tr></table></div>
${opts.length ? `<div class="q-h">선택 옵션 <small>(합계에 포함되지 않음 · VAT 별도)</small></div><table class="q-t">${head}<tbody>${rows(opts)}</tbody></table>` : ''}
<div class="q-h">참고 사항</div>
<div class="q-tm">${terms.map(([k, v]) => `<div><span>${k}</span><p>${esc(v).replace(/\n/g, '<br>')}</p></div>`).join('')}</div>
${notes.length ? `<ul class="q-n">${notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div class="q-foot">${esc(ISSUER.corp)} · ${esc(ISSUER.addr)}</div>
${cardHtml(q.author, origin)}</div>`;
  }
  const DOC_CSS = `.q-doc{--b:#1E10C7;--g:#8A8A93;--l:#E8E8EE;background:#fff;color:#16161A;font-family:'Noto Sans KR','Malgun Gothic','Apple SD Gothic Neo',sans-serif;font-size:12px;line-height:1.6;padding:44px 48px 36px;max-width:794px;margin:0 auto;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.q-doc *{box-sizing:border-box}.q-top{display:flex;justify-content:space-between;align-items:center}.q-brand{height:26px}.q-en{font-size:11px;letter-spacing:4px;color:var(--g);font-weight:600}
.q-h1{margin:26px 0 22px;font-size:40px;line-height:1.1;font-weight:800;letter-spacing:-1px;color:var(--b)}
.q-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:14px 0;border-top:1px solid var(--l);border-bottom:1px solid var(--l)}
.q-meta span,.q-pt span{display:block;font-size:10.5px;color:var(--g);margin-bottom:2px}.q-meta b{font-size:13px}.q-meta small,.q-pt small{display:block;color:var(--g);font-size:10.5px}
.q-pt{display:grid;grid-template-columns:1.1fr 1fr;gap:24px;margin-top:18px}.q-pt b{font-size:13px}.q-pt .to{font-size:18px;line-height:1.35;letter-spacing:-.3px}
.q-pj{margin-top:16px;padding:9px 14px;background:#F5F5FB;border-radius:8px;font-weight:600;color:var(--b)}
.q-t{width:100%;border-collapse:collapse;margin-top:20px}.q-t th{font-size:10.5px;font-weight:600;color:var(--g);text-align:left;padding:0 6px 8px;border-bottom:1.5px solid #16161A}
.q-t td{padding:11px 6px;border-bottom:1px solid var(--l);vertical-align:top}.q-t .n{width:30px;color:var(--g);font-size:11px}.q-t .kw,.q-t .nt{color:var(--g);font-size:10.5px}.q-t td,.q-t th{font-size:11.5px}.q-sum .tt th,.q-sum .tt td{color:#16161A;font-weight:700;border-top:1px solid #16161A;padding-top:6px}.q-t .r{text-align:right;white-space:nowrap}

.q-sumw{display:flex;flex-direction:column;align-items:flex-end;margin-top:16px;gap:10px}
.q-sum{width:54%;border-collapse:collapse}.q-sum th{text-align:left;font-weight:500;color:var(--g);padding:4px 6px}.q-sum td{text-align:right;padding:4px 6px;white-space:nowrap}
.q-tot{margin-top:18px;width:100%;display:flex;justify-content:space-between;align-items:center;background:var(--b);color:#fff;border-radius:12px;padding:14px 18px}.q-tot span{font-size:12px;opacity:.85}.q-tot b{font-size:22px;letter-spacing:-.5px}
.q-h{margin-top:22px;font-weight:700;font-size:12px}.q-h small{font-weight:400;color:var(--g)}
.q-tm{margin-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--l);border:1px solid var(--l);border-radius:10px;overflow:hidden}.q-tm div{background:#fff;padding:9px 12px}.q-tm div:last-child:nth-child(odd){grid-column:1/-1}.q-tm span{font-size:10.5px;color:var(--g)}.q-tm p{margin:1px 0 0}
.q-n{margin:12px 0 0;padding-left:16px;color:var(--g);font-size:10.5px}
.q-foot{margin-top:16px;font-size:10px;color:var(--g);text-align:center}
.q-card{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;break-inside:avoid}
.q-cl,.q-cr{border-radius:14px;min-height:128px;position:relative;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.q-cl{background:#1E10C7;padding:22px 22px;display:flex;flex-direction:column;justify-content:center;gap:8px}.q-cl b{font-size:16px;line-height:1.4}.q-cl span{font-size:11px;opacity:.85;line-height:1.5}
.q-cr{background:#1F3FD0}.q-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding-bottom:30px}.q-c b{font-size:19px}.q-c span{font-size:11px}.q-c strong{font-size:14px}
.q-cr em{position:absolute;left:16px;right:12px;bottom:10px;font-style:normal;font-size:11px}.q-cr em small{display:block;margin-top:4px;font-size:7px;line-height:1.35;opacity:.95}.q-cr em i{font-style:normal;opacity:.7}
.q-lg{position:absolute;right:16px;top:14px;width:23px;height:84px}.q-lg img{position:absolute;left:50%;top:50%;width:84px;transform:translate(-50%,-50%) rotate(-90deg)}
@media (max-width:520px){.q-t{display:block;overflow-x:auto}.q-doc{padding:22px 16px}.q-h1{font-size:30px}.q-meta,.q-pt,.q-tm,.q-card{grid-template-columns:1fr}.q-sum,.q-tot{width:100%}}`;

  function printDoc(q) {
    const origin = location.origin, f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.append(f);
    const d = f.contentDocument;
    d.open(); d.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>견적서_${esc(q.no)}</title><style>@page{size:A4;margin:10mm}body{margin:0}${DOC_CSS}</style></head><body>${docHtml(q, origin)}</body></html>`); d.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { toast('인쇄 창을 열지 못했습니다'); } setTimeout(() => f.remove(), 60000); };
    const imgs = [...d.images]; let left = imgs.length; if (!left) return go();
    const done = () => { if (--left <= 0) go(); }; imgs.forEach((im) => (im.complete ? done() : (im.onload = im.onerror = done)));
  }

  const textOf = (q) => { const c = calc(q); return [`견적번호 ${q.no} · ${q.date} · 유효 ${q.valid}`, `수신 ${q.to}`, q.title, ...q.items.map((i) => `${i.opt ? '[옵션] ' : ''}${i.name} ${fmt(n0(i.price))} × ${fmt(n0(i.qty))} = ${fmt(c.line(i))}`), `공급가액 ${fmt(c.supply)} 할인 ${fmt(c.disc)} 부가세 ${fmt(c.vat)} 합계 ${fmt(c.total)}`, `작성 ${q.author?.name || ''} ${q.author?.title || ''} ${q.author?.phone || ''} ${q.author?.email || ''}`].filter(Boolean).join('\n'); };

  // ── 작성자 명함 ──
  // 이미지(PNG) 저장: 문서 HTML을 SVG(foreignObject)로 그려 캔버스 → PNG (외부 라이브러리 없음)
  async function imageDoc(q) {
    const origin = location.origin, toData = async (u) => { const b = await (await fetch(u)).blob(); return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); };
    let html = docHtml(q, origin);
    for (const u of new Set(html.match(/src="[^"]+\.svg"/g) || [])) html = html.split(u).join(`src="${await toData(u.slice(5, -1))}"`);
    const W = 794, host = document.createElement('div'); host.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px`; host.innerHTML = `<style>${DOC_CSS}</style>${html}`; document.body.append(host);
    const root = host.querySelector('.q-doc'), H = root.offsetHeight, xml = new XMLSerializer().serializeToString(root); host.remove();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><style xmlns="http://www.w3.org/1999/xhtml">${DOC_CSS.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style>${xml}</foreignObject></svg>`;
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.scale(2, 2); x.drawImage(img, 0, 0);
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `견적서_${q.no}.png`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  async function myAdmin() {
    const { data } = await sb.from('admins').select('*').eq('user_id', me).maybeSingle();
    return data || { user_id: me, name: window.admins?.[me] || '' };
  }
  const cardOf = (a) => ({ name: a?.name || '', title: a?.card_title || '', phone: a?.card_phone || '', email: a?.card_email || '' });
  function cardModal(a, done) {
    const f = { title: el('input', { className: 'fi', value: a.card_title || '', placeholder: '예: 전략기획2팀 / 팀장' }), phone: el('input', { className: 'fi', type: 'tel', value: a.card_phone || '', placeholder: '010-0000-0000' }), email: el('input', { className: 'fi', type: 'email', value: a.card_email || '', placeholder: 'name@muyi.co.kr' }) };
    if (window.fmtPhone) f.phone.addEventListener('input', () => { f.phone.value = window.fmtPhone(f.phone.value); });
    const err = el('div', { className: 'hint', hidden: true }), save = el('button', { className: 'btn primary lg', type: 'button', text: '저장' });
    const L = el('div', { className: 'pm-layer', style: 'z-index:80' }, el('div', { className: 'pm sm' }, [
      el('div', { className: 'pm-h' }, [el('h3', { text: `${a.name || ''} 님 명함` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', onclick: () => L.remove() })]),
      el('div', { className: 'pm-b' }, [
        el('label', { className: 'qt-lb' }, ['팀 / 직급', f.title]), el('label', { className: 'qt-lb' }, ['전화번호', f.phone]), el('label', { className: 'qt-lb' }, ['이메일', f.email]),
        el('div', { className: 'hint', text: '견적서 하단 명함에 이름과 함께 표시됩니다. 전화번호 또는 이메일 중 하나는 꼭 넣어 주세요.' }), err]),
      el('div', { className: 'pm-f' }, [el('button', { className: 'btn lg', type: 'button', text: '취소', onclick: () => L.remove() }), save])]));
    document.body.append(L);
    save.onclick = async () => {
      const v = { title: f.title.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim() };
      err.hidden = true;
      if (!v.phone && !v.email) { err.hidden = false; err.textContent = '전화번호 또는 이메일 중 하나는 필요합니다'; return; }
      save.disabled = true;
      const { error } = await sb.rpc('set_admin_card', { p_user: a.user_id, p_title: v.title, p_phone: v.phone, p_email: v.email });
      save.disabled = false;
      if (error) { err.hidden = false; err.textContent = /function|schema cache/i.test(error.message) ? '명함 칸이 아직 DB에 없습니다 (소유자가 SQL을 먼저 실행해야 합니다)' : '저장하지 못했습니다: ' + error.message; return; }
      L.remove(); toast('명함 저장됨'); done?.({ ...a, card_title: v.title, card_phone: v.phone, card_email: v.email });
    };
  }

  // ── 작성 화면 ──
  async function open({ co = null, doc, onSaved }) {
    if (!co && doc?.company_id) { const r = await sb.from('companies').select('id,name,rep_name').eq('id', doc.company_id).maybeSingle(); co = r.data || null; }
    const author0 = await myAdmin();
    const saved = doc?.data?.quote;
    const today = ymd(), noBase = (name) => `MUYI-${today.slice(2).replace(/-/g, '')}${name ? '-' + String(name).replace(/[\s()（）\[\]·.,'"/\\]/g, '') : ''}`;
    const { data: prev } = await sb.from('documents').select('id,data').eq('kind', '견적서').like('title', `%${noBase('').slice(0, 12)}%`);
    const used = new Set((prev || []).filter((d) => d.id !== doc?.id).map((d) => d.data?.quote?.no).filter(Boolean));
    const freeNo = (name) => { const base = noBase(name); let n = base; for (let k = 2; used.has(n); k++) n = `${base}-${k}`; return n; };
    const toOf = (c) => (c ? `${c.rep_name ? `${c.name} ${c.rep_name} 대표님` : c.name} 귀하` : '');
    const no = freeNo(co?.name), rep = '';
    const q = saved ? JSON.parse(JSON.stringify(saved)) : { no, date: today, validDays: 14, to: toOf(co), title: '', items: [{ name: '', desc: '', price: 0, qty: 1, opt: false }], discount: { mode: 'none', val: 0, reason: '' }, terms: { period: '', payment: '계약 시 전액 선결제 (세금계산서 발행)', include: '', exclude: '네이버 비즈머니(광고 실집행비)·촬영 교통비는 별도입니다.', notes: DEFAULT_NOTES } };
    let author = cardOf(author0);
    const sync = () => { q.valid = addDays(q.date, n0(q.validDays)); q.author = saved && !doc.__fresh ? q.author || author : author; };
    if (saved) q.author = saved.author; // 저장된 견적서는 작성 당시 명함 유지
    const pv = el('div', { className: 'qt-pv' }), sumBox = el('div', { className: 'qt-sum' }), itemsBox = el('div', { className: 'qt-sec' });
    const warn = el('div', { className: 'qt-card-warn', hidden: true });
    const style = el('style', { textContent: DOC_CSS });
    const redraw = () => {
      q.valid = addDays(q.date, n0(q.validDays)); if (!saved) q.author = author;
      const c = calc(q);
      sumBox.innerHTML = `공급가액 <b>${fmt(c.supply)}</b>원${c.disc ? ` · 할인 -${fmt(c.disc)}원` : ''} · 부가세 ${fmt(c.vat)}원<br>합계(VAT 포함) <b>${fmt(c.total)}원</b>${c.optSum ? `<br><small>선택 옵션 ${fmt(c.optSum)}원 (합계 미포함·VAT 별도)</small>` : ''}`;
      pv.innerHTML = docHtml(q, location.origin);
      const empty = !author.phone && !author.email;
      warn.hidden = !!saved || !empty;
    };
    const inp = (k, o = {}, obj = q) => { const i = el('input', { className: 'fi', value: obj[k] ?? '', ...o }); i.addEventListener('input', () => { obj[k] = o.type === 'number' ? i.value : i.value; redraw(); }); return i; };
    const area = (obj, k, rows = 3) => { const t = el('textarea', { className: 'fi', rows, value: obj[k] || '' }); t.addEventListener('input', () => { obj[k] = t.value; redraw(); }); return t; };
    function drawItems() {
      itemsBox.replaceChildren(el('div', { className: 'qt-t', text: '견적 항목' }), ...q.items.map((it, idx) => {
        const price = inp('price', { inputMode: 'numeric' }, it), qty = inp('qty', { inputMode: 'numeric' }, it), name = inp('name', { placeholder: '항목명' }, it), desc = inp('desc', { placeholder: '키워드·상세 (선택)' }, it), note = inp('note', { placeholder: '비고 (선택)' }, it);
        const opt = el('input', { type: 'checkbox', checked: !!it.opt, onchange: () => { it.opt = opt.checked; redraw(); } });
        return el('div', { className: 'qt-it' }, [el('div', { className: 'r' }, [name, price, qty]), el('div', { className: 'r2' }, [desc, note,
          el('label', { className: 'opt' }, [opt, '선택 옵션']), el('button', { className: 'btn sm ghost', type: 'button', text: '삭제', onclick: () => { q.items.splice(idx, 1); if (!q.items.length) q.items.push({ name: '', desc: '', price: 0, qty: 1, opt: false }); drawItems(); redraw(); } })])]);
      }));
      const pick = el('select', { className: 'fi qt-pick' }, [el('option', { value: '', text: '＋ 단가표에서 항목 추가' }), ...[...new Set(PRICES.map((p) => p[0]))].map((g) => el('optgroup', { label: g }, PRICES.map((p, i) => [p, i]).filter(([p]) => p[0] === g).map(([p, i]) => el('option', { value: i, text: `${p[1]} · ${fmt(p[2])}원` }))))]);
      pick.addEventListener('change', () => { if (pick.value === '') return; const p = PRICES[pick.value]; const blank = q.items.length === 1 && !q.items[0].name; const row = { name: p[1], desc: p[3], price: p[2], qty: 1, opt: false }; if (blank) q.items[0] = row; else q.items.push(row); drawItems(); redraw(); });
      itemsBox.append(el('div', { className: 'qt-g2' }, [pick, el('button', { className: 'btn', type: 'button', text: '＋ 빈 항목 추가', onclick: () => { q.items.push({ name: '', desc: '', price: 0, qty: 1, opt: false }); drawItems(); redraw(); } })]));
    }
    const dMode = el('select', { className: 'fi qt-dmode' }, [['none', '할인 없음'], ['pct', '비율(%)'], ['won', '금액(원)']].map(([v, t]) => el('option', { value: v, text: t, selected: q.discount.mode === v })));
    dMode.addEventListener('change', () => { q.discount.mode = dMode.value; redraw(); });
    const validSel = el('select', { className: 'fi' }, [7, 14, 30].map((v) => el('option', { value: v, text: `${v}일`, selected: n0(q.validDays) === v })));
    validSel.addEventListener('change', () => { q.validDays = Number(validSel.value); redraw(); });
    const dateIn = el('input', { className: 'fi', type: 'date', value: q.date }); dateIn.addEventListener('input', () => { if (dateIn.value) { q.date = dateIn.value; redraw(); } });
    const coLabel = el('span', { className: 'hint' }), coQ = el('input', { className: 'fi', placeholder: '업체명 검색 (선택 — 없으면 아래 수신에 직접 입력)' }), coRes = el('div', { className: 'qt-cores' });
    const showCo = () => { coLabel.textContent = co ? `연결 업체: ${co.name} (업체 문서함에도 보관)` : '연결 업체 없음 — 수신란에 직접 입력해 작성합니다'; };
    const pickCo = (c) => { const wasAuto = !q.to || q.to === toOf(co); co = c; if (c && wasAuto) q.to = toOf(c); if (!saved && c) q.no = freeNo(c.name); coRes.replaceChildren(); coQ.value = ''; showCo(); redraw(); toTo.value = q.to; toNo.value = q.no; };
    let coT; coQ.addEventListener('input', () => { clearTimeout(coT); const v = coQ.value.trim().replace(/[%,()]/g, ''); if (!v) { coRes.replaceChildren(); return; } coT = setTimeout(async () => { const { data } = await sb.from('companies').select('id,name,rep_name').ilike('name', `%${v}%`).limit(8); coRes.replaceChildren(...(data || []).map((c) => el('button', { className: 'btn sm', type: 'button', text: c.name + (c.rep_name ? ` · ${c.rep_name}` : ''), onclick: () => pickCo(c) })), ...(co ? [el('button', { className: 'btn sm ghost', type: 'button', text: '연결 해제', onclick: () => pickCo(null) })] : [])); }, 200); });
    const toNo = inp('no'), toTo = inp('to');
    const ed = el('div', { className: 'qt-ed' }, [
      el('div', { className: 'qt-sec' }, [el('div', { className: 'qt-t', text: '업체 (선택)' }), coQ, coRes, coLabel]),
      el('div', { className: 'qt-sec' }, [el('div', { className: 'qt-t', text: '견적 정보' }), el('div', { className: 'qt-g2' }, [el('label', { className: 'qt-lb' }, ['견적번호', toNo]), el('label', { className: 'qt-lb' }, ['견적일', dateIn]), el('label', { className: 'qt-lb' }, ['유효기간', validSel]), el('label', { className: 'qt-lb' }, ['수신', toTo])]), el('label', { className: 'qt-lb' }, ['견적 제목 (선택)', inp('title', { placeholder: '예: 네이버 플레이스 1개월 운영' })])]),
      itemsBox,
      el('div', { className: 'qt-sec' }, [el('div', { className: 'qt-t', text: '할인' }), el('div', { className: 'qt-g2' }, [dMode, inp('val', { inputMode: 'numeric', placeholder: '값' }, q.discount)]), inp('reason', { placeholder: '할인 사유 (예: 첫 계약 프로모션)' }, q.discount)]),
      sumBox,
      el('div', { className: 'qt-sec' }, [el('div', { className: 'qt-t', text: '계약 조건' }),
        el('label', { className: 'qt-lb' }, ['계약기간', inp('period', { placeholder: '예: 1개월 (착수일로부터 28일 집행)' }, q.terms)]),
        el('label', { className: 'qt-lb' }, ['결제 조건', inp('payment', {}, q.terms)]),
        el('label', { className: 'qt-lb' }, ['포함 사항', area(q.terms, 'include', 2)]),
        el('label', { className: 'qt-lb' }, ['불포함 사항', area(q.terms, 'exclude', 2)]),
        el('label', { className: 'qt-lb' }, ['참고 사항 (줄마다 한 항목)', area(q.terms, 'notes', 3)])]),
      warn,
    ]);
    warn.append(el('span', { text: '내 명함 정보가 없어 견적서 하단 명함이 비어 있습니다.' }), el('button', { className: 'btn sm', type: 'button', text: '명함 입력', onclick: () => cardModal(author0, (a) => { Object.assign(author0, a); author = cardOf(author0); redraw(); }) }));
    const close = () => layer.remove();
    const saveBtn = el('button', { className: 'btn', type: 'button', text: '저장' }), pdfBtn = el('button', { className: 'btn primary', type: 'button', text: 'PDF 저장' }), imgBtn = el('button', { className: 'btn', type: 'button', text: '이미지 저장' });
    async function save() {
      if (!q.items.some((i) => i.name.trim() && !i.opt)) { toast('견적 항목을 하나 이상 입력해 주세요'); return false; }
      if (!String(q.no).trim()) { toast('견적번호가 필요합니다'); return false; }
      q.items = q.items.filter((i) => i.name.trim() || n0(i.price));
      redraw();
      const c = calc(q), row = { title: `견적서 ${q.no}`, body: textOf(q), data: { mode: 'quote', quote: q, total: c.total, supply: c.supply } };
      saveBtn.disabled = pdfBtn.disabled = imgBtn.disabled = true;
      let error;
      if (doc?.id) ({ error } = await sb.from('documents').update({ ...row, company_id: co?.id || null }).eq('id', doc.id));
      else { const r = await sb.from('documents').insert({ company_id: co?.id || null, kind: '견적서', created_by: me, ...row }).select('id').single(); error = r.error; if (r.data?.id) doc = { id: r.data.id, data: row.data }; }
      saveBtn.disabled = pdfBtn.disabled = imgBtn.disabled = false;
      if (error) { toast(/null value|not-null|company_id/i.test(error.message) && !co ? '업체 없이 저장하려면 DB 설정(SQL)이 먼저 필요합니다 — 업체를 연결하거나 관리자에게 문의하세요' : '저장하지 못했습니다: ' + error.message); return false; }
      if (co) await sb.from('company_events').insert({ company_id: co.id, actor: me, kind: 'system', body: `견적서 ${q.no} 저장 (합계 ${fmt(c.total)}원, VAT 포함)` });
      toast(co ? '견적서를 저장했습니다 (업체 문서함에도 보관)' : '견적서를 저장했습니다'); onSaved?.(); return true;
    }
    saveBtn.onclick = save;
    imgBtn.onclick = async () => { if (!(await save())) return; try { await imageDoc(q); } catch (e) {  toast('이미지를 만들지 못했습니다 — PDF 저장을 이용해 주세요'); } };
    pdfBtn.onclick = async () => { if (await save()) printDoc(q); };
    const layer = el('div', { className: 'qt-layer' }, el('div', { className: 'qt-wrap' }, [
      el('div', { className: 'qt-h' }, [el('h3', { text: `${co ? co.name + ' · ' : ''}견적서` }), el('button', { className: 'icon-btn', type: 'button', text: '✕', title: '닫기', onclick: close })]),
      el('div', { className: 'qt-body' }, [ed, el('div', { className: 'qt-pv-wrap', style: 'display:contents' }, [style, pv])]),
      el('div', { className: 'qt-f' }, [el('span', { className: 'hint', text: 'PDF 저장: 저장한 뒤 인쇄 창이 열립니다. 대상을 "PDF로 저장"으로 고르세요.' }), el('button', { className: 'btn', type: 'button', text: '닫기', onclick: close }), saveBtn, imgBtn, pdfBtn])]));
    layer.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.body.append(layer); drawItems(); showCo(); redraw();
  }

  // ── 사이드바 [견적서] 목록 ──
  function mount(box) {
    const list = el('div', { className: 'qt-list' }), q = el('input', { className: 'fi', placeholder: '견적번호·수신·업체 검색' });
    let rows = [];
    const draw = () => {
      const k = q.value.trim().toLowerCase();
      const v = rows.filter((d) => !k || `${d.data.quote?.no} ${d.data.quote?.to} ${d.__co || ''}`.toLowerCase().includes(k));
      list.replaceChildren(...(v.length ? v.map((d) => el('div', { className: 'dc-row' }, [el('b', { text: d.data.quote?.no || d.title }),
        el('span', { className: 'sub', text: `${d.data.quote?.to || ''}${d.__co ? ' · ' + d.__co : ''} · ${fmt(d.data.total)}원(VAT 포함) · ${String(d.created_at).slice(0, 10)}` }),
        el('button', { className: 'btn sm', type: 'button', text: '열기', onclick: () => open({ doc: d, onSaved: load }) })])) : [el('div', { className: 'hint', text: rows.length ? '검색 결과가 없습니다' : '작성한 견적서가 없습니다 — [+ 견적서 작성]으로 시작하세요' })]));
    };
    async function load() {
      const { data } = await sb.from('documents').select('id,title,created_at,company_id,data').eq('kind', '견적서').order('created_at', { ascending: false }).limit(500);
      rows = (data || []).filter((d) => d.data?.mode === 'quote');
      const ids = [...new Set(rows.map((d) => d.company_id).filter(Boolean))], names = {};
      for (let i = 0; i < ids.length; i += 100) { const r = await sb.from('companies').select('id,name').in('id', ids.slice(i, i + 100)); (r.data || []).forEach((c) => { names[c.id] = c.name; }); }
      rows.forEach((d) => { d.__co = names[d.company_id] || ''; });
      draw();
    }
    q.addEventListener('input', draw);
    box.replaceChildren(el('div', { className: 'qt-top' }, [q, el('button', { className: 'btn primary', type: 'button', text: '+ 견적서 작성', onclick: () => open({ onSaved: load }) })]), list);
    load();
  }

  window.CRM_QUOTE = { open, mount, cardModal, calc, PRICES };
})();
