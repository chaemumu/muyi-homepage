#!/usr/bin/env node
/* 공용 스크립트 압축: scripts/src/*.js(읽기용 원본, 사이트에 안 올라감) → assets/*.js(압축본, 사이트에서 씀)
   Semrush '경량화되지 않은 JS' 경고 대응(2026-12-21). 원본을 고친 뒤 실행:
     node scripts/minify-assets.js
   → 부르는 곳의 ?v= 올리기 + node scripts/asset-versions.js --write
   esbuild는 npx로 그때만 받음(사이트·저장소 의존성 아님). */
const { execFileSync } = require('child_process');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = ['muyi-track.js', 'muyi-monitor.js'];
for (const f of FILES) {
  execFileSync('npx', ['-y', 'esbuild@0.28.2', path.join(ROOT, 'scripts/src', f), '--minify', '--target=es2015',
    '--legal-comments=none', '--banner:js=/* 원본: scripts/src/' + f + ' (node scripts/minify-assets.js) */', '--outfile=' + path.join(ROOT, 'assets', f)], { stdio: 'inherit' });
}
