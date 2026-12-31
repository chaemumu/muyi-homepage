// MUYI CRM 앱 설치용 서비스 워커 (2026-12-31~)
// 설치 조건만 채우는 최소 버전: 아무것도 저장(캐시)하지 않고 항상 네트워크에서 가져옴 → 예전 일정이 보이는 일 없음.
// 인터넷이 끊기면 빈 화면 대신 안내만 보여 줌.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.mode !== 'navigate') return; // 화면 이동만 감시, 나머지(API·이미지·스크립트)는 브라우저가 그대로 처리
  e.respondWith(fetch(r).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MUYI CRM</title>' +
    '<body style="font:16px/1.6 -apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;color:#222"><div><p style="font-size:20px;font-weight:800">인터넷에 연결되어 있지 않습니다</p><p>연결을 확인한 뒤 다시 열어 주세요.</p><p><button onclick="location.reload()" style="height:44px;padding:0 20px;font:inherit;font-weight:700;border:0;border-radius:10px;background:#4A50D6;color:#fff">다시 시도</button></p></div></body>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
