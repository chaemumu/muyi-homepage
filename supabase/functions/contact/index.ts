import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { zipSync, strToU8 } from 'npm:fflate@0.8.2';

// Supabase Edge Function secrets에서만 읽는다 (코드에 키를 두지 않음)
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const TO_EMAIL = 'info@muyi.co.kr';
// 박람회 무료 이벤트(expo-event.html) 신청은 담당자도 함께 받는다
// ryan@muyi.co.kr은 메일함이 없어 수신이 안 됨(2026-12-15 확인) → 실제 받는 주소로
const EXPO_CC = ['stkdwh0@daum.net'];
// 박람회 계정 진단(/expo-event 진단 신청, source 'expo-diagnosis') 값: 알려진 키만, 길이 제한
const DIAG_TYPES = ['place', 'insta'];
// 광고 성과 추적용. 알려진 키만, 길이 제한해서 저장
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
// 클릭ID/쿠키: 메타 Conversions API·구글 오프라인 전환에서 리드를 광고 클릭과 매칭할 때 쓴다
const CLICK_KEYS = ['fbclid', 'gclid', 'fbp', 'fbc'];
// 유입 추적(2026-12-31~): 네이버 검색광고 파라미터 + 어디서 왔는지(referrer 주소·경로) + 처음 들어온 페이지
const NAVER_KEYS = ['n_media', 'n_query', 'n_keyword', 'n_rank', 'n_ad', 'n_ad_group', 'n_campaign_type', 'NaPm'];
function cleanTrace(src: unknown, pageUrl?: string) {
  const t = (src && typeof src === 'object' ? src : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const n = pickStrings(t.n, NAVER_KEYS, 200);
  const out: Record<string, unknown> = {};
  if (str(t.ref, 300)) out.ref = str(t.ref, 300);
  if (str(t.landing, 300)) out.landing = str(t.landing, 300);
  if (Object.keys(n).length) out.n = n;
  if (pageUrl) out.page = pageUrl.split('?')[0].slice(0, 300);
  return out;
}

// 메타 Conversions API: 무이 비즈니스 데이터 세트 'MUYI Website'. 토큰이 없으면 전송을 건너뛴다.
const META_PIXEL_ID = '1587710412407596';
const META_GRAPH_VERSION = 'v23.0';

// '통화 없이 리포트만' 신청 표시(로컬 폼이 message 맨 앞에 붙임). 알림 메일에 전화 금지·발송 기한을 적는다.
// AI 1차 통화 예약은 2026-12-31 기능 중단으로 제거 — 새 문의는 call_status를 쓰지 않는다.
const NO_CALL_MARK = '[통화 없이 리포트만 요청]';

function pickStrings(src: unknown, keys: string[], max: number) {
  const out: Record<string, string> = {};
  if (src && typeof src === 'object') {
    for (const k of keys) {
      const v = (src as Record<string, unknown>)[k];
      if (typeof v === 'string' && v) out[k] = v.slice(0, max);
    }
  }
  return out;
}

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 010-1234-5678 -> 821012345678 (메타 규격: 국가번호 포함, 숫자만)
function normalizeKrPhone(phone: string) {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('82')) return d;
  return d.startsWith('0') ? '82' + d.slice(1) : d;
}

// 브라우저 픽셀과 같은 event_id로 보내야 메타가 중복을 제거한다. 실패해도 문의 접수는 막지 않는다.
async function sendMetaLead(req: Request, p: { eventId: string; pageUrl?: string; phone?: string; email?: string; click: Record<string, string>; source?: string }) {
  const token = Deno.env.get('META_CAPI_TOKEN');
  if (!token) { console.log('META_CAPI_SKIP no token'); return; }
  const ph = normalizeKrPhone(p.phone || '');
  const user_data: Record<string, unknown> = {
    client_ip_address: (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || undefined,
    client_user_agent: req.headers.get('user-agent') || undefined,
    ...(ph ? { ph: [await sha256(ph)] } : {}),
    ...(p.email ? { em: [await sha256(String(p.email).trim().toLowerCase())] } : {}),
    ...(p.click.fbc ? { fbc: p.click.fbc } : {}),
    ...(p.click.fbp ? { fbp: p.click.fbp } : {}),
  };
  const testCode = Deno.env.get('META_TEST_EVENT_CODE');
  const payload = {
    data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      event_id: p.eventId,
      action_source: 'website',
      ...(p.pageUrl ? { event_source_url: p.pageUrl } : {}),
      user_data,
      custom_data: { content_name: p.source || 'contact' },
    }],
    ...(testCode ? { test_event_code: testCode } : {}),
  };
  try {
    const r = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok) console.log('META_CAPI_OK', p.eventId, JSON.stringify(body));
    else console.error('META_CAPI_ERROR', r.status, JSON.stringify(body));
  } catch (e) {
    console.error('META_CAPI_ERROR', String(e));
  }
}

