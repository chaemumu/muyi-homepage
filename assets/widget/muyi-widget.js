// muyi 일정 위젯 로더 (Scriptable, 무료) — 한 번 붙여넣으면 끝. 모양은 서버(render.js)에서 받아와서 앞으로 모양이 바뀌어도 다시 붙여넣을 필요가 없습니다.
// CRM 사이드바 [폰 위젯]에서 [아이폰용 스크립트 복사]로 받으면 아래 TOKEN이 자동으로 채워집니다. 남에게 공유하지 마세요. (읽기 전용 코드)
const LOADER_V = 1; // 로더 버전 — 모양 파일이 더 새 로더를 요구하면 "다시 복사" 안내가 뜹니다
const TOKEN = "__TOKEN__";
const API = "https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/widget-events?t=";
const RENDER = "https://www.muyi.co.kr/assets/widget/render.js"; // 같은 도메인 파일만 사용

const fm = FileManager.local();
const cache = fm.joinPath(fm.documentsDirectory(), "muyi-widget-render.js");
let code = null;
try {
  const r = new Request(RENDER + "?t=" + Date.now()); r.timeoutInterval = 8;
  const t = await r.loadString();
  if (r.response.statusCode === 200 && t.startsWith("// muyi-render")) { code = t; fm.writeString(cache, t); }
} catch (e) {}
if (!code && fm.fileExists(cache)) code = fm.readString(cache); // 인터넷이 안 되면 마지막으로 받은 모양

if (!code) {
  const w = new ListWidget(); w.url = "https://www.muyi.co.kr/admin#content";
  const t = w.addText("muyi 일정: 모양 파일을 받지 못했습니다. 인터넷을 확인해 주세요."); t.font = Font.systemFont(12);
  if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall();
} else {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction("TOKEN", "API", "LOADER_V", code)(TOKEN, API, LOADER_V);
}
Script.complete();
