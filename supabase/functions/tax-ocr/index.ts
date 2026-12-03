import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@0.68";

// 정산: 전자세금계산서(PDF·이미지) → 항목 추출. 저장은 하지 않는다(화면에서 확인 후 tax_invoices에 직접 저장).
// verify_jwt=true + is_master(): 대표(마스터)만 호출 가능. XML은 브라우저에서 직접 파싱하므로 이 함수를 거치지 않는다.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const FIELDS = {
  approval_no: "승인번호 (24자리 숫자, 하이픈 제거). 없으면 null",
  issue_date: "작성일자(발행일) YYYY-MM-DD",
  supplier_brn: "공급자 사업자등록번호 000-00-00000",
  supplier_name: "공급자 상호",
  buyer_brn: "공급받는자 사업자등록번호 000-00-00000",
  buyer_name: "공급받는자 상호",
  buyer_email: "공급받는자 이메일 주소 (문서에 적힌 경우만, 없으면 null)",
  item: "품목 (여러 개면 첫 번째 품목 + ' 외')",
} as const;
const NUMS = { supply_won: "공급가액 합계(원, 정수)", vat_won: "세액 합계(원, 정수)", total_won: "합계금액(원, 정수)" } as const;

const SCHEMA = {
  type: "object",
  properties: {
    is_tax_invoice: { type: "boolean", description: "한국 (전자)세금계산서이면 true" },
    ...Object.fromEntries(Object.entries(FIELDS).map(([k, d]) => [k, { type: ["string", "null"], description: d }])),
    ...Object.fromEntries(Object.entries(NUMS).map(([k, d]) => [k, { type: ["number", "null"], description: d }])),
    unclear: { type: "array", items: { type: "string" }, description: "글자가 흐려 확신할 수 없는 항목 키 목록" },
  },
  required: ["is_tax_invoice", ...Object.keys(FIELDS), ...Object.keys(NUMS), "unclear"],
  additionalProperties: false,
};

const SYSTEM = `한국 전자세금계산서(PDF 또는 이미지)에서 항목을 읽어 JSON으로 돌려주세요.
- 문서에 적힌 값을 그대로 옮기고, 없는 항목은 null. 추측해서 채우지 마세요.
- 금액은 쉼표 없는 숫자(원). 날짜는 YYYY-MM-DD, 사업자등록번호는 000-00-00000.
- 공급자(발행한 쪽)와 공급받는자(받는 쪽)를 바꾸지 마세요.
- 흐릿해서 확신이 없으면 읽은 값을 넣고 unclear에 키를 적습니다.
- 세금계산서가 아니면 is_tax_invoice=false, 나머지는 null.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST만 지원합니다" }, 405);
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser(auth.replace("Bearer ", ""));
    if (!user) return json({ error: "로그인이 필요합니다" }, 401);
    const { data: ok } = await sb.rpc("is_master");
    if (!ok) return json({ error: "대표(마스터)만 사용할 수 있습니다" }, 403);

    const { file_base64, media_type } = await req.json();
    if (typeof file_base64 !== "string" || !file_base64) return json({ error: "파일이 없습니다" }, 400);
    if (file_base64.length > 6_500_000) return json({ error: "파일이 너무 큽니다 (4.5MB 이하)" }, 413);
    const mt = String(media_type || "");
    const isPdf = mt === "application/pdf";
    if (!isPdf && !["image/webp", "image/jpeg", "image/png"].includes(mt)) return json({ error: "PDF 또는 이미지(jpg·png·webp)만 읽을 수 있어요" }, 415);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return json({ error: "AI 키(ANTHROPIC_API_KEY)가 등록되지 않았습니다" }, 503);
    const anthropic = new Anthropic({ apiKey });

    const block = isPdf
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file_base64 } }
      : { type: "image", source: { type: "base64", media_type: mt, data: file_base64 } };
    const msg: any = await anthropic.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 3000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: [block, { type: "text", text: "이 세금계산서의 항목을 추출해 주세요." }] }],
    } as any);

    if (msg.stop_reason === "refusal") return json({ error: "이 파일은 읽을 수 없어요. 다른 파일로 다시 시도해 주세요." }, 422);
    if (msg.stop_reason === "max_tokens") return json({ error: "AI 응답이 중간에 끊겼어요. 다시 시도해 주세요." }, 502);
    const text = (msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    let fields: Record<string, unknown>;
    try { fields = JSON.parse(text); } catch { console.error("TAX_OCR_PARSE", text.slice(0, 300)); return json({ error: "AI 응답을 읽지 못했어요" }, 502); }
    if (!fields.is_tax_invoice) return json({ error: "세금계산서가 아닌 것 같아요" }, 422);
    const n = (k: string) => (typeof fields[k] === "number" ? (fields[k] as number) : null);
    // 합계 검증: 공급가액 + 세액 = 합계
    const sum_ok = n("supply_won") != null && n("vat_won") != null && n("total_won") != null ? n("supply_won")! + n("vat_won")! === n("total_won") : null;
    console.log("TAX_OCR_OK", user.id, JSON.stringify(msg.usage));
    return json({ fields, sum_ok });
  } catch (e) {
    console.error("TAX_OCR_ERROR", e);
    return json({ error: "서버 오류" }, 500);
  }
});
