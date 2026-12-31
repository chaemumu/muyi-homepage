// muyi 일정 위젯 (Scriptable, 무료) — CRM 캘린더의 내 일정을 홈 화면에 보여 줍니다. 읽기 전용.
// 구글 캘린더 위젯처럼: 요일·날짜 크게 → 대기 중 할 일 줄 → 다음 일정 색 카드(제목·시간).
// CRM 사이드바 [폰 위젯]에서 [아이폰용 스크립트 복사]로 받으면 아래 TOKEN이 자동으로 채워집니다. 남에게 공유하지 마세요.
const TOKEN = "__TOKEN__";
const API = "https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/widget-events?t=";
const OPEN = "https://www.muyi.co.kr/admin#content"; // 탭하면 CRM 캘린더

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const fam = config.widgetFamily || "medium";
const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
const dowOf = (s) => DOW[new Date(s + "T00:00:00+09:00").getDay()];

async function load() {
  try {
    const r = new Request(API + encodeURIComponent(TOKEN));
    const j = await r.loadJSON();
    if (r.response.statusCode !== 200) return { error: j.error || "불러오지 못했습니다" };
    return j;
  } catch (e) { return { error: "인터넷 연결을 확인하세요" }; }
}

const ink = Color.dynamic(new Color("#111111"), new Color("#F5F5F5"));
const sub = Color.dynamic(new Color("#5F6368"), new Color("#A1A1AA"));
const pillBg = Color.dynamic(new Color("#EEF0F4"), new Color("#2C2C2E"));

function card(parent, x, today, compact) {
  const s = parent.addStack(); s.layoutVertically(); s.setPadding(6, 9, 6, 9); s.cornerRadius = 10;
  const c = !x.color || x.color.toUpperCase() === "#FFFFFF" ? "#71717A" : x.color;
  s.backgroundColor = new Color(c);
  const t = s.addText(x.title); t.font = Font.boldSystemFont(compact ? 12 : 13); t.textColor = Color.white(); t.lineLimit = compact ? 1 : 2;
  const when = (x.start === today ? "오늘" : `${md(x.start)}(${dowOf(x.start)})`) + (x.end !== x.start ? `~${md(x.end)}` : "") + (x.time ? " " + x.time : "");
  const d = s.addText(when); d.font = Font.systemFont(11); d.textColor = new Color("#FFFFFF", 0.9); d.lineLimit = 1;
  return s;
}

const w = new ListWidget();
w.url = OPEN;
w.backgroundColor = Color.dynamic(new Color("#FFFFFF"), new Color("#1C1C1E"));
w.setPadding(12, 12, 12, 12);
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
const data = await load();

if (data.error) {
  const h = w.addText("muyi 일정"); h.font = Font.boldSystemFont(13); h.textColor = new Color("#4A50D6");
  w.addSpacer(6);
  const t = w.addText(data.error); t.font = Font.systemFont(13); t.textColor = sub;
} else {
  const today = data.today;
  const rest = data.items.filter((x) => !x.done); // 끝낸 일정은 빼고, 오늘 → 가까운 순
  const nTodo = data.todos ? data.todos.n : 0;
  const date = (parent) => {
    const col = parent.addStack(); col.layoutVertically();
    const d = col.addText(dowOf(today) + "요일"); d.font = Font.systemFont(13); d.textColor = sub;
    const n = col.addText(String(+today.slice(8))); n.font = Font.systemFont(40); n.textColor = ink; n.minimumScaleFactor = 0.8;
    return col;
  };
  const todoPill = (parent) => {
    const p = parent.addStack(); p.centerAlignContent(); p.setPadding(5, 9, 5, 9); p.cornerRadius = 12; p.backgroundColor = pillBg;
    const t = p.addText(nTodo ? `대기 중 할 일 ${nTodo}개` : "대기 중 할 일 없음"); t.font = Font.systemFont(12); t.textColor = ink; t.lineLimit = 1;
  };
  if (fam === "small") {
    date(w); w.addSpacer(6); todoPill(w); w.addSpacer(6);
    if (rest.length) card(w, rest[0], today, true); else { const t = w.addText("다음 일정 없음"); t.font = Font.systemFont(12); t.textColor = sub; }
  } else {
    const row = w.addStack(); row.topAlignContent();
    const left = row.addStack(); left.layoutVertically(); left.size = new Size(fam === "medium" ? 120 : 130, 0);
    date(left); left.addSpacer(8); todoPill(left);
    row.addSpacer(10);
    const right = row.addStack(); right.layoutVertically(); right.spacing = 5;
    const max = fam === "medium" ? 2 : 6;
    if (!rest.length) { const t = right.addText("앞으로 2주 일정이 없습니다"); t.font = Font.systemFont(13); t.textColor = sub; }
    rest.slice(0, max).forEach((x) => card(right, x, today, false));
    if (rest.length > max) { const t = right.addText(`외 ${rest.length - max}건`); t.font = Font.systemFont(11); t.textColor = sub; }
  }
}
if (config.runsInWidget) Script.setWidget(w);
else if (fam === "small") await w.presentSmall(); else await w.presentMedium();
Script.complete();
