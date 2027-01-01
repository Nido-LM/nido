package fr.nido.box;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;

/** Relance le service : au démarrage de la box, après une mise à jour, et par un réveil régulier s'il est tombé. */
public final class Demarrage extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    if (Veilleur.INSTALLER.equals(i.getAction())) { Veilleur.installation(c, i); return; }
    c.startForegroundService(new Intent(c, Veilleur.class));
  }

  static void dans(Context c, long ms) {
    PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Demarrage.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + ms, p);
  }
}
