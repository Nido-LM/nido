package fr.nido.box;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

/** Tourne en permanence : reçoit les ordres de Nido Remote et les passe à l'injecteur. */
public final class Veilleur extends Service {
  static final String HOTE = "xekskwmyyafnjuumunqc.supabase.co";
  /** Clé publique, la même que dans le site : elle n'ouvre rien sans le secret de la box. */
  static final String CLE = "sb_publishable_lQ8LRXqUnlJ9HbBnIBHbtw_36nQ3XPq";
  static final int VERSION = 3;
  private static final String MISE_A_JOUR = "https://diay-ten.vercel.app/connect/nido-box.apk";
  private static final long REVEIL = 10 * 60_000;

  enum Touches { ABSENT, A_AUTORISER, QUESTION, PRET }
  static volatile boolean enLigne;
  static volatile Touches touches = Touches.ABSENT;
  /** L'écran de l'appli est ouvert : c'est le seul moment où l'on pose la question d'Android. */
  static volatile boolean ecranOuvert;
  private static volatile Veilleur courant;

  /** Touches permises : haut/bas/gauche/droite, OK, retour, accueil, menu, volume, chaînes, lecture, chiffres, veille… */
  private static final Set<Integer> PERMISES = new HashSet<>(Arrays.asList(
      3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 19, 20, 21, 22, 23, 24, 25, 26, 66, 67, 82, 85, 86, 87, 88, 89, 90, 126, 127, 164, 166, 167, 172, 183, 184, 185, 186, 165, 223, 224));

  private Reglages reglages;
  private Curseur curseur;
  private Tele tele;
  private volatile Chiffre chiffre;
  private volatile Canal canal;
  private volatile PrintStream injecteur;
  private boolean redemande;
  private volatile String derniereSeance;
  private PowerManager.WakeLock eveil;
  private WifiManager.WifiLock wifi;

  static void lancer(Context c) {
    c.startForegroundService(new Intent(c, Veilleur.class));
  }

