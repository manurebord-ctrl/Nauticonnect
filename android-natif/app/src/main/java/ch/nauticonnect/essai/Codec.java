package ch.nauticonnect.essai;

/** Trajet compact pour l'adresse de la page : écarts de temps (s), latitude et longitude (1e-5), 6 bits par caractère. Lu par ntLire() dans app.js. */
final class Codec {
  static final String A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  private static void n(StringBuilder b, long v) { long z = (v << 1) ^ (v >> 63); do { int c = (int) (z & 31); z >>>= 5; b.append(A.charAt(z > 0 ? c | 32 : c)); } while (z > 0); }
  /** t en millisecondes, la et lo en degrés. Le premier point est relatif à base. */
  static String code(long base, long[] t, double[] la, double[] lo) {
    StringBuilder b = new StringBuilder(); long pt = 0, pa = 0, po = 0;
    for (int i = 0; i < t.length; i++) { long s = Math.round((t[i] - base) / 1000.0), a = Math.round(la[i] * 1e5), o = Math.round(lo[i] * 1e5); n(b, s - pt); n(b, a - pa); n(b, o - po); pt = s; pa = a; po = o; }
    return b.toString();
  }
}
