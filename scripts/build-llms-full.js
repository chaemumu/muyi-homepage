// llms-full.txt 생성: llms.txt(요약) + 업종별 가이드·무이 스튜디오·숏폼 비용 본문(guides-data.js)을 마크다운 한 파일로 합침
// 실행: node scripts/build-llms-full.js   (llms.txt 또는 guides-data.js를 고친 뒤)
// 원칙: guides-data.js에 이미 공개된 내용만 사용 — 새 사실·수치를 만들지 않는다
const fs = require('fs');
const path = require('path');
const { UPDATED, CASES, PAGES, COST, STUDIO } = require('./guides-data.js');
const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://www.muyi.co.kr';

const faq = (list) => list.map(([q, a]) => `**${q}**\n${a}`).join('\n\n');
const table = (rows) => rows.map((r) => `- ${r[0]}: ${r[1]}${r[2] ? ` — ${r[2]}` : ''}`).join('\n');

let out = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8').replace(/\s+$/, '') + '\n\n';
out += `---\n\n# 상세 본문 (llms-full) — 마지막 갱신 ${UPDATED}\n\n아래는 사이트의 업종별 가이드·무이 스튜디오·숏폼 비용 섹션 본문입니다. 가격은 시작가만 공개하며 나머지는 상담 후 안내합니다.\n\n`;

PAGES.forEach((p) => {
  out += `## ${p.label} 마케팅 가이드 (${BASE}/local-business#guide-${p.slug})\n\n**${p.q}**\n${p.answer}\n\n`;
  out += '진행 순서\n' + p.steps.map((s, i) => `${i + 1}. ${s[0]} — ${s[1]}`).join('\n') + '\n\n';
  const cs = (p.cases || []).map((k) => CASES[k]).filter(Boolean);
  if (cs.length) out += '관련 사례\n' + cs.map((c) => `- ${c.name}: ${c.text}`).join('\n') + '\n\n';
  if (p.extra) out += p.extra + '\n\n';
  out += faq(p.faq) + '\n\n';
});

out += `## 숏폼 제작 비용 (${BASE}/shortform-marketing#cost)\n\n**${COST.q}**\n${COST.answer}\n\n${table(COST.rows)}\n\n`;
out += '비용을 정하는 요소\n' + table(COST.factors) + '\n\n맡기기 전 체크리스트\n' + COST.checks.map((c) => `- ${c}`).join('\n') + '\n\n' + faq(COST.faq) + '\n\n';
out += `## 무이 스튜디오 영상 촬영 (${BASE}/local-business#studio)\n\n**${STUDIO.q}**\n${STUDIO.answer}\n\n촬영 종류와 시작가\n${table(STUDIO.kinds)}\n\n${faq(STUDIO.faq)}\n`;

fs.writeFileSync(path.join(ROOT, 'llms-full.txt'), out);
console.log(`llms-full.txt ${out.length}자`);
