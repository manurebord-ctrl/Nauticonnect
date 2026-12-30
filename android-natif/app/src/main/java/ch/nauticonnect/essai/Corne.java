package ch.nauticonnect.essai;

import android.app.*;
import android.content.*;
import android.media.AudioAttributes;
import android.net.Uri;

/** Canal « SOS » avec la corne de brume. Le mode silencieux et « Ne pas déranger » restent respectés ; chacun peut couper ce canal dans les réglages Android. */
final class Corne {
  static final String CANAL = "sos_corne";
  static String t(String fr, String de) { return "de".equals(java.util.Locale.getDefault().getLanguage()) ? de : fr; }
  static void canal(Context c) {
    NotificationChannel n = new NotificationChannel(CANAL, t("SOS : corne de brume", "SOS: Nebelhorn"), NotificationManager.IMPORTANCE_HIGH);
    n.setDescription(t("Sonne seulement pour un bateau en difficulté ou un exercice.", "Ertönt nur bei einem Boot in Not oder einer Übung."));
    n.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.corne), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
    n.enableVibration(true); n.setVibrationPattern(new long[]{0, 600, 250, 600, 250, 900}); n.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    c.getSystemService(NotificationManager.class).createNotificationChannel(n);
  }
  /** Faux SOS, affiché par ce téléphone et pour lui seul : aucun envoi, aucun membre prévenu. */
  static void tester(Context c) {
    canal(c);
    c.getSystemService(NotificationManager.class).notify(9, new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.ic_notif).setColor(0xFFD62F2F).setAutoCancel(true)
      .setContentTitle("TEST : bateau en difficulté").setContentText("Ceci est un essai sur votre téléphone. Personne n'est en danger.")
      .setContentIntent(PendingIntent.getActivity(c, 9, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build());
  }
}
