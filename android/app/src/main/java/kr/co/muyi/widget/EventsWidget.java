package kr.co.muyi.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** 구글 캘린더 위젯처럼: 요일·큰 날짜 / 대기 중 할 일 / 다음 일정 색 카드. 크기별 3종(작게·중간·크게)이 한 번 받은 데이터를 같이 그림 */
public class EventsWidget extends AppWidgetProvider {
  static final int[] CARDS = { R.id.r0, R.id.r1, R.id.r2 };
  static final int[] ROWS = { R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5, R.id.r6, R.id.r7 };
  static final String[] DOW = { "일", "월", "화", "수", "목", "금", "토" };
  static final long TICK = 15 * 60 * 1000L;

  @Override public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    final PendingResult pr = goAsync();
    final Context app = ctx.getApplicationContext();
    schedule(app);
    new Thread(() -> { try { refresh(app); } finally { pr.finish(); } }).start();
  }
  @Override public void onEnabled(Context ctx) { schedule(ctx.getApplicationContext()); }
  static void schedule(Context ctx) {
    AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + TICK, TICK,
      PendingIntent.getBroadcast(ctx, 7, new Intent(ctx, TickReceiver.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
  }

  static String md(String s) { return Integer.parseInt(s.substring(5, 7)) + "/" + Integer.parseInt(s.substring(8, 10)); }

  static String dow(String s) {
    Calendar c = Calendar.getInstance(TimeZone.getTimeZone("Asia/Seoul"));
    c.clear(); c.set(Integer.parseInt(s.substring(0, 4)), Integer.parseInt(s.substring(5, 7)) - 1, Integer.parseInt(s.substring(8, 10)));
    return DOW[c.get(Calendar.DAY_OF_WEEK) - 1];
  }

  static int color(String c) {
    try { if (c == null || c.equalsIgnoreCase("#FFFFFF")) return Color.parseColor("#71717A"); return Color.parseColor(c); } catch (Exception e) { return Color.parseColor("#71717A"); }
  }

  static void tint(RemoteViews v, int id, int col) {
    if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(id, "setBackgroundTintList", ColorStateList.valueOf(col));
    else v.setInt(id, "setBackgroundColor", col);
  }

  static String when(JSONObject x, String today) throws Exception {
    String s = x.getString("start"), e = x.getString("end"), t = x.optString("time", "");
    return (s.compareTo(today) <= 0 ? "오늘" : md(s) + "(" + dow(s) + ")") + (e.equals(s) ? "" : "~" + md(e)) + (t.isEmpty() ? "" : " " + t);
  }

  /** 네트워크 호출 — 백그라운드 스레드에서만 */
  static void refresh(Context ctx) {
    String err = null, today = null; int todos = 0; JSONArray items = new JSONArray();
    String token = Api.token(ctx);
    if (token.isEmpty()) err = "앱을 열어 위젯 코드를 저장하세요";
    else try {
      JSONObject j = Api.fetch(token);
      today = j.getString("today");
      todos = j.has("todos") ? j.getJSONObject("todos").optInt("n", 0) : 0;
      JSONArray a = j.getJSONArray("items");
      for (int i = 0; i < a.length(); i++) if (!a.getJSONObject(i).getBoolean("done")) items.put(a.getJSONObject(i));
      if (items.length() == 0) err = "앞으로 2주 일정이 없습니다";
    } catch (Exception e) { err = e.getMessage() == null ? "불러오지 못했습니다" : e.getMessage(); }

    AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
    Class<?>[] kinds = { SmallWidget.class, EventsWidget.class, LargeWidget.class };
    int[] layouts = { R.layout.widget_small, R.layout.widget, R.layout.widget_large };
    for (int k = 0; k < kinds.length; k++) {
      int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, kinds[k]));
      if (ids.length == 0) continue;
      try {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layouts[k]);
        v.setTextViewText(R.id.dow, today == null ? "" : dow(today) + "요일");
        v.setTextViewText(R.id.day, today == null ? "" : String.valueOf(Integer.parseInt(today.substring(8, 10))));
        v.setTextViewText(R.id.todo, today == null ? "대기 중 할 일 -" : todos > 0 ? "대기 중 할 일 " + todos + "개" : "대기 중 할 일 없음");
        if (k == 2) { // 크게: 한 줄 목록 8개
          for (int id : ROWS) v.setViewVisibility(id, View.GONE);
          for (int i = 0; i < items.length() && i < ROWS.length; i++) {
            JSONObject x = items.getJSONObject(i);
            v.setTextViewText(ROWS[i], when(x, today) + "  " + x.getString("title"));
            v.setViewVisibility(ROWS[i], View.VISIBLE); tint(v, ROWS[i], color(x.optString("color")));
          }
        } else { // 작게 1개 · 중간 3개: 제목 + 날짜·시간 카드
          int n = k == 0 ? 1 : CARDS.length;
          for (int id : CARDS) v.setViewVisibility(id, View.GONE);
          for (int i = 0; i < items.length() && i < n; i++) {
            JSONObject x = items.getJSONObject(i);
            v.setTextViewText(CARDS[i], x.getString("title") + "\n" + when(x, today));
            v.setViewVisibility(CARDS[i], View.VISIBLE); tint(v, CARDS[i], color(x.optString("color")));
          }
        }
        v.setTextViewText(R.id.msg, err == null ? "" : err);
        v.setViewVisibility(R.id.msg, err == null ? View.GONE : View.VISIBLE);
        // 누르면: 새로고침하고 CRM 캘린더 열기 (OpenActivity)
        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, new Intent(ctx, OpenActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        mgr.updateAppWidget(ids, v);
      } catch (Exception e) { /* 한 종류가 실패해도 나머지는 계속 */ }
    }
  }
}
