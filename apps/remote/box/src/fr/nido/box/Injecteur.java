package fr.nido.box;

import android.os.SystemClock;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.MotionEvent;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.lang.reflect.Method;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Base64;

/**
 * Tourne à part, avec les droits du débogage (app_process), et reste ouvert : une touche part en quelques millisecondes,
 * contre une seconde environ pour la commande « input » lancée à chaque fois. Il survit à un plantage de l'appli, qui le
 * retrouve sans repasser par le débogage. Il n'écoute que la box elle-même, et seulement qui connaît le jeton de l'appli.
 *
 * Une ligne par ordre : « t 23 » touche · « c 100 200 » clic · « l 100 200 » clic long · « d 100 200 -1 » défiler · « e base64 » écrire · « i base64 » installer · « fin » s'arrêter.
 */
public final class Injecteur {
  static final int PORT = 47625;
  private static PrintStream sortie;
  private static Object gestion;
  private static Method injecter;
  private static KeyCharacterMap clavier;

  public static void main(String[] args) throws Exception {
    Class<?> c = Class.forName("android.hardware.input.InputManager");
    gestion = c.getMethod("getInstance").invoke(null);
    injecter = c.getMethod("injectInputEvent", InputEvent.class, int.class);
    clavier = KeyCharacterMap.load(KeyCharacterMap.VIRTUAL_KEYBOARD);
    try (ServerSocket ecoute = new ServerSocket(PORT, 4, InetAddress.getByName("127.0.0.1"))) {
      while (true) {
        try (Socket s = ecoute.accept()) {
          servir(s, args[0]);
        } catch (Exception e) { /* l'appli reviendra */ }
      }
    }
  }

  private static void servir(Socket s, String jeton) throws Exception {
    BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8));
    sortie = new PrintStream(s.getOutputStream(), true, "UTF-8");
    s.setSoTimeout(3000);
    if (!jeton.equals(r.readLine())) return;
    s.setSoTimeout(0);
    sortie.println("pret " + Veilleur.VERSION);
    for (String l; (l = r.readLine()) != null; ) {
      try {
        String[] m = l.trim().split(" ");
        switch (m[0]) {
          case "t": touche(Integer.parseInt(m[1])); break;
          case "c": clic(Float.parseFloat(m[1]), Float.parseFloat(m[2]), 40); break;
          case "l": clic(Float.parseFloat(m[1]), Float.parseFloat(m[2]), 700); break;
          case "d": defiler(Float.parseFloat(m[1]), Float.parseFloat(m[2]), Float.parseFloat(m[3])); break;
          case "e":
            String t = new String(Base64.getDecoder().decode(m[1]), StandardCharsets.UTF_8);
            if (!ecrire(t)) sortie.println("coller " + m[1]);
            break;
          case "i":
            byte[] apk = Base64.getDecoder().decode(m[1]);
            // À part : pendant qu'Android installe, l'injecteur doit encore pouvoir répondre et s'arrêter.
            new Thread(() -> { try { installer(apk); } catch (Exception e) { sortie.println("installer " + e); } }, "installer").start();
            break;
          case "fin": System.exit(0);
          default:
        }
      } catch (Exception e) {
        sortie.println("erreur " + e);
      }
    }
  }

  /**
   * Installe par-dessus l'appli, comme le fait un ordinateur : d'abord dans le dossier de passage du débogage. Le dossier de l'appli ne
   * convient pas, toutes les box ne laissent pas le débogage ou le système y lire.
   */
  private static void installer(byte[] apk) throws Exception {
    java.io.File f = new java.io.File("/data/local/tmp/nido-box.apk");
    java.nio.file.Files.write(f.toPath(), apk);
    Process p = new ProcessBuilder("pm", "install", "-r", f.getPath()).redirectErrorStream(true).redirectInput(new java.io.File("/dev/null")).start();
    Thread garde = new Thread(() -> { try { if (!p.waitFor(2, java.util.concurrent.TimeUnit.MINUTES)) p.destroyForcibly(); } catch (InterruptedException e) { /* fini */ } });
    garde.setDaemon(true);
    garde.start();
    String r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8)).readLine();
    if (r == null) r = "Android n’a pas fini l’installation";
    f.delete();
    sortie.println("installer " + r);
    // Android prévient l'appli remplacée, mais derrière tous ses autres messages : on la relance par la file prioritaire.
    new ProcessBuilder("am", "broadcast", "-f", "0x10000000", "-n", "fr.nido.box/.Demarrage").redirectErrorStream(true)
        .redirectOutput(new java.io.File("/dev/null")).start();
  }

  private static void envoyer(InputEvent e) throws Exception {
    injecter.invoke(gestion, e, 0);
  }

  private static void touche(int code) throws Exception {
    long t = SystemClock.uptimeMillis();
    for (int action = KeyEvent.ACTION_DOWN; action <= KeyEvent.ACTION_UP; action++) {
      envoyer(new KeyEvent(t, t, action, code, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0, InputDevice.SOURCE_KEYBOARD));
    }
  }

  private static void clic(float x, float y, long duree) throws Exception {
    long t = SystemClock.uptimeMillis();
    for (int action = MotionEvent.ACTION_DOWN; action <= MotionEvent.ACTION_UP; action++) {
      MotionEvent e = MotionEvent.obtain(t, SystemClock.uptimeMillis(), action, x, y, 0);
      e.setSource(InputDevice.SOURCE_TOUCHSCREEN);
      envoyer(e);
      if (action == MotionEvent.ACTION_DOWN) Thread.sleep(duree);
    }
  }

  private static void defiler(float x, float y, float v) throws Exception {
    long t = SystemClock.uptimeMillis();
    MotionEvent.PointerProperties p = new MotionEvent.PointerProperties();
    p.toolType = MotionEvent.TOOL_TYPE_MOUSE;
    MotionEvent.PointerCoords c = new MotionEvent.PointerCoords();
    c.x = x;
    c.y = y;
    c.setAxisValue(MotionEvent.AXIS_VSCROLL, v);
    envoyer(MotionEvent.obtain(t, t, MotionEvent.ACTION_SCROLL, 1, new MotionEvent.PointerProperties[] {p},
        new MotionEvent.PointerCoords[] {c}, 0, 0, 1, 1, 0, 0, InputDevice.SOURCE_MOUSE, 0));
  }

  /** Tape le texte lettre par lettre. Faux si une lettre n'existe pas sur ce clavier : rien n'est tapé, l'appli collera. */
  private static boolean ecrire(String texte) throws Exception {
    java.util.List<KeyEvent> tout = new java.util.ArrayList<>();
    for (int i = 0; i < texte.length(); i++) {
      String c = texte.substring(i, i + 1), d = Normalizer.normalize(c, Normalizer.Form.NFD);
      KeyEvent[] e = clavier.getEvents(c.toCharArray());
      // « é » se tape comme sur un vrai clavier : l'accent mort, puis la lettre.
      if (e == null && d.length() == 2) e = clavier.getEvents(new char[] {d.charAt(1), d.charAt(0)});
      if (e == null) return false;
      tout.addAll(java.util.Arrays.asList(e));
    }
    for (KeyEvent e : tout) envoyer(e);
    return true;
  }
}
