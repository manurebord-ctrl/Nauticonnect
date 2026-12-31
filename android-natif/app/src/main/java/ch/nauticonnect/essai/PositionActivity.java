package ch.nauticonnect.essai;

import android.Manifest;
import android.app.Activity;
import android.os.Bundle;

/** Fenêtre invisible : pose la question d'Android, puis rend la réponse à la page. */
public class PositionActivity extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); if (b == null) requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 5); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) { finish(); }
  @Override protected void onDestroy() { if (isFinishing()) Position.repondre(getApplicationContext()); super.onDestroy(); }
}
