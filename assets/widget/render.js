// muyi-render v1 (min-loader 1) — 위젯 모양. 크기(작게 2x2 / 중간 4x2 / 크게 4x4)를 보고 맞는 모양을 그립니다. 일정 읽기 전용.
if (LOADER_V < 1) { const w = new ListWidget(); w.addText("CRM [폰 위젯]에서 스크립트를 다시 복사해 붙여넣어 주세요"); if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall(); return; }
const OPEN = "https://www.muyi.co.kr/admin#content"; // 탭하면 CRM 캘린더
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const fam = config.widgetFamily || "medium";
// 위젯을 누르면 Scriptable이 이 스크립트를 한 번 실행 → 위젯을 새로고침하고 → CRM 캘린더를 엽니다 (누른 순간 최신 일정으로 갱신)
if (args.queryParameters && args.queryParameters.refresh) { try { WidgetKit.reloadAllTimelines(); } catch (e) {} Safari.open(OPEN); Script.complete(); return; }
const REFRESH_URL = URLScheme.forRunningScript() + (URLScheme.forRunningScript().includes("?") ? "&" : "?") + "refresh=1";
const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
const dowOf = (s) => DOW[new Date(s + "T00:00:00+09:00").getDay()];
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

async function load() {
  try {
    const r = new Request(API + encodeURIComponent(TOKEN)); r.timeoutInterval = 10;
    const j = await r.loadJSON();
    if (r.response.statusCode !== 200) return { error: j.error || "불러오지 못했습니다" };
    return j;
  } catch (e) { return { error: "인터넷 연결을 확인하세요" }; }
}

const ink = Color.dynamic(new Color("#111111"), new Color("#F5F5F5"));
const sub = Color.dynamic(new Color("#5F6368"), new Color("#A1A1AA"));
const pillBg = Color.dynamic(new Color("#EEF0F4"), new Color("#2C2C2E"));
const colorOf = (x) => new Color(!x.color || x.color.toUpperCase() === "#FFFFFF" ? "#71717A" : x.color);
const whenOf = (x, today) => (x.start <= today ? "오늘" : `${md(x.start)}(${dowOf(x.start)})`) + (x.end !== x.start ? `~${md(x.end)}` : "") + (x.time ? " " + x.time : "");

function card(parent, x, today, compact) {
  const s = parent.addStack(); s.layoutVertically(); s.setPadding(6, 9, 6, 9); s.cornerRadius = 10; s.backgroundColor = colorOf(x);
  const t = s.addText(x.title); t.font = Font.boldSystemFont(compact ? 12 : 13); t.textColor = Color.white(); t.lineLimit = compact ? 1 : 2;
  const d = s.addText(whenOf(x, today)); d.font = Font.systemFont(11); d.textColor = new Color("#FFFFFF", 0.9); d.lineLimit = 1;
}

const w = new ListWidget();
w.url = REFRESH_URL;
w.backgroundColor = Color.dynamic(new Color("#FFFFFF"), new Color("#1C1C1E"));
w.setPadding(12, 12, 12, 12);
w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000); // 가능한 한 자주(최소 5분 요청) — 실제 갱신 시각은 iOS가 정함
const data = await load();

if (data.error) {
  const h = w.addText("muyi 일정"); h.font = Font.boldSystemFont(13); h.textColor = new Color("#4A50D6");
  w.addSpacer(6);
  const t = w.addText(data.error); t.font = Font.systemFont(13); t.textColor = sub;
} else {
  const today = data.today;
  const rest = data.items.filter((x) => !x.done);
  const nTodo = data.todos ? data.todos.n : 0;
  const date = (parent, big) => {
    const col = parent.addStack(); col.layoutVertically();
    const d = col.addText(dowOf(today) + "요일"); d.font = Font.systemFont(13); d.textColor = sub;
    const n = col.addText(String(+today.slice(8))); n.font = Font.systemFont(big || 40); n.textColor = ink; n.minimumScaleFactor = 0.8;
    return col;
  };
  const pill = (parent) => {
    const p = parent.addStack(); p.centerAlignContent(); p.setPadding(5, 9, 5, 9); p.cornerRadius = 12; p.backgroundColor = pillBg;
    const t = p.addText(nTodo ? `대기 중 할 일 ${nTodo}개` : "대기 중 할 일 없음"); t.font = Font.systemFont(12); t.textColor = ink; t.lineLimit = 1;
  };
  if (fam === "small") { // ① 작게(정사각형, 앱 4개 자리): 날짜 + 할 일 + 다음 일정 1개
    date(w, 34); w.addSpacer(5); pill(w); w.addSpacer(5);
    if (rest.length) card(w, rest[0], today, true); else { const t = w.addText("다음 일정 없음"); t.font = Font.systemFont(12); t.textColor = sub; }
  } else if (fam === "medium") { // ② 중간(지금 모양, 4x2): 왼쪽 날짜·할 일 / 오른쪽 일정 카드 2개
    const row = w.addStack(); row.topAlignContent();
    const left = row.addStack(); left.layoutVertically(); left.size = new Size(120, 0);
    date(left); left.addSpacer(8); pill(left);
    row.addSpacer(10);
    const right = row.addStack(); right.layoutVertically(); right.spacing = 5;
    if (!rest.length) { const t = right.addText("앞으로 2주 일정이 없습니다"); t.font = Font.systemFont(13); t.textColor = sub; }
    rest.slice(0, 2).forEach((x) => card(right, x, today, false));
    if (rest.length > 2) { const t = right.addText(`외 ${rest.length - 2}건`); t.font = Font.systemFont(11); t.textColor = sub; }
  } else { // ③ 크게(4x4): 위에 날짜·할 일, 아래에 날짜별 일정 목록(오늘 → 가까운 날)
    const top = w.addStack(); top.centerAlignContent();
    date(top, 34); top.addSpacer(); pill(top);
    w.addSpacer(8);
    const groups = []; // [{label, items}]
    for (const x of rest) {
      const key = x.start <= today ? today : x.start;
      let g = groups.find((q) => q.key === key);
      if (!g) { g = { key, label: key === today ? "오늘" : key === addDays(today, 1) ? "내일" : `${md(key)}(${dowOf(key)})`, items: [] }; groups.push(g); }
      g.items.push(x);
    }
    if (!groups.length) { const t = w.addText("앞으로 2주 일정이 없습니다"); t.font = Font.systemFont(13); t.textColor = sub; }
    let rows = 0; const MAX = 8;
    for (const g of groups) {
      if (rows >= MAX) break;
      const l = w.addText(g.label); l.font = Font.boldSystemFont(11); l.textColor = sub; w.addSpacer(2);
      for (const x of g.items) {
        if (rows++ >= MAX) break;
        const r = w.addStack(); r.centerAlignContent(); r.spacing = 7; r.size = new Size(0, 20);
        const bar = r.addStack(); bar.size = new Size(4, 16); bar.cornerRadius = 2; bar.backgroundColor = colorOf(x);
        const t = r.addText((x.time ? x.time.slice(0, 5) + "  " : "") + x.title); t.font = Font.systemFont(13); t.textColor = ink; t.lineLimit = 1;
        w.addSpacer(2);
      }
      w.addSpacer(3);
    }
    const left = rest.length - Math.min(rest.length, rows);
    if (left > 0) { const t = w.addText(`외 ${left}건`); t.font = Font.systemFont(11); t.textColor = sub; }
  }
}
if (config.runsInWidget) Script.setWidget(w);
else if (fam === "small") await w.presentSmall(); else if (fam === "large") await w.presentLarge(); else await w.presentMedium();
