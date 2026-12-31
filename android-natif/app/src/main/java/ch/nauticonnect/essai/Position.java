package ch.nauticonnect.essai;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import androidx.browser.trusted.TrustedWebActivityCallbackRemote;
import java.util.*;

/** Position native pour toute la page. Comme l'appli déclare l'autorisation de position, Chrome ne cherche plus lui-même : il pose ces trois questions à l'appli.
 *  Le GPS du téléphone est interrogé directement et sans limite de temps, donc aussi sans réseau. */
final class Position implements LocationListener {
  static final String DROIT = "checkAndroidLocationPermission", LANCER = "startLocation", ARRETER = "stopLocation";
  private static final Handler H = new Handler(Looper.getMainLooper());
  private static final List<TrustedWebActivityCallbackRemote> attente = new ArrayList<>();
  private static Position cours;
  private final Context c; private final LocationManager lm; private final TrustedWebActivityCallbackRemote cb; private long derGps;

  private Position(Context c, TrustedWebActivityCallbackRemote cb) { this.c = c; this.cb = cb; lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE); }

  /** null : la commande n'est pas pour nous. Appelé hors du fil principal. */
  static Bundle commande(Context x, String nom, Bundle args, TrustedWebActivityCallbackRemote cb) {
    if (nom == null || !(nom.equals(DROIT) || nom.equals(LANCER) || nom.equals(ARRETER)) || (cb == null && !nom.equals(ARRETER))) return null;
    Context c = x.getApplicationContext(); boolean precis = args != null && args.getBoolean("enableHighAccuracy");
    H.post(() -> { if (nom.equals(DROIT)) droit(c, cb); else { arreter(); if (nom.equals(LANCER)) { cours = new Position(c, cb); cours.lancer(precis); } } });
    Bundle r = new Bundle(); r.putBoolean("success", true); return r;
  }

  static boolean permis(Context c, String p) { return c.checkPermission(p, android.os.Process.myPid(), android.os.Process.myUid()) == PackageManager.PERMISSION_GRANTED; }
  static boolean permis(Context c) { return permis(c, Manifest.permission.ACCESS_FINE_LOCATION) || permis(c, Manifest.permission.ACCESS_COARSE_LOCATION); }

  private static void droit(Context c, TrustedWebActivityCallbackRemote cb) {
    if (permis(c)) { dire(cb, true); return; }
    attente.add(cb); if (attente.size() > 1) return;
    try { c.startActivity(new Intent(c, PositionActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException e) { repondre(c); }
  }
  /** après la question d'Android */
  static void repondre(Context c) { boolean ok = permis(c); for (TrustedWebActivityCallbackRemote cb : attente) dire(cb, ok); attente.clear(); }
  private static void dire(TrustedWebActivityCallbackRemote cb, boolean ok) { Bundle b = new Bundle(); b.putBoolean("locationPermissionResult", ok); try { cb.runExtraCallback(DROIT, b); } catch (RemoteException | RuntimeException e) { /* page fermée */ } }

  @android.annotation.SuppressLint("MissingPermission") private void lancer(boolean precis) {
    if (!permis(c)) { erreur("Position non autorisée"); return; }
    List<String> tous = lm.getAllProviders(), l = new ArrayList<>(); boolean fin = permis(c, Manifest.permission.ACCESS_FINE_LOCATION);
    if (fin && precis) l.add(LocationManager.GPS_PROVIDER);
    l.add(LocationManager.NETWORK_PROVIDER); if (Build.VERSION.SDK_INT >= 31) l.add("fused");
    if (fin && !precis && !lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) l.add(LocationManager.GPS_PROVIDER);
    l.retainAll(tous); Location der = null; int n = 0;
    for (String p : tous) try { Location x = lm.getLastKnownLocation(p); if (x != null && age(x) < 5 * 60_000L && (der == null || x.getTime() > der.getTime())) der = x; } catch (RuntimeException e) { /* suivant */ }
    if (der != null) envoyer(der);
    for (String p : l) try { lm.requestLocationUpdates(p, 1000, 0, this, Looper.getMainLooper()); if (lm.isProviderEnabled(p)) n++; } catch (RuntimeException e) { /* suivant */ }
    if (n == 0) erreur("Localisation du téléphone désactivée"); // on reste à l'écoute : elle repart dès qu'elle est rallumée
  }
  private static long age(Location x) { return (SystemClock.elapsedRealtimeNanos() - x.getElapsedRealtimeNanos()) / 1_000_000L; }

  @Override public void onLocationChanged(Location x) {
    boolean gps = LocationManager.GPS_PROVIDER.equals(x.getProvider());
    if (gps) derGps = SystemClock.elapsedRealtime(); else if (derGps > 0 && SystemClock.elapsedRealtime() - derGps < 15000) return; // le GPS passe avant l'antenne
    envoyer(x);
  }
  @Override public void onProviderDisabled(String p) { if (!lm.isProviderEnabled(LocationManager.GPS_PROVIDER) && !lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) erreur("Localisation du téléphone désactivée"); }
  @Override public void onProviderEnabled(String p) {}
  @Override public void onStatusChanged(String p, int e, Bundle b) {}

  private void envoyer(Location x) {
    Bundle b = new Bundle(); b.putDouble("latitude", x.getLatitude()); b.putDouble("longitude", x.getLongitude());
    b.putLong("timeStamp", System.currentTimeMillis() - Math.max(0, age(x))); // âge réel, même si l'horloge du téléphone est fausse
    b.putDouble("accuracy", x.hasAccuracy() ? x.getAccuracy() : 100);
    if (x.hasAltitude()) b.putDouble("altitude", x.getAltitude());
    if (x.hasBearing()) b.putDouble("bearing", x.getBearing());
    if (x.hasSpeed()) b.putDouble("speed", x.getSpeed());
    rappeler("onNewLocationAvailable", b);
  }
  private void erreur(String m) { Bundle b = new Bundle(); b.putString("message", m); rappeler("onNewErrorAvailable", b); }
  private void rappeler(String nom, Bundle b) { try { cb.runExtraCallback(nom, b); } catch (RemoteException | RuntimeException e) { if (cours == this) arreter(); else lm.removeUpdates(this); } }
  static void arreter() { if (cours != null) { cours.lm.removeUpdates(cours); cours = null; } }
}
