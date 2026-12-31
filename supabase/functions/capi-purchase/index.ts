import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

// 관리 페이지에서 '계약' + 계약 금액이 채워지면 DB 트리거(contacts_capi_purchase)가 이 함수를 호출한다.
// 요청 본문은 contact id만 믿는다: 실제로 '계약' 상태이고 아직 안 보낸 건만 메타 CAPI Purchase로 보낸다.
const META_PIXEL_ID = '1587710412407596';
const META_GRAPH_VERSION = 'v23.0';

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// contact 함수와 같은 규칙: 010-1234-5678 -> 821012345678
function normalizeKrPhone(phone: string) {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('82')) return d;
  return d.startsWith('0') ? '82' + d.slice(1) : d;
}

Deno.serve(async (req: Request) => {
  const token = Deno.env.get('META_CAPI_TOKEN');
  if (!token) return new Response('not configured', { status: 503 });
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== 'string') return new Response('bad request', { status: 400 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: c } = await sb.from('contacts').select('id,status,phone,email,source,meta,contract_amount').eq('id', id).maybeSingle();
  if (!c || c.status !== '계약') return new Response('skip');
  const meta = c.meta || {};
  if (meta.consents?.meta === false) return new Response('no consent'); // 메타 제공(선택 동의)에 동의하지 않은 문의
  if (meta.capi_purchase_at) return new Response('already sent');

  const click = meta.click || {};
  const ph = normalizeKrPhone(c.phone || '');
  const user_data: Record<string, unknown> = {
    ...(ph ? { ph: [await sha256(ph)] } : {}),
    ...(c.email ? { em: [await sha256(String(c.email).trim().toLowerCase())] } : {}),
    ...(click.fbc ? { fbc: click.fbc } : {}),
    ...(click.fbp ? { fbp: click.fbp } : {}),
  };
  const testCode = Deno.env.get('META_TEST_EVENT_CODE');
  const payload = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor(Date.now() / 1000),
      event_id: `purchase-${c.id}`, // 같은 건이 다시 와도 메타가 중복 제거
      action_source: 'system_generated',
      user_data,
      custom_data: { currency: 'KRW', value: Number(c.contract_amount) || 0, content_name: c.source || 'contact' },
    }],
    ...(testCode ? { test_event_code: testCode } : {}),
  };

  const r = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('META_CAPI_PURCHASE_ERROR', r.status, JSON.stringify(body)); return new Response('meta error', { status: 502 }); }

  await sb.from('contacts').update({ meta: { ...meta, capi_purchase_at: new Date().toISOString() } }).eq('id', c.id);
  console.log('META_CAPI_PURCHASE_OK', c.id, JSON.stringify(body));
  return new Response('ok');
});
