package fr.nido.box;

import android.app.AppOpsManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.media.AudioManager;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import android.widget.Toast;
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
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/** Tourne en permanence : reçoit les ordres de Nido Remote et les passe à l'injecteur. */
public final class Veilleur extends Service {
  static final String HOTE = "xekskwmyyafnjuumunqc.supabase.co";
  /** Clé publique, la même que dans le site : elle n'ouvre rien sans le secret de la box. */
  static final String CLE = "sb_publishable_lQ8LRXqUnlJ9HbBnIBHbtw_36nQ3XPq";
  static final int VERSION = 5;
  private static final String MISE_A_JOUR = "https://diay-ten.vercel.app/remote/nido-box";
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
  private final LinkedBlockingQueue<String> installation = new LinkedBlockingQueue<>();
  private PowerManager.WakeLock eveil;
  private WifiManager.WifiLock wifi;
  /** Un ordre est arrivé (touche, souris, texte) : quelqu'un se sert de la box. */
  private volatile long dernierOrdre = SystemClock.elapsedRealtime();

  private final ExecutorService regie = Executors.newSingleThreadExecutor();
  private static volatile MediaProjection projection;
  private static volatile boolean accordEnCours;
  private volatile Direct direct;
  private volatile Film film;
  /** Le spectateur et la séance par laquelle il a demandé : pour lui dire ce qui ne va pas. */
  private final Map<String, String> spectateurs = new ConcurrentHashMap<>();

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
    new java.io.File(getExternalFilesDir(null), "nido-box.apk").delete(); // resté d'une version d'avant
    // Une version toute neuve : l'échec d'avant n'a plus de sens.
    if (!String.valueOf(VERSION).equals(reglages.lire("version"))) { reglages.garder("version", String.valueOf(VERSION)); reglages.garder("maj", null); reglages.garder("essai", null); }
    tele = new Tele(reglages, this::prevenir);
    // Le système l'envoie aussi quand la télé, en s'éteignant, met la box en veille par le câble HDMI.
    registerReceiver(new BroadcastReceiver() {
      @Override public void onReceive(Context c, Intent i) { souci("veille"); }
    }, new IntentFilter(Intent.ACTION_SCREEN_OFF));
    tourner("reseau", this::reseau, 30_000);
    tourner("touches", this::clavier, 15_000);
    tourner("nouveau", this::chercherNouveau, 10 * 60_000);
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
    String q = o.getString("q");
    if (!q.equals("salut") && !q.equals("lecture")) dernierOrdre = SystemClock.elapsedRealtime();
    switch (q) {
      case "salut":
        repondre(c, k, seance, o.getLong("n"));
        tele.regarder();
        break;
      case "tele":
        tele.ordre(o.getString("v"));
        break;
      case "majour":
        new Thread(() -> mettreAJour(true), "majour").start();
        break;
      case "regarder":
        regie.execute(() -> regarder(seance, o));
        break;
      case "lecture":
        regie.execute(() -> lecture(seance, o));
        break;
      case "quitter":
        String parti = o.getString("id");
        regie.execute(() -> { if (direct != null) direct.retirer(parti); spectateurs.remove(parti); });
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
        .put("touches", touches.name()).put("version", VERSION).put("nom", Build.MODEL).put("tele", tele.dire())
        .put("maj", reglages.lire("maj")).toString())));
  }

  private void injecter(String l) throws Exception {
    PrintStream f = injecteur;
    if (f != null) f.println(l);
  }

  /* ---------- Le direct ---------- */

  private void regarder(String seance, JSONObject o) {
    String id = null;
    try {
      id = o.getString("id");
      if (direct == null) direct = new Direct(0, new Direct.Regie() {
        @Override public void imageComplete() { Film f = film; if (f != null) f.imageComplete(); }
        @Override public void pertes(double p) { Film f = film; if (f != null) f.pertes(p); }
        @Override public void public_(int n) { if (n == 0) regie.execute(Veilleur.this::arreterFilm); }
      });
      JSONObject r = direct.accepter(o);
      if (r == null) { dire(seance, new JSONObject().put("id", id).put("souci", "plein")); return; }
      spectateurs.put(id, seance);
      dire(seance, r);
      getSystemService(PowerManager.class).newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP, "nido:direct").acquire(3000);
      if (film != null && film.vivant()) return;
      if (projection == null) demanderAccord(); else filmer();
    } catch (Exception e) {
      Log.i("nido", "direct : " + e);
      if (id != null) dire(seance, souciDe(id, "image"));
    }
  }

  /** Le lecteur de la page demande où en est le programme, ou lui donne un ordre. */
  private void lecture(String seance, JSONObject o) {
    try {
      String id = o.getString("id"), v = o.optString("v");
      spectateurs.replace(id, seance);
      boolean sourd = false;
      if (v.equals("aller")) {
        Lecture.faire(this, v, o.optLong("ms"));
        Thread.sleep(250); // le temps que l'appli le fasse, pour répondre juste
      } else if (!v.isEmpty()) {
        boolean avant = musique();
        boolean fait = Lecture.faire(this, v, 0) && change(avant);
        if (!fait) {
          injecter("t 85");
          sourd = !change(avant);
        }
      }
      dire(seance, new JSONObject().put("id", id).put("lecture", Lecture.dire(this).put("sourd", sourd)));
    } catch (Exception e) {
      Log.i("nido", "lecture : " + e);
    }
  }

  /** Le son s'est-il arrêté, ou a-t-il repris ? Seule preuve que l'appli a obéi. */
  private boolean change(boolean avant) throws InterruptedException {
    for (int i = 0; i < 12; i++) {
      Thread.sleep(100);
      if (musique() != avant) return true;
    }
    return false;
  }

  private static JSONObject souciDe(String id, String quoi) {
    try { return new JSONObject().put("id", id).put("souci", quoi); } catch (JSONException e) { throw new IllegalStateException(e); }
  }

  private void filmer() {
    if (direct == null || direct.nombre() == 0) return;
    film = new Film(this, projection, direct, this::souci);
    new Handler(Looper.getMainLooper()).post(() -> Toast.makeText(this, "Nido : l’écran est aussi sur un appareil de la maison", Toast.LENGTH_LONG).show());
  }

  /** Plus personne ne regarde : la box arrête de filmer et redevient légère. */
  private void arreterFilm() {
    if (film == null || (direct != null && direct.nombre() > 0)) return;
    film.arreter();
    film = null;
    spectateurs.clear();
  }

  private void souci(String quoi) {
    regie.execute(() -> {
      spectateurs.forEach((id, seance) -> dire(seance, souciDe(id, quoi)));
      if (quoi.equals("son") || direct == null) return;
      for (String id : spectateurs.keySet()) direct.retirer(id);
    });
  }

  private void dire(String seance, JSONObject o) {
    Canal k = canal;
    if (k == null) return;
    try { k.diffuser("r", new JSONObject().put("s", seance).put("d", chiffre.fermer(seance, new JSONObject().put("direct", o).toString()))); } catch (Exception e) { /* elle redemandera */ }
  }

  private void demanderAccord() {
    if (accordEnCours) return;
    accordEnCours = true;
    startActivity(new Intent(this, Accord.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
    new Handler(Looper.getMainLooper()).postDelayed(() -> { if (accordEnCours) { accordEnCours = false; souci("image"); } }, 60_000);
  }

  /** La réponse d'Android, par l'écran invisible. */
  static void accord(Context c, int reponse, Intent donnees) {
    accordEnCours = false;
    Veilleur v = courant;
    if (v == null) return;
    MediaProjection p = donnees == null ? null : c.getSystemService(MediaProjectionManager.class).getMediaProjection(reponse, donnees);
    if (p == null) { v.souci("image"); return; }
    p.registerCallback(new MediaProjection.Callback() {
      @Override public void onStop() { projection = null; v.souci("image"); }
    }, new Handler(Looper.getMainLooper()));
    projection = p;
    v.regie.execute(v::filmer);
  }

  /**
   * Prend l'accord d'avance, quand rien ne joue : ouvrir l'écran invisible pendant un film pourrait le mettre en pause. Seulement si
   * Android ne posera pas de question.
   */
  private void accordDAvance() {
    if (projection != null || Build.VERSION.SDK_INT < 29 || musique()) return;
    if (getSystemService(AppOpsManager.class).unsafeCheckOpNoThrow("android:project_media", android.os.Process.myUid(), getPackageName()) == AppOpsManager.MODE_ALLOWED) demanderAccord();
  }

  private boolean musique() { return getSystemService(AudioManager.class).isMusicActive(); }

  /* ---------- Mises à jour ---------- */

  /** Toutes les six heures environ. Une nouvelle version attend que personne ne se serve de la box. */
  private void chercherNouveau() throws Exception {
    Thread.sleep(5 * 60_000);
    while (true) {
      long passe = System.currentTimeMillis() - Long.parseLong(reglages.lire("essai") == null ? "0" : reglages.lire("essai"));
      if (passe > 20 * 3600_000L || passe < 0) {
        int v = derniere().getInt("version");
        while (v > VERSION && !calme()) Thread.sleep(5 * 60_000);
        if (v > VERSION) mettreAJour(false);
      }
      Thread.sleep(6 * 3600_000L);
    }
  }

  private boolean calme() {
    return touches == Touches.PRET && !ecranOuvert && !musique() && (direct == null || direct.nombre() == 0)
        && SystemClock.elapsedRealtime() - dernierOrdre > 20 * 60_000;
  }

  private static byte[] telecharger(String adresse, int max) throws IOException {
    java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(adresse).openConnection();
    h.setConnectTimeout(15_000);
    h.setReadTimeout(30_000);
    h.setUseCaches(false);
    try (java.io.InputStream e = h.getInputStream()) {
      java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
      byte[] b = new byte[16384];
      for (int n; (n = e.read(b)) > 0; o.write(b, 0, n)) if (o.size() > max) throw new IOException("trop gros");
      return o.toByteArray();
    } finally {
      h.disconnect();
    }
  }

  /** La dernière version publiée : { version, nom }. */
  static JSONObject derniere() throws IOException, JSONException {
    return new JSONObject(new String(telecharger(MISE_A_JOUR + ".json", 10_000), StandardCharsets.UTF_8));
  }

  /** Où en est la mise à jour, pour l'écran de la box. Null : rien en cours. */
  static volatile String avancement;

  /** Le bouton de l'écran : quelqu'un est devant la télé et peut répondre à Android. */
  static void mettreAJourDevant() {
    Veilleur v = courant;
    if (v != null && avancement == null) new Thread(() -> v.mettreAJour(true), "majour").start();
  }

  /**
   * Prend la dernière version sur le site de Nido et la donne à l'injecteur. Android refuse tout fichier qui n'est pas signé avec la
   * même clé que cette appli. Si l'injecteur n'y arrive pas et que quelqu'un est devant la télé, Android installe lui-même, après
   * avoir demandé son accord. Si tout va bien, l'appli est remplacée : ce qui suit ne sert qu'en cas d'échec.
   */
  private synchronized void mettreAJour(boolean devant) {
    reglages.garder("essai", String.valueOf(System.currentTimeMillis()));
    avancement = "Téléchargement…";
    String souci = null;
    try {
      byte[] apk = telecharger(MISE_A_JOUR + ".apk", 20_000_000);
      avancement = "Installation…";
      if (injecteur != null) {
        installation.clear();
        injecter("i " + Base64.getEncoder().encodeToString(apk));
        String r = installation.poll(devant ? 60 : 150, TimeUnit.SECONDS);
        if (r != null && r.startsWith("Success")) return;
        souci = r != null ? r : "la box n’a pas répondu";
      } else souci = "touches pas prêtes";
      if (devant) {
        avancement = "Android va te demander d’accepter.";
        installerAvecAndroid(apk);
        String r = installation.poll(5, TimeUnit.MINUTES);
        if (r != null && r.startsWith("Success")) return;
        if (r != null) souci = r;
      }
    } catch (Exception e) {
      souci = String.valueOf(e.getMessage());
    } finally {
      avancement = null;
    }
    Log.i("nido", "mise à jour : " + souci);
    reglages.garder("maj", souci.length() > 120 ? souci.substring(0, 120) : souci);
    prevenir();
  }

  private void installerAvecAndroid(byte[] apk) throws IOException {
    installation.clear();
    PackageInstaller i = getPackageManager().getPackageInstaller();
    PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
    p.setAppPackageName(getPackageName());
    try (PackageInstaller.Session s = i.openSession(i.createSession(p))) {
      try (java.io.OutputStream o = s.openWrite("nido", 0, apk.length)) {
        o.write(apk);
        s.fsync(o);
      }
      // Android complète ce message avec sa réponse : il doit donc rester modifiable.
      s.commit(PendingIntent.getBroadcast(this, 7, new Intent(this, Demarrage.class).setAction(INSTALLER), PendingIntent.FLAG_UPDATE_CURRENT).getIntentSender());
    }
  }

  static final String INSTALLER = "fr.nido.box.INSTALLER";

  /** La réponse d'Android : sa question à montrer, ou le résultat. */
  static void installation(Context c, Intent r) {
    int etat = r.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
    Veilleur v = courant;
    if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) {
      Intent question = r.getParcelableExtra(Intent.EXTRA_INTENT);
      if (question != null) c.startActivity(question.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    } else if (v != null) v.installation.offer(etat == PackageInstaller.STATUS_SUCCESS ? "Success" : etat == PackageInstaller.STATUS_FAILURE_ABORTED ? "installation annulée"
        : String.valueOf(r.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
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
        new Handler(Looper.getMainLooper()).postDelayed(this::accordDAvance, 5000);
        BufferedReader r = new BufferedReader(new InputStreamReader(ouverte.getInputStream(), StandardCharsets.UTF_8));
        for (String l; (l = r.readLine()) != null; ) {
          if (l.startsWith("coller ")) {
            String t = new String(Base64.getDecoder().decode(l.substring(7)), StandardCharsets.UTF_8);
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Nido", t));
            injecter("t 279");
          } else if (l.startsWith("installer ")) installation.offer(l.substring(10));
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
      for (String c : Adb.commandes(getPackageName(), getPackageCodePath(), reglages.jeton())) a.resultat(c);
    }
  }

  /** La télécommande ouverte apprend tout de suite que les touches marchent. */
  private void prevenir() {
    Canal k = canal;
    String s = derniereSeance;
    if (k == null || s == null) return;
    try { repondre(chiffre, k, s, 0); } catch (Exception e) { /* elle redemandera */ }
  }
}
