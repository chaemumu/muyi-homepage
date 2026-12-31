package kr.co.muyi.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class EventsWidget extends AppWidgetProvider {
  static final int[] ROWS = { R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5, R.id.r6, R.id.r7 };

  @Override public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    final PendingResult pr = goAsync();
    final Context app = ctx.getApplicationContext();
    new Thread(() -> { try { refresh(app); } finally { pr.finish(); } }).start();
  }

  static String md(String s) { return Integer.parseInt(s.substring(5, 7)) + "/" + Integer.parseInt(s.substring(8, 10)); }

  /** 네트워크 호출 — 백그라운드 스레드에서만 */
  static void refresh(Context ctx) {
    String head, err = null; String[] lines = new String[ROWS.length];
    String token = Api.token(ctx);
    head = "muyi 일정";
    if (token.isEmpty()) { err = "앱을 열어 위젯 코드를 저장하세요"; }
    else try {
      JSONObject j = Api.fetch(token);
      head = "muyi 일정 · " + md(j.getString("today"));
      JSONArray a = j.getJSONArray("items"); String today = j.getString("today");
      int n = 0;
      for (int i = 0; i < a.length() && n < ROWS.length; i++) {
        JSONObject x = a.getJSONObject(i);
        boolean now = x.getString("start").compareTo(today) <= 0;
        if (x.getBoolean("done") && !now) continue;
        String t = x.optString("time", "");
        lines[n++] = (now ? "오늘 " : md(x.getString("start")) + " ") + (t.isEmpty() ? "" : t.substring(0, Math.min(5, t.length())) + " ") + x.getString("title");
      }
      if (n == 0) err = "앞으로 2주 일정이 없습니다";
    } catch (Exception e) { err = e.getMessage() == null ? "불러오지 못했습니다" : e.getMessage(); }

    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
    v.setTextViewText(R.id.head, head);
    for (int i = 0; i < ROWS.length; i++) v.setTextViewText(ROWS[i], i == 0 && err != null ? err : lines[i] == null ? "" : lines[i]);
    v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, new Intent(Intent.ACTION_VIEW, Uri.parse(Api.OPEN)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    Intent re = new Intent(ctx, EventsWidget.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE); // 제목 누르면 바로 갱신
    AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
    int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, EventsWidget.class));
    re.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
    v.setOnClickPendingIntent(R.id.head, PendingIntent.getBroadcast(ctx, 1, re, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    mgr.updateAppWidget(ids, v);
  }
}
