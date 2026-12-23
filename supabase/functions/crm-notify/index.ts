import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

// 업체 DB 알림 → 카카오워크. 호출: 문의함(admin.html) 결제/재계약 등록 직후.
// type 'payment': 🐙 관리자 단체방(notify-alert와 같은 방)
// verify_jwt=true + is_admin() 확인: 문의함 관리자만 호출 가능. 내용은 DB에서 다시 읽는다(호출자가 문구를 못 바꿈).
// 링크: /admin#co-<업체ID> → 문의함에서 그 업체 상세가 바로 열린다
// 2026-12-23: companies.manager_owner·manager_owner_name 칸 삭제에 맞춰 관리 담당 조회·1:1 인수인계 알림 제거
const KW = 'https://api.kakaowork.com/v1';
const ADMIN_URL = 'https://www.muyi.co.kr/admin';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const res = (b: string, status = 200) => new Response(b, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return res('ok');
  const auth = req.headers.get('Authorization') ?? '';
  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: ok } = await user.rpc('is_admin');
  if (!ok) return res('forbidden', 403);

  const b = await req.json().catch(() => ({}));
  if (b.type !== 'payment' || typeof b.contract_id !== 'string') return res('bad request', 400);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: ct } = await sb.from('contracts').select('id,company_id,kind,amount_won,paid_at,period_text,renew_due,product,pay_method,tax_invoice,owner_name,memo').eq('id', b.contract_id).maybeSingle();
  if (!ct) return res('not found', 404);
  const [{ data: co }, { data: dl }] = await Promise.all([
    sb.from('companies').select('id,name,phone,address').eq('id', ct.company_id).maybeSingle(),
    sb.from('deliverables').select('item,planned').eq('contract_id', ct.id),
  ]);
  if (!co) return res('not found', 404);

  const items = (dl || []).map((d) => d.planned ? `${d.item} ${Number(d.planned).toLocaleString()}` : d.item).join(', ');
  const lines = [
    `💳 [${ct.kind === '재계약' ? '재계약' : '결제'}] ${co.name}`,
    `금액: ${ct.amount_won ? Number(ct.amount_won).toLocaleString() + '원' : '-'} · ${ct.period_text || '-'} · ${ct.pay_method || '-'}${ct.tax_invoice ? ' · 세금계산서 ' + ct.tax_invoice : ''}`,
    ct.product ? `상품: ${ct.product}` : null,
    items ? `진행 항목: ${items}` : null,
    `결제일: ${ct.paid_at || '-'} · 재계약 예정: ${ct.renew_due || '-'}`,
    `영업: ${ct.owner_name || '-'}`,
    ct.memo ? `특이사항: ${String(ct.memo).slice(0, 200)}` : null,
    `바로 열기: ${ADMIN_URL}#co-${co.id}`,
  ].filter(Boolean) as string[];
  const text = lines.join('\n');

  const hook = Deno.env.get('KAKAOWORK_WEBHOOK_URL');
  const key = Deno.env.get('KAKAOWORK_BOT_KEY');
  const out: string[] = [];
  if (hook) {
    const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
    out.push('room:' + (r.ok ? 'ok' : r.status));
  }
  if (key && !hook) {
    const kw = (path: string, init?: RequestInit) => fetch(KW + path, { ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } }).then((r) => r.json()).catch(() => ({}));
    const send = (cid: string, t: string) => kw('/messages.send', { method: 'POST', body: JSON.stringify({ conversation_id: cid, text: t }) });
    const { data: admins } = await sb.from('admins').select('user_id,email').not('email', 'is', null);
    const ids = new Map<string, number>();
    for (const a of admins || []) { const u = await kw(`/users.find_by_email?email=${encodeURIComponent(a.email)}`); if (u.success) ids.set(a.user_id, Number(u.user.id)); }
    if (ids.size) {
      const userIds = [...ids.values()];
      const members = [...userIds].sort((a, b) => a - b).join(',');
      const { data: room } = await sb.from('kw_rooms').select('conversation_id').eq('members', members).maybeSingle();
      let s = room?.conversation_id ? await send(room.conversation_id, text) : null;
      if (!s?.success) {
        const conv = await kw('/conversations.open', { method: 'POST', body: JSON.stringify(userIds.length === 1 ? { user_id: userIds[0] } : { user_ids: userIds }) });
        if (conv.success) { const cid = String(conv.conversation.id); await sb.from('kw_rooms').upsert({ members, conversation_id: cid }); s = await send(cid, text); }
      }
      out.push('room:' + (s?.success ? 'ok' : 'fail'));
    }
  }
  console.log('CRM_NOTIFY', co.name, out.join(' '));
  return res(out.join(' ') || 'not configured');
});
