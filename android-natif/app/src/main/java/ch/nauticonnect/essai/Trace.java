package ch.nauticonnect.essai;

import android.content.Context;
import android.location.Location;
import java.io.*;
import java.util.*;

/** Trajet en cours : gardé en mémoire et écrit point par point sur le téléphone, pour ne rien perdre si Android coupe l'appli. */
final class Trace {
  static final class P { long t; double la, lo; float acc, v; boolean off; }
  static final List<P> pts = new ArrayList<>();
  static boolean on;
  static long debut, fin, trouMax, dernier;
  static double metres;
  static float vmax, vit;
  static int horsEcran, rejetes;
  private static P ref;

  static File f(Context c) { return new File(c.getFilesDir(), "sortie.csv"); }

  static synchronized void vider(Context c) {
    pts.clear(); metres = 0; vmax = 0; vit = 0; horsEcran = 0; rejetes = 0; trouMax = 0; ref = null; fin = 0;
    debut = System.currentTimeMillis(); dernier = debut;
    f(c).delete();
  }

  static synchronized void ajouter(Context c, P p, boolean ecrire) {
    if (p.acc > 50) { rejetes++; return; }
    if (!pts.isEmpty()) trouMax = Math.max(trouMax, p.t - pts.get(pts.size() - 1).t);
    pts.add(p); dernier = p.t; vit = p.v; if (p.off) horsEcran++;
    if (p.acc <= 25 && p.v < 45) vmax = Math.max(vmax, p.v);
    if (ref == null) ref = p;
    else {
      float[] d = new float[1]; Location.distanceBetween(ref.la, ref.lo, p.la, p.lo, d);
      // on ignore le tremblement du GPS à l'arrêt et les sauts impossibles
      if (d[0] >= Math.max(8, p.acc * .6)) { double s = Math.max(1, (p.t - ref.t) / 1000.0); if (d[0] / s < 45) metres += d[0]; ref = p; }
    }
    if (ecrire) try (FileWriter w = new FileWriter(f(c), true)) {
      w.write(p.t + "," + p.la + "," + p.lo + "," + p.acc + "," + p.v + "," + (p.off ? 1 : 0) + "\n");
    } catch (IOException e) { /* le trajet reste en mémoire */ }
  }

  /** Recharge le trajet si Android a fermé l'appli entre-temps. */
  static synchronized void recharger(Context c) {
    if (!pts.isEmpty() || !f(c).exists()) return;
    List<P> l = new ArrayList<>();
    try (BufferedReader r = new BufferedReader(new FileReader(f(c)))) {
      String s; while ((s = r.readLine()) != null) try {
        String[] a = s.split(","); P p = new P(); p.t = Long.parseLong(a[0]); p.la = Double.parseDouble(a[1]); p.lo = Double.parseDouble(a[2]);
        p.acc = Float.parseFloat(a[3]); p.v = Float.parseFloat(a[4]); p.off = "1".equals(a[5]); l.add(p);
      } catch (RuntimeException e) { /* ligne coupée : on passe */ }
    } catch (IOException e) { return; }
    if (l.isEmpty()) return;
    debut = c.getSharedPreferences("s", 0).getLong("debut", l.get(0).t);
    for (P p : l) ajouter(c, p, false);
    if (!on) fin = c.getSharedPreferences("s", 0).getLong("fin", dernier);
  }

  static long duree() { return debut == 0 ? 0 : (on ? System.currentTimeMillis() : fin) - debut; }

  static synchronized String gpx() {
    java.text.SimpleDateFormat z = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.ROOT); z.setTimeZone(TimeZone.getTimeZone("UTC"));
    StringBuilder b = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<gpx version=\"1.1\" creator=\"Nauticonnect Essai\" xmlns=\"http://www.topografix.com/GPX/1/1\"><trk><name>Sortie</name><trkseg>\n");
    for (P p : pts) b.append("<trkpt lat=\"").append(p.la).append("\" lon=\"").append(p.lo).append("\"><time>").append(z.format(new Date(p.t))).append("</time></trkpt>\n");
    return b.append("</trkseg></trk></gpx>\n").toString();
  }
}
