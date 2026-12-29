// 브랜드 표기: 공개 페이지의 영문 표기는 소문자 muyi (예외: alternateName · 예전 표기 안내 · 실제 기사 제목 · 광고 데이터 세트 이름)
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const FILES = ['index.html', 'local-business.html', 'studio.html', 'public-sector.html', 'expo-event.html', 'brochure.html', 'llms.txt', 'site.webmanifest',
  ...fs.readdirSync(path.join(ROOT, 'insights')).filter((f) => f.endsWith('.html')).map((f) => 'insights/' + f)];
const OK = [/"alternateName"\s*:\s*\[[^\]]*\]/g, /muyi·MUYI/g, /muyi = MUYI/g, /MUYI corp\(무이/g, /피젯 토이 브랜드 MUYI/g, /'MUYI Website'/g];

module.exports = [{
  name: '브랜드 표기: 공개 페이지에 대문자 MUYI가 남아 있지 않고 JSON-LD가 깨지지 않음',
  run: async () => {
    for (const f of FILES) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const left = OK.reduce((s, r) => s.replace(r, ''), src).match(/.{0,20}(?<![A-Za-z_])MUYI(?![A-Za-z_]).{0,20}/g);
      assert.equal(left, null, f + ': ' + left);
      for (const m of src.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
    }
  },
}];
