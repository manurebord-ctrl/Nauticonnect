package ch.nauticonnect.essai;

import android.app.*;
import com.google.androidbrowserhelper.trusted.DelegationService;

/** Chrome confie ici les notifications de nauticonnect.ch. Seules les alertes marquées « corne: » (SOS proche, SOS du locataire, exercice) sonnent ; tout le reste s'affiche comme avant. */
public class AlerteService extends DelegationService {
  static boolean sonne(String tag) { return tag != null && (tag.contains("corne:sos-") || tag.contains("corne:exo-")); }

  /** Chrome demande la position à l'appli : voir Position. */
  @Override public android.os.Bundle onExtraCommand(String nom, android.os.Bundle args, androidx.browser.trusted.TrustedWebActivityCallbackRemote cb) {
    android.os.Bundle r = Position.commande(this, nom, args, cb); return r != null ? r : super.onExtraCommand(nom, args, cb);
  }

  @Override public boolean onNotifyNotificationWithChannel(String tag, int id, Notification n, String canal) {
    if (sonne(tag)) try {
      Corne.canal(this);
      NotificationManager m = getSystemService(NotificationManager.class);
      NotificationChannel c = m.getNotificationChannel(Corne.CANAL);
      // corne coupée dans les réglages : l'alerte s'affiche quand même, avec le son ordinaire
      if (m.areNotificationsEnabled() && c != null && c.getImportance() != NotificationManager.IMPORTANCE_NONE) {
        m.notify(tag, id, Notification.Builder.recoverBuilder(this, n).setChannelId(Corne.CANAL).build());
        return true;
      }
    } catch (RuntimeException e) { /* jamais d'alerte perdue : affichage ordinaire ci-dessous */ }
    return super.onNotifyNotificationWithChannel(tag, id, n, canal);
  }
}
