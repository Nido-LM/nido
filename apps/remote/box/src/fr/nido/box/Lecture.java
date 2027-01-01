package fr.nido.box;

import android.content.ComponentName;
import android.content.Context;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.SystemClock;
import android.service.notification.NotificationListenerService;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Où en est le programme, si l'appli qui le joue le dit à Android. Android ne l'apprend qu'à une appli autorisée à lire les
 * notifications : celle-ci n'en lit aucune, la classe est vide exprès.
 */
public final class Lecture extends NotificationListenerService {
  private static MediaController manette(Context c) {
    try {
      MediaController premiere = null;
      for (MediaController m : c.getSystemService(MediaSessionManager.class).getActiveSessions(new ComponentName(c, Lecture.class))) {
        PlaybackState e = m.getPlaybackState();
        if (e == null || e.getState() == PlaybackState.STATE_NONE || e.getState() == PlaybackState.STATE_STOPPED) continue;
        if (e.getState() == PlaybackState.STATE_PLAYING) return m;
        if (premiere == null) premiere = m;
      }
      // Du son joue, mais pas celui-là : c'est une appli mise en pause il y a longtemps, pas ce qu'on regarde.
      return c.getSystemService(AudioManager.class).isMusicActive() ? null : premiere;
    } catch (SecurityException e) {
      return null;
    }
  }

  /** { joue, ou, duree, glisse }, en millisecondes. Vide si aucune appli ne dit rien. */
  static JSONObject dire(Context c) throws JSONException {
    JSONObject o = new JSONObject();
    MediaController m = manette(c);
    if (m == null) return o;
    PlaybackState e = m.getPlaybackState();
    MediaMetadata d = m.getMetadata();
    boolean joue = e.getState() == PlaybackState.STATE_PLAYING;
    long ou = e.getPosition();
    if (joue && ou >= 0 && e.getLastPositionUpdateTime() > 0) ou += (long) ((SystemClock.elapsedRealtime() - e.getLastPositionUpdateTime()) * e.getPlaybackSpeed());
    return o.put("joue", joue).put("ou", ou).put("duree", d == null ? 0 : d.getLong(MediaMetadata.METADATA_KEY_DURATION))
        .put("glisse", (e.getActions() & PlaybackState.ACTION_SEEK_TO) != 0);
  }

  /** Faux si aucune appli n'écoute : il reste les touches de la télécommande. */
  static boolean faire(Context c, String quoi, long ms) {
    MediaController m = manette(c);
    if (m == null) return false;
    MediaController.TransportControls t = m.getTransportControls();
    long a = m.getPlaybackState().getActions();
    if (quoi.equals("aller") && (a & PlaybackState.ACTION_SEEK_TO) != 0) t.seekTo(Math.max(0, ms));
    else if (quoi.equals("pause")) t.pause(); // certaines applis obéissent sans l'annoncer
    else if (quoi.equals("jouer")) t.play();
    else return false;
    return true;
  }
}
