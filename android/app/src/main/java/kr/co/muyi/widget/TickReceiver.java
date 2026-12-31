package kr.co.muyi.widget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 약 15분마다 알람이 깨워서 위젯을 새로고침 (updatePeriodMillis 최소 30분보다 자주) */
public class TickReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context ctx, Intent i) {
    final PendingResult pr = goAsync(); final Context app = ctx.getApplicationContext();
    new Thread(() -> { try { EventsWidget.refresh(app); } finally { pr.finish(); } }).start();
  }
}
