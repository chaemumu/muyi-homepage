// 홈 화면 위젯용 일정 읽기 전용 API (캘린더 [캘린더] 탭 = content_items)
// 인증: ?t=토큰 또는 헤더 x-widget-token (widget_tokens 해시 대조). 로그인한 본인에게 보이는 일정만 돌려줌.
// 보이는 규칙은 assets/crm-cal-content.js 화면과 같음(읽기만, 화면 코드는 건드리지 않음):
//  내 캘린더(대표=채원, 직원=계정 이름 끝) 일정 + 공유받은 일정 + [모두에게] 일정, '나만 보기'는 만든 사람만. 지호1(체크리스트)은 제외
import { createClient } from "jsr:@supabase/supabase-js@2";

const CALS = ["채원", "동환", "기림", "지호"], BASE_CAL = "기림", ALL = "모두", NO_DAY = "2000-01-01";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "x-widget-token, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const kst = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const addDays = (s: string, n: number) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return json({ error: "GET only" }, 405);
  const url = new URL(req.url);
  const token = (req.headers.get("x-widget-token") || url.searchParams.get("t") || "").trim();
  if (!/^mw_[0-9a-f]{48}$/.test(token)) return json({ error: "토큰이 올바르지 않습니다" }, 401);
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: tk } = await sb.from("widget_tokens").select("id,user_id").eq("token_hash", hash).maybeSingle();
  if (!tk) return json({ error: "토큰이 취소됐거나 없습니다. CRM에서 다시 만들어 주세요" }, 401);
  const { data: ad } = await sb.from("admins").select("name,role").eq("user_id", tk.user_id).maybeSingle();
  if (!ad) return json({ error: "관리자 계정이 아닙니다" }, 403);
  sb.from("widget_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tk.id).then(() => {});

  const me = tk.user_id as string, isMaster = ad.role === "master";
  const myCal = isMaster ? "채원" : CALS.find((k) => String(ad.name || "").trim().endsWith(k)) || "";
  const today = kst(), to = addDays(today, 13);
  const [items, memos, st] = await Promise.all([
    sb.from("content_items").select("id,title,channel,starts_on,ends_on,owner").lte("starts_on", to).gte("ends_on", today).neq("starts_on", NO_DAY).order("starts_on").limit(1000),
    sb.from("content_items").select("id,title,owner,created_at").eq("starts_on", NO_DAY).order("created_at").limit(1000), // 메모 = 날짜 없는 일정(대기 중 할 일)
    sb.from("crm_settings").select("key,value").in("key", ["content_cal", "content_share", "content_private", "content_time", "content_done", "content_color"]),
  ]);
  if (items.error || memos.error || st.error) return json({ error: "일정을 읽지 못했습니다" }, 500);
  const S: Record<string, Record<string, any>> = {};
  for (const r of st.data || []) S[r.key] = r.value && typeof r.value === "object" && !Array.isArray(r.value) ? r.value : {};
  const calOf = S.content_cal || {}, shr = S.content_share || {}, priv = S.content_private || {}, times = S.content_time || {}, done = S.content_done || {}, colors = S.content_color || {};
  const rawCal = (id: string) => { const v = calOf[id] || BASE_CAL; return v === "지호" ? "지호2" : v; };
  const calName = (id: string) => (calOf[id] === ALL ? "채원" : rawCal(id).startsWith("지호") ? "지호" : rawCal(id));
  const sharedTo = (id: string): string[] => (calOf[id] === ALL || !Array.isArray(shr[id]) ? [] : CALS.filter((k) => shr[id].includes(k) && k !== calName(id)));
  const out = [];
  if (myCal) for (const x of items.data || []) {
    if (priv[x.id] && priv[x.id] !== me) continue;
    const all = calOf[x.id] === ALL, shared = sharedTo(x.id).includes(myCal);
    if (!(all || shared || calName(x.id) === myCal)) continue;
    if (myCal === "지호" && !all && !shared && rawCal(x.id) === "지호1") continue; // 지호 체크리스트 달력은 위젯 대상 아님
    const tm = times[x.id] && times[x.id].s ? times[x.id] : null;
    out.push({ title: x.title, start: x.starts_on, end: x.ends_on, time: tm ? tm.s + (tm.e ? "~" + tm.e : "") : "", done: !!done[x.id], color: (shared ? colors[`${x.id}@${myCal}`] : colors[x.id]) || "#71717A", shared, mine: !!priv[x.id] });
  }
  // 대기 중 할 일 = 내 메모 중 아직 완료 안 한 것 (화면 규칙: 만든 사람 본인 것, 주인 없으면 내 캘린더 것)
  const todos = (memos.data || []).filter((x) => !done[x.id] && (x.owner === me || (!x.owner && calName(x.id) === myCal)) && (!priv[x.id] || priv[x.id] === me)).map((x) => x.title);
  out.sort((a, b) => a.start.localeCompare(b.start) || a.time.localeCompare(b.time));
  return json({ name: ad.name, cal: myCal, today, todos: { n: todos.length, first: todos.slice(0, 3) }, items: out });
});
