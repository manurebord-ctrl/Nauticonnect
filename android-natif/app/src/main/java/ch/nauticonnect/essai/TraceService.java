package ch.nauticonnect.essai;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.location.*;
import android.os.*;
import java.util.Locale;

/** Suit le GPS même écran éteint. Android impose une notification visible pendant tout l'enregistrement. */
public class TraceService extends Service implements LocationListener {
  static final String STOP = "stop", REPRISE = "reprise";
  private LocationManager lm; private PowerManager.WakeLock wl; private long derNotif;

  /** Appli rouverte alors qu'une sortie a été coupée en route : même trajet, sauf si elle date de plus de 16 h. */
  static void reprendre(Context c) {
    SharedPreferences sp = c.getSharedPreferences("s", 0); if (Trace.on || !sp.getBoolean("on", false)) return;
    if (System.currentTimeMillis() - sp.getLong("debut", 0) > 16 * 3600_000L) { sp.edit().putBoolean("on", false).apply(); return; }
    try { c.startForegroundService(new Intent(c, TraceService.class).setAction(REPRISE)); } catch (RuntimeException e) { /* la page garde son propre trajet */ }
  }

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int fl, int id) {
    SharedPreferences sp = getSharedPreferences("s", 0);
    if (i != null && STOP.equals(i.getAction())) { arreter(); return START_NOT_STICKY; }
    if (i == null && !sp.getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY; }
    if (Trace.on && lm != null) return START_STICKY;
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) { stopSelf(); return START_NOT_STICKY; }
    Trace.on = true;
    if (i == null || REPRISE.equals(i.getAction())) Trace.recharger(this); // appli coupée en route : même trajet
    else { Trace.vider(this); sp.edit().putBoolean("on", true).putLong("debut", Trace.debut).apply(); }
    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel("sortie", Corne.t("Sortie en cours", "Ausfahrt läuft"), NotificationManager.IMPORTANCE_LOW));
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(1, notif(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
      else startForeground(1, notif());
    } catch (RuntimeException e) { arreter(); return START_NOT_STICKY; }
    wl = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nauticonnect:sortie"); wl.acquire(16 * 3600_000L);
    lm = getSystemService(LocationManager.class);
    try { lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000, 0, this, Looper.getMainLooper()); } catch (RuntimeException e) { arreter(); return START_NOT_STICKY; }
    return START_STICKY;
  }

  @Override public void onLocationChanged(Location l) {
    Trace.P p = new Trace.P(); p.t = System.currentTimeMillis(); p.la = l.getLatitude(); p.lo = l.getLongitude();
    p.acc = l.hasAccuracy() ? l.getAccuracy() : 99; p.v = l.hasSpeed() ? l.getSpeed() : 0; p.off = !getSystemService(PowerManager.class).isInteractive();
    Trace.ajouter(this, p, true);
    if (p.t - derNotif > 15000) { derNotif = p.t; getSystemService(NotificationManager.class).notify(1, notif()); }
  }
  @Override public void onProviderDisabled(String s) {}
  @Override public void onProviderEnabled(String s) {}
  @Override public void onStatusChanged(String s, int a, Bundle b) {}

  private Notification notif() {
    int f = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    PendingIntent ouvrir = PendingIntent.getActivity(this, 1, new Intent(this, getSharedPreferences("s", 0).getString("k", "").isEmpty() ? MainActivity.class : NautiActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), f);
    String k = getSharedPreferences("s", 0).getString("k", "");
    // sortie lancée depuis la page : « Terminer » rend le trajet à la page ; sinon (écran d'essai) on arrête simplement
    PendingIntent stop = k.isEmpty() ? PendingIntent.getService(this, 2, new Intent(this, TraceService.class).setAction(STOP), f)
      : PendingIntent.getActivity(this, 3, new Intent(this, SortieActivity.class).setData(android.net.Uri.parse("nauticonnect://sortie/terminer?k=" + k)), f);
    return new Notification.Builder(this, "sortie").setSmallIcon(R.drawable.ic_notif).setColor(0xFF0B6FA4).setOngoing(true).setOnlyAlertOnce(true)
      .setContentTitle(Corne.t("Sortie en cours", "Ausfahrt läuft")).setContentText(String.format(Locale.FRENCH, Corne.t("%.2f km parcourus, le GPS tourne écran éteint", "%.2f km zurückgelegt, GPS läuft auch bei ausgeschaltetem Bildschirm"), Trace.metres / 1000))
      .setContentIntent(ouvrir).addAction(new Notification.Action.Builder(null, Corne.t("Terminer", "Beenden"), stop).build()).build();
  }

  private void arreter() {
    if (Trace.on) { Trace.on = false; Trace.fin = System.currentTimeMillis(); }
    getSharedPreferences("s", 0).edit().putBoolean("on", false).putLong("fin", Trace.fin).apply();
    couper(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf();
  }
  private void couper() {
    if (lm != null) lm.removeUpdates(this); lm = null;
    if (wl != null && wl.isHeld()) wl.release(); wl = null;
  }
  @Override public void onDestroy() { couper(); super.onDestroy(); }
}
