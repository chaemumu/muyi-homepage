package kr.co.muyi.widget;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** 위젯 코드(토큰) 한 번 저장하는 화면 */
public class MainActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    int p = (int) (20 * getResources().getDisplayMetrics().density);
    LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(p, p, p, p);
    TextView t = new TextView(this); t.setTextSize(16);
    t.setText("muyi 일정 위젯\n\n1) CRM > 폰 위젯에서 만든 위젯 코드를 아래에 붙여넣고 [저장]\n2) 홈 화면을 길게 눌러 위젯 > \"muyi 일정\" 추가\n\n코드는 이 폰에만 저장되며, 일정을 읽기만 합니다.");
    final EditText e = new EditText(this); e.setHint("mw_로 시작하는 위젯 코드"); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS); e.setText(Api.token(this));
    Button paste = new Button(this); paste.setText("붙여넣기");
    paste.setOnClickListener(v -> { ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE); ClipData d = cm.getPrimaryClip(); if (d != null && d.getItemCount() > 0 && d.getItemAt(0).getText() != null) e.setText(d.getItemAt(0).getText().toString().trim()); });
    Button save = new Button(this); save.setText("저장");
    save.setOnClickListener(v -> {
      final String tk = e.getText().toString().trim();
      if (!tk.matches("mw_[0-9a-f]{48}")) { Toast.makeText(this, "코드 형식이 올바르지 않습니다", Toast.LENGTH_LONG).show(); return; }
      Api.prefs(this).edit().putString("token", tk).apply();
      Toast.makeText(this, "저장했습니다. 위젯을 추가하세요", Toast.LENGTH_LONG).show();
      new Thread(() -> EventsWidget.refresh(getApplicationContext())).start();
    });
    box.addView(t); box.addView(e); box.addView(paste); box.addView(save);
    box.setGravity(Gravity.TOP);
    setContentView(box);
  }
}
