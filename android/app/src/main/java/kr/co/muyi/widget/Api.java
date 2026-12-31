package kr.co.muyi.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/** widget-events(읽기 전용) 호출. 토큰은 이 폰의 SharedPreferences에만 저장 */
final class Api {
  static final String URL_BASE = "https://pacyhanuwuizcxwoggen.supabase.co/functions/v1/widget-events?t=";
  static final String OPEN = "https://www.muyi.co.kr/admin#content";
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("muyi", Context.MODE_PRIVATE); }
  static String token(Context c) { return prefs(c).getString("token", ""); }

  static JSONObject fetch(String token) throws Exception {
    HttpURLConnection c = (HttpURLConnection) new URL(URL_BASE + token).openConnection();
    c.setConnectTimeout(10000); c.setReadTimeout(15000);
    int code = c.getResponseCode();
    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
    StringBuilder sb = new StringBuilder();
    try (BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"))) { String l; while ((l = r.readLine()) != null) sb.append(l); }
    JSONObject j = new JSONObject(sb.toString());
    if (code != 200) throw new Exception(j.optString("error", "불러오지 못했습니다"));
    return j;
  }
}