  /** Nouveau code : les anciens accès ne marchent plus, tout de suite. */
  static void changerSecret(Context c) {
    new Reglages(c).nouveauSecret();
    Veilleur v = courant;
    if (v == null) return;
    v.chiffre = new Chiffre(v.reglages.secret());
    Canal k = v.canal;
    if (k != null) new Thread(k::fermer).start();
  }

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int f, int id) {
    Demarrage.dans(this, REVEIL);
    return START_STICKY;
  }

  @Override public void onCreate() {
    super.onCreate();
    getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("nido", "Nido Box", NotificationManager.IMPORTANCE_MIN));
    startForeground(1, new Notification.Builder(this, "nido").setSmallIcon(R.drawable.silhouette).setContentTitle("Nido Box attend la télécommande")
        .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Ecran.class), PendingIntent.FLAG_IMMUTABLE)).build());
    Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
      Log.e("nido", "plantage", e);
      Demarrage.dans(this, 3000);
      android.os.Process.killProcess(android.os.Process.myPid());
    });
    courant = this;
    eveil = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nido:box");
    eveil.acquire();
    wifi = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "nido:box");
    wifi.acquire();
    reglages = new Reglages(this);
    curseur = new Curseur(this);
    chiffre = new Chiffre(reglages.secret());
    tele = new Tele(reglages, this::prevenir);
    tourner("reseau", this::reseau, 30_000);
    tourner("touches", this::clavier, 15_000);
  }

  @Override public void onDestroy() {
    courant = null;
    enLigne = false;
    curseur.cacher();
    Demarrage.dans(this, 3000);
    super.onDestroy();
    // Les fils tournent sans fin : on repart d'un processus neuf.
    android.os.Process.killProcess(android.os.Process.myPid());
  }

  private interface Tache { void faire() throws Exception; }

  /** Recommence sans fin, en attendant de plus en plus si ça échoue aussitôt. */
  private void tourner(String nom, Tache t, long max) {
    Thread f = new Thread(() -> {
      long attente = 1000;
      while (true) {
        long debut = System.nanoTime();
        try {
          t.faire();
        } catch (Exception e) {
          Log.i("nido", nom + " : " + e);
        }
        if (System.nanoTime() - debut > 60_000_000_000L) attente = 1000;
        for (long d = 0; d < attente && !(ecranOuvert && d >= 2000); d += 500) {
          try { Thread.sleep(500); } catch (InterruptedException e) { return; }
        }
        attente = Math.min(max, attente * 2);
      }
    }, nom);
    f.setDaemon(true);
    f.start();
  }

  /* ---------- Ordres reçus ---------- */

  private void reseau() throws Exception {
    Chiffre c = chiffre;
    Socket s = new Socket();
    try {
      s.connect(new InetSocketAddress(HOTE, 443), 15_000);
      Canal k = new Canal(s, HOTE, CLE, c.canal());
      canal = k;
      k.ecouter(new Canal.Oreille() {
        @Override public void joint() { enLigne = true; }
        @Override public void recu(JSONObject m) {
          try {
            ordre(c, k, m);
          } catch (Exception e) {
            Log.i("nido", "ordre refusé : " + e);
          }
        }
      });
    } finally {
      enLigne = false;
      canal = null;
      s.close();
    }
  }

  private void ordre(Chiffre c, Canal k, JSONObject m) throws Exception {
    String seance = m.getString("s");
    long t = System.currentTimeMillis();
    JSONObject o = new JSONObject(c.ouvrir(seance, m.getString("d"), t));
    if (!c.neuf(seance, o.getLong("n"), t)) return;
    reglages.relie(true);
    derniereSeance = seance;
    switch (o.getString("q")) {
      case "salut":
        repondre(c, k, seance, o.getLong("n"));
        tele.regarder();
        break;
      case "tele":
        tele.ordre(o.getString("v"));
        break;
      case "majour":
        new Thread(this::mettreAJour, "majour").start();
        break;
      case "voir":
        injecter("v");
        break;
      case "touche":
        int code = o.getInt("v");
        if (PERMISES.contains(code)) injecter("t " + code);
        break;
      case "souris":
        curseur.bouger(borne(o.getDouble("x")), borne(o.getDouble("y")));
        break;
      case "clic":
        injecter((o.optBoolean("long") ? "l " : "c ") + curseur.position());
        break;
      case "defiler":
        injecter("d " + curseur.position() + " " + Math.max(-5, Math.min(5, o.getDouble("y"))));
        break;
      case "texte":
        String x = o.getString("v");
        if (!x.isEmpty() && x.length() <= 500) injecter("e " + Base64.getEncoder().encodeToString(x.getBytes(StandardCharsets.UTF_8)));
        break;
      default:
    }
  }
  private static double borne(double v) { return Math.max(-2000, Math.min(2000, v)); }

  private void repondre(Chiffre c, Canal k, String seance, long n) throws Exception {
    k.diffuser("r", new JSONObject().put("s", seance).put("d", c.fermer(seance, new JSONObject().put("n", n)
        .put("touches", touches.name()).put("version", VERSION).put("nom", Build.MODEL).put("tele", tele.dire()).toString())));
  }

  private void injecter(String l) throws Exception {
    PrintStream f = injecteur;
    if (f != null) f.println(l);
  }

  /**
   * Sur demande depuis la télécommande : prend la dernière version sur le site de Nido et la donne à l'injecteur.
   * Android refuse tout fichier qui n'est pas signé avec la même clé que cette appli.
   */
  private synchronized void mettreAJour() {
    java.io.File f = new java.io.File(getExternalFilesDir(null), "nido-box.apk");
    try {
      java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(MISE_A_JOUR).openConnection();
      h.setConnectTimeout(15_000);
      h.setReadTimeout(30_000);
      try (java.io.InputStream e = h.getInputStream(); java.io.FileOutputStream s = new java.io.FileOutputStream(f)) {
        byte[] b = new byte[16384];
        long total = 0;
        for (int n; (n = e.read(b)) > 0; s.write(b, 0, n)) if ((total += n) > 20_000_000) throw new IOException("trop gros");
      }
      injecter("i " + f.getPath());
    } catch (Exception e) {
      Log.i("nido", "mise à jour : " + e);
    }
  }

  /* ---------- Débogage de la box ---------- */

  private void clavier() throws Exception {
    try {
      Socket s = joindre();
      if (s == null) {
        lancerInjecteur();
        for (int i = 0; s == null && i < 40; i++) {
          Thread.sleep(500);
          s = joindre();
        }
        if (s == null) throw new IOException("l'injecteur ne démarre pas");
      }
      try (Socket ouverte = s) {
        injecteur = new PrintStream(ouverte.getOutputStream(), true, "UTF-8");
        touches = Touches.PRET;
        prevenir();
        BufferedReader r = new BufferedReader(new InputStreamReader(ouverte.getInputStream(), StandardCharsets.UTF_8));
        for (String l; (l = r.readLine()) != null; ) {
          if (l.startsWith("coller ")) {
            String t = new String(Base64.getDecoder().decode(l.substring(7)), StandardCharsets.UTF_8);
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Nido", t));
            injecter("t 279");
          } else if (l.startsWith("vue ")) montrer(new JSONObject(l.substring(4)));
          else Log.i("nido", "injecteur : " + l);
        }
      }
    } catch (Adb.AAutoriser e) {
      touches = Touches.A_AUTORISER;
      throw e;
    } finally {
      injecteur = null;
      if (touches != Touches.A_AUTORISER) touches = Touches.ABSENT;
    }
  }

  /** L'injecteur déjà lancé, s'il est là et à jour. */
  private Socket joindre() throws IOException {
    Socket s = new Socket();
    try {
      s.connect(new InetSocketAddress("127.0.0.1", Injecteur.PORT), 2000);
      s.setSoTimeout(5000);
      s.setTcpNoDelay(true);
      PrintStream o = new PrintStream(s.getOutputStream(), true, "UTF-8");
      o.println(reglages.jeton());
      StringBuilder l = new StringBuilder();
      for (int c; (c = s.getInputStream().read()) > '\n' && l.length() < 40; ) l.append((char) c);
      if (l.toString().equals("pret " + VERSION)) {
        s.setSoTimeout(0);
        return s;
      }
      if (l.toString().startsWith("pret ")) o.println("fin"); // d'une version d'avant
    } catch (IOException e) { /* pas lancé */ }
    s.close();
    return null;
  }

  private void lancerInjecteur() throws Exception {
    // On ne dérange la personne que si l'écran de l'appli est ouvert, ou une fois si Android a oublié son accord.
    boolean demander = ecranOuvert || (reglages.autorise() && !redemande);
    redemande = redemande || !ecranOuvert;
    try (Adb a = new Adb(5555, reglages.cleAdb(), demander, () -> touches = Touches.QUESTION)) {
      reglages.autorise(true);
      // Dessiner la flèche par-dessus les applis, ne pas être endormi par Android, et garder l'autorisation
      // (Android 11 et plus oublie sinon une clé restée sept jours sans servir, par exemple box débranchée).
      String moi = getPackageName();
      a.resultat("appops set " + moi + " SYSTEM_ALERT_WINDOW allow; dumpsys deviceidle whitelist +" + moi
          + "; settings put global adb_allowed_connection_time 0; CLASSPATH=" + getPackageCodePath() + " setsid app_process / "
          + Injecteur.class.getName() + " " + reglages.jeton() + " </dev/null >/dev/null 2>&1 &");
    }
  }

  /** L'image de l'écran, chiffrée comme le reste, pour la télécommande qui vient de la demander. */
  private void montrer(JSONObject vue) {
    Canal k = canal;
    String s = derniereSeance;
    if (k == null || s == null) return;
    try { k.diffuser("r", new JSONObject().put("s", s).put("d", chiffre.fermer(s, new JSONObject().put("vue", vue).toString()))); } catch (Exception e) { /* elle redemandera */ }
  }

  /** La télécommande ouverte apprend tout de suite que les touches marchent. */
  private void prevenir() {
    Canal k = canal;
    String s = derniereSeance;
    if (k == null || s == null) return;
    try { repondre(chiffre, k, s, 0); } catch (Exception e) { /* elle redemandera */ }
  }
}
