import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@0.68";
import "./rounds.js"; // 회차 번호 규칙 = assets/crm-rounds.js 복사본 (scripts/sync-rounds.js) → globalThis.CRM_ROUNDS
import "./merge.js"; // 명단 합치기 → globalThis.RN_MERGE (2026-11-30~)
const R = (globalThis as any).CRM_ROUNDS;

// 리뷰노트 북마크 → 선정 명단을 CRM에 바로 저장 (rounds + roster).
// 인증: 북마크에 든 개인 키(rn_keys.key_hash = sha256) — verify_jwt=false, 함수가 직접 확인. 리뷰노트 계정은 받지 않는다.
// 요청: { key, campaigns: [{ id, title, rows, company_id? }] } (최대 30개)
// 캠페인 제목으로 업체(체험단 진행 중·모집일 있는 곳) 매칭 → 가장 최근 모집 회차 → 발표일 비어 있으면 오늘 → 닉네임(네이버)·AI 특이사항 → 저장.
// v4(2026-11-24): 캠페인 날짜(dates)로 회차 고르기(모집 시작일과 가장 가까운 모집일 ±12일) + 발표·마감 날짜를 달력에 반영. 회차 번호 = 모집 달력과 같은 번호
// v5(2026-11-24): 모집일 없는 업체·계약 끝난 업체도 매칭(진행 중 체험단 우선), 모집일 규칙에 맞는 회차가 없으면 캠페인 모집 시작일을 회차로(직접 추가 회차), 발표일 없으면 신청 마감일. 날짜로 만든 회차는 회차 번호를 추측하지 않음(비워 두고 CRM 상세에서 직접 입력, 결과 창에 '회차 직접 입력')
// v6(2026-11-25): 회차 확인 — preview:true면 저장하지 않고 업체 + '명단 없는 다음 회차'(마지막 계약 기준, 명단 있는 마지막 회차 + 1)를 돌려줌(status confirm) → 북마크 창에서 회차 입력·확인 → round_no와 함께 다시 보내면 그 회차로 저장(그 번호의 모집일 회차·모집 label 회차가 있으면 거기, 없으면 날짜로 고른 회차에 번호 지정)
// v7(2026-11-25): 업체 바꾸기 — search(업체명 일부)를 보내면 이름에 그 글자가 든 계약 업체에서 찾음(진행 중 우선, 하나면 회차 확인·여러 개면 고르기)
// v8(2026-11-26): ① 이미 저장한 캠페인도 preview면 항상 회차 확인(confirm, 지금 저장된 회차를 기본값). 다른 회차(또는 추가 명단)를 고르면 예전 저장분에서 옮김
//   ② extra:true = 추가 명단 — 회차를 새로 만들지 않고 명단 있는 마지막 회차(last)에 붙임: rounds 행 state '추가'(cycle_on 없음 · recruit_on = 그 회차 모집일 · round_no = last · deadline = 북마크 일정 마감일)
//      달력은 그 마감일에 '추가' 마감 칩으로 표시(crm-calendar campEvents)
// v9(2026-11-27): 북마크 버전(bm) — 새 북마크는 bm:9를 보냄. bm 없는 예전 북마크(회차 입력칸, '추가 명단 생성' 없음)면 결과 msg 앞에 '다시 설치' 안내
// v10(2026-11-27): sup:true(extra와 함께) = 보충 명단 — 추가 명단과 같은 저장(state '추가', 회차 안 늘림)인데 이름 'N회차 보충', 마감일이 없으면 그 회차 마감일. 취소 상태 글자 넓힘(취소·포기·cancel·drop·withdraw·give up). bm<10이면 다시 설치 안내
// v18(2026-12-01): 북마크 확인 창 = [새 회차][추가 명단][보충 명단] 버튼 3개(회차 드롭다운은 새 회차일 때만). 새 북마크는 bm:11을 보냄. bm<11이면 다시 설치 안내
// v11(2026-11-27): 회차 자동 +1 — 확인 창 기본값 = max(명단 있는 마지막 회차 + 1, 모집 달력 최근 회차(완료·명단 있으면 +1)), 상한 없음.
//   새 명단 저장 = 그 모집 회차 label = 회차 · phase '모'(모집 중). 고른 모집 회차가 이미 다른 번호면 덮지 않고 다음 회차로. 회차 번호 규칙은 달력 fillRounds와 같게(지난 모집 label 기준점 · 직접 추가 회차 포함)
// v16(2026-12-01): 같은 번호 텍스트 회차는 같은 블로거가 겹치거나 마감일이 가까울 때만 합침
// v12(2026-11-30): 명단 저장 = 합치기(merge.js, 지우지 않음) · 같은 회차에 다른 캠페인 번호 명단이 있으면 막지 않고 합침 · 같은 번호 텍스트 회차가 있으면 그 행에 합침
// v13(2026-11-30): 같은 사람 찾기 = 전화 > 블로그 > 이름·닉네임(서로 바꿔서도, 빈칸 표시 ㅡ·. 제외) 중 가장 강한 일치 — 닉네임이 이름 칸에 든 예전 행과 겹쳐 두 줄씩 생기던 문제
// v14(2026-12-01): ⑤ 확인 체크(roster.checked) — 같은 회차 합치기에선 그대로, 다른 회차로 옮길 땐 예전 명단에서 가져감
// v15(2026-12-01): 발표 달력에 수기로 먼저 넣은 같은 업체 발표(다른 회차·발표일 ±3일)는 북마크 발표로 덮어씀(수기 발표 skipped, 명단 없는 회차면 마감도) — 발표 칩 중복 방지
// v17(2026-12-01): 처음 저장 = 발표 오늘(리뷰노트 발표일 안 씀) · 같은 캠페인 다시 누르기는 발표일 안 바꿈(마감만)
// v18b(2026-12-04): 포스팅 긁기 중복 방지 — 아직 저장 안 한 캠페인이 이미 있는 회차 명단과 절반 이상 겹치면(리뷰노트 글 링크를 가져오려고 누른 경우) 확인 창 기본 회차 = 그 회차,
//   그 회차로 저장하면 새 회차를 만들지 않고 그 명단에 합침(글 링크만 갱신, 달력·발표일 안 건드림). 전에는 '다음 회차'로 저장돼 전회차와 같은 명단이 새 회차로 또 생겼음 (마고플레인비스타 10회차·손큰대구막창 13회차)
// 같은 캠페인은 rounds.rn_campaign_id로 한 번만: 인원이 같으면 건너뜀(same), 바뀌었으면 글 링크를 지키며 갱신(updated).
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ADMIN = "https://www.muyi.co.kr/admin";
const kstDay = (d: number | string | Date) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const pad = (n: number) => String(n).padStart(2, "0");
const addDays = (s: string, n: number) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const addMonth = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7); };
const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const norm = (t: string) => String(t || "").replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/[^0-9A-Za-z가-힣]/g, "").toLowerCase();
const unesc = (s: string) => { try { return JSON.parse(`"${s}"`); } catch { return s; } };
const blogId = (u: string) => { const m = String(u || "").match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/); return m ? m[1] : null; };
const fmtPhone = (v: string) => { const d = String(v || "").replace(/\D/g, ""); if (!d) return null; if (/^01\d{8,9}$/.test(d)) return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`; return v.trim(); };

// 리뷰노트 응답 한 줄 → 명단 행 (칸 이름 대신 값 모양으로 찾음 — admin crm-camp.js rnRows와 같은 규칙)
function mapRow(r: any) {
  const flat = (o: any, pre = "", out: Record<string, unknown> = {}, d = 0) => { if (o && typeof o === "object" && d < 4) for (const [k, v] of Object.entries(o)) { if (v && typeof v === "object" && !Array.isArray(v)) flat(v, pre + k + ".", out, d + 1); else out[pre + k] = v; } return out; };
  const f = Object.entries(flat(r)).map(([k, v]) => [k, v == null ? "" : String(v).trim()] as [string, string]).filter(([, v]) => v);
  const by = (re: RegExp, test?: (v: string) => boolean) => (f.find(([k, v]) => re.test(k) && (!test || test(v))) || [])[1] || "";
  const phone = (f.find(([, v]) => /^0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}$/.test(v)) || [])[1] || by(/phone|mobile|tel|연락/i);
  const blog = (f.find(([, v]) => /blog\.naver\.com/.test(v)) || [])[1] || by(/blog|channel|sns|url|link/i, (v) => /^https?:/.test(v));
  const name = by(/(^|\.)(realName|userName|name|이름|성함)$/i, (v) => !/^https?:/.test(v)) || by(/name/i, (v) => !/^https?:|campaign/i.test(v));
  const msg = f.filter(([k]) => /message|msg|comment|content|reason|introduce|신청/i.test(k)).map(([, v]) => v).sort((a, b) => b.length - a.length)[0] || "";
  // 취소: 상태 칸(status·state·상태)에 '취소/cancel' 또는 북마크가 취소 목록에서 가져온 표시(__cancel)
  const st = f.filter(([k]) => /status|state|상태/i.test(k)).map(([, v]) => v).join(' ');
  const cancelled = !!r.__cancel || /취소|포기|cancel|drop|withdraw|give_?up/i.test(st);
  return { cancelled, blog, name, phone: fmtPhone(phone), msg, grade: by(/grade|level|rank|등급/i), visits: Number(by(/visit|daily|today|방문/i).replace(/[^\d]/g, "")) || null, area: by(/address|addr|area|주소/i), nickname: by(/nick/i), post: by(/review.*url|post.*url|reviewUrl|postUrl/i, (v) => /^https?:/.test(v)) };
}
async function nick(id: string) {
  try { const t = await (await fetch(`https://m.blog.naver.com/${id}`, { headers: { "User-Agent": UA, "Accept-Language": "ko-KR" } })).text(); const m = t.match(/"nickName"\s*:\s*"((?:[^"\\]|\\.)*)"/); return m ? unesc(m[1]) : null; } catch { return null; }
}
const NOTE_SCHEMA = { type: "object", properties: { notes: { type: "array", items: { type: "object", properties: { i: { type: "integer" }, note: { type: "string" } }, required: ["i", "note"], additionalProperties: false } } }, required: ["notes"], additionalProperties: false };
const NOTE_SYSTEM = `체험단에 선정된 블로거 명단입니다. 각 사람의 신청메시지·등급·방문자·주소를 보고 업체 점주가 미리 알면 좋은 특이사항을 한 줄(30자 안팎)으로 적어주세요.\n- 예: "아이 동반 육아 블로거", "3일 이내 리뷰 약속", "제품 리뷰 위주 · 영상/GIF 촬영"\n- 메시지가 비어 있고 특별한 점이 없으면 빈 문자열.\n- 개인정보(전화·주소 상세)는 적지 마세요. 없는 내용을 지어내지 마세요.`;
async function notes(company: string, rows: any[]) {
  const key = Deno.env.get("ANTHROPIC_API_KEY"); if (!key || !rows.some((r) => r.msg)) return {};
  try {
    const msg: any = await new Anthropic({ apiKey: key }).beta.messages.create({ model: "claude-haiku-5-5", max_tokens: 3000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { format: { type: "json_schema", schema: NOTE_SCHEMA } }, system: NOTE_SYSTEM,
      messages: [{ role: "user", content: `업체: ${company.slice(0, 60)}\n명단(JSON):\n${JSON.stringify(rows.slice(0, 40).map((r, i) => ({ i, msg: String(r.msg || "").slice(0, 600), grade: r.grade, visits: r.visits, area: String(r.area || "").slice(0, 30) })))}` }] } as any);
    const out = JSON.parse((msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join(""));
    return Object.fromEntries((out.notes || []).map((n: any) => [n.i, String(n.note || "").slice(0, 60)]));
  } catch (e) { console.error("RN_NOTES", e); return {}; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const body = await req.json();
    const key = String(body.key || "");
    if (key.length < 24) return json({ error: "북마크 키가 없습니다 — CRM에서 북마크를 다시 만들어주세요" }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: k } = await sb.from("rn_keys").select("user_id").eq("key_hash", await sha256(key)).maybeSingle();
    if (!k) { await new Promise((r) => setTimeout(r, 600)); return json({ error: "북마크 키가 맞지 않습니다 — CRM에서 북마크를 다시 만들어주세요" }, 401); }
    const { data: admin } = await sb.from("admins").select("user_id,name").eq("user_id", k.user_id).maybeSingle();
    if (!admin) return json({ error: "관리자 계정이 아닙니다" }, 403);
    await sb.from("rn_keys").update({ last_used_at: new Date().toISOString() }).eq("user_id", k.user_id);

    const camps = (Array.isArray(body.campaigns) ? body.campaigns : []).slice(0, 30);
    const preview = !!body.preview;
    const today = kstDay(Date.now());
    const [{ data: cos }, { data: cfgRows }] = await Promise.all([
      sb.from("companies").select("id,name,brand,recruit_days,camp_teams,camp_round_done,camp_round_cycle,run_status").eq("stage", "결제").limit(3000),
      sb.from("crm_settings").select("key,value").in("key", ["camp_offsets", "camp_start"]),
    ]);
    const live = (c: any) => c.run_status === "진행 중";
    const camp = (cos || []).filter(live); // 1차 매칭 = 진행 중 계약 업체 (모집일 없어도), 못 찾으면 계약 끝난 업체까지
    const cfg = Object.fromEntries((cfgRows || []).map((x: any) => [x.key, x.value]));
    const off = { 발표: 7, 마감: 21, ...(cfg.camp_offsets || {}) } as Record<string, number>;
    const gap = (off["마감"] || 0) - (off["발표"] || 0);
    const start = String(cfg.camp_start || today).replace(/"/g, "");
    const score = (co: any, title: string) => { const T = norm(title), n = norm(co.name), br = norm(String(co.name || "").replace(co.brand || String(co.name).split(/\s+/)[0], "")); if (!T || !n) return 0; if (T.includes(n)) return 3; if (br.length >= 2 && T.includes(br) && (!co.brand || T.includes(norm(co.brand)))) return 2; if (br.length >= 3 && T.includes(br)) return 1; return 0; };
    // 가장 최근 모집 회차 (오늘 +3일까지)
    const lastCycle = (co: any) => { const days: number[] = (co.recruit_days || []).map(Number).filter(Boolean); if (!days.length) return null; let best: string | null = null; for (let m = addMonth(today.slice(0, 7), -2); m <= today.slice(0, 7); m = addMonth(m, 1)) { const [y, mo] = m.split("-").map(Number), dim = new Date(Date.UTC(y, mo, 0)).getUTCDate(); for (const d of days) { const c = `${m}-${pad(Math.min(d, dim))}`; if (c <= addDays(today, 3) && (!best || c > best)) best = c; } } return best; };
    const linkOf = (coId: string, cycle: string) => `${ADMIN}#camp-${coId}_${cycle}`;
    // 리뷰노트 캠페인 날짜 (키 이름으로 추정): 모집 시작 · 발표 · 리뷰 마감
    const pickDates = (d: Record<string, string>) => {
      const ent = Object.entries(d || {}).filter(([, v]) => /^\d{4}-\d{2}-\d{2}$/.test(String(v))).map(([k, v]) => [k.toLowerCase(), String(v)] as [string, string]);
      const find = (re: RegExp, not?: RegExp) => ent.filter(([k]) => re.test(k) && !(not && not.test(k))).map(([, v]) => v).sort()[0] || null;
      return {
        rs: find(/(recruit|apply|application|regist|모집|신청).*(start|begin|from|open|시작)|(^|\.)(start|begin)(date|at|day)?$/),
        ann: find(/(announce|winner|select|choice|result|발표)/, /(end|deadline|close)/),
        ae: find(/(apply|application|recruit|regist|모집|신청).*(end|close|until|마감|종료)/),
        dl: find(/(review|post|mission|submit|content|리뷰|등록).*(end|deadline|due|until|close|마감|종료)/),
      };
    };
    const cyclesIn = (co: any, a: string, b: string) => { const out: string[] = []; const days: number[] = (co.recruit_days || []).map(Number).filter(Boolean); for (let m = addMonth(a.slice(0, 7), 0); m <= b.slice(0, 7); m = addMonth(m, 1)) { const [y, mo] = m.split("-").map(Number), dim = new Date(Date.UTC(y, mo, 0)).getUTCDate(); for (const d of days) { const c = `${m}-${pad(Math.min(d, dim))}`; if (c >= a && c <= b) out.push(c); } } return [...new Set(out)].sort(); };
    const dd = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
    // 모집 시작일과 가장 가까운 모집 회차 (매월 모집일 + 달력에서 직접 추가한 회차, ±12일)
    const nearCycle = async (co: any, rs: string) => {
      const { data: tk } = await sb.from("camp_tasks").select("cycle_on,skipped").eq("company_id", co.id).eq("step", "모집").gte("cycle_on", addDays(rs, -12)).lte("cycle_on", addDays(rs, 12));
      const skip = new Set((tk || []).filter((t: any) => t.skipped).map((t: any) => t.cycle_on));
      const cand = [...cyclesIn(co, addDays(rs, -12), addDays(rs, 12)), ...(tk || []).filter((t: any) => !t.skipped).map((t: any) => t.cycle_on)].filter((c) => !skip.has(c));
      return cand.sort((a, b) => dd(a, rs) - dd(b, rs))[0] || null;
    };
    // 회차 번호 = 모집 달력과 같은 규칙(crm-calendar fillRounds): 모집 label > 이 회차 rounds > 지난 기준점(모집 label·명단 회차) + 그 뒤 모집 수 > 끝난 회차 기준점 + 그 뒤 모집 수
    //  v11: 지난 모집 label도 기준점 · 직접 추가한 모집 회차도 모집 수에 (달력과 같은 번호)
    const recTasks = async (co: any) => ((await sb.from("camp_tasks").select("cycle_on,label,phase,skipped").eq("company_id", co.id).eq("step", "모집").limit(2000)).data || []) as any[];
    const isRegular = (co: any, c: string): boolean => R.isRegular(co, c);
    const roundOf = async (co: any, cycle: string, cur: any, byDate = false) => {
      const tk = await recTasks(co);
      const t = tk.find((x) => x.cycle_on === cycle);
      if (t?.label === "-") return null;
      if (/^\d+$/.test(t?.label || "")) return +t!.label;
      if (cur?.round_no) return cur.round_no;
      if (byDate) return null; // 모집일 규칙 밖 회차 = 자동 번호 없음 → 직접 입력
      const { data: pr } = await sb.from("rounds").select("round_no,cycle_on").eq("company_id", co.id).lt("cycle_on", cycle).not("round_no", "is", null).order("cycle_on", { ascending: false }).limit(1);
      const anchors = [...(pr || []), ...tk.filter((x) => !x.skipped && /^\d+$/.test(x.label || "")).map((x) => ({ cycle_on: x.cycle_on, round_no: +x.label, lb: true }))];
      const extra = tk.filter((x) => !x.skipped && !isRegular(co, x.cycle_on)).map((x) => x.cycle_on);
      return R.roundNo({ co, cycle, anchors, extra }).no; // 달력 fillRounds와 같은 함수 (assets/crm-rounds.js)
    };
    // 모집 달력 기준 다음 회차 (v11): 오늘(+3일)까지 가장 최근 모집 회차의 번호 — 그 회차가 '완'(모집 완료)이거나 명단이 있으면 +1, 아니면 그 회차
    const calNext = async (co: any) => {
      const tk = await recTasks(co), skip = new Set(tk.filter((x) => x.skipped).map((x) => x.cycle_on)), lim = addDays(today, 3);
      const cands = [...cyclesIn(co, addDays(today, -62), lim), ...tk.filter((x) => !x.skipped && x.cycle_on <= lim && x.cycle_on >= addDays(today, -62)).map((x) => x.cycle_on)].filter((c) => !skip.has(c)).sort();
      const L = cands[cands.length - 1]; if (!L) return null;
      const no = await roundOf(co, L, null); if (!no) return null;
      const t = tk.find((x) => x.cycle_on === L);
      const { data: r } = await sb.from("rounds").select("id").eq("company_id", co.id).eq("cycle_on", L).neq("state", "추가").limit(1);
      const has = r?.[0] ? ((await sb.from("roster").select("id", { count: "exact", head: true }).eq("round_id", r[0].id)).count || 0) > 0 : false;
      const done = t?.phase === "완" || has;
      return { cycle: L, no, phase: t?.phase || null, next: done ? no + 1 : no };
    };

    // 명단 없는 다음 회차: 이 업체 회차 중 명단이 있는 것(모집일 회차 + 마지막 계약 텍스트 회차)의 가장 큰 번호 + 1
    const ctrOf = (k: string | null) => +((String(k || '').match(/^txt:.*:(\d{2}):\d{3}$/) || [])[1] || 0);
    const nextOf = async (co: any, exceptId?: string) => {
      const { data: rs } = await sb.from("rounds").select("id,round_no,cycle_on,import_key").eq("company_id", co.id).limit(500);
      const ids = (rs || []).map((r: any) => r.id), cnt = new Map<string, number>();
      for (let i = 0; i < ids.length; i += 150) ((await sb.from("roster").select("round_id").in("round_id", ids.slice(i, i + 150)).limit(5000)).data || []).forEach((x: any) => cnt.set(x.round_id, (cnt.get(x.round_id) || 0) + 1));
      const maxC = Math.max(0, ...(rs || []).map((r: any) => ctrOf(r.import_key)));
      const cur = (rs || []).filter((r: any) => r.id !== exceptId && r.round_no && cnt.get(r.id) && (r.cycle_on || !ctrOf(r.import_key) || ctrOf(r.import_key) === maxC));
      const have = [...new Set(cur.map((r: any) => r.round_no as number))].sort((a, b) => a - b);
      const last = have.length ? have[have.length - 1] : null;
      return { next: last ? last + 1 : null, last, have };
    };
    // 새 명단과 겹치는 기존 회차 (v18b): 회차 번호별로 겹치는 사람 수. only = 그 번호만
    const overlapRounds = async (co: any, rows: any[], only?: number) => {
      let q = sb.from("rounds").select("id,round_no,cycle_on,deadline,rn_campaign_id").eq("company_id", co.id).neq("state", "추가").not("round_no", "is", null).order("round_no", { ascending: false }).limit(only ? 10 : 8);
      if (only) q = q.eq("round_no", only);
      const out: any[] = [];
      for (const r of (await q).data || []) {
        const tr = (await sb.from("roster").select("nickname,name,phone,blog_url").eq("round_id", r.id).limit(1000)).data || [];
        out.push({ ...r, n: (globalThis as any).RN_MERGE.overlap(rows, tr) });
      }
      return out;
    };
    const matchOf = async (co: any, rows: any[], only?: number) => {
      const by = new Map<number, any>();
      for (const r of await overlapRounds(co, rows, only)) { const o = by.get(r.round_no); if (!o || r.n > o.n) by.set(r.round_no, r); }
      return (globalThis as any).RN_MERGE.pickMatch(rows.length, [...by.values()]) as any;
    };
    // 회차 번호로 저장할 모집 회차 고르기: 그 번호의 모집일 회차(rounds) → 모집 label이 그 번호인 회차 → 날짜로
    const cycleForNo = async (co: any, n: number, D: any) => {
      const { data: r1 } = await sb.from("rounds").select("cycle_on").eq("company_id", co.id).eq("round_no", n).not("cycle_on", "is", null).order("cycle_on", { ascending: false }).limit(1);
      if (r1?.[0]?.cycle_on) return { cycle: r1[0].cycle_on, byDate: false };
      const { data: t1 } = await sb.from("camp_tasks").select("cycle_on").eq("company_id", co.id).eq("step", "모집").eq("label", String(n)).order("cycle_on", { ascending: false }).limit(1);
      if (t1?.[0]?.cycle_on) return { cycle: t1[0].cycle_on, byDate: false };
      const cn = await calNext(co); // 모집 달력 최근 회차가 바로 그 번호(아직 명단 없음·완료 아님)면 거기
      if (cn && cn.no === n && cn.next === n) return { cycle: cn.cycle, byDate: false };
      let c = D.rs ? await nearCycle(co, D.rs) : null, bd = false;
      if (!c && D.rs) { c = D.rs; bd = true; }
      if (!c) c = lastCycle(co);
      // v11: 고른 모집 회차가 이미 다른 회차 번호(모집 label 또는 명단 있는 회차)면 덮어쓰지 않고 다음 회차로
      //  → 캠페인 모집 시작일(그 회차 뒤일 때) > 그 뒤 첫 매월 모집일(60일 안) > 오늘 (직접 추가 회차)
      const taken = async (x: string) => {
        const { data: t } = await sb.from("camp_tasks").select("label,skipped").eq("company_id", co.id).eq("cycle_on", x).eq("step", "모집").maybeSingle();
        if (t?.skipped) return true;
        if (/^\d+$/.test(t?.label || "") && +t!.label !== n) return true;
        const { data: r } = await sb.from("rounds").select("id,round_no").eq("company_id", co.id).eq("cycle_on", x).neq("state", "추가").limit(1);
        if (!r?.[0] || r[0].round_no === n) return false;
        return ((await sb.from("roster").select("id", { count: "exact", head: true }).eq("round_id", r[0].id)).count || 0) > 0;
      };
      if (c && await taken(c)) {
        const occ = c; c = null; bd = false;
        if (D.rs && D.rs > occ && !(await taken(D.rs))) { c = D.rs; bd = !isRegular(co, D.rs); }
        if (!c) for (const x of cyclesIn(co, addDays(occ, 1), addDays(occ, 60))) if (!(await taken(x))) { c = x; break; }
        if (!c) { c = today > occ ? today : addDays(occ, 1); bd = true; }
      }
      return { cycle: c, byDate: bd };
    };
    // 닉네임 · AI 특이사항
    const enrich = async (co: any, rows: any[]) => {
      const ids = [...new Set(rows.map((r: any) => blogId(r.blog)).filter(Boolean))] as string[];
      const [nk, nt] = await Promise.all([Promise.all(ids.slice(0, 40).map((id) => nick(id))), notes(co.name, rows)]);
      const nkMap = Object.fromEntries(ids.map((id, i) => [id, nk[i]]));
      rows.forEach((r: any, i: number) => { const id = blogId(r.blog); if (!r.nickname && id && nkMap[id]) r.nickname = nkMap[id]; r.note = (nt as any)[i] || ""; });
    };
    // 명단 저장 = 합치기 (2026-11-30~, merge.js): 같은 블로거 행은 고침(글 링크 덮어쓰기 · 취소 유지 · 완료 체크 유지), 새 사람은 추가, 빠진 사람은 기록 있으면 유지
    //   carry = 다른 회차에서 옮겨 오는 예전 명단(글 링크·취소만) · 바뀐 내용은 업체 기록(company_events)에 남김 = 덮어쓰기 전 값 백업
    const putRoster = async (coId: string, roundId: string, rows: any[], carry: any[] = []) => {
      const { data: cur, error: e0 } = await sb.from("roster").select("id,nickname,name,phone,blog_url,post_url,note,grade,visits,cancelled,done").eq("round_id", roundId);
      if (e0) return { error: e0, m: null as any };
      const m = (globalThis as any).RN_MERGE.mergeRoster(cur || [], rows, carry);
      for (const u of m.updates) { const r = await sb.from("roster").update(u.patch).eq("id", u.id); if (r.error) return { error: r.error, m }; }
      if (m.inserts.length) { const r = await sb.from("roster").insert(m.inserts.map((v: any) => ({ round_id: roundId, ...v }))); if (r.error) return { error: r.error, m }; }
      if (m.deletes.length) await sb.from("roster").delete().in("id", m.deletes);
      const before = (cur || []).filter((o: any) => m.updates.some((u: any) => u.id === o.id && ("post_url" in u.patch || "cancelled" in u.patch)) || m.deletes.includes(o.id));
      if (m.changes.length || m.deletes.length) await sb.from("company_events").insert({ company_id: coId, actor: k.user_id, kind: "system",
        body: `리뷰노트 북마크 명단 합치기: 글 링크 ${m.posts} · 새 취소 ${m.cancels} · 새 인원 ${m.inserts.length} · 빠짐(기록 있어 유지) ${m.kept} · 빠짐(지움) ${m.deletes.length}` +
          (m.changes.length ? "\n" + m.changes.slice(0, 60).join(", ") : "") +
          (before.length ? "\n[바뀌기 전] " + before.slice(0, 60).map((o: any) => `${o.nickname || o.name || o.phone}: ${o.post_url || "링크 없음"}${o.cancelled ? " · 취소" : ""}`).join(" | ") : "") });
      return { error: null, m };
    };
    const mergeMsg = (m: any) => m ? [m.posts && `글 링크 ${m.posts}개`, m.cancels && `취소 ${m.cancels}명`, m.inserts.length && `새 인원 ${m.inserts.length}명`, m.kept && `명단에 없는 ${m.kept}명 기록 유지`].filter(Boolean).join(" · ") : "";
    const results: any[] = [];
    for (const cp of camps) {
      const rid = String(cp.id || "").slice(0, 40), title = String(cp.title || "").slice(0, 200);
      const rows = (Array.isArray(cp.rows) ? cp.rows : []).slice(0, 100).map(mapRow).filter((r: any) => r.name || r.blog || r.phone);
      const out: any = { id: rid, title, count: rows.length };
      const D = pickDates(cp.dates || {});
      const sup = !!cp.sup, extra = !!cp.extra || sup, XN = sup ? "보충" : "추가";
      const wantNo = Number(cp.round_no) > 0 ? Math.floor(Number(cp.round_no)) : null;
      console.log("RN_DATES", rid, JSON.stringify(cp.dates || {}).slice(0, 600), JSON.stringify(D));
      if (!rid || !rows.length) { results.push({ ...out, status: "empty", msg: "선정 명단이 비어 있음" }); continue; }
      // 이미 저장한 캠페인?
      let { data: prev } = await sb.from("rounds").select("id,company_id,cycle_on,round_no,round_label,state,recruit_on").eq("rn_campaign_id", rid).maybeSingle();
      // v8: 이미 저장한 캠페인도 항상 회차를 다시 물어봄 (지금 저장된 회차를 기본값으로)
      const otherCo = !!prev && (!!cp.search || (!!cp.company_id && String(cp.company_id) !== prev.company_id)); // 업체 바꾸기 → 새로 찾기 (저장 때 예전 저장분에서 옮김)
      if (prev && preview && !otherCo) {
        const pco = (cos || []).find((c: any) => c.id === prev!.company_id) || (await sb.from("companies").select("id,name").eq("id", prev.company_id).single()).data;
        const nx = await nextOf({ id: prev.company_id }, prev.id);
        const isX = prev.state === "추가", isS = isX && /보충/.test(prev.round_label || "");
        results.push({ ...out, status: "confirm", company: pco?.name, company_id: prev.company_id, saved_no: prev.round_no, saved_extra: isX, saved_sup: isS, next: isX ? null : prev.round_no, last: nx.last, have: nx.have,
          msg: `이미 ${prev.round_no ? prev.round_no + "회차" : "회차 없음"}${isX ? (isS ? " 보충 명단" : " 추가 명단") : ""}으로 저장됨 — 같은 회차로 저장하면 갱신, 다른 회차를 고르면 옮김` });
        continue;
      }
      let moveFrom: any = null;
      if (prev && preview) prev = null; // 업체 바꾸기 미리보기: 새 업체 기준으로 확인만
      if (prev) { // 저장: 고른 회차가 예전 저장분과 다르면 옮김(예전 행의 명단은 지우고 글 링크·취소는 새 명단으로 가져감)
        const same = !otherCo && (extra ? prev.state === "추가" : prev.state !== "추가" && (!wantNo || wantNo === prev.round_no));
        if (!same) { moveFrom = prev; prev = null; }
      }
      const moveOld = moveFrom ? ((await sb.from("roster").select("nickname,name,phone,blog_url,post_url,cancelled,checked").eq("round_id", moveFrom.id)).data || []) : [];
      const releaseMove = async () => { if (!moveFrom) return; if (moveFrom.state === "추가") await sb.from("rounds").delete().eq("id", moveFrom.id); else { await sb.from("roster").delete().eq("round_id", moveFrom.id); await sb.from("rounds").update({ rn_campaign_id: null }).eq("id", moveFrom.id); } };
      let co: any, cycle: string | null, round: any = prev, byDate = false;
      const takeover: string[] = [];
      if (prev) {
        co = (cos || []).find((c: any) => c.id === prev.company_id) || (await sb.from("companies").select("id,name,brand,recruit_days,camp_teams,camp_round_done,camp_round_cycle").eq("id", prev.company_id).single()).data; cycle = prev.cycle_on;
        // 추가 명단 갱신: 마감일 = 북마크 일정 · 명단 교체
        if (prev.state === "추가") {
          await enrich(co, rows);
          await sb.from("rounds").update({ ...(D.dl ? { deadline: D.dl } : {}), teams: rows.length, round_label: `${prev.round_no}회차 ${XN}` }).eq("id", prev.id);
          const ins = await putRoster(prev.company_id, prev.id, rows);
          if (ins.error) { results.push({ ...out, status: "error", company: co?.name, msg: "명단 저장 실패: " + ins.error.message }); continue; }
          const mm = mergeMsg(ins.m);
          results.push({ ...out, cancelled: rows.filter((r: any) => r.cancelled).length, status: "updated", company: co?.name, round_no: prev.round_no, extra: true, sup, deadline: D.dl, msg: `${prev.round_no}회차 ${XN} 명단 갱신${mm ? " — " + mm : ""}`, link: prev.recruit_on ? linkOf(prev.company_id, prev.recruit_on) : null });
          continue;
        }
        const { count } = await sb.from("roster").select("id", { count: "exact", head: true }).eq("round_id", prev.id);
        const { count: cc } = await sb.from("roster").select("id", { count: "exact", head: true }).eq("round_id", prev.id).eq("cancelled", true);
        if (count === rows.length && (cc || 0) === rows.filter((r: any) => r.cancelled).length) {
          const ap: string[] = []; for (const [st, due] of [["마감", D.dl]] as [string, string | null][]) { if (!due) continue; const { data: t } = await sb.from("camp_tasks").select("due_on,skipped").eq("company_id", prev.company_id).eq("cycle_on", cycle).eq("step", st).maybeSingle(); if (t?.due_on !== due || t?.skipped) { await sb.from("camp_tasks").upsert({ company_id: prev.company_id, cycle_on: cycle, step: st, due_on: due, skipped: false }, { onConflict: "company_id,cycle_on,step" }); ap.push(`${st} ${+due.slice(5, 7)}/${+due.slice(8)}`); } }
          // 2026-11-30~: 인원·취소 수가 같아도 글 링크·취소는 합침 (블로거가 글을 올린 뒤 다시 누르면 링크가 들어감)
          const ins = await putRoster(prev.company_id, prev.id, rows);
          if (ins.error) { results.push({ ...out, status: "error", company: co?.name, msg: "명단 저장 실패: " + ins.error.message }); continue; }
          const mm = mergeMsg(ins.m);
          results.push({ ...out, applied: ap.join(" · "), posts: ins.m.posts, status: mm ? "updated" : "same", company: co?.name, round_no: prev.round_no, cycle, msg: mm ? `이미 저장된 명단에 반영 — ${mm}` : "이미 저장됨 (바뀐 것 없음)", link: linkOf(prev.company_id, prev.cycle_on) }); continue; }
      } else {
        const pickId = cp.company_id && String(cp.company_id);
        const search = norm(String(cp.search || ""));
        if (pickId) co = (cos || []).find((c: any) => c.id === pickId);
        else if (search) {
          const hit = (pool: any[]) => pool.filter((c: any) => norm(c.name).includes(search));
          const h = hit(camp).length ? hit(camp) : hit(cos || []);
          if (h.length === 1) co = h[0];
          else { results.push({ ...out, status: "pick", msg: h.length ? `'${cp.search}' 업체가 ${h.length}곳 — 골라주세요` : `'${cp.search}' 이름의 계약 업체가 없습니다`, candidates: h.slice(0, 8).map((c: any) => ({ id: c.id, name: c.name })) }); continue; }
        }
        else {
          const rank = (pool: any[]) => pool.map((c: any) => ({ c, s: score(c, title) })).filter((x: any) => x.s > 0).sort((a: any, b: any) => b.s - a.s);
          let ranked = rank(camp); if (!ranked.some((x: any) => x.s === 3)) { const all = rank(cos || []); if (all.some((x: any) => x.s === 3)) ranked = all; }
          const top = ranked.filter((x: any) => x.s === 3);
          if (top.length === 1) co = top[0].c;
          else { results.push({ ...out, status: "pick", msg: ranked.length ? "어느 업체인지 골라주세요" : "제목과 맞는 업체가 없습니다 (CRM 등록·모집일 확인)", candidates: (top.length ? top : ranked).slice(0, 6).map((x: any) => ({ id: x.c.id, name: x.c.name })) }); continue; }
        }
        if (!co) { results.push({ ...out, status: "pick", msg: "업체를 찾지 못했습니다", candidates: [] }); continue; }
        if (preview) {
          // v11: 기본 회차 = 명단 있는 마지막 회차 + 1 과 모집 달력 최근 회차(완료·명단 있으면 +1) 중 큰 값 — 상한 없음
          const nx = await nextOf(co), cn = await calNext(co);
          const mt = await matchOf(co, rows); // v18b: 이미 있는 회차 명단과 절반 이상 겹치면 그 회차가 기본 (포스팅 링크 가져오기)
          const next = mt ? mt.round_no : Math.max(nx.next || 0, cn?.next || 0) || null;
          const calMsg = cn ? `모집 달력 ${cn.no}회차${cn.phase === "완" ? "(완료)" : cn.phase === "모" ? "(모집 중)" : ""}` : "";
          const msg = mt ? `이 명단은 이미 ${mt.round_no}회차 명단과 ${mt.n}/${rows.length}명 같습니다 — ${mt.round_no}회차로 저장하면 새 회차를 만들지 않고 그 명단에 글 링크만 합칩니다 (다음 회차가 맞으면 회차를 바꾸세요)` : next ? `${[nx.last ? `명단 있는 마지막 ${nx.last}회차` : "", calMsg].filter(Boolean).join(" · ")} → 이번 ${next}회차 (저장하면 모집 달력 ${next}회차 · 모집 중으로)` : "명단 있는 회차 없음 — 회차를 입력하세요";
          results.push({ ...out, status: "confirm", company: co.name, company_id: co.id, next, last: nx.last, have: nx.have, cal: cn, match: mt ? { no: mt.round_no, n: mt.n } : null, msg }); continue;
        }
        // v8 추가 명단: 새 회차 없이 명단 있는 마지막 회차에 붙임 · 마감일 = 북마크 일정
        if (extra) {
          const nx = await nextOf(co, moveFrom?.id);
          if (!nx.last) { results.push({ ...out, status: "error", company: co.name, msg: `명단 있는 회차가 없어 ${XN} 명단을 붙일 수 없습니다 — 회차를 골라 저장하세요` }); continue; }
          if (!D.dl && !sup) { results.push({ ...out, status: "error", company: co.name, msg: "북마크 일정에서 마감일을 찾지 못했습니다 — 리뷰노트 [일정 확인]에 마감일이 있는지 확인" }); continue; }
          const { data: par } = await sb.from("rounds").select("id,cycle_on,deadline").eq("company_id", co.id).eq("round_no", nx.last).neq("state", "추가").order("cycle_on", { ascending: false, nullsFirst: false }).limit(1);
          const pCycle = par?.[0]?.cycle_on || null;
          // 보충 명단: 마감일이 없으면 그 회차 마감일(모집 회차 camp_tasks 마감 → 텍스트 회차 deadline)
          let dl: string | null = D.dl;
          if (!dl && pCycle) dl = (await sb.from("camp_tasks").select("due_on").eq("company_id", co.id).eq("cycle_on", pCycle).eq("step", "마감").maybeSingle()).data?.due_on || null;
          if (!dl) dl = par?.[0]?.deadline || null;
          await enrich(co, rows);
          await releaseMove(); // 예전 저장분 연결을 먼저 풀어 rn_campaign_id가 한 행에만
          const ins0 = await sb.from("rounds").insert({ company_id: co.id, cycle_on: null, recruit_on: pCycle, round_no: nx.last, round_label: `${nx.last}회차 ${XN}`, state: "추가", teams: rows.length, deadline: dl, rn_campaign_id: rid, import_key: `add:${co.id}:${rid}`, memo: `${XN} 명단 (북마크)` }).select("id").single();
          if (ins0.error) { results.push({ ...out, status: "error", company: co.name, msg: `${XN} 명단 저장 실패: ` + ins0.error.message }); continue; }
          const ins = await putRoster(co.id, ins0.data.id, rows, moveOld);
          if (ins.error) { results.push({ ...out, status: "error", company: co.name, msg: "명단 저장 실패: " + ins.error.message }); continue; }
          await sb.from("company_events").insert({ company_id: co.id, actor: k.user_id, kind: "system", body: `리뷰노트 ${XN} 명단 ${rows.length}명 저장 (북마크 · ${nx.last}회차에 ${XN}${dl ? " · 마감 " + dl.slice(5) : ""})` });
          results.push({ ...out, cancelled: rows.filter((r: any) => r.cancelled).length, status: "saved", company: co.name, round_no: nx.last, extra: true, sup, deadline: dl, applied: dl ? `${XN} 마감 ${+dl.slice(5, 7)}/${+dl.slice(8)}` : "", link: pCycle ? linkOf(co.id, pCycle) : null, msg: pCycle ? "" : `${nx.last}회차 ${XN} 명단 저장 (모집일 없는 회차 — 전체 회차 명단에서 확인)` });
          continue;
        }
        // v18b: 고른 회차에 이미 같은 명단이 있으면(절반 이상 겹침) 새 회차를 만들지 않고 그 명단에 합침 — 글 링크만 갱신, 달력·발표일·회차 번호 그대로
        if (wantNo) {
          const ov = await matchOf(co, rows, wantNo);
          if (ov) {
            await enrich(co, rows);
            await releaseMove();
            const up: any = {};
            if (!ov.rn_campaign_id) up.rn_campaign_id = rid;
            if (D.dl && !ov.cycle_on && !ov.deadline) up.deadline = D.dl;
            if (Object.keys(up).length) await sb.from("rounds").update(up).eq("id", ov.id);
            let ap = "";
            if (D.dl && ov.cycle_on) { const { data: t } = await sb.from("camp_tasks").select("due_on,skipped").eq("company_id", co.id).eq("cycle_on", ov.cycle_on).eq("step", "마감").maybeSingle(); if (t?.due_on !== D.dl || t?.skipped) { await sb.from("camp_tasks").upsert({ company_id: co.id, cycle_on: ov.cycle_on, step: "마감", due_on: D.dl, skipped: false }, { onConflict: "company_id,cycle_on,step" }); ap = `마감 ${+D.dl.slice(5, 7)}/${+D.dl.slice(8)}`; } }
            const ins = await putRoster(co.id, ov.id, rows, moveOld);
            if (ins.error) { results.push({ ...out, status: "error", company: co.name, msg: "명단 저장 실패: " + ins.error.message }); continue; }
            await sb.from("company_events").insert({ company_id: co.id, actor: k.user_id, kind: "system", body: `리뷰노트 명단 ${rows.length}명 ${ov.round_no}회차 기존 명단에 합침 (북마크 · 캠페인 ${rid} · 같은 명단 ${ov.n}명 일치 → 새 회차 안 만듦)` });
            const mm = mergeMsg(ins.m);
            results.push({ ...out, cancelled: rows.filter((r: any) => r.cancelled).length, status: "updated", company: co.name, round_no: ov.round_no, posts: ins.m?.posts || 0, applied: ap, msg: `${ov.round_no}회차 기존 명단에 합침 (새 회차 안 만듦)${mm ? " — " + mm : ""}`, link: ov.cycle_on ? linkOf(co.id, ov.cycle_on) : null });
            continue;
          }
        }
        if (wantNo) { const fc = await cycleForNo(co, wantNo, D); cycle = fc.cycle; if (cycle && fc.byDate) { const { data: tm } = await sb.from("camp_tasks").select("cycle_on").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", "모집").maybeSingle(); if (!tm) await sb.from("camp_tasks").upsert({ company_id: co.id, cycle_on: cycle, step: "모집", due_on: cycle, skipped: false }, { onConflict: "company_id,cycle_on,step" }); } }
        else cycle = (D.rs ? await nearCycle(co, D.rs) : null);
        // 모집일 규칙에 맞는 회차가 없으면(모집일 미설정·오래된 캠페인) 캠페인 모집 시작일을 회차로 = 달력 '직접 추가 회차'(camp_tasks 모집 행)
        if (!wantNo && !cycle && D.rs) { cycle = D.rs; byDate = true; const { data: tm } = await sb.from("camp_tasks").select("cycle_on").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", "모집").maybeSingle(); if (!tm) await sb.from("camp_tasks").upsert({ company_id: co.id, cycle_on: cycle, step: "모집", due_on: cycle, skipped: false }, { onConflict: "company_id,cycle_on,step" }); }
        if (!cycle) cycle = lastCycle(co);
        if (!cycle) { results.push({ ...out, status: "no_cycle", company: co.name, msg: "CRM에 매월 모집일이 없습니다 — 캘린더 '모집일 미설정'에서 넣은 뒤 다시" }); continue; }
        let { data: r0 } = await sb.from("rounds").select("id,round_no,rn_campaign_id").eq("company_id", co.id).eq("cycle_on", cycle).maybeSingle();
        // v12(2026-11-30): 전에 올린 명단에 덮어쓰기(합치기)
        //  ① 그 회차에 다른 캠페인 번호로 저장된 명단 = 같은 회차 명단(리뷰노트 주소 번호와 API 번호가 다르거나 캠페인을 다시 연 경우) → 막지 않고 그 명단에 합침
        //  ② 그 회차(모집일)에 행이 없고 같은 번호의 텍스트 회차(인수인계·[텍스트로 넣기] 명단)가 있으면 그 행을 이 모집일 회차로 붙여 합침 (새 행을 따로 만들면 같은 회차 명단이 둘이 됨)
        if (r0?.rn_campaign_id && r0.rn_campaign_id !== rid) takeover.push(`${r0.round_no || ""}회차 기존 명단(캠페인 ${r0.rn_campaign_id})에 합침`);
        if (!r0 && wantNo) {
          const { data: tx } = await sb.from("rounds").select("id,round_no,import_key,deadline").eq("company_id", co.id).is("cycle_on", null).eq("round_no", wantNo).neq("state", "추가").order("deadline", { ascending: false, nullsFirst: false }).limit(5);
          for (const t of tx || []) {
            const { count } = await sb.from("roster").select("id", { count: "exact", head: true }).eq("round_id", t.id);
            if (!count) continue;
            // v16(2026-12-01): 같은 번호라고 아무 텍스트 회차나 붙이지 않음 — 이번 명단과 같은 블로거가 하나라도 있거나 마감일이 모집일 근처(±45일)인 회차만
            //  (두두푸드: 옛 계약 13회차 텍스트 명단 7명에 새 5명이 합쳐져 12명(취소 빼고 10팀)으로 보였음)
            const { data: tr } = await sb.from("roster").select("nickname,name,phone,blog_url").eq("round_id", t.id).limit(1000);
            const overlap = (tr || []).some((o: any) => rows.some((r: any) => (globalThis as any).RN_MERGE.same(r, o)));
            const near = !!t.deadline && Math.abs(Date.parse(t.deadline) - Date.parse(cycle!)) <= 45 * 864e5;
            if (!overlap && !near) continue;
            const ad = await sb.from("rounds").update({ cycle_on: cycle, recruit_on: cycle }).eq("id", t.id).select("id,round_no,rn_campaign_id").single();
            if (!ad.error) { r0 = ad.data; takeover.push(`${wantNo}회차 기존 텍스트 명단(${count}명)에 합침`); }
            break;
          }
        }
        round = r0;
        if (moveFrom && round?.id === moveFrom.id) moveFrom = null; // 같은 행이면 옮길 것 없음
      }
      // 발표일: 비어 있으면 오늘 (명단이 나왔다 = 발표)
      // 발표·마감: 리뷰노트 캠페인 날짜가 있으면 그 날짜로 달력 반영, 없으면 예전처럼 (발표 비어 있으면 오늘)
      const applied: string[] = [];
      const putStep = async (step: string, due: string) => { const { data: t } = await sb.from("camp_tasks").select("due_on,skipped").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", step).maybeSingle(); if (t?.due_on === due && !t?.skipped) return; await sb.from("camp_tasks").upsert({ company_id: co.id, cycle_on: cycle, step, due_on: due, skipped: false }, { onConflict: "company_id,cycle_on,step" }); applied.push(`${step} ${+due.slice(5, 7)}/${+due.slice(8)}`); };
      // v17(2026-12-01): 처음 저장하는 명단(새 회차·옮겨 저장)의 발표 = 오늘(북마크 누른 날 = 명단이 나온 날). 리뷰노트 발표일(D.ann)은 안 씀
      //  같은 캠페인 다시 누르기(prev)는 이미 있는 발표일 그대로 (가야국수 12/1: 리뷰노트 발표일 12/3으로 생기던 문제)
      if (!prev) await putStep("발표", today);
      if (D.dl) await putStep("마감", D.dl);
      const { data: tA } = await sb.from("camp_tasks").select("due_on").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", "발표").maybeSingle();
      let ann = tA?.due_on || (cycle! < start ? addDays(cycle!, off["발표"] || 0) : null);
      if (!ann) { ann = today; await sb.from("camp_tasks").upsert({ company_id: co.id, cycle_on: cycle, step: "발표", due_on: today, skipped: false }, { onConflict: "company_id,cycle_on,step" }); applied.push(`발표 ${+today.slice(5, 7)}/${+today.slice(8)}(오늘)`); }
      // v15(2026-12-01): 북마크 전에 발표 달력에 수기로 넣어 둔 같은 업체 발표(다른 회차, 발표일 ±3일)는 새로 하나 더 만들지 않고 덮어씀
      //  = 그 수기 발표를 skipped(달력 [삭제]와 같음) → 발표 칩은 북마크 회차 하나만. 수기는 '그날 이전 최근 회차'에 붙으므로 지난 회차(명단 있음)일 수 있음
      //  → 그 회차에 명단이 없을 때만 마감도 같이 뺌(명단 있는 회차의 직접 넣은 마감은 유지)
      const { data: manual } = await sb.from("camp_tasks").select("cycle_on,due_on").eq("company_id", co.id).eq("step", "발표").eq("skipped", false).neq("cycle_on", cycle).gte("due_on", addDays(ann, -3)).lte("due_on", addDays(ann, 3)).gte("cycle_on", addDays(cycle!, -62));
      for (const m of manual || []) {
        const { data: rr } = await sb.from("rounds").select("id").eq("company_id", co.id).eq("cycle_on", m.cycle_on);
        const ids = (rr || []).map((x: any) => x.id);
        const has = ids.length ? ((await sb.from("roster").select("id", { count: "exact", head: true }).in("round_id", ids)).count || 0) : 0;
        await sb.from("camp_tasks").update({ skipped: true }).eq("company_id", co.id).eq("cycle_on", m.cycle_on).in("step", has ? ["발표"] : ["발표", "마감"]);
        applied.push(`수기 발표 ${+m.due_on.slice(5, 7)}/${+m.due_on.slice(8)} 덮어씀`);
      }
      const { data: tD } = await sb.from("camp_tasks").select("due_on").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", "마감").maybeSingle();
      const deadline = tD?.due_on || addDays(ann, gap);
      await enrich(co, rows);
      // 회차 저장
      const forcedNo = !prev && wantNo ? wantNo : null;
      const roundNo = forcedNo || await roundOf(co, cycle!, round, byDate);
      // 모집 달력 회차도 그 번호로 + v11: 새 명단이 들어온 회차 = '모'(모집 중) — 예전 회차가 '완'이어도 다음 회차는 모집 중으로 바뀜
      //  (같은 캠페인 갱신(prev)은 진행 상태를 건드리지 않음. 이 회차가 이미 같은 번호로 '완'이면 그대로)
      if (forcedNo || (!prev && roundNo)) {
        const { data: tl } = await sb.from("camp_tasks").select("id,label,phase").eq("company_id", co.id).eq("cycle_on", cycle).eq("step", "모집").maybeSingle();
        const lb = forcedNo ? String(forcedNo) : tl?.label || String(roundNo);
        const ph = tl?.phase === "완" && tl?.label === lb ? "완" : "모";
        if (tl) await sb.from("camp_tasks").update({ label: lb, phase: ph }).eq("id", tl.id); else await sb.from("camp_tasks").insert({ company_id: co.id, cycle_on: cycle, step: "모집", due_on: cycle, label: lb, phase: ph });
        if (ph === "모") applied.push(`모집 달력 ${lb}회차 · 모집 중`);
      }
      const rowR = { company_id: co.id, cycle_on: cycle, round_no: roundNo, round_label: roundNo ? String(roundNo) : null, teams: co.camp_teams || rows.length, recruit_on: cycle, deadline, state: "진행", rn_campaign_id: rid };
      await releaseMove(); // 예전 저장분(다른 회차)에서 캠페인 연결을 먼저 풀어야 rn_campaign_id 중복 없이 저장됨
      const saved = round ? (await sb.from("rounds").update(rowR).eq("id", round.id).select("id").single()) : (await sb.from("rounds").insert(rowR).select("id").single());
      if (saved.error) { results.push({ ...out, status: "error", company: co.name, msg: "회차 저장 실패: " + saved.error.message }); continue; }
      const roundId = saved.data.id;
      const ins = await putRoster(co.id, roundId, rows, moveOld);
      if (ins.error) { results.push({ ...out, status: "error", company: co.name, msg: "명단 저장 실패: " + ins.error.message }); continue; }
      await sb.from("company_events").insert({ company_id: co.id, actor: k.user_id, kind: "system", body: `리뷰노트 명단 ${rows.length}명 ${prev ? "갱신" : moveFrom ? "옮겨 저장" : "저장"} (북마크 · 캠페인 ${rid} · ${roundNo ? roundNo + "회차 · " : ""}발표 ${ann.slice(5)}${applied.length ? " · 달력 " + applied.join(", ") : ""}${takeover.length ? " · " + takeover.join(", ") : ""})` });
      results.push({ ...out, cancelled: rows.filter((r: any) => r.cancelled).length, status: prev || moveFrom ? "updated" : "saved", company: co.name + (roundNo ? "" : " · 회차 직접 입력"), round_no: roundNo, posts: ins.m?.posts || 0, ...((prev || takeover.length) && (mergeMsg(ins.m) || takeover.length) ? { msg: [...takeover, mergeMsg(ins.m)].filter(Boolean).join(" — ") } : {}), cycle, announce: ann, deadline, applied: applied.join(" · "), nick: rows.filter((r: any) => r.nickname).length, notes: rows.filter((r: any) => r.note).length, link: linkOf(co.id, cycle!) });
    }
    // v9: 예전 북마크(bm 없음)는 회차 드롭다운·'＋ 추가 명단 생성'이 없음 → 결과마다 다시 설치 안내 (예전 북마크도 msg는 그대로 보여 줌)
    if (!(Number(body.bm) >= 11)) results.forEach((r) => { r.msg = "⚠ 예전 북마크입니다 — CRM 체험단 명단 탭 [리뷰노트 북마크 설치]로 다시 설치하면 '＋ 보충 명단'·취소 인원 가져오기가 됩니다. " + (r.msg || ""); });
    console.log("RN_IMPORT", admin.name, results.map((r) => `${r.id}:${r.status}`).join(" "));
    return json({ by: admin.name, results });
  } catch (e) {
    console.error("RN_IMPORT", e);
    return json({ error: "서버 오류" }, 500);
  }
});
