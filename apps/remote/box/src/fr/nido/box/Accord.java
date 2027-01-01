package fr.nido.box;

import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Bundle;

/**
 * Invisible : demande à Android le droit de filmer l'écran. Le propriétaire a déjà autorisé Nido Box au débogage, qui accorde ce droit
 * d'avance (voir Veilleur.lancerInjecteur) ; sinon, Android pose sa question sur la télé.
 */
public final class Accord extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (b != null) return;
    try {
      startActivityForResult(getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(), 1);
    } catch (RuntimeException e) { // certaines box n'ont pas cet écran d'Android
      Veilleur.accord(this, RESULT_CANCELED, null);
      finish();
    }
  }

  @Override protected void onActivityResult(int q, int r, Intent i) {
    Veilleur.accord(this, r, i);
    finish();
    overridePendingTransition(0, 0);
  }
}
