package kr.co.muyi.widget;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** 위젯을 누르면: 위젯을 새로고침(백그라운드)하고 바로 CRM 캘린더를 연다 */
public class OpenActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    final android.content.Context app = getApplicationContext();
    new Thread(() -> EventsWidget.refresh(app)).start();
    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.OPEN)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    finish();
  }
}
