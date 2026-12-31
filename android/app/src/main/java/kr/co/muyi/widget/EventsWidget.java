package kr.co.muyi.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** 구글 캘린더 위젯처럼: 요일·날짜 크게 / 대기 중 할 일 / 다음 일정 색 카드 */
public class EventsWidget extends AppWidgetProvider {
  static final int[] CARDS = { R.id.r0, R.id.r1, R.id.r2 };
  static final String[] DOW = { "일", "월", "화", "수", "목", "금", "토" };

  @Override public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    final PendingResult pr = goAsync();
    final Context app = ctx.getApplicationContext();
    new Thread(() -> { try { refresh(app); } finally { pr.finish(); } }).start();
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

  /** 네트워크 호출 — 백그라운드 스레드에서만 */
  static void refresh(Context ctx) {
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
    String err = null, token = Api.token(ctx);
    for (int id : CARDS) v.setViewVisibility(id, View.GONE);
    v.setTextViewText(R.id.dow, ""); v.setTextViewText(R.id.day, ""); v.setTextViewText(R.id.todo, "대기 중 할 일 -");
    if (token.isEmpty()) err = "앱을 열어 위젯 코드를 저장하세요";
    else try {
      JSONObject j = Api.fetch(token);
      String today = j.getString("today");
      v.setTextViewText(R.id.dow, dow(today) + "요일");
      v.setTextViewText(R.id.day, String.valueOf(Integer.parseInt(today.substring(8, 10))));
      int todos = j.has("todos") ? j.getJSONObject("todos").optInt("n", 0) : 0;
      v.setTextViewText(R.id.todo, todos > 0 ? "대기 중 할 일 " + todos + "개" : "대기 중 할 일 없음");
      JSONArray a = j.getJSONArray("items"); int n = 0;
      for (int i = 0; i < a.length() && n < CARDS.length; i++) {
        JSONObject x = a.getJSONObject(i);
        if (x.getBoolean("done")) continue;
        String s = x.getString("start"), e = x.getString("end"), t = x.optString("time", "");
        String when = (s.equals(today) ? "오늘" : md(s) + "(" + dow(s) + ")") + (e.equals(s) ? "" : "~" + md(e)) + (t.isEmpty() ? "" : " " + t);
        int id = CARDS[n++];
        v.setTextViewText(id, x.getString("title") + "\n" + when);
        v.setViewVisibility(id, View.VISIBLE);
        int col = color(x.optString("color"));
        if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(id, "setBackgroundTintList", ColorStateList.valueOf(col));
        else v.setInt(id, "setBackgroundColor", col);
      }
      if (n == 0) err = "앞으로 2주 일정이 없습니다";
    } catch (Exception e) { err = e.getMessage() == null ? "불러오지 못했습니다" : e.getMessage(); }
    v.setTextViewText(R.id.msg, err == null ? "" : err);
    v.setViewVisibility(R.id.msg, err == null ? View.GONE : View.VISIBLE);

    v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, new Intent(Intent.ACTION_VIEW, Uri.parse(Api.OPEN)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
    int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, EventsWidget.class));
    Intent re = new Intent(ctx, EventsWidget.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
    v.setOnClickPendingIntent(R.id.day, PendingIntent.getBroadcast(ctx, 1, re, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)); // 날짜 숫자를 누르면 바로 갱신
    mgr.updateAppWidget(ids, v);
  }
}
