import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

// 계정 관리 (마스터 전용): 관리자 목록 · 계정 생성(초대) · 비밀번호 재설정 메일 · 임시 비밀번호 지정
// 권한은 여기서 다시 확인한다 (화면에서 숨기는 것만으로는 부족)
// 재설정 메일은 pw-reset-mail(Resend, noreply@muyi.co.kr)로 보냄 — 로그인 이메일 + admins.email(실제 연락 메일) 둘 다
// 초대(invite, 2026-12-07~): 아이디는 @muyi.co.kr 만. generateLink(invite)로 계정+링크를 만들고 Resend로 직접 발송
//   (Supabase 기본 메일은 시간당 제한·스팸 문제로 안 씀). 받은 사람은 링크에서 비밀번호 두 번 입력 → admin.html 설정 화면
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND = Deno.env.get('RESEND_API_KEY');
const REDIRECT = 'https://www.muyi.co.kr/admin';
const DOMAIN = '@muyi.co.kr';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const isMail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

function inviteHtml(name: string, link: string, login: string, inviter: string) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3f4f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1E10C7;padding:22px 28px"><img src="https://www.muyi.co.kr/assets/email-logo-white.png" alt="MUYI" width="92" height="22" style="display:block;border:0"></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 10px;font:800 20px/1.4 -apple-system,'Noto Sans KR',sans-serif;color:#151726">MUYI CRM 초대</h1>
<p style="margin:0 0 22px;font:500 14px/1.7 -apple-system,'Noto Sans KR',sans-serif;color:#555">${esc(name)}님, ${esc(inviter)}님이 MUYI CRM에 초대했습니다.<br>로그인 아이디: <b>${esc(login)}</b><br>아래 버튼을 눌러 비밀번호를 두 번 입력하면 가입이 끝납니다. 이후 새 비밀번호로 로그인하세요.</p>
<a href="${link}" style="display:block;text-align:center;background:#1E10C7;color:#fff;text-decoration:none;font:700 15px/1 -apple-system,'Noto Sans KR',sans-serif;padding:15px;border-radius:10px">비밀번호 설정하고 가입하기</a>
<p style="margin:20px 0 0;font:500 12px/1.7 -apple-system,'Noto Sans KR',sans-serif;color:#999">링크는 한 번만 쓸 수 있고 일정 시간이 지나면 만료됩니다. 만료되면 관리자에게 [재설정 메일]을 요청하세요.<br>초대받은 적이 없다면 이 메일은 무시하셔도 됩니다.</p>
</td></tr>
<tr><td style="padding:16px 28px;background:#f8f9fc;border-top:1px solid #eef0f4;font:500 11px/1.7 -apple-system,'Noto Sans KR',sans-serif;color:#a5a9b8">주식회사 무이코퍼레이션 · www.muyi.co.kr</td></tr>
</table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const admin = createClient(URL_, SRK, { auth: { persistSession: false } });
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return json({ error: '로그인이 필요합니다' }, 401);
  const { data: me } = await admin.from('admins').select('role,name').eq('user_id', u.user.id).maybeSingle();
  if (me?.role !== 'master') return json({ error: '마스터만 사용할 수 있습니다' }, 403);

  let body: { action?: string; user_id?: string; password?: string; local?: string; name?: string; role?: string; contact_email?: string } = {};
  try { body = await req.json(); } catch { return json({ error: '잘못된 요청' }, 400); }
  const { action, user_id } = body;

  if (action === 'list') {
    const { data: rows, error } = await admin.from('admins').select('user_id,name,email,role,created_at').order('created_at');
    if (error) return json({ error: error.message }, 500);
    const out = await Promise.all((rows || []).map(async (r) => {
      const { data } = await admin.auth.admin.getUserById(r.user_id);
      const au = data?.user;
      return { ...r, email: au?.email || r.email, contact_email: r.email || null, last_sign_in_at: au?.last_sign_in_at || null, confirmed: !!(au?.email_confirmed_at || au?.confirmed_at), me: r.user_id === u.user!.id };
    }));
    return json({ users: out });
  }

  if (action === 'invite') {
    // 아이디는 앞부분만 받고 도메인은 서버에서 고정
    const local = String(body.local || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(local)) return json({ error: '아이디는 영문 소문자·숫자·. _ - 만, 2~31자로 입력하세요 (@muyi.co.kr은 자동)' }, 400);
    const name = String(body.name || '').trim();
    if (!name || name.length > 30) return json({ error: '이름을 입력하세요 (30자 이내)' }, 400);
    const role = body.role === 'master' ? 'master' : 'admin';
    const contact = String(body.contact_email || '').trim().toLowerCase();
    if (contact && !isMail(contact)) return json({ error: '연락 메일 형식이 아닙니다' }, 400);
    if (!RESEND) return json({ error: '메일 설정(RESEND_API_KEY)이 없습니다' }, 503);
    const login = local + DOMAIN;

    // 이미 있는 계정이면 새로 만들지 않음 (재발송은 [재설정 메일])
    const { data: gl, error: ge } = await admin.auth.admin.generateLink({ type: 'invite', email: login, options: { redirectTo: REDIRECT } });
    const link = gl?.properties?.action_link;
    const newId = gl?.user?.id;
    if (ge || !link || !newId) {
      const dup = /already|registered|exists/i.test(ge?.message || '');
      console.error('ADMIN_USERS invite link error', ge?.message);
      return json({ error: dup ? `${login} 은(는) 이미 가입된 아이디입니다. 비밀번호를 잊었다면 [재설정 메일]을 보내세요` : '초대 링크 생성 실패: ' + (ge?.message || '') }, dup ? 409 : 500);
    }
    const rollback = async () => { await admin.from('admins').delete().eq('user_id', newId); await admin.auth.admin.deleteUser(newId); };
    const { error: ie } = await admin.from('admins').insert({ user_id: newId, name, email: contact || null, role });
    if (ie) { await admin.auth.admin.deleteUser(newId); return json({ error: '관리자 등록 실패: ' + ie.message }, 500); }

    const to = [...new Set([contact, login].filter(isMail))];
    const sent: string[] = []; const fail: string[] = [];
    for (const addr of to) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: 'MUYI CRM <noreply@muyi.co.kr>', to: [addr], subject: '[MUYI CRM] 초대 — 비밀번호를 설정해 주세요', html: inviteHtml(name, link, login, me.name || '마스터'),
          text: `${name}님, MUYI CRM에 초대되었습니다.\n로그인 아이디: ${login}\n비밀번호 설정(1회용): ${link}\n\n초대받은 적이 없다면 무시하세요.` }),
      });
      const rb = await r.json().catch(() => ({}));
      if (r.ok) { sent.push(addr); console.log('ADMIN_USERS invite sent', me.name, '->', name, addr, rb?.id || ''); }
      else { fail.push(addr); console.error('ADMIN_USERS invite resend error', addr, r.status, JSON.stringify(rb)); }
    }
    if (!sent.length) { await rollback(); return json({ error: '초대 메일 발송 실패 — 계정은 만들지 않았습니다. 잠시 뒤 다시 시도하세요' }, 502); }
    console.log('ADMIN_USERS invite', me.name, '->', login, role);
    return json({ ok: true, email: login, role, to: sent, failed: fail });
  }

  // 대상은 관리자 목록에 있는 계정만 (다른 auth 계정 건드리지 않음)
  if (!user_id || !/^[0-9a-f-]{36}$/.test(user_id)) return json({ error: '대상 계정이 없습니다' }, 400);
  const { data: target } = await admin.from('admins').select('user_id,name').eq('user_id', user_id).maybeSingle();
  if (!target) return json({ error: '관리자 목록에 없는 계정입니다' }, 404);
  const { data: tu } = await admin.auth.admin.getUserById(user_id);
  const email = tu?.user?.email;
  if (!email) return json({ error: '계정 이메일을 찾을 수 없습니다' }, 404);

  if (action === 'send_reset') {
    const r = await fetch(`${URL_}/functions/v1/pw-reset-mail`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-internal': SRK }, body: JSON.stringify({ email }) });
    const rb = await r.json().catch(() => ({}));
    console.log('ADMIN_USERS reset_mail', me.name, '->', target.name, r.ok ? 'OK ' + (rb.to || []).join(',') : 'ERR ' + (rb.error || r.status));
    if (!r.ok) return json({ error: rb.error || '메일 발송 실패' }, r.status);
    return json({ ok: true, email, to: rb.to || [email], failed: rb.failed || [] });
  }

  if (action === 'set_password') {
    const pw = String(body.password || '');
    if (pw.length < 8) return json({ error: '비밀번호는 8자 이상이어야 합니다' }, 400);
    const { error } = await admin.auth.admin.updateUserById(user_id, { password: pw });
    console.log('ADMIN_USERS set_password', me.name, '->', target.name, error ? 'ERR ' + error.message : 'OK');
    if (error) return json({ error: '변경 실패: ' + error.message }, 500);
    return json({ ok: true, email });
  }

  return json({ error: '알 수 없는 요청' }, 400);
});
