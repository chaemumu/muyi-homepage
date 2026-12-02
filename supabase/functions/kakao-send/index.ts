import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// 카카오 발송 (알리고 카카오 API: 친구톡 · 알림톡). 관리자만.
// Secret: ALIGO_API_KEY · ALIGO_USER_ID · ALIGO_SENDER(문자와 같은 발신번호) · KAKAO_SENDER_KEY(알리고 카카오 발신 프로필 키)
//  action 'status' → { configured, enabled, night }  (화면이 켜짐 상태 표시용)
//  action 'send'   { mode:'friend'|'alimtalk', targets:[{company_id, phone, name}], text, tpl_code?, test_phone? }
//   - 실발송은 crm_settings 'kakao_config'.enabled = true 일 때만 (기본 꺼짐). 테스트(test_phone)는 꺼져 있어도 내 번호 1건 가능
//   - friend(친구톡): 광고성 → 앞에 (광고), 끝에 무료수신거부 문구 강제 · 21~08시(KST) 차단. 채널 친구가 아니면 카카오가 발송 안 함
//   - alimtalk(알림톡): 승인된 템플릿(tpl_code)만. 내용은 템플릿과 같아야 함(#{업체명}만 치환). 광고 문구 금지
//   - 수신거부(sms_optout)·중복·휴대폰 아님(0507 안심번호·유선 포함) 제외, 모든 결과는 sms_logs(msg_type FT/AT)에 기록
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const okPhone = (d: string) => /^01[016789]\d{7,8}$/.test(d);
const kstHour = () => Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul", hour: "2-digit", hour12: false })) % 24;
const API = "https://kakaoapi.aligo.in/akv10";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: ok } = await sb.rpc("is_admin");
    if (!ok) return json({ error: "관리자만 사용할 수 있습니다" }, 403);
    const { data: { user } } = await sb.auth.getUser(auth.replace("Bearer ", ""));
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const key = Deno.env.get("ALIGO_API_KEY"), uid = Deno.env.get("ALIGO_USER_ID"), sender = digits(Deno.env.get("ALIGO_SENDER")), sk = Deno.env.get("KAKAO_SENDER_KEY");
    const configured = !!(key && uid && sender && sk);
    const { data: kcfg } = await admin.from("crm_settings").select("value").eq("key", "kakao_config").maybeSingle();
    const enabled = (kcfg?.value as any)?.enabled === true;
    const body = await req.json();

    if (body.action === "status") return json({ configured, enabled, night: kstHour() >= 21 || kstHour() < 8 });
    if (body.action !== "send") return json({ error: "unknown action" }, 400);
    if (!configured) return json({ error: "카카오 연동 정보(KAKAO_SENDER_KEY 등)가 아직 등록되지 않았습니다" }, 503);

    const test = !!body.test_phone;
    if (!test && !enabled) return json({ error: "카카오 실발송이 꺼져 있습니다 (DB 정리 후 설정에서 켜기). 테스트 발송은 가능합니다" }, 403);

    const mode = body.mode === "alimtalk" ? "alimtalk" : "friend";
    const text = String(body.text || "").trim();
    if (!text) return json({ error: "내용이 비어 있습니다" }, 400);
    const tpl = String(body.tpl_code || "").trim();
    let optoutText = "";
    if (mode === "friend") {
      const { data: cfgRow } = await admin.from("crm_settings").select("value").eq("key", "sms_config").maybeSingle();
      optoutText = String((cfgRow?.value as any)?.optout || "").trim();
      if (!optoutText || /000-0000/.test(optoutText)) return json({ error: "친구톡은 광고라 무료수신거부 번호가 필요합니다. 문자 창에서 080 수신거부 번호를 먼저 저장해주세요" }, 400);
      const h = kstHour(); if (h >= 21 || h < 8) return json({ error: "광고 메시지는 밤 9시~아침 8시에 보낼 수 없습니다 (정보통신망법)" }, 400);
    } else {
      if (!tpl) return json({ error: "알림톡은 승인된 템플릿 코드가 필요합니다" }, 400);
      if (/^\(광고\)|광고성|080-/.test(text)) return json({ error: "알림톡에는 광고 문구를 넣을 수 없습니다 (광고는 친구톡으로)" }, 400);
    }
    const compose = (name: string) => { const t = text.replaceAll("#{업체명}", name || "사장님"); return mode === "friend" ? `(광고) ${t}\n\n${optoutText}` : t; };
    if (mode === "friend" && compose("가").length > 1000) return json({ error: "친구톡은 1,000자 이하여야 합니다" }, 400);

    const targets: { company_id: string | null; phone: string; name: string }[] = test
      ? [{ company_id: null, phone: digits(body.test_phone), name: String(body.targets?.[0]?.name || "테스트업체") }]
      : (body.targets || []).slice(0, 500).map((t: any) => ({ company_id: t.company_id || null, phone: digits(t.phone), name: String(t.name || "").slice(0, 40) }));
    const batch = crypto.randomUUID(), type = mode === "friend" ? "FT" : "AT";
    const logs: any[] = [], seen = new Set<string>(), send: typeof targets = [];
    const { data: oo } = await admin.from("sms_optout").select("phone");
    const opt = new Set((oo || []).map((x: any) => x.phone));
    for (const t of targets) {
      const why = !okPhone(t.phone) ? "휴대폰 번호 아님" : seen.has(t.phone) ? "중복 번호" : opt.has(t.phone) ? "수신거부" : "";
      if (why) { logs.push({ batch_id: batch, company_id: t.company_id, phone: t.phone || "-", body: compose(t.name), ad: mode === "friend", msg_type: type, status: "제외", detail: why, sent_by: user?.id }); continue; }
      seen.add(t.phone); send.push(t);
    }

    let sent = 0, failed = 0; const errors: string[] = [];
    if (send.length) {
      // 토큰 발급 (30분)
      const tf = new FormData(); tf.set("apikey", key!); tf.set("userid", uid!);
      const tr: any = await (await fetch(`${API}/token/create/30/i/`, { method: "POST", body: tf })).json().catch(() => ({}));
      if (!tr.token) return json({ error: `알리고 카카오 토큰 실패: ${tr.message || "알 수 없음"}` }, 502);
      for (let i = 0; i < send.length; i += 100) {
        const part = send.slice(i, i + 100), msgs = part.map((t) => compose(t.name));
        const fd = new FormData();
        fd.set("apikey", key!); fd.set("userid", uid!); fd.set("token", tr.token); fd.set("senderkey", sk!); fd.set("sender", sender);
        if (mode === "alimtalk") fd.set("tpl_code", tpl); else fd.set("advertising", "Y");
        if (body.testmode) fd.set("testMode", "Y");
        part.forEach((t, k) => { fd.set(`receiver_${k + 1}`, t.phone); fd.set(`recvname_${k + 1}`, t.name || "고객"); fd.set(`subject_${k + 1}`, mode === "friend" ? "(광고) 무이(MUYI)" : "무이(MUYI) 안내"); fd.set(`message_${k + 1}`, msgs[k]); });
        let r: any = {};
        try { r = await (await fetch(`${API}/${mode === "friend" ? "friend" : "alimtalk"}/send/`, { method: "POST", body: fd })).json(); } catch (e) { r = { code: -999, message: String(e) }; }
        const good = Number(r.code) === 0;
        if (good) { sent += Number(r.info?.scnt ?? part.length); failed += Number(r.info?.fcnt ?? 0); } else { failed += part.length; errors.push(String(r.message || "발송 실패")); }
        part.forEach((t, k) => logs.push({ batch_id: batch, company_id: t.company_id, phone: t.phone, body: msgs[k], ad: mode === "friend", msg_type: type, status: !good ? "실패" : test || body.testmode ? "테스트" : "발송", detail: good ? `mid ${r.info?.mid || ""}` : String(r.message || ""), sent_by: user?.id }));
      }
    }
    for (let i = 0; i < logs.length; i += 500) await admin.from("sms_logs").insert(logs.slice(i, i + 500));
    console.log("KAKAO_SEND", mode, batch, "sent", sent, "failed", failed, "skipped", logs.filter((l) => l.status === "제외").length);
    return json({ batch, sent, failed, skipped: logs.filter((l) => l.status === "제외").length, errors });
  } catch (e) {
    console.error("KAKAO_SEND_ERROR", e);
    return json({ error: "서버 오류" }, 500);
  }
});
