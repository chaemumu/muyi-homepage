#!/usr/bin/env node
// 칼럼 본문 그림(요약·체크리스트 카드, 680px 폭 · 2배 해상도 jpg) → assets/insights/<slug>/<name>.jpg
//   카드 내용: scripts/insights/<slug>.cards.json  [{ "name": "checklist", "tag": "체크리스트", "title": "…", "items": ["…"], "pose": "아이디어" }]
//   준비(한 번): npm pack @fontsource/noto-sans-kr@5.1.1 && tar xzf fontsource-noto-sans-kr-5.1.1.tgz  → 그 package 폴더를 FONT_DIR로
//   실행: FONT_DIR=/path/to/package node scripts/insight-cards.js [slug]
//   원고에는 ![설명](/assets/insights/<slug>/<name>.jpg) + 다음 줄 *캡션* — 카드 글자는 본문에도 꼭 같은 내용이 있어야 함(검색엔진은 그림 속 글자를 못 읽음)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR || !fs.existsSync(path.join(FONT_DIR, '900.css'))) { console.error('FONT_DIR(@fontsource/noto-sans-kr 폴더)가 필요합니다'); process.exit(1); }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// pose = '아이디어'(문오) · '문아' · '문아 아이디어' 등 — 파일은 assets/insights/char/
const POSE = { 기본: 'muno', 아이디어: 'muno-idea', 울음: 'muno-cry', 놀람: 'muno-wow', 물음표: 'muno-ask', 윙크: 'muno-wink', 화남: 'muno-angry', 문아: 'muna', '문아 아이디어': 'muna-idea' };

const only = process.argv[2];
const jobs = fs.readdirSync(path.join(__dirname, 'insights')).filter((f) => f.endsWith('.cards.json') && (!only || f === only + '.cards.json'))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'insights', f), 'utf8')).map((c) => ({ ...c, slug: f.replace('.cards.json', '') })));

function html(c) {
  const ch = '/c/' + (POSE[c.pose] || 'muno-idea') + '-lg.webp';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${['500', '700', '900'].map((w) => fs.readFileSync(path.join(FONT_DIR, w + '.css'), 'utf8').replace(/url\(\.\/files\//g, 'url(/f/')).join('\n')}
*{margin:0;box-sizing:border-box}body{width:680px;font-family:'Noto Sans KR';word-break:keep-all;background:#fff}
.card{position:relative;margin:0;padding:34px 36px 30px;background:linear-gradient(150deg,#EEECFF 0%,#FFF1E8 100%);overflow:hidden}
.tag{display:inline-block;font-size:14px;font-weight:700;color:#fff;background:#1E10C7;border-radius:99px;padding:5px 12px}
h1{margin:14px 150px 18px 0;font-size:${c.title.length > 22 ? 26 : 30}px;line-height:1.35;font-weight:900;letter-spacing:-.03em;color:#111}
ol{list-style:none;padding:0;display:grid;gap:10px;counter-reset:n}
li{counter-increment:n;display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:14px;padding:13px 16px;font-size:17px;line-height:1.5;font-weight:500;color:#222;box-shadow:0 6px 16px -12px rgba(30,16,199,.5)}
li::before{content:counter(n);flex:none;width:26px;height:26px;border-radius:50%;background:#EE4E00;color:#fff;font-weight:900;font-size:14px;display:grid;place-items:center;margin-top:1px}
li b{font-weight:900}
.ch{position:absolute;right:22px;top:18px;width:132px;height:132px}
.ft{margin-top:16px;font-size:13px;font-weight:700;color:#1E10C7;opacity:.7}
</style></head><body><figure class="card"><span class="tag">${esc(c.tag || 'MUYI 칼럼')}</span><h1>${esc(c.title)}</h1>
<ol>${c.items.map((x) => `<li><span>${esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</span></li>`).join('')}</ol>
<img class="ch" src="${ch}" alt=""><div class="ft">muyi.co.kr · 무이코퍼레이션</div></figure></body></html>`;
}

(async () => {
  if (!jobs.length) return console.log('카드 없음');
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/f/')) return fs.readFile(path.join(FONT_DIR, 'files', path.basename(req.url)), (e, d) => { res.writeHead(e ? 404 : 200, { 'Content-Type': 'font/woff2' }); res.end(d); });
    if (req.url.startsWith('/c/')) return fs.readFile(path.join(ROOT, 'assets/insights/char', path.basename(req.url)), (e, d) => { res.writeHead(e ? 404 : 200, { 'Content-Type': 'image/webp' }); res.end(d); });
    const c = jobs[+req.url.slice(1)]; res.writeHead(c ? 200 : 404, { 'Content-Type': 'text/html' }); res.end(c ? html(c) : '');
  }).listen(0);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 680, height: 400 }, deviceScaleFactor: 2 });
  for (const [i, c] of jobs.entries()) {
    await p.goto(`http://localhost:${srv.address().port}/${i}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const out = path.join(ROOT, 'assets/insights', c.slug, c.name + '.jpg');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.locator('.card').screenshot({ path: out, type: 'jpeg', quality: 82 });
    console.log('wrote ' + path.relative(ROOT, out));
  }
  await b.close(); srv.close();
})();
