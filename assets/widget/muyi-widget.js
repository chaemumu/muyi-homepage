// muyi 일정 위젯 (Scriptable, 무료) — CRM 캘린더의 내 일정을 홈 화면에 보여 줍니다. 읽기 전용.
// CRM 사이드바 [폰 위젯]에서 [아이폰용 스크립트 복사]로 받으면 아래 TOKEN이 자동으로 채워집니다. 남에게 공유하지 마세요.
const TOKEN = "__TOKEN__";
const API = "https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/widget-events?t=";
const OPEN = "https://www.muyi.co.kr/admin#content"; // 탭하면 CRM 캘린더

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const fam = config.widgetFamily || "medium";
const MAX = { small: 4, medium: 4, large: 9, extraLarge: 9 }[fam] || 4;
const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
const dow = (s) => DOW[new Date(s + "T00:00:00+09:00").getDay()];

async function load() {
  try {
    const r = new Request(API + encodeURIComponent(TOKEN));
    const j = await r.loadJSON();
    if (r.response.statusCode !== 200) return { error: j.error || "불러오지 못했습니다" };
    return j;
  } catch (e) { return { error: "인터넷 연결을 확인하세요" }; }
}

const w = new ListWidget();
w.url = OPEN;
w.backgroundColor = Color.dynamic(new Color("#FFFFFF"), new Color("#1C1C1E"));
w.setPadding(12, 14, 12, 14);
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

const t1 = Color.dynamic(new Color("#111111"), new Color("#F5F5F5"));
const t2 = Color.dynamic(new Color("#52525B"), new Color("#A1A1AA"));
const data = await load();

const head = w.addText(data.error ? "muyi 일정" : `muyi 일정 · ${md(data.today)}(${dow(data.today)})`);
head.font = Font.boldSystemFont(12); head.textColor = new Color("#4A50D6");
w.addSpacer(4);

if (data.error) {
  const t = w.addText(data.error); t.font = Font.systemFont(13); t.textColor = t2;
} else {
  const items = data.items.filter((x) => !x.done || x.start <= data.today && x.end >= data.today);
  const todays = items.filter((x) => x.start <= data.today && x.end >= data.today);
  const later = items.filter((x) => x.start > data.today);
  if (!items.length) { const t = w.addText("앞으로 2주 일정이 없습니다"); t.font = Font.systemFont(13); t.textColor = t2; }
  const row = (x, showDate) => {
    const s = w.addStack(); s.centerAlignContent(); s.spacing = 6;
    const dot = s.addText("●"); dot.font = Font.systemFont(8); dot.textColor = new Color(x.color || "#71717A");
    const label = (showDate ? `${md(x.start)} ` : "") + (x.time ? x.time.slice(0, 5) + " " : "") + x.title;
    const t = s.addText(label); t.font = Font.systemFont(13); t.lineLimit = 1; t.textColor = x.done ? t2 : t1;
    w.addSpacer(3);
  };
  let n = 0;
  if (todays.length) { const l = w.addText("오늘"); l.font = Font.boldSystemFont(11); l.textColor = t2; for (const x of todays) { if (n++ >= MAX) break; row(x, false); } }
  if (later.length && n < MAX) { const l = w.addText("다가오는 일정"); l.font = Font.boldSystemFont(11); l.textColor = t2; for (const x of later) { if (n++ >= MAX) break; row(x, true); } }
  const more = items.length - Math.min(items.length, n);
  if (more > 0) { const t = w.addText(`외 ${more}건`); t.font = Font.systemFont(11); t.textColor = t2; }
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
