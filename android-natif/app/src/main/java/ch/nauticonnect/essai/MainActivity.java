package ch.nauticonnect.essai;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.location.LocationManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class MainActivity extends Activity {
  static final int BLEU = 0xFF0A2740, GRIS = 0xFF4A6272;
  private final Handler h = new Handler(Looper.getMainLooper());
  private TextView etat, temps, km, vit, max, test; private Button go, gpx, envoi; private Vue vue;
  private final Runnable tic = new Runnable() { public void run() { maj(); h.postDelayed(this, 1000); } };

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); int m = dp(20); l.setPadding(m, m, m, m);
    ScrollView s = new ScrollView(this); s.setFillViewport(true); s.addView(l); setContentView(s);
    s.setOnApplyWindowInsetsListener((v, w) -> { v.setPadding(0, w.getSystemWindowInsetTop(), 0, w.getSystemWindowInsetBottom()); return w; });
    s.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
    l.addView(tv("Essai de la corne de brume", 24, BLEU, true));
    l.addView(tv("Faux SOS sur ce téléphone seulement. Personne d'autre n'est prévenu.", 16, GRIS, false));
    Button cor = bouton("Sonner dans 10 secondes", false); marge(cor, 14, 0); cor.setOnClickListener(v -> corne()); l.addView(cor);
    Button cre = bouton("Réglages de la corne", false); marge(cre, 10, 24); cre.setOnClickListener(v -> { Corne.canal(this); startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID, Corne.CANAL)); }); l.addView(cre);
    l.addView(tv("Essai du GPS écran éteint", 24, BLEU, true));
    l.addView(tv("Version d'essai de Nauticonnect. Rien n'est envoyé : le trajet reste sur ce téléphone.", 16, GRIS, false));
    etat = tv("", 17, BLEU, true); marge(etat, 16, 0); l.addView(etat);
    temps = tv("0:00:00", 52, BLEU, true); l.addView(temps);
    LinearLayout r = new LinearLayout(this); km = bloc(r, "Distance"); vit = bloc(r, "Vitesse"); max = bloc(r, "Maximum"); l.addView(r);
    go = bouton("Démarrer", true); marge(go, 16, 0); go.setOnClickListener(v -> { if (Trace.on) finir(); else demarrer(); }); l.addView(go);
    vue = new Vue(this); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(220)); p.topMargin = dp(16); l.addView(vue, p);
    test = tv("", 16, GRIS, false); marge(test, 14, 0); test.setLineSpacing(dp(4), 1); l.addView(test);
    envoi = bouton("Envoyer le résultat du test", false); marge(envoi, 14, 0); envoi.setOnClickListener(v -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, bilan()), "Envoyer le résultat"))); l.addView(envoi);
    gpx = bouton("Enregistrer le trajet (GPX)", false); marge(gpx, 10, 0); gpx.setOnClickListener(v -> {
      try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/gpx+xml").putExtra(Intent.EXTRA_TITLE, "sortie-nauticonnect.gpx"), 7); } catch (ActivityNotFoundException e) { dire("Impossible d'enregistrer un fichier sur ce téléphone."); } }); l.addView(gpx);
    Button bat = bouton("Si le GPS se coupe : réglages batterie", false); marge(bat, 10, 24);
    bat.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())))); l.addView(bat);
    Trace.recharger(this);
    // l'appli a été tuée pendant une sortie : on reprend le même trajet
    if (!Trace.on && getSharedPreferences("s", 0).getBoolean("on", false)) startForegroundService(new Intent(this, TraceService.class).setAction(TraceService.REPRISE));
  }
  @Override protected void onResume() { super.onResume(); h.post(tic); }
  @Override protected void onPause() { super.onPause(); h.removeCallbacks(tic); }

  private void corne() {
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 6); return; }
    AlarmManager a = getSystemService(AlarmManager.class); long q = SystemClock.elapsedRealtime() + 10000;
    PendingIntent t = PendingIntent.getBroadcast(this, 7, new Intent(this, CorneRecepteur.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, q, t); else a.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, q, t);
    dire("Fermez l'appli ou éteignez l'écran maintenant.");
  }
  private void demarrer() {
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
      List<String> q = new ArrayList<>(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION));
      if (Build.VERSION.SDK_INT >= 33) q.add(Manifest.permission.POST_NOTIFICATIONS);
      requestPermissions(q.toArray(new String[0]), 5); return;
    }
    if (!getSystemService(LocationManager.class).isProviderEnabled(LocationManager.GPS_PROVIDER)) { dire("Activez la localisation du téléphone, puis recommencez."); startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); return; }
    if (!Trace.pts.isEmpty()) new AlertDialog.Builder(this).setMessage("Le trajet précédent sera effacé. Commencer une nouvelle sortie ?").setPositiveButton("Commencer", (d, w) -> lancer()).setNegativeButton("Annuler", null).show();
    else lancer();
  }
  private void lancer() { getSharedPreferences("s", 0).edit().remove("k").apply(); startForegroundService(new Intent(this, TraceService.class)); h.postDelayed(this::maj, 300); }
  private void finir() { new AlertDialog.Builder(this).setMessage("Terminer la sortie ?").setPositiveButton("Terminer", (d, w) -> { startService(new Intent(this, TraceService.class).setAction(TraceService.STOP)); h.postDelayed(this::maj, 300); }).setNegativeButton("Continuer", null).show(); }

  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    if (c == 6) { if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) corne(); else dire("Autorisez les notifications pour entendre la corne."); return; }
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) demarrer();
    else dire("Il faut autoriser la position précise pour suivre la sortie.");
  }
  @Override protected void onActivityResult(int c, int r, Intent i) {
    if (c != 7 || r != RESULT_OK || i == null || i.getData() == null) return;
    try (OutputStream o = getContentResolver().openOutputStream(i.getData())) { o.write(Trace.gpx().getBytes(StandardCharsets.UTF_8)); dire("Trajet enregistré."); } catch (Exception e) { dire("Le trajet n'a pas pu être enregistré."); }
  }

  private void maj() {
    long d = Math.max(0, Trace.duree()) / 1000; boolean fini = !Trace.on && !Trace.pts.isEmpty();
    etat.setText(Trace.on ? (Trace.pts.isEmpty() ? "Recherche du GPS, restez à l'extérieur…" : "Sortie en cours. Vous pouvez éteindre l'écran.") : fini ? "Sortie terminée" : "Prêt");
    temps.setText(String.format(Locale.ROOT, "%d:%02d:%02d", d / 3600, d / 60 % 60, d % 60));
    km.setText(String.format(Locale.FRENCH, "%.2f km", Trace.metres / 1000)); vit.setText(String.format(Locale.FRENCH, "%.1f nd", Trace.on ? Trace.vit * 1.943844f : 0)); max.setText(String.format(Locale.FRENCH, "%.1f nd", Trace.vmax * 1.943844f));
    go.setText(Trace.on ? "Terminer" : "Démarrer"); go.setBackground(fond(Trace.on ? 0xFFB3261E : 0xFF0B6FA4, 0));
    test.setText(Trace.pts.isEmpty() ? "" : verdict()); envoi.setVisibility(fini ? View.VISIBLE : View.GONE); gpx.setVisibility(fini ? View.VISIBLE : View.GONE); vue.invalidate();
  }
  private String verdict() {
    long trou = Math.max(Trace.trouMax, (Trace.on ? System.currentTimeMillis() : Trace.fin) - Trace.dernier) / 1000;
    return "Points GPS : " + Trace.pts.size() + "\nDont écran éteint : " + Trace.horsEcran + "\nPlus long trou : " + (trou < 60 ? trou + " s" : trou / 60 + " min " + trou % 60 + " s")
      + (Trace.horsEcran < 20 ? "\nÉteignez l'écran quelques minutes pour faire le test." : trou <= 30 ? "\nC'est bon : le GPS a tenu écran éteint." : "\nLe GPS s'est interrompu un moment.");
  }
  private String bilan() { return "Nauticonnect Essai 0.5\n" + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + "\nDurée : " + temps.getText() + "\nDistance : " + km.getText() + ", maximum " + max.getText() + "\n" + verdict() + "\nPoints imprécis écartés : " + Trace.rejetes; }

  private int dp(int x) { return Math.round(x * getResources().getDisplayMetrics().density); }
  private void dire(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
  private TextView tv(String s, int z, int c, boolean g) { TextView t = new TextView(this); t.setText(s); t.setTextSize(z); t.setTextColor(c); if (g) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
  private void marge(View v, int h, int b) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(h); p.bottomMargin = dp(b); v.setLayoutParams(p); }
  private GradientDrawable fond(int c, int trait) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(14)); if (trait != 0) g.setStroke(dp(2), trait); return g; }
  private Button bouton(String s, boolean plein) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(18); b.setMinHeight(dp(56)); b.setStateListAnimator(null); b.setTextColor(plein ? Color.WHITE : 0xFF0B5F8E); b.setBackground(plein ? fond(0xFF0B6FA4, 0) : fond(Color.WHITE, 0xFFC9DAE4)); return b; }
  private TextView bloc(LinearLayout r, String nom) { LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.addView(tv(nom, 14, GRIS, false)); TextView v = tv("", 20, BLEU, true); c.addView(v); r.addView(c, new LinearLayout.LayoutParams(0, -2, 1)); return v; }

  /** Dessin du trajet, sans fond de carte. */
  static final class Vue extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), f = new Paint(Paint.ANTI_ALIAS_FLAG);
    Vue(Context c) { super(c); float d = getResources().getDisplayMetrics().density; p.setColor(0xFF0B6FA4); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4 * d); p.setStrokeJoin(Paint.Join.ROUND); p.setStrokeCap(Paint.Cap.ROUND); f.setColor(Color.WHITE); }
    @Override protected void onDraw(Canvas c) {
      float d = getResources().getDisplayMetrics().density, w = getWidth(), h = getHeight(), m = 20 * d; c.drawRoundRect(0, 0, w, h, 14 * d, 14 * d, f);
      List<Trace.P> l; synchronized (Trace.class) { l = new ArrayList<>(Trace.pts); } if (l.size() < 2) return;
      double a = 90, b = -90, e = 180, g = -180; for (Trace.P q : l) { a = Math.min(a, q.la); b = Math.max(b, q.la); e = Math.min(e, q.lo); g = Math.max(g, q.lo); }
      double k = Math.cos(Math.toRadians(a)), z = Math.min((w - 2 * m) / Math.max((g - e) * k, .0008), (h - 2 * m) / Math.max(b - a, .0008)), ox = w / 2 - (e + g) / 2 * k * z, oy = h / 2 + (a + b) / 2 * z;
      Path t = new Path(); for (int i = 0; i < l.size(); i++) { float x = (float) (l.get(i).lo * k * z + ox), y = (float) (oy - l.get(i).la * z); if (i == 0) t.moveTo(x, y); else t.lineTo(x, y); } c.drawPath(t, p);
    }
  }
}
