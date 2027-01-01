package fr.nido.box;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

/** La flèche du mode souris, dessinée par-dessus les autres applis. Elle disparaît quand on ne s'en sert plus. */
final class Curseur {
  private static final long REPOS = 6000;
  private final Context c;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final WindowManager.LayoutParams p;
  private final WindowManager fenetres;
  private final Runnable cacher = this::cacher;
  private final int taille;
  private View vue;
  private float x = -1, y = -1;
  private final Point ecran = new Point();

  Curseur(Context c) {
    this.c = c;
    fenetres = c.getSystemService(WindowManager.class);
    mesurer();
    taille = Math.max(24, ecran.y / 24);
    p = new WindowManager.LayoutParams(taille, taille, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
    p.gravity = Gravity.TOP | Gravity.LEFT;
    p.alpha = 0.8f; // au-delà, Android récent bloque les clics qui passent sous la flèche
  }

  private void mesurer() {
    c.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY).getRealSize(ecran);
  }

  /** Déplacements donnés en millièmes de la hauteur de l'écran. */
  synchronized void bouger(double dx, double dy) {
    mesurer();
    if (x < 0) {
      x = ecran.x / 2f;
      y = ecran.y / 2f;
    }
    x = (float) Math.max(0, Math.min(ecran.x - 1, x + dx * ecran.y / 1000));
    y = (float) Math.max(0, Math.min(ecran.y - 1, y + dy * ecran.y / 1000));
    main.post(this::montrer);
  }

  synchronized String position() {
    if (x < 0) bouger(0, 0);
    main.post(this::montrer);
    return x + " " + y;
  }

  private void montrer() {
    main.removeCallbacks(cacher);
    main.postDelayed(cacher, REPOS);
    synchronized (this) {
      p.x = (int) x;
      p.y = (int) y;
    }
    try {
      if (vue != null) {
        fenetres.updateViewLayout(vue, p);
      } else if (Settings.canDrawOverlays(c)) {
        View v = new Fleche(c);
        fenetres.addView(v, p);
        vue = v;
      }
    } catch (RuntimeException e) {
      vue = null;
    }
  }

  void cacher() {
    main.removeCallbacks(cacher);
    if (vue == null) return;
    try { fenetres.removeView(vue); } catch (RuntimeException e) { /* déjà partie */ }
    vue = null;
  }

  private static final class Fleche extends View {
    private final Paint fond = new Paint(Paint.ANTI_ALIAS_FLAG), bord = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path forme = new Path();

    Fleche(Context c) {
      super(c);
      fond.setColor(Color.WHITE);
      bord.setColor(Color.BLACK);
      bord.setStyle(Paint.Style.STROKE);
      bord.setStrokeJoin(Paint.Join.ROUND);
    }

    @Override protected void onDraw(Canvas k) {
      float t = getWidth() / 24f;
      forme.reset();
      float[] f = {1, 1, 1, 19, 6, 15, 9.5f, 22.5f, 13, 21, 9.5f, 13.5f, 16, 13};
      forme.moveTo(f[0] * t, f[1] * t);
      for (int i = 2; i < f.length; i += 2) forme.lineTo(f[i] * t, f[i + 1] * t);
      forme.close();
      bord.setStrokeWidth(2 * t);
      k.drawPath(forme, bord);
      k.drawPath(forme, fond);
    }
  }
}
