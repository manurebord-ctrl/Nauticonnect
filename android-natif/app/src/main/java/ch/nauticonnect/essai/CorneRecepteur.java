package ch.nauticonnect.essai;

import android.content.*;

/** Réveillé par Android 10 secondes après l'appui sur le bouton de test, même si l'appli a été fermée. */
public class CorneRecepteur extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) { Corne.tester(c); }
}
