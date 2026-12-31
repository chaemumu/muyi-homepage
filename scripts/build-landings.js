#!/usr/bin/env node
// 칼럼(insights/*.html → /insights, /insights/<slug>) 생성 + local-business.html 의 업종별 화면(?biz=) 데이터
//   node scripts/build-landings.js
// 내용 = scripts/landings-data.js + scripts/insights/<slug>.md · 스타일/동작 = /assets/lp.css · /assets/lp.js
// 만들어진 HTML은 직접 고치지 말 것 (다시 돌리면 덮어씀). 테스트: node tests/run.js landings
const fs = require('fs');
const path = require('path');
const D = require('./landings-data');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://www.muyi.co.kr';
const V = { css: 3, js: 3, monitor: 3, track: 5, privacy: 2 }; // /assets 캐시 버전 — 파일을 고치면 올리고 node scripts/asset-versions.js --write
const WA = { local: '1ff7979f9735e70', main: '1ff79846bc86080' }; // 네이버 애널리틱스 사이트 ID

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s).replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
const KAKAO = 'https://pf.kakao.com/_VbxkKG/chat';

const ORG = {
  '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'muyi', alternateName: ['무이', '무이코퍼레이션', 'MUYI', 'muyi corporation'],
  legalName: '주식회사 무이코퍼레이션', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: `${SITE}/assets/logo/logo-blue.png`, width: 1512, height: 1512 },
  telephone: '+82-70-8833-8210', email: 'info@muyi.co.kr',
  address: { '@type': 'PostalAddress', streetAddress: '디지털로 178, 퍼블릭 가산 B동 1313호', addressLocality: '금천구', addressRegion: '서울특별시', postalCode: '08513', addressCountry: 'KR' },
  sameAs: ['https://www.instagram.com/muyicorp_official/', 'https://www.instagram.com/muyi_official_/', 'https://www.youtube.com/@muyicorp', 'https://pf.kakao.com/_VbxkKG', 'https://blog.naver.com/muyi93', 'https://blog.naver.com/muyicorp'],
};
const AUTHOR = { '@type': 'Person', '@id': `${SITE}/#ceo`, name: '이채원', jobTitle: '대표', worksFor: { '@id': `${SITE}/#organization` } };
const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });

function head({ title, desc, keywords, url, og, ogAlt, type = 'website', graph, wa, light, extra = '' }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<!-- 생성 파일: scripts/build-landings.js (내용은 scripts/landings-data.js) — 직접 고치지 말 것 -->
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">\n` : ''}<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">
<meta name="theme-color" content="${light ? '#FAFAF8' : '#0A0A0B'}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:site_name" content="muyi">
<meta property="og:locale" content="ko_KR">
<meta property="og:image" content="${SITE}/assets/og/${og}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}/assets/og/${og}.png">
${extra}<link rel="icon" href="/favicon.ico?v=4" sizes="48x48">
<link rel="icon" href="/favicon.svg?v=4" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/icons/favicon-192.png?v=4">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png?v=4">
<link rel="manifest" href="/site.webmanifest?v=4">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/lp.css?v=${V.css}">
<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>
<script>
window.MUYI_PIXEL_ID='1587710412407596';window.MUYI_GA4_ID='G-GMHE5GQDBV';
window.MUYI_GADS_ID='AW-11170573795';window.MUYI_GADS_LEAD_LABEL='eEDoCKW5_rkdEOPbxc4p';window.MUYI_GADS_CONTACT_LABEL='l6LICKLijs8dEOPbxc4p'; /* 전환 액션: 홈페이지 무료진단 문의 (소상공인) · 전화·카톡 클릭(라벨 비면 안 보냄) */
window.MUYI_NAVER_WA='${wa}';window.MUYI_CLARITY_ID='znk8kp92ug';
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init',window.MUYI_PIXEL_ID);fbq('track','PageView');
(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+window.MUYI_GA4_ID;document.head.appendChild(s);
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());gtag('config',window.MUYI_GA4_ID);gtag('config',window.MUYI_GADS_ID);})();
/* 광고 유입 정보(UTM·클릭ID)를 세션에 저장해 두고 폼 제출 때 함께 보냄 — local-business와 같은 규칙 */
(function(){var UTM=['utm_source','utm_medium','utm_campaign','utm_content','utm_term'],q=new URLSearchParams(location.search),a={},hit=false;
UTM.concat(['fbclid','gclid']).forEach(function(k){var v=q.get(k);if(v){a[k]=v;hit=true;}});
if(hit){a.landed_at=Date.now();try{sessionStorage.setItem('muyi_attr',JSON.stringify(a));}catch(e){}}
function ck(n){try{var m=document.cookie.match('(?:^|; )'+n+'=([^;]*)');return m?decodeURIComponent(m[1]):null;}catch(e){return null;}}
window.muyiAttribution=function(){var s=a;if(!hit){try{s=JSON.parse(sessionStorage.getItem('muyi_attr')||'{}');}catch(e){s={};}}
var utm={};UTM.forEach(function(k){if(s[k])utm[k]=s[k];});
return {utm:utm,click:{fbclid:s.fbclid||null,gclid:s.gclid||null,fbp:ck('_fbp'),fbc:ck('_fbc')||(s.fbclid?'fb.1.'+s.landed_at+'.'+s.fbclid:null)}};};})();
</script>
<script src="/assets/muyi-monitor.js?v=${V.monitor}"></script>
<script src="/assets/muyi-track.js?v=${V.track}" defer></script>
<script src="/assets/muyi-privacy.js?v=${V.privacy}" defer></script>
<script src="/assets/lp.js?v=${V.js}" defer></script>
</head>
<body${light ? ' class="t-light"' : ''}>
<a href="#main" class="skip">본문 바로가기</a>
`;
}

const logo = (light) => `<a href="/" class="hd-logo" aria-label="muyi 홈"><img src="/assets/logo/${light ? 'muyi-logo' : 'muyi-logo-white'}.svg" width="494" height="214" alt="muyi"></a>`;

function footer(light) {
  const nav = [['/', '기업·브랜드 마케팅'], ['/local-business', '소상공인 무료 진단'], ...D.INDUSTRIES.map((p) => [D.bizUrl(p.slug), `${p.label} 마케팅`]),
    ['/studio', '숏폼·영상 촬영'], ['/#cases', '마케팅 사례'], ['/insights', '마케팅 칼럼']];
  return `<footer id="ft">
  <div class="wrap">
    <nav class="ft-nav" aria-label="사이트 링크">${nav.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}</nav>
    <div class="ft-g" style="margin-top:22px">
      <address>(주)무이코퍼레이션 · 대표 이채원 · 사업자등록번호 481-81-02827<br>서울특별시 금천구 디지털로 178, 퍼블릭 가산 B동 1313호 (08513) · 평일 09:00–18:00<br><a href="tel:07088338210">070-8833-8210</a> · <a href="mailto:info@muyi.co.kr">info@muyi.co.kr</a></address>
      <div class="ft-legal"><button type="button" data-legal="privacy">개인정보처리방침</button><button type="button" data-legal="terms">이용약관</button></div>
    </div>
  </div>
