import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

// 매일 아침 카카오워크로 담당자별 오늘 할 일을 보낸다. pg_cron(daily-digest)이 평일 09:00 KST에 호출한다.
// 문의: 내 담당 중 다음 연락일이 오늘이거나 지난 건 + 내 담당 신규 + 모두에게 공통으로 미배정 신규
// 계약 업체(영업 또는 관리 담당 기준): 재계약 임박(30일) · 실행 소진(남은 20% 이하) · 실행 수량 입력 필요(14일) · 결제 체크리스트 미완료 · 확인 필요
// (2026-12-15) 체험단 알림(체험단 일정 · 발표일 정하기 · 포스팅 마감 지남)은 뺌 — CRM '오늘 할 일' 화면을 없앤 것과 맞춤. 체험단 일정은 CRM 캘린더에서 봄
const KW = 'https://api.kakaowork.com/v1';
const ADMIN_URL = 'https://www.muyi.co.kr/admin';
const kstDay = (d: string | number | Date) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

Deno.serve(async (req) => {
  const onlyRenew = new URL(req.url).searchParams.get('only') === 'renew'; // 재계약 임박만 (13:00·17:00 재알림)
  const key = Deno.env.get('KAKAOWORK_BOT_KEY');
  if (!key) return new Response('not configured');
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const today = kstDay(Date.now());
  const addD = (n: number) => kstDay(Date.now() + n * 864e5);
  const COLS = 'id,name,sales_owner,manager_owner,sales_owner_name,manager_owner_name,next_renew_due,recruit_days';
  const [{ data: rows }, { data: admins }, { data: renew }, { data: running }, { data: cts }, { data: rev }] = await Promise.all([
    sb.from('contacts').select('id,created_at,name,phone,status,assignee,next_contact_at').not('status', 'in', '("계약","종료")').order('created_at').limit(2000),
    sb.from('admins').select('user_id,name,email').not('email', 'is', null),
    sb.from('companies').select(COLS).eq('stage', '결제').eq('run_status', '진행 중').gte('next_renew_due', addD(-30)).lte('next_renew_due', addD(30)).order('next_renew_due').limit(300),
    sb.from('companies').select(COLS).eq('stage', '결제').eq('run_status', '진행 중').limit(2000),
    sb.from('contracts').select('id,company_id,kind,paid_at,handover_at,tax_invoice').gte('paid_at', addD(-90)).limit(500),
    sb.from('companies').select('id,name,sales_owner,manager_owner,sales_owner_name,manager_owner_name,review_reason').eq('needs_review', true).eq('archived', false).limit(3000),
  ]);
  // 재계약 연락 기록(renew_calls): 확정(60일 안) · 보류(다시 연락할 날 전)는 알림에서 뺌
  const quiet = new Set<string>();
  const { data: rcs } = await sb.from('renew_calls').select('company_id,result,next_on,created_at').gte('created_at', new Date(Date.now() - 60 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(2000);
  const seenRc = new Set<string>();
  for (const r of rcs || []) { if (seenRc.has(r.company_id)) continue; seenRc.add(r.company_id); if (r.result === '확정' || (r.result === '보류' && r.next_on && r.next_on > today)) quiet.add(r.company_id); }
  const runById = new Map((running || []).map((c: any) => [c.id, c]));

  // 실행 소진 · 수량 입력 필요 (최근 계약의 실행 항목 기준)
  const ids = (running || []).map((c: any) => c.id);
  const byId = runById;
  const latest: Record<string, any> = {}; const dls: any[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    const [a, b] = await Promise.all([
      sb.from('contracts').select('id,company_id,paid_at').in('company_id', part),
      sb.from('deliverables').select('company_id,contract_id,item,planned,done,updated_at').in('company_id', part).gt('planned', 0),
    ]);
    (a.data || []).forEach((c: any) => { const l = latest[c.company_id]; if (!l || String(c.paid_at || '') > String(l.paid_at || '')) latest[c.company_id] = c; });
    dls.push(...(b.data || []));
  }
  const exec: any[] = [], touch: Record<string, string> = {};
  dls.filter((d) => !latest[d.company_id] || !d.contract_id || d.contract_id === latest[d.company_id].id).forEach((d) => {
    const left = (Number(d.planned) || 0) - (Number(d.done) || 0);
    if (left <= Number(d.planned) * 0.2) exec.push({ co: byId.get(d.company_id), d, left });
    if (!touch[d.company_id] || d.updated_at > touch[d.company_id]) touch[d.company_id] = d.updated_at;
  });
  const cut = new Date(Date.now() - 14 * 864e5).toISOString();
  const stale = Object.entries(touch).filter(([, t]) => t < cut).map(([id, t]) => ({ co: byId.get(id), t }));

  const openCts = (cts || []).filter((c: any) => !c.handover_at || c.tax_invoice === '발행 필요');
  const known = new Map<string, any>([...(renew || []), ...(running || [])].map((c: any) => [c.id, c]));
  const ask = [...new Set(openCts.map((x: any) => x.company_id))].filter((id) => !known.has(id));
  if (ask.length) { const { data } = await sb.from('companies').select(COLS).in('id', ask); (data || []).forEach((c: any) => known.set(c.id, c)); }
  const co = (id: string) => known.get(id);

  const line = (r: any, extra = '') => `· ${r.name || '(이름 없음)'} ${r.phone || ''}${extra}`;
  const unassigned = (rows || []).filter((r: any) => r.status === '신규' && !r.assignee);
  const kw = (path: string, init?: RequestInit) => fetch(KW + path, {
    ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  }).then((r) => r.json()).catch(() => ({}));
  const dd = (d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);

  const result: string[] = [];
  for (const a of admins || []) {
    const mine = (c: any) => c && (c.sales_owner === a.user_id || c.manager_owner === a.user_id || (a.name && (c.sales_owner_name === a.name || c.manager_owner_name === a.name)));
    const due = (rows || []).filter((r: any) => r.assignee === a.user_id && r.next_contact_at && kstDay(r.next_contact_at) <= today);
    const mineNew = (rows || []).filter((r: any) => r.assignee === a.user_id && r.status === '신규');
    const ren = (renew || []).filter(mine).filter((c: any) => !quiet.has(c.id)); // 확정·보류 중인 곳은 뺌
    const ex = exec.filter((x) => mine(x.co));
    const st = stale.filter((x) => mine(x.co));
    const chk = openCts.filter((c: any) => mine(co(c.company_id)));
    const rv = (rev || []).filter(mine);
    const daysLate = (r: any) => Math.round((Date.parse(today) - Date.parse(kstDay(r.next_contact_at))) / 864e5);
    const sections = [
      due.length && [`오늘 연락할 문의 ${due.length}건`, ...due.slice(0, 10).map((r: any) => line(r, daysLate(r) > 0 ? ` (${daysLate(r)}일 지남)` : ''))],
      mineNew.length && [`내 담당 신규 ${mineNew.length}건 (아직 통화 전)`, ...mineNew.slice(0, 10).map((r: any) => line(r))],
      unassigned.length && [`미배정 신규 ${unassigned.length}건`, ...unassigned.slice(0, 10).map((r: any) => line(r))],
      ren.length && [`재계약 임박 ${ren.length}곳`, ...ren.slice(0, 10).map((c: any) => { const d = dd(c.next_renew_due); return `· ${c.name} (${d < 0 ? -d + '일 지남' : d === 0 ? '오늘' : 'D-' + d})`; })],
      ex.length && [`실행 소진 ${ex.length}건 (재계약 제안)`, ...ex.slice(0, 10).map((x) => `· ${x.co.name} ${x.d.item} ${x.left <= 0 ? '소진' : `남은 ${x.left}/${x.d.planned}`}`)],
      st.length && [`실행 수량 입력 필요 ${st.length}곳 (14일 넘게 안 고침)`, ...st.slice(0, 10).map((x) => `· ${x.co.name}`)],
      rv.length && [`확인 필요 ${rv.length}곳 (상태·구분 정리 후 [확인 완료])`, ...rv.slice(0, 5).map((c: any) => `· ${c.name} — ${c.review_reason || '확인 필요'}`), ...(rv.length > 5 ? [`· 외 ${rv.length - 5}곳은 CRM 오늘 할 일에서`] : [])],
      chk.length && [`결제 체크리스트 미완료 ${chk.length}건`, ...chk.slice(0, 10).map((c: any) => `· ${co(c.company_id).name} — ${[!c.handover_at && '인수인계 확인 전', c.tax_invoice === '발행 필요' && '세금계산서 발행'].filter(Boolean).join(', ')}`)],
    ].filter(Boolean) as string[][];
    if (onlyRenew) { const r0 = sections.filter((x) => x[0].startsWith('재계약 임박')); sections.length = 0; sections.push(...r0); }
    if (!sections.length) { result.push(`${a.name}: ${onlyRenew ? '재계약 알림 없음' : '할 일 없음'}`); continue; }
    const head = `[${onlyRenew ? '재계약 임박' : '오늘 할 일'}] ${today.slice(5).replace('-', '/')} · ${a.name || ''}`;
    const text = [head, ...sections.map((s) => s.join('\n')), ADMIN_URL + (onlyRenew ? '#renew' : '#today')].join('\n\n');

    const u = await kw(`/users.find_by_email?email=${encodeURIComponent(a.email)}`);
    if (!u.success) { result.push(`${a.name}: 카카오워크 사용자 없음`); console.error('KW_FIND_USER_ERROR', a.email, JSON.stringify(u)); continue; }
    const conv = await kw('/conversations.open', { method: 'POST', body: JSON.stringify({ user_id: u.user.id }) });
    if (!conv.success) { result.push(`${a.name}: 방 열기 실패`); console.error('KW_OPEN_ERROR', JSON.stringify(conv)); continue; }
    const blocks = [
      { type: 'header', text: onlyRenew ? '재계약 임박' : '오늘 할 일', style: 'blue' },
      ...sections.map((s) => ({ type: 'text', text: `*${s[0]}*\n${s.slice(1).join('\n')}`, markdown: true })),
      { type: 'button', text: 'CRM 열기', style: 'primary', action_type: 'open_system_browser', value: ADMIN_URL + (onlyRenew ? '#renew' : '#today') },
    ];
    let sent = await kw('/messages.send', { method: 'POST', body: JSON.stringify({ conversation_id: conv.conversation.id, text, blocks }) });
    if (!sent.success) sent = await kw('/messages.send', { method: 'POST', body: JSON.stringify({ conversation_id: conv.conversation.id, text }) });
    result.push(`${a.name}: ${sent.success ? '보냄' : '실패'}`);
    if (!sent.success) console.error('KW_SEND_ERROR', JSON.stringify(sent));
  }
  console.log('DIGEST', result.join(' | '));
  return new Response(result.join('\n'));
});
