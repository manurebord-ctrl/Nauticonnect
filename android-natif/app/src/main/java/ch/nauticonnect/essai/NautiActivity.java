package ch.nauticonnect.essai;

import android.content.pm.ApplicationInfo;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** Ouvre nauticonnect.ch comme l'appli du Play Store : avec Chrome en priorité. */
public class NautiActivity extends LauncherActivity {
  @Override protected TwaLauncher createTwaLauncher() {
    try { ApplicationInfo a = getPackageManager().getApplicationInfo("com.android.chrome", 0); if (a.enabled) return new TwaLauncher(this, "com.android.chrome"); } catch (Exception e) { /* Chrome absent */ }
    return super.createTwaLauncher();
  }
}