</footer>
<div class="lm" id="lm" role="dialog" aria-modal="true" aria-label="약관"><div class="lm-box"><button class="lm-x" type="button" aria-label="닫기">&times;</button><div id="lmBody"></div></div></div>
</body>
</html>
`;
}

/* ───────── 업종별 칼럼 카드 (랜딩 하단, 폼 아래 — 본문은 넣지 않고 제목·부제·링크만) ───────── */
// 분류 키 = D.TOPICS (landings-data.js). 새 글은 tags 만 달면 여기서 자동 반영. 같은 쪽 글이 모자라면 3개보다 적게(엉뚱한 업종 글로 채우지 않음)
for (const a of D.ARTICLES) for (const t of a.tags || []) if (!D.TOPICS[t]) throw new Error(`${a.slug}: 모르는 업종 태그 '${t}' (landings-data.js TOPICS)`);
const byNew = () => D.ARTICLES.map((a, i) => ({ a, i })).sort((x, y) => y.a.date.localeCompare(x.a.date) || y.i - x.i).map((x) => x.a);
function columnsFor(key, n = 3) {
  const side = D.TOPICS[key].side;
  const all = byNew();
  const pick = [];
  for (const f of [(a) => a.tags.includes(key), (a) => a.tags.includes(side)]) for (const a of all) if (pick.length < n && !pick.includes(a) && f(a)) pick.push(a);
  return pick;
}
const COL_CSS = `<style>
.icol-s{padding:clamp(48px,8vw,88px) 0;border-top:1px solid var(--line,rgba(127,127,127,.2))}
.icol-w{max-width:var(--max,1180px);margin:0 auto;padding:0 var(--gut,clamp(20px,4vw,40px))}
.icol-hd{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}
.icol-ey{display:block;font-size:.74rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--brand,#EE4E00)}
.icol-hd h2{font-size:clamp(1.3rem,3.4vw,1.75rem);font-weight:800;letter-spacing:-.03em;line-height:1.3;margin:.4rem 0 0}
.icol-all{font-size:.88rem;font-weight:700;color:inherit;text-decoration:none;opacity:.75;transition:opacity .2s,color .2s}
.icol-all:hover{opacity:1;color:var(--brand,#EE4E00)}
.icol-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px;margin-top:24px}
.icol-c{display:flex;flex-direction:column;gap:8px;padding:22px;border-radius:14px;border:1px solid var(--line-str,rgba(127,127,127,.28));color:inherit;text-decoration:none;transition:border-color .25s,transform .35s cubic-bezier(.16,1,.3,1),background .25s}
.icol-c[hidden]{display:none}
.icol-c:hover,.icol-c:focus-visible{border-color:var(--brand,#EE4E00);transform:translateY(-3px);background:var(--brand-tint,rgba(238,78,0,.08))}
.icol-m{font-size:.76rem;font-weight:700;color:var(--brand,#EE4E00)}
.icol-m time{font-weight:400;opacity:.7;margin-left:6px;color:var(--text-mute,inherit)}
.icol-c h3{font-size:1.06rem;font-weight:800;line-height:1.42;letter-spacing:-.02em;margin:0}
.icol-c p{font-size:.88rem;line-height:1.6;margin:0;color:var(--text-sub,inherit);opacity:.9;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.icol-go{margin-top:auto;padding-top:6px;font-size:.84rem;font-weight:700}
.icol-go::after{content:" →";color:var(--brand,#EE4E00);display:inline-block;transition:transform .25s}
.icol-c:hover .icol-go::after{transform:translateX(4px)}
html.lp-only #insights{display:none!important}
.icol-main{padding:4px 0 18px;border-top:0}
.icol-main .icol-w{max-width:none;padding:0}
.icol-main .icol-hd{align-items:center}
.icol-main .icol-ey{display:none}
.icol-main .icol-hd h2{font-size:.95rem;margin:0}
.icol-main .icol-all{font-size:.8rem}
.icol-main .icol-g{margin-top:10px;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))}
.icol-main .icol-c{padding:12px 16px;gap:4px;border-radius:10px;border-color:rgba(10,10,26,.1)}
.icol-main .icol-c:hover{background:rgba(30,16,199,.04);border-color:#1E10C7}
.icol-main .icol-m{color:#1E10C7;font-size:.7rem}
.icol-main .icol-c h3{font-size:.9rem}
.icol-main .icol-c p,.icol-main .icol-go{display:none}
</style>`;
const colCard = (a, ks, off) => {
  const m = md(mdSrc(a.slug));
  return `<a class="icol-c" href="/insights/${a.slug}"${ks ? ` data-k="${ks.join(' ')}"` : ''}${off ? ' hidden' : ''}><span class="icol-m">${esc(a.cat)}<time datetime="${a.date}">${kdate(a.date)}</time></span><h3>${esc(m.title)}</h3><p>${esc(m.sub)}</p><span class="icol-go">칼럼 읽기</span></a>`;
};
// list = 보여 줄 글 / keys(선택) = 화면에서 업종을 바꿀 수 있는 페이지(local-business ?biz=)용: 업종별 상위 3개를 모두 넣고 data-k로 켜고 끔
function colSection({ key, h, list, keys, cls = '' }) {
  let cards;
  if (keys) {
    const map = new Map();
    for (const k of keys) for (const a of columnsFor(k)) map.set(a, [...(map.get(a) || []), k]);
    cards = byNew().filter((a) => map.has(a)).map((a) => colCard(a, map.get(a), !map.get(a).includes(key))).join('');
  } else cards = list.map((a) => colCard(a)).join('');
  return `<section id="insights" class="icol-s${cls}" aria-labelledby="icol-h">
${COL_CSS}
<div class="icol-w">
  <div class="icol-hd"><div><span class="icol-ey">Insights</span><h2 id="icol-h">${esc(h)}</h2></div><a class="icol-all" href="/insights#t-${key}">칼럼 전체 보기 →</a></div>
  <div class="icol-g">${cards}</div>
</div>
</section>`;
}

/* ───────── 칼럼 ───────── */
const mdSrc = (slug) => fs.readFileSync(path.join(__dirname, 'insights', slug + '.md'), 'utf8');
const mdTitle = (slug) => (mdSrc(slug).match(/^# (.+)$/m) || [])[1] || slug;

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}"${/^https?:/.test(u) && !u.startsWith(SITE) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
}
// 무이 캐릭터(칼럼 대화·히어로·배너) — 이미지는 /assets/insights/char/<키>.webp(128px) · <키>-lg.webp(320px)
const CHARS = { 문오: 'muno', 문아: 'muna' };
// 표정: 문오 = 기본·아이디어·울음·놀람·물음표·윙크·화남 / 문아 = 기본·아이디어 (없는 표정은 기본으로)
const POSES = { 기본: '', 아이디어: '-idea', 울음: '-cry', 놀람: '-wow', 물음표: '-ask', 윙크: '-wink', 화남: '-angry' };
const HAS = { 문오: ['기본', '아이디어', '울음', '놀람', '물음표', '윙크', '화남'], 문아: ['기본', '아이디어'] };
const charImg = (name, pose = '기본', lg = false) => `/assets/insights/char/${CHARS[name]}${HAS[name].includes(pose) ? POSES[pose] : ''}${lg ? '-lg' : ''}.webp`;
// 본문 이미지 크기(CLS 방지) — png·jpg·webp 헤더에서 읽음
function imgSize(src) {
  const f = path.join(__dirname, '..', src.replace(/^\//, ''));
  const b = fs.readFileSync(f);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('ascii', 8, 12) === 'WEBP') {
    const t = b.toString('ascii', 12, 16);
    if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (t === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; i < b.length;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; }
  throw new Error('이미지 크기를 못 읽음: ' + src);
}
const TALK = /^\*\*(문오|문아)(?:\((\S+?)\))?\*\*: ?(.+)$/;
// 원고용 최소 마크다운: ## ### 문단 - 1. > 표 --- **굵게** *기울임* [링크](주소)
// 칼럼 확장(2026-12-21~): **문아**: 대사 / **문오(아이디어)**: 대사 → 캐릭터 대화 · ![설명](/assets/…) + 다음 줄 *캡션* → 그림 · ::: 제목 … ::: → 정리 상자
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  let title = '', sub = '', out = [], toc = [], i = 0, n = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^# /.test(l)) { title = l.slice(2).trim(); i++; continue; }
    if (!sub && !out.length && /^\*[^*].*\*$/.test(l.trim())) { sub = l.trim().slice(1, -1); i++; continue; }
    if (/^---+$/.test(l.trim())) { if (out.length) out.push('<hr>'); i++; continue; }
    if (/^## /.test(l)) { const t = l.slice(3).trim(); const id = 's' + (++n); toc.push([id, t]); const nm = t.match(/^(\d+)\. (.+)$/); out.push(`<h2 id="${id}">${nm ? `<span class="h2-n" aria-hidden="true">${nm[1].padStart(2, '0')}</span><span class="vh">${nm[1]}. </span>${inline(nm[2])}` : inline(t)}</h2>`); i++; continue; }
    if (TALK.test(l)) {
      const b = []; while (i < lines.length && TALK.test(lines[i])) b.push(lines[i++].match(TALK));
      out.push(`<div class="talk">${b.map(([, who, pose, t]) => `<p class="say say-${CHARS[who]}"><img src="${charImg(who, pose)}" width="56" height="56" alt="" loading="lazy" decoding="async"><span class="bub"><b>${who}</b>${inline(t)}</span></p>`).join('')}</div>`);
      continue;
    }
    if (/^!\[[^\]]*\]\(\/[^)\s]+\)$/.test(l.trim())) {
      const [, alt, src] = l.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/); i++;
      while (i < lines.length && !lines[i].trim()) i++;
      let cap = ''; if (i < lines.length && /^\*[^*].*\*$/.test(lines[i].trim())) cap = lines[i++].trim().slice(1, -1);
      const [w, h] = imgSize(src);
      out.push(`<figure class="fig"><img src="${src}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async">${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}</figure>`);
      continue;
    }
    if (/^:::/.test(l)) {
      const t = l.replace(/^:::\s*/, '').trim(); const b = []; i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) b.push(lines[i++]); i++;
      const inner = md(b.join('\n'));
      out.push(`<aside class="box">${t ? `<b class="box-t">${inline(t)}</b>` : ''}${inner.html}</aside>`);
      continue;
    }
    if (/^### /.test(l)) { out.push(`<h3>${inline(l.slice(4).trim())}</h3>`); i++; continue; }
    if (/^> /.test(l)) { const b = []; while (i < lines.length && /^> ?/.test(lines[i])) b.push(lines[i++].replace(/^> ?/, '')); out.push(`<blockquote><p>${inline(b.join(' '))}</p></blockquote>`); continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [h, , ...body] = rows;
      out.push(`<div class="tw"><table><thead><tr>${cells(h).map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^- /.test(l)) { const b = []; while (i < lines.length && /^- /.test(lines[i])) b.push(lines[i++].slice(2)); out.push(`<ul>${b.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`); continue; }
    if (/^\d+\. /.test(l)) { const b = []; while (i < lines.length && /^\d+\. /.test(lines[i])) b.push(lines[i++].replace(/^\d+\. /, '')); out.push(`<ol>${b.map((x) => `<li>${inline(x)}</li>`).join('')}</ol>`); continue; }
    const b = []; while (i < lines.length && lines[i].trim() && !/^(#|>|\||- |\d+\. |---|:::|!\[)/.test(lines[i]) && !TALK.test(lines[i])) b.push(lines[i++].trim());
    out.push(`<p>${inline(b.join(' '))}</p>`);
  }
  const text = out.join('').replace(/<[^>]+>/g, '');
  return { title, sub, html: out.join('\n'), toc, minutes: Math.max(1, Math.round(text.length / 500)) };
}

const kdate = (d) => d.replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, y, m, dd) => `${y}년 ${+m}월 ${+dd}일`);

// 본문 중간(3번째 소제목 앞) 상담 배너 — 소제목이 3개 미만이면 넣지 않음
function midBanner(html, a) {
  const at = html.split('<h2 id=').slice(0, 3).join('<h2 id=').length;
  if ((html.match(/<h2 id=/g) || []).length < 3) return html;
  const ban = `<a class="mid-cta" href="${a.cta.href}"><img src="${charImg('문아', '기본', true)}" width="320" height="320" alt="" loading="lazy" decoding="async"><span><small>${a.cta.href === '/#contact' ? '전략 미팅' : '무료 진단'}</small><b>${esc(a.cta.h)}</b><em>${esc(a.cta.label)} →</em></span></a>`;
  return html.slice(0, at) + ban + '\n' + html.slice(at);
}

function articlePage(a) {
  const m = md(mdSrc(a.slug));
  const url = `/insights/${a.slug}`;
  const title = `${m.title} — muyi 칼럼`;
  const graph = [
    ORG, AUTHOR,
    { '@type': 'BlogPosting', '@id': `${SITE + url}#article`, headline: m.title, alternativeHeadline: m.sub, description: a.desc, inLanguage: 'ko-KR',
      datePublished: a.date, dateModified: a.updated || a.date, author: { '@id': `${SITE}/#ceo` }, publisher: { '@id': `${SITE}/#organization` },
      image: `${SITE}/assets/og/${a.og}.png`, mainEntityOfPage: SITE + url, articleSection: a.cat, keywords: a.keywords, about: a.tags.map((t) => ({ '@type': 'Thing', name: D.TOPICS[t].label })), isPartOf: { '@id': `${SITE}/insights#blog` },
      ...(a.brunch ? { sameAs: a.brunch } : {}) },
    crumbs([['muyi', '/'], ['마케팅 칼럼', '/insights'], [m.title, url]]),
  ];
  const extra = `<meta property="article:published_time" content="${a.date}">\n<meta property="article:author" content="이채원">\n<meta property="article:section" content="${esc(a.cat)}">\n`;
  return head({ title, desc: a.desc, keywords: a.keywords, url, og: a.og, ogAlt: m.title, type: 'article', graph, wa: WA.main, light: true, extra }) + `<div id="prog" aria-hidden="true"></div>
<header id="hd">
  ${logo(true)}
  <nav class="hd-r" aria-label="주요 메뉴"><a class="hd-link opt" href="/insights">칼럼</a><a class="hd-link opt" href="/local-business">소상공인</a><a class="hd-cta" href="${a.cta.href}">${a.cta.href === '/#contact' ? '전략 미팅' : '무료 진단'}</a></nav>
</header>
<main id="main">
<article>
  <header class="art-hero">
    <div class="wrap">
      <nav class="crumb" aria-label="현재 위치"><a href="/">muyi</a><span>/</span><a href="/insights">마케팅 칼럼</a></nav>
      <span class="eyebrow rv in" style="margin-top:22px;color:var(--blue)">${esc(a.cat)}</span>
      <h1 class="rv in d1">${esc(m.title)}</h1>
      ${m.sub ? `<p class="art-sub rv in d2">${esc(m.sub)}</p>` : ''}
      <div class="byline"><span><b>이채원</b> · 무이코퍼레이션 대표</span><time datetime="${a.date}">${kdate(a.date)}</time><span>${m.minutes}분 읽기</span></div>
      <div class="art-char" aria-hidden="true"><img src="${charImg('문오', '물음표', true)}" width="320" height="320" alt="" fetchpriority="low"><img src="${charImg('문아', '아이디어', true)}" width="320" height="320" alt="" fetchpriority="low"></div>
    </div>
  </header>
  <div class="wrap art-g">
    <div>
      <div class="prose">
${midBanner(m.html, a)}
      </div>
      <aside class="author"><img src="/assets/logo/muyi-mark.svg" width="36" height="36" alt=""><div><b>muyi(무이코퍼레이션)</b>팀원 평균 마케팅 경력 10년 · 누적 클라이언트 2,800곳+. 네이버 플레이스·검색·숏폼·광고를 한 팀이 운영하고, 영상은 무이 스튜디오가 매장에 직접 방문해 촬영합니다(촬영 300건+). 서울 금천구 디지털로 178, 퍼블릭 가산 B동 1313호.${a.brunch ? ` <a href="${esc(a.brunch)}" target="_blank" rel="noopener">브런치에서도 읽기</a>` : ''}</div></aside>
      <section class="art-cta rv" aria-label="상담 신청">
        <h2>${esc(a.cta.h)}</h2>
        <p>${esc(a.cta.p)}</p>
        <a class="btn btn-p" href="${a.cta.href}">${esc(a.cta.label)}${ARROW}</a>
      </section>
      <p class="art-tags" style="margin-top:28px;font-size:.88rem;color:var(--text-sub)">이 칼럼이 맞는 업종: ${a.tags.map((t) => `<a class="tlink" href="${D.TOPICS[t].url}">${esc(D.TOPICS[t].label)}</a>`).join(' · ')}</p>
      <h2 class="h2" style="font-size:1.25rem;margin-top:48px">함께 보면 좋은 페이지</h2>
      <div class="more">${a.related.map(([h, t]) => `<a href="${h}"><span>${esc(t)}</span></a>`).join('')}</div>
    </div>
    <nav class="toc" aria-label="목차"><b>목차</b>${m.toc.map(([id, t]) => `<a href="#${id}">${esc(t.replace(/\*\*/g, ''))}</a>`).join('')}</nav>
  </div>
</article>
</main>
` + footer(true);
}

// /insights 아래 '자주 묻는 질문' — 화면 글 + FAQPage JSON-LD (공개된 사실만)
const HUB_FAQ = [
  ['muyi 마케팅 칼럼은 누가 쓰나요?', '무이코퍼레이션 대표 이채원이 씁니다. 누적 클라이언트 2,800곳+의 매장 진단과 기업·기관 프로젝트에서 실제로 쓴 순서와 체크리스트를 정리합니다. 팀원 평균 마케팅 경력은 10년입니다.'],
  ['어떤 칼럼부터 읽으면 좋나요?', '매장 사장님은 「동네 가게 마케팅, 업종마다 첫 단추가 다릅니다」로 순서를 잡은 뒤 네이버 플레이스, 리뷰 답글, 매장 숏폼 칼럼을 차례로 읽으면 됩니다. 창업을 준비 중이라면 「창업 전에 끝내야 할 상권 마케팅 체크리스트」, 기업 마케팅 담당자라면 「광고 리포트에 클릭만 있다면, 매출은 아무도 안 보고 있는 겁니다」부터 보세요.'],
  ['우리 업종 칼럼만 골라 볼 수 있나요?', '네. 위의 업종 버튼(음식점·카페·미용실·병원·필라테스·학원·프랜차이즈·변호사·노무사·세무사·기업)을 누르면 그 업종에 맞는 칼럼만 보입니다. 업종 칼럼이 아직 없으면 소상공인 공통 칼럼을 보여 드립니다.'],
  ['칼럼대로 해 봤는데 효과가 없으면 어떻게 하나요?', '매장이라면 무료 매장 진단을 신청하세요. 광고비 누수 리포트, 같은 상권 경쟁사 3곳 비교, 30일 체크리스트를 드립니다. 기업·브랜드는 첫 30분 전략 미팅이 무료입니다.'],
];
function hubPage() {
  const url = '/insights';
  const items = byNew().map((a) => ({ a, m: md(mdSrc(a.slug)) }));
  const used = Object.keys(D.TOPICS).filter((k) => D.ARTICLES.some((a) => a.tags.includes(k)));
  const title = '마케팅 칼럼 | 소상공인·기업 마케팅 실전 가이드 — muyi';
  const desc = '무이코퍼레이션 대표 이채원이 쓰는 마케팅 칼럼. 동네 가게의 네이버 플레이스·숏폼·지역 광고 순서부터 기업의 광고 퍼널 설계까지, 현장에서 바로 쓰는 체크리스트.';
  const graph = [
    ORG, AUTHOR,
    { '@type': 'Blog', '@id': `${SITE}/insights#blog`, url: SITE + url, name: 'muyi 마케팅 칼럼', description: desc, inLanguage: 'ko-KR', publisher: { '@id': `${SITE}/#organization` },
      blogPost: items.map(({ a, m }) => ({ '@type': 'BlogPosting', headline: m.title, url: `${SITE}/insights/${a.slug}`, datePublished: a.date, author: { '@id': `${SITE}/#ceo` }, about: a.tags.map((t) => ({ '@type': 'Thing', name: D.TOPICS[t].label })) })) },
    { '@type': 'FAQPage', '@id': `${SITE + url}#faq`, mainEntity: HUB_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    crumbs([['muyi', '/'], ['마케팅 칼럼', url]]),
  ];
  return head({ title, desc, keywords: '마케팅 칼럼,소상공인 마케팅,B2B 마케팅,네이버 플레이스,숏폼 마케팅,마케팅 퍼널', url, og: 'insights', ogAlt: 'muyi 마케팅 칼럼', graph, wa: WA.main, light: true }) + `<header id="hd">
  ${logo(true)}
  <nav class="hd-r" aria-label="주요 메뉴"><a class="hd-link opt" href="/local-business">소상공인</a><a class="hd-link opt" href="/">기업</a><a class="hd-cta" href="/local-business#cta">무료 진단</a></nav>
</header>
<main id="main">
<section class="ins-hero">
  <div class="wrap">
    <nav class="crumb" aria-label="현재 위치"><a href="/">muyi</a><span>/</span><span>마케팅 칼럼</span></nav>
    <span class="eyebrow rv in" style="margin-top:22px;color:var(--blue);text-transform:none">muyi Insights</span>
    <h1 class="h1 rv in d1">광고비를 쓰기 전에 읽는<br><em>마케팅 칼럼</em></h1>
    <p class="lead rv in d2">손님이 어디서 새는지부터 보는 마케팅. 누적 클라이언트 2,800곳+와 기업·기관 프로젝트에서 나온 순서와 체크리스트를 정리합니다.</p>
  </div>
</section>
<section class="sec" style="padding-top:8px">
  <div class="wrap">
    <nav class="ins-tags" id="insTags" aria-label="업종별 칼럼"><a href="/insights" data-t="" aria-current="true">전체 <small>${items.length}</small></a>${used.map((k) => `<a href="/insights#t-${k}" data-t="${k}">${esc(D.TOPICS[k].label)} <small>${items.filter(({ a }) => a.tags.includes(k)).length}</small></a>`).join('')}</nav>
    <div class="ins-list" id="insList">${items.map(({ a, m }, i) => `<a class="ins-card rv d${i % 3}" href="/insights/${a.slug}" data-tags="${a.tags.join(' ')}"><span class="ins-cat">${esc(a.cat)}<br><time datetime="${a.date}" style="color:var(--text-mute);font-weight:400">${kdate(a.date)}</time></span><div><h2>${esc(m.title)}</h2><p>${esc(m.sub)}</p><span class="ins-tg">${a.tags.map((t) => esc(D.TOPICS[t].label)).join(' · ')}</span></div><span class="go" aria-hidden="true">${ARROW}</span></a>`).join('')}</div>
    <p class="lead" id="insEmpty" hidden style="margin-top:24px">이 업종 칼럼은 준비 중입니다. 아래 소상공인 공통 칼럼부터 읽어 보세요.</p>
    <section class="ins-faq" id="faq" aria-labelledby="insFaqH">
      <h2 id="insFaqH" class="rv">muyi 마케팅 칼럼, 자주 묻는 질문</h2>
      ${HUB_FAQ.map(([q, a]) => `<div class="ins-faq-i rv"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('')}
    </section>
    <div class="more" style="margin-top:56px">
      <a class="rv" href="/local-business#cta"><span>소상공인 무료 매장 진단<small>광고비 누수 리포트 · 경쟁사 3곳 비교 · 30일 체크리스트</small></span></a>
      ${D.INDUSTRIES.map((p) => `<a class="rv" href="${D.bizUrl(p.slug)}"><span>${esc(p.label)} 마케팅<small>${esc(strip(p.h1))}</small></span></a>`).join('')}
      <a class="rv" href="/"><span>기업·브랜드 마케팅<small>첫 30분 전략 미팅 무료</small></span></a>
    </div>
  </div>
</section>
<style>
.ins-tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ins-tags a{padding:8px 14px;border-radius:999px;border:1px solid var(--line-str);font-size:.86rem;font-weight:700;text-decoration:none;transition:background .2s,border-color .2s,color .2s}
.ins-tags a small{font-weight:400;opacity:.65;margin-left:2px}
.ins-tags a:hover{border-color:var(--blue)}
.ins-tags a[aria-current="true"]{background:var(--blue);border-color:var(--blue);color:#fff}
.ins-tg{display:block;margin-top:10px;font-size:.76rem;color:var(--text-mute)}
.ins-card[hidden]{display:none}
.ins-faq{margin-top:64px;border-top:1px solid var(--line-str);padding-top:32px}
.ins-faq h2{font-size:1.25rem;margin:0 0 18px}
.ins-faq-i{padding:16px 0;border-bottom:1px solid var(--line-str)}
.ins-faq-i h3{font-size:1rem;margin:0 0 6px}
.ins-faq-i p{margin:0;color:var(--text-mute);line-height:1.7}
@media (max-width:640px){.ins-tags{flex-wrap:nowrap;overflow-x:auto;margin:8px calc(-1 * var(--gut)) 0;padding:0 var(--gut) 4px;scrollbar-width:none}.ins-tags::-webkit-scrollbar{display:none}.ins-tags a{flex:0 0 auto}}
</style>
<script>
(function(){var nav=document.getElementById('insTags'),cards=[].slice.call(document.querySelectorAll('#insList .ins-card')),empty=document.getElementById('insEmpty');
function show(t){var n=0;cards.forEach(function(c){var on=!t||(' '+c.getAttribute('data-tags')+' ').indexOf(' '+t+' ')>-1;c.hidden=!on;if(on)n++;});
[].forEach.call(nav.querySelectorAll('a'),function(a){a.setAttribute('aria-current',a.getAttribute('data-t')===t?'true':'false');});
empty.hidden=n>0;if(!n)cards.forEach(function(c){if((' '+c.getAttribute('data-tags')+' ').indexOf(' local ')>-1)c.hidden=false;});}
function fromHash(){var m=location.hash.match(/^#t-([a-z0-9-]+)$/);show(m?m[1]:'');}
nav.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;e.preventDefault();var t=a.getAttribute('data-t');history.replaceState(null,'',t?'#t-'+t:location.pathname);show(t);});
window.addEventListener('hashchange',fromHash);fromHash();})();
</script>
</main>
` + footer(true);
}

/* 손으로 쓰는 페이지(local-business.html · index.html)의 칼럼 카드 구간: <!-- insights:start --> … <!-- insights:end --> 만 다시 씀 */
const LB_KEYS = ['local', 'restaurant', 'cafe', 'hair-salon', 'clinic', 'pilates', 'academy', 'professional', 'franchise'];
// local-business ?biz= 값 · 업종 탭(data-k) → 칼럼 분류 키
const LB_MAP = { fnb: 'restaurant', restaurant: 'restaurant', food: 'restaurant', cafe: 'cafe', clinic: 'clinic', hospital: 'clinic', medical: 'clinic', beauty: 'hair-salon', hair: 'hair-salon', salon: 'hair-salon', 'hair-salon': 'hair-salon', fitness: 'pilates', gym: 'pilates', pt: 'pilates', pilates: 'pilates', edu: 'academy', academy: 'academy', pro: 'professional', law: 'professional', lawyer: 'professional', tax: 'professional', labor: 'professional', professional: 'professional', franchise: 'franchise' };
function regions() {
  const lb = colSection({ key: 'local', h: '업종별 마케팅 칼럼', keys: LB_KEYS }) + `
<script>
(function(){var s=document.getElementById('insights');if(!s)return;var M=${json(LB_MAP)},all=s.querySelector('.icol-all');
function show(k){var t=M[k]||'local';if(!s.querySelector('.icol-c[data-k~="'+t+'"]'))t='local';[].forEach.call(s.querySelectorAll('.icol-c'),function(c){c.hidden=(' '+c.getAttribute('data-k')+' ').indexOf(' '+t+' ')<0;});all.href='/insights#t-'+t;}
show((new URLSearchParams(location.search).get('biz')||'').toLowerCase());
var tabs=document.getElementById('bizTabs');if(tabs)tabs.addEventListener('click',function(e){var b=e.target.closest('.bt-b');if(b)show(b.getAttribute('data-k'));});})();
</script>`;
  /* 업종별 화면 데이터 — 히어로 바로 뒤에 실어 첫 화면부터 그 업종 문구로 나옴(기본 문구가 번쩍 바뀌지 않게) */
  const views = Object.fromEntries(Object.entries(D.VIEWS).map(([k, v]) => {
    const p = D.INDUSTRIES.find((x) => x.slug === v.slug), c = D.CLIENTS[p.clients];
    return [k, {
      on: v.on || k, g: v.slug, biz: p.industry, ref: v.ref, ph: v.ph, shops: v.shops ? 1 : 0, cp: v.cp,
      ey: p.eyebrow, h1: `<span class="ln">${v.nm} 플레이스 진단서,</span> <span class="ln">무료로 보내드립니다</span>`, sm: v.sm, ld: strip(p.h1), sub: p.sub, cta: `내 ${p.mine || p.label.split('·')[0]} 진단서 무료로 받기`,
      ph2: p.pain.h, pi: p.pain.items.map(([h, t], i) => [v.ico[i], h, t]),
      lh: c.h, lg: c.l.map((x) => String(D.LOGO[x][0]).padStart(2, '0')),
      cs: (v.cases || []).map((x) => D.CASES[x].id),
      rh: p.rules ? p.rulesH : p.checks ? '맡기시면 이것부터 봅니다' : undefined, rl: p.rules || (p.checks && p.checks.map(([h, t]) => `<b>${esc(h)}</b> ${esc(t)}`)),
    }];
  }));
  const biz = `<script>
window.MUYI_VIEWS=${json(views)};
window.MUYI_VIEW_ALIAS=${json(D.VIEW_ALIAS)};
/* 히어로만 먼저: 나머지 구간은 아래 '업종별 화면' 스크립트가 바꿈 */
window.muyiHero=(function(){
  var q=function(s){return document.querySelector('#hero '+s);},el={ey:q('.eyebrow'),h1:q('h1')},base={},SM=['○○국밥','○○동 국밥','○○역 맛집','○○동 밥집']; /* 견본 매장 이름·키워드 — 가상, 화면에 '예시' 표시 */
  Object.keys(el).forEach(function(k){base[k]=el[k].innerHTML;});
  function hero(k){var v=window.MUYI_VIEWS[k];
    el.ey.textContent=v?v.ey:'';if(!v)el.ey.innerHTML=base.ey;
    el.h1.innerHTML=v?v.h1:base.h1;
    [].forEach.call(document.querySelectorAll('[data-sm]'),function(e){e.textContent=(v?v.sm:SM)[e.dataset.sm];});
    var on=v?v.on:k;
    [].forEach.call(document.querySelectorAll('#bizTabs .bt-b'),function(b){var s=b.dataset.k===on;b.classList.toggle('sel',s);b.setAttribute('aria-pressed',s);});}
  var k=(new URLSearchParams(location.search).get('biz')||'').toLowerCase();k=window.MUYI_VIEW_ALIAS[k]||k;
  if(window.MUYI_VIEWS[k]){window.MUYI_VIEW0=k;hero(k);}
  return hero;
})();
</script>`;
  const main = colSection({ key: 'b2b', h: '광고비를 쓰기 전에 읽는 마케팅 칼럼', list: columnsFor('b2b'), cls: ' icol-main' });
  const put = (f, html, name = 'insights', src = fs.readFileSync(path.join(ROOT, f), 'utf8')) => {
    const re = new RegExp(`<!-- ${name}:start[^>]*-->[\\s\\S]*?<!-- ${name}:end -->`);
    if (!re.test(src)) throw new Error(`${f}: <!-- ${name}:start --> 표시 없음`);
    return src.replace(re, () => `<!-- ${name}:start (scripts/build-landings.js가 씀 — 직접 고치지 말 것) -->\n${html}\n<!-- ${name}:end -->`);
  };
  return { 'local-business.html': put('local-business.html', biz, 'biz', put('local-business.html', lb)), 'index.html': put('index.html', main) };
}

function build() {
  const out = {};
  for (const a of D.ARTICLES) out[`insights/${a.slug}.html`] = articlePage(a);
  out['insights/index.html'] = hubPage();
  return out;
}

if (require.main === module) {
  for (const [f, html] of Object.entries({ ...build(), ...regions() })) {
    fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, f), html);
    console.log('wrote', f, (html.length / 1024).toFixed(1) + 'KB');
  }
}
module.exports = { build, regions, md, columnsFor };
