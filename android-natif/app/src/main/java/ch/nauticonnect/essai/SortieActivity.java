package ch.nauticonnect.essai;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.net.Uri;
import android.os.*;
import java.util.*;

/** Passerelle invisible entre la page (« Démarrer » et « Terminer la sortie ») et l'enregistreur. Le code k relie la page à SA sortie : un autre site ne peut pas l'arrêter ni la lire. */
public class SortieActivity extends Activity {
  static final String TERMINER = "terminer";
  private boolean fait;

  @Override protected void onCreate(Bundle b) { super.onCreate(b); fait = b != null && b.getBoolean("fait"); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("fait", fait); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); fait = false; }

  @Override protected void onResume() {
    super.onResume(); if (fait) return; fait = true;
    if (Build.VERSION.SDK_INT < 26) { finish(); return; } // Android trop ancien : la page suit la sortie elle-même
    Uri u = getIntent().getData(); String k = u == null ? null : u.getQueryParameter("k");
    if (k == null || !k.matches("[A-Za-z0-9]{8,32}")) { finish(); return; }
    if (u.getPath() != null && u.getPath().endsWith("position")) { // GPS de la page (SOS, météo, ports…) : seulement l'autorisation, rien n'est enregistré
      if (Position.permis(this)) finish(); else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 6);
      return;
    }
    if (u.getPath() != null && u.getPath().endsWith(TERMINER)) terminer(k); else demarrer(k);
  }

  private void demarrer(String k) {
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
      List<String> q = new ArrayList<>(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION));
      if (Build.VERSION.SDK_INT >= 33) q.add(Manifest.permission.POST_NOTIFICATIONS);
      requestPermissions(q.toArray(new String[0]), 5); return;
    }
    SharedPreferences sp = getSharedPreferences("s", 0);
    if (!Trace.on) { sp.edit().putString("k", k).apply(); startForegroundService(new Intent(this, TraceService.class)); }
    finish();
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    if (c == 6) { finish(); return; }
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { Uri u = getIntent().getData(); if (u != null) demarrer(u.getQueryParameter("k")); }
    else finish(); // refusé : la page continue avec son propre GPS, écran allumé
  }

  private void terminer(String k) {
    if (!k.equals(getSharedPreferences("s", 0).getString("k", ""))) { finish(); return; }
    Trace.recharger(this);
    startService(new Intent(this, TraceService.class).setAction(TraceService.STOP));
    startActivity(new Intent(this, NautiActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse(adresse(k))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    finish();
  }

  /** Le trajet passe après le « # » : cette partie de l'adresse n'est jamais envoyée au serveur. */
  static String adresse(String k) {
    List<Trace.P> l = new ArrayList<>(); Trace.P d = null; float[] m = new float[1]; long debut; float vmax;
    synchronized (Trace.class) {
      debut = Trace.debut; vmax = Trace.vmax;
      for (int i = 0; i < Trace.pts.size(); i++) { Trace.P p = Trace.pts.get(i);
        if (d != null) { Location.distanceBetween(d.la, d.lo, p.la, p.lo, m); if (m[0] < 8 && p.t - d.t < 60000 && i < Trace.pts.size() - 1) continue; }
        l.add(p); d = p; }
    }
    int pas = Math.max(1, (l.size() + 2999) / 3000); List<Trace.P> r = new ArrayList<>(); for (int i = 0; i < l.size(); i++) if (i % pas == 0 || i == l.size() - 1) r.add(l.get(i));
    int n = r.size(); long[] t = new long[n]; double[] la = new double[n], lo = new double[n]; for (int i = 0; i < n; i++) { t[i] = r.get(i).t; la[i] = r.get(i).la; lo[i] = r.get(i).lo; }
    return "https://nauticonnect.ch/?natif=essai#sortie=" + k + "." + Math.round(vmax * 1.943844f * 10) + "." + debut + "." + Codec.code(debut, t, la, lo);
  }
}
