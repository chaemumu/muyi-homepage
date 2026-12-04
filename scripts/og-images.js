#!/usr/bin/env node
// 업종 랜딩·칼럼 OG 이미지(1200×630) → assets/og/<og>.png
//   준비(한 번): npm pack @fontsource/noto-sans-kr@5.1.1 && tar xzf fontsource-noto-sans-kr-5.1.1.tgz  → 그 package 폴더를 FONT_DIR로
//   실행: FONT_DIR=/path/to/package node scripts/og-images.js
// 문구 = scripts/landings-data.js (eyebrow·h1) / 칼럼 원고 제목
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');
const D = require('./landings-data');
const { md } = require('./build-landings');

const ROOT = path.resolve(__dirname, '..');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR || !fs.existsSync(path.join(FONT_DIR, '900.css'))) { console.error('FONT_DIR(@fontsource/noto-sans-kr 폴더)가 필요합니다'); process.exit(1); }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logo = fs.readFileSync(path.join(ROOT, 'assets/logo/muyi-logo-white.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');

const CARDS = [
  ...D.INDUSTRIES.map((p) => ({ og: p.og, tag: p.eyebrow, h: p.h1.replace(/<br>/g, '\n').replace(/<\/?em>/g, '§'), foot: '무료 진단 · 비용 0원 · 계약 의무 없음' })),
  ...D.ARTICLES.map((a) => ({ og: a.og, tag: 'MUYI 칼럼 · ' + a.cat, h: md(fs.readFileSync(path.join(__dirname, 'insights', a.slug + '.md'), 'utf8')).title, foot: '이채원 · 무이코퍼레이션 대표', light: true })),
  { og: 'insights', tag: 'MUYI Insights', h: '광고비를 쓰기 전에 읽는\n§마케팅 칼럼§', foot: '소상공인 · 기업 마케팅 실전 가이드', light: true },
];

function html(c) {
  let h = esc(c.h).replace(/\n/g, '<br>');
  let open = false; h = h.replace(/§/g, () => (open = !open) ? '<em>' : '</em>');
  const bg = c.light ? '#1E10C7' : '#0A0A0B';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${['500', '700', '900'].map((w) => fs.readFileSync(path.join(FONT_DIR, w + '.css'), 'utf8').replace(/url\(\.\/files\//g, 'url(/f/')).join('\n')}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:${bg};color:#fff;font-family:'Noto Sans KR';position:relative;word-break:keep-all}
.b1{position:absolute;width:760px;height:760px;left:-260px;top:-380px;border-radius:50%;background:radial-gradient(circle,${c.light ? 'rgba(91,78,240,.9)' : '#1E10C7'} 0%,transparent 65%);filter:blur(30px)}
.b2{position:absolute;width:620px;height:620px;right:-200px;bottom:-300px;border-radius:50%;background:radial-gradient(circle,rgba(238,78,0,.8) 0%,transparent 65%);filter:blur(30px)}
.in{position:absolute;inset:72px 80px;display:flex;flex-direction:column}
.tag{font-size:26px;font-weight:700;color:${c.light ? '#FFB38C' : '#EE4E00'};letter-spacing:.02em}
h1{margin-top:26px;font-size:${c.h.length > 34 ? 58 : 72}px;line-height:1.22;font-weight:900;letter-spacing:-.035em;max-width:1000px}
em{font-style:normal;color:${c.light ? '#FFB38C' : '#FF6B24'}}
.ft{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}
.ft span{font-size:24px;font-weight:500;opacity:.8}.ft svg{width:150px;height:auto}
</style></head><body><div class="b1"></div><div class="b2"></div><div class="in"><div class="tag">${esc(c.tag)}</div><h1>${h}</h1><div class="ft"><span>${esc(c.foot)}</span>${logo}</div></div></body></html>`;
}

(async () => {
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/f/')) return fs.readFile(path.join(FONT_DIR, 'files', path.basename(req.url)), (e, d) => { res.writeHead(e ? 404 : 200, { 'Content-Type': 'font/woff2' }); res.end(d); });
    const c = CARDS.find((x) => '/' + x.og === req.url); res.writeHead(c ? 200 : 404, { 'Content-Type': 'text/html' }); res.end(c ? html(c) : '');
  }).listen(0);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const c of CARDS) {
    await p.goto(`http://localhost:${srv.address().port}/${c.og}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(ROOT, 'assets/og', c.og + '.png') });
    console.log('wrote assets/og/' + c.og + '.png');
  }
  await b.close(); srv.close();
})();