// 장애 알림(카카오워크, notify-alert). 알림 실패가 문의 응답을 막지는 않는다.
async function alertFail(title: string, detail: string, lead: Record<string, unknown> | null) {
  try {
    await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-alert`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ system: '홈페이지 문의', title, detail: String(detail || '').slice(0, 400), lead }),
    });
  } catch (e) {
    console.error('ALERT_CALL_ERROR', String(e));
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function escapeHtml(s: string) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

const safeName = (s: string) => String(s).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);

type FileMeta = { path: string; name: string; size?: number; url?: string };

type EmailPayload = {
  name: string; email?: string; phone?: string; type?: string; message: string;
  org?: string; budget?: string; duration?: string; source?: string; receivedAt: string;
  files?: FileMeta[]; fileDays: number; brand: { color: string; accentBg: string };
  zipUrl?: string; crmUrl?: string;
};

function buildEmailHtml(p: EmailPayload) {
  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:14px 0;border-bottom:1px solid #eef0f4;font:600 13px/1.4 -apple-system,'Noto Sans KR',sans-serif;color:#8a8fa3;width:96px;vertical-align:top">${label}</td>
      <td style="padding:14px 0;border-bottom:1px solid #eef0f4;font:500 15px/1.5 -apple-system,'Noto Sans KR',sans-serif;color:#151726">${value}</td>
    </tr>`;

  const fileLinks = (p.files || []).length
    ? (p.files || []).map((f) => `<a href="${f.url}" style="color:${p.brand.color};text-decoration:underline;font-weight:600">${escapeHtml(f.name)}</a>`).join('<br>')
    : '';

  const rows = [
    row('이름', escapeHtml(p.name)),
    p.org ? row('회사/기관', escapeHtml(p.org)) : '',
    p.email ? row('이메일', escapeHtml(p.email)) : '',
    p.phone ? row('연락처', `<span style="font-weight:700">${escapeHtml(p.phone)}</span>`) : '',
    p.duration ? row('희망 기간', escapeHtml(p.duration)) : '',
    p.budget ? row('월 예산', escapeHtml(p.budget)) : '',
    fileLinks ? row('첨부파일', fileLinks + `<div style="margin-top:4px;font:500 11px/1.5 -apple-system,'Noto Sans KR',sans-serif;color:#a5a9b8">다운로드 링크는 ${p.fileDays}일간 유효합니다</div>`) : '',
    row('접수 시각', escapeHtml(p.receivedAt)),
  ].join('');

  const btnStyle = `display:block;text-align:center;background:${p.brand.color};color:#fff;text-decoration:none;font:700 15px/1 -apple-system,'Noto Sans KR',sans-serif;padding:15px;border-radius:10px`;
  // 박람회 건은 전화 버튼 대신 자료(홍보문구 txt + 이미지) 일괄 다운로드
  const ctaBtn = p.source === 'expo-event'
    ? (p.zipUrl ? `<a href="${p.zipUrl}" style="${btnStyle}">전체 자료 다운로드 (ZIP)</a><div style="margin-top:8px;text-align:center;font:500 11px/1.5 -apple-system,'Noto Sans KR',sans-serif;color:#a5a9b8">홍보문구 텍스트 + 이미지 · ${p.fileDays}일간 유효</div>` : '')
    : p.crmUrl
    ? `<a href="${p.crmUrl}" style="${btnStyle}">CRM에서 문의 열기</a>`
    : p.email
    ? `<a href="mailto:${escapeHtml(p.email)}" style="${btnStyle}">메일 보내기</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3f4f8">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(p.name)}님이 MUYI에 문의를 남겼습니다.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(20,20,40,.06)">

        <tr><td style="background:${p.brand.color};padding:24px 32px">
          <img src="https://www.muyi.co.kr/assets/email-logo-white.png" alt="MUYI" width="92" height="22" style="display:block;width:92px;height:22px;border:0">
          <span style="display:block;margin-top:8px;font:500 12px/1.4 -apple-system,'Noto Sans KR',sans-serif;color:rgba(255,255,255,.8)">새 문의 알림</span>
        </td></tr>

        <tr><td style="padding:32px 32px 8px">
          <span style="display:inline-block;padding:4px 10px;border-radius:6px;background:${p.brand.accentBg};color:${p.brand.color};font:700 12px/1 -apple-system,'Noto Sans KR',sans-serif">${escapeHtml(p.type || '일반 문의')}</span>
          <h1 style="margin:14px 0 4px;font:800 22px/1.35 -apple-system,'Noto Sans KR',sans-serif;color:#151726;letter-spacing:-.02em">${escapeHtml(p.name)}님이 문의했어요</h1>
          <p style="margin:0;font:500 14px/1.6 -apple-system,'Noto Sans KR',sans-serif;color:#8a8fa3">${String(p.message || '').startsWith(NO_CALL_MARK) ? '전화하지 말고, 영업일 기준 2일 안에 리포트를 보내주세요.' : '영업일 기준 24시간 내에 연락주세요.'}</p>
        </td></tr>

        <tr><td style="padding:8px 32px 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
        </td></tr>

        ${p.message ? `<tr><td style="padding:20px 32px 4px">
          <div style="background:#f8f9fc;border-radius:12px;padding:18px 20px">
            <div style="font:700 12px/1 -apple-system,'Noto Sans KR',sans-serif;color:#8a8fa3;margin-bottom:8px">문의 내용</div>
            <div style="font:500 14px/1.7 -apple-system,'Noto Sans KR',sans-serif;color:#151726;white-space:pre-wrap">${escapeHtml(p.message)}</div>
          </div>
        </td></tr>` : ''}

        ${ctaBtn ? `<tr><td style="padding:24px 32px 32px">${ctaBtn}</td></tr>` : '<tr><td style="padding:8px"></td></tr>'}

        <tr><td style="padding:20px 32px;background:#f8f9fc;border-top:1px solid #eef0f4">
          <p style="margin:0 0 6px;font:700 12px/1.5 -apple-system,'Noto Sans KR',sans-serif;color:#151726">주식회사 무이코퍼레이션</p>
          <p style="margin:0;font:500 11px/1.7 -apple-system,'Noto Sans KR',sans-serif;color:#a5a9b8">
            대표 이채원 · 사업자등록번호 481-81-02827<br>
            info@muyi.co.kr · 070-8833-8210<br>
            본 메일은 muyi.co.kr 웹사이트${p.source ? ` (${escapeHtml(p.source)})` : ''} 문의 접수에 따라 자동 발송되었습니다.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildEmailText(p: EmailPayload) {
  return [
    `[MUYI 새 문의] ${p.type || '일반 문의'}`,
    ``,
    `이름: ${p.name}`,
    p.org ? `회사/기관: ${p.org}` : null,
    p.email ? `이메일: ${p.email}` : null,
    p.phone ? `연락처: ${p.phone}` : null,
    p.duration ? `희망 기간: ${p.duration}` : null,
    p.budget ? `월 예산: ${p.budget}` : null,
    p.crmUrl ? `CRM에서 열기: ${p.crmUrl}` : null,
    p.zipUrl ? `전체 자료 다운로드(ZIP): ${p.zipUrl}` : null,
    (p.files || []).length ? `첨부파일:\n${(p.files || []).map((f) => `- ${f.name}: ${f.url}`).join('\n')}` : null,
    `접수 시각: ${p.receivedAt}`,
    p.message ? `\n문의 내용:\n${p.message}` : null,
    ``,
    `—`,
    `주식회사 무이코퍼레이션 | 대표 이채원 | 사업자등록번호 481-81-02827`,
    `info@muyi.co.kr | 070-8833-8210`,
  ].filter((l) => l !== null).join('\n');
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

// 박람회 중복 신청 막기: 같은 박람회 · 같은 프로그램(source)에 연락처(숫자) 또는 브랜드명(공백·대소문자 무시)이 같으면 중복
// 진단은 플레이스·인스타 중 1개만 받으므로 종류와 상관없이 1회
const digits = (v: unknown) => String(v || '').replace(/\D/g, '');
const normName = (v: unknown) => String(v || '').replace(/\s+/g, '').toLowerCase();
// deno-lint-ignore no-explicit-any
async function expoDuplicate(sb: any, source: string, expo: string, phone: unknown, company: unknown): Promise<boolean> {
  const p = digits(phone), c = normName(company);
  if (!expo || (!p && !c)) return false;
  const { data, error } = await sb.from('contacts').select('phone, meta')
    .eq('source', source).eq('meta->>expo', expo).limit(2000);
  if (error) { console.error('DUP_CHECK_ERROR', JSON.stringify(error)); return false; } // 확인 실패 시 접수는 막지 않음
  // deno-lint-ignore no-explicit-any
  return (data || []).some((r: any) => (p && digits(r.phone) === p) || (c && normName(r.meta?.org) === c));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // 폼은 항상 POST. 구글 광고 크롤러(AdsBot-Google) 등이 GET으로 열어보는 건 장애가 아니므로 알림 없이 거절
  if (req.method !== 'POST') {
    return json({ error: 'POST only' }, 405);
  }

  // 본문이 비었거나 JSON이 아니면 잘못된 요청(400) — 서버 장애 아님, 알림 없음
  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: '잘못된 요청 형식' }, 400);
  }
  if (!body || typeof body !== 'object') {
    return json({ error: '잘못된 요청 형식' }, 400);
  }

  // 장애 알림에 담을 고객 정보 (본문 파싱 후 채움)
  let lead: Record<string, unknown> | null = null;

  try {
    const {
      name, email, phone, type, message, source, company, business, project, budget,
      duration, files, expo, hashtags, instagram, consents, utm, click, trace, event_id, page_url,
      place_url, diag,
    } = body;
    lead = { name, phone, email, type, source };
    const org = company || business || project || null;
    const isExpo = source === 'expo-event';
    const isDiag = source === 'expo-diagnosis';
    // 진단 신청 값 정리 (프론트 검증과 별개로 서버에서도)
    const str = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const strs = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean).slice(0, 10) : []);
    const cleanDiag = isDiag && diag && typeof diag === 'object'
      ? {
        types: strs(diag.types).filter((t) => DIAG_TYPES.includes(t)),
        goal: str(diag.goal), concerns: strs(diag.concerns), ops: str(diag.ops), budget: str(diag.budget),
      }
      : null;
    const placeUrl = isDiag && /^https?:\/\//i.test(str(place_url, 500)) ? str(place_url, 500) : '';

    // 박람회 신청 전 중복 확인(check:true) — 저장·메일 없이 결과만. 중복이어도 200(모니터 장애 알림 방지)
    if ((isExpo || isDiag) && body.check === true) {
      const sbc = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      return json({ ok: true, duplicate: await expoDuplicate(sbc, source, String(expo || ''), phone, company) });
    }

    if (!name || (!email && !phone)) {
      return json({ error: '이름과 연락처(이메일 또는 전화) 중 하나는 필수입니다' }, 400);
    }
    if (isExpo && (!company || !phone || !expo || !instagram || !message || !Array.isArray(hashtags) || !hashtags.length || !consents?.privacy || !consents?.content)) {
      return json({ error: '박람회 신청 필수 항목이 누락되었습니다' }, 400);
    }
    if (isDiag && (!company || !phone || !expo || !consents?.privacy || !cleanDiag?.types.length)) {
      return json({ error: '계정 진단 신청 필수 항목이 누락되었습니다' }, 400);
    }

    const cleanUtm = pickStrings(utm, UTM_KEYS, 100);
    const cleanClick = pickStrings(click, CLICK_KEYS, 500);
    const eventId = typeof event_id === 'string' ? event_id.slice(0, 100) : '';
    const pageUrl = typeof page_url === 'string' && /^https?:\/\//.test(page_url) ? page_url.slice(0, 1000) : undefined;
    const cleanTraceVal = cleanTrace(trace, pageUrl);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // 박람회 같은 프로그램 중복 신청: 저장·메일 없이 duplicate 응답(200 — 모니터 장애 알림 방지)
    if ((isExpo || isDiag) && await expoDuplicate(supabase, source, String(expo || ''), phone, company)) {
      return json({ ok: false, duplicate: true, error: '이미 신청하신 프로그램입니다' });
    }

    // 업로드된 첨부파일은 비공개 버킷에 있으므로 서명 URL을 발급해 이메일에 담는다.
    // 박람회 이미지는 게시물 작업까지 시간이 걸려 30일, 일반 문의는 7일.
    const fileDays = isExpo ? 30 : 7;
    const brandName = isExpo ? safeName(company) : '';
    let signedFiles: FileMeta[] = [];
    if (Array.isArray(files) && files.length) {
      const paths = files
        .filter((f: FileMeta) => f && typeof f.path === 'string')
        .slice(0, 5); // 프론트 검증과 별개로 서버에서도 최대 5개로 제한
      const results = await Promise.all(
        paths.map(async (f: FileMeta, i: number) => {
          const { data, error } = await supabase.storage
            .from('attachments')
            .createSignedUrl(f.path, 60 * 60 * 24 * fileDays);
          if (error) {
            console.error('SIGN_URL_ERROR', f.path, JSON.stringify(error));
            return null;
          }
          // 박람회는 파일명을 '브랜드명_순번'으로 보여줘서 메일에서 바로 구분되게
          const label = isExpo
            ? `${brandName}_${i + 1}.${(f.path.split('.').pop() || 'jpg').toLowerCase()}`
            : (f.name || f.path.split('/').pop() || 'file');
          return { path: f.path, name: label, url: data.signedUrl };
        })
      );
      signedFiles = results.filter(Boolean) as FileMeta[];
    }

    // 인스타그램 공식 계정이 없는 브랜드는 프론트에서 '없음'으로 보낸다
    const igNone = isExpo && String(instagram).trim() === '없음';
    const igId = isExpo && !igNone
      ? String(instagram).trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, '')
      : '';

    // 박람회: 홍보문구 txt(첫 줄 인스타 아이디) + 이미지를 ZIP 하나로 묶어 저장, 메일엔 다운로드 버튼 하나
    let zipUrl: string | undefined;
    if (isExpo) {
      try {
        const entries: Record<string, Uint8Array> = {};
        // BOM: 윈도우 메모장에서도 한글이 깨지지 않게
        const igLine = igNone ? '(인스타그램 공식 계정 없음)' : `@${igId}`;
        entries[`${brandName}_홍보문구.txt`] = strToU8('﻿' + `${igLine}\r\n\r\n${String(message).replace(/\r?\n/g, '\r\n')}`);
        await Promise.all(signedFiles.map(async (f) => {
          const { data, error } = await supabase.storage.from('attachments').download(f.path);
          if (error || !data) { console.error('ZIP_DL_ERROR', f.path, JSON.stringify(error)); return; }
          entries[f.name] = new Uint8Array(await data.arrayBuffer());
        }));
        const zip = zipSync(entries, { level: 0 }); // 이미지는 이미 압축돼 있어 무압축으로 충분
        const venue = safeName(String(expo).split('·')[0].trim()).replace(/_/g, '');
        const zipName = `${brandName}_${venue}.zip`;
        const zipPath = `contact/expo-zip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`;
        const { error: upErr } = await supabase.storage.from('attachments')
          .upload(zipPath, zip, { contentType: 'application/zip' });
        if (upErr) throw upErr;
        const { data: s, error: sErr } = await supabase.storage.from('attachments')
          .createSignedUrl(zipPath, 60 * 60 * 24 * fileDays, { download: zipName });
        if (sErr) throw sErr;
        zipUrl = s.signedUrl;
      } catch (e) {
        // ZIP 실패해도 개별 이미지 링크 + 본문 홍보문구는 메일에 남으므로 발송은 계속
        console.error('ZIP_ERROR', e);
      }
    }

    const { data: inserted, error: insertError } = await supabase.from('contacts').insert({
      name, email: email || null, phone: phone || null, type: type || null,
      message: message || '', source: source || null,
      meta: {
        duration: duration || null, budget: budget || null, org: org || null, files: files || null,
        ...(Object.keys(cleanUtm).length ? { utm: cleanUtm } : {}),
        ...(Object.keys(cleanClick).length ? { click: cleanClick } : {}),
        ...(Object.keys(cleanTraceVal).length ? { trace: cleanTraceVal } : {}),
        ...(eventId ? { event_id: eventId } : {}),
        ...(consents ? { consents } : {}),
        ...(isExpo ? { expo, hashtags, instagram, consents } : {}),
        ...(isDiag ? { expo, instagram: str(instagram) || null, place_url: placeUrl || null, diag: cleanDiag, consents } : {}),
      },
    }).select('id').maybeSingle();
    if (insertError) {
      console.error('INSERT_ERROR', JSON.stringify(insertError));
      await alertFail('문의 DB 저장 실패 (CRM 미등록)', insertError.message || JSON.stringify(insertError), lead);
    }

    // 픽셀이 심어진 폼(event_id를 보내는 폼)만 서버 전환을 보낸다. 메타 제공(선택 동의)에 동의하지 않은 문의는 보내지 않는다
    if (eventId && consents?.meta !== false) {
      await sendMetaLead(req, { eventId, pageUrl, phone, email, click: cleanClick, source });
    }

    const isB2B = source === 'index-b2b-contact';
    const brand = isB2B
      ? { color: '#1E10C7', accentBg: '#EEF0FF' }
      : { color: '#EE4E00', accentBg: '#FFF1E8' };

    // 박람회 신청도 로컬비즈니스 문의와 같은 메일 양식을 쓴다. 박람회 전용 정보는 '문의 내용'에 정리
    let mailMessage = message || '';
    if (isExpo) {
      const tags = (hashtags as string[]).map((t) => '#' + String(t).replace(/^#/, '')).slice(0, 3);
      mailMessage = [
        `참가 박람회: ${expo}`,
        igNone ? `인스타그램: 공식 계정 없음` : `인스타그램: @${igId}  (https://www.instagram.com/${igId}/)`,
        `희망 해시태그: ${tags.map((t, i) => `${i + 1}지망 ${t}`).join(' / ')}`,
        `이미지: ${signedFiles.length}장 (아래 첨부파일 링크, 1번이 대표)`,
        `마케팅·영업 활용 동의: ${consents?.marketing ? '동의' : '미동의'}`,
        ``,
        `[홍보 문구]`,
        String(message),
      ].join('\n');
    } else if (isDiag) {
      // 진단 항목은 프론트가 보낸 message에 정리돼 있음 → 박람회·뉴스레터만 앞에 붙인다
      mailMessage = [
        `참가 박람회: ${expo}`,
        `뉴스레터 수신 동의: ${consents?.newsletter ? '동의' : '미동의'}`,
        ``,
        String(message || ''),
      ].join('\n');
    }

    const receivedAt = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
    const emailPayload: EmailPayload = {
      name, email, phone, type, message: mailMessage, org, budget, duration, source, receivedAt,
      files: signedFiles, fileDays, brand, zipUrl,
      crmUrl: inserted?.id ? `https://www.muyi.co.kr/admin?lead=${encodeURIComponent(String(inserted.id))}` : undefined,
    };

    if (!RESEND_API_KEY) {
      // 시크릿 누락: DB 저장은 됐으므로 문의는 유실되지 않음. 로그로 알림
      console.error('RESEND_API_KEY_MISSING');
      await alertFail('문의 알림 메일 미발송 (RESEND_API_KEY 누락)', '', lead);
      if (isExpo) return json({ error: '메일 발송 실패' }, 502);
      return json({ ok: true });
    }

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'MUYI 알림 <noreply@muyi.co.kr>',
        to: [TO_EMAIL],
        ...(isExpo || isDiag ? { cc: EXPO_CC } : {}),
        reply_to: email || undefined,
        // 박람회 건은 제목 앞 태그로 받은편지함에서 바로 필터링
        // 박람회 이벤트(/expo-event) 두 프로그램은 같은 머리말로 묶어서 받은편지함에서 한 번에 거른다
        subject: isExpo
          ? `[무이-Expo Event] 인스타그램 홍보 · ${company} · ${expo}`
          : isDiag
          ? `[무이-Expo Event] 계정 진단 · ${company} · ${expo}`
          : `[MUYI 새 문의] ${name} · ${type || '일반 문의'}`,
        html: buildEmailHtml(emailPayload),
        text: buildEmailText(emailPayload),
      }),
    });

    const resendBody = await emailRes.json().catch(() => ({}));
    if (!emailRes.ok) {
      console.error('RESEND_ERROR', JSON.stringify(resendBody));
      await alertFail('문의 알림 메일 발송 실패', `HTTP ${emailRes.status} ${JSON.stringify(resendBody)}`, lead);
      if (isExpo) return json({ error: '메일 발송 실패' }, 502);
    } else {
      // 발송 추적용: Resend 대시보드에서 이 id로 전달 상태 확인 가능
      console.log('RESEND_OK', source || '-', zipUrl ? 'zip' : 'nozip', JSON.stringify(resendBody));
    }

    return json({ ok: true });
  } catch (err) {
    console.error('CAUGHT_ERROR', err);
    await alertFail('문의 처리 서버 오류', String(err), lead);
    return json({ error: '서버 오류' }, 500);
  }
});
