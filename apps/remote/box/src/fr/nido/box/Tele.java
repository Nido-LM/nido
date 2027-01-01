package fr.nido.box;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * La télé Samsung (Tizen, 2016 et après), par le Wi-Fi de la maison. Elle demande une fois, à l'écran, d'autoriser « Nido »,
 * puis donne un jeton. Aucun compte Samsung, aucun passage par internet.
 */
class Tele {
  /** Ce qu'on garde d'une fois sur l'autre. */
  interface Memoire {
    String lire(String nom);
    void garder(String nom, String valeur);
  }

  enum Etat { AUCUNE, CHERCHE, INTROUVABLE, ACCORD, REFUSEE, ALLUMEE, ETEINTE }

  private static final String NOM = Base64.getEncoder().encodeToString("Nido".getBytes(StandardCharsets.UTF_8));
  private static final int INFOS = 8001, ORDRES = 8002;
  private static final long REPOS = 120_000;
  /** Touches permises. */
  private static final Set<String> PERMISES = new HashSet<>(Arrays.asList(
      "KEY_UP", "KEY_DOWN", "KEY_LEFT", "KEY_RIGHT", "KEY_ENTER", "KEY_RETURN", "KEY_HOME", "KEY_MENU", "KEY_SOURCE", "KEY_VOLUP", "KEY_VOLDOWN", "KEY_MUTE",
      "KEY_CHUP", "KEY_CHDOWN", "KEY_0", "KEY_1", "KEY_2", "KEY_3", "KEY_4", "KEY_5", "KEY_6", "KEY_7", "KEY_8", "KEY_9"));

  private final Memoire memoire;
  private final Runnable prevenir;
  /** Un ordre après l'autre. Si la télé ne suit pas, on oublie les ordres en trop plutôt que de les rejouer plus tard. */
  private final ThreadPoolExecutor file = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new LinkedBlockingQueue<>(12), r -> {
    Thread t = new Thread(r, "tele");
    t.setDaemon(true);
    return t;
  }, new ThreadPoolExecutor.DiscardPolicy());
  private volatile Etat etat;
  private volatile Trames fil;
  private volatile String derniere;
  private volatile long vueLe, servie;

  Tele(Memoire m, Runnable prevenir) {
    memoire = m;
    this.prevenir = prevenir;
    etat = m.lire("tele_ip") == null ? Etat.AUCUNE : m.lire("tele_jeton") == null ? Etat.REFUSEE : Etat.ETEINTE;
  }

  JSONObject dire() throws JSONException {
    return new JSONObject().put("etat", etat.name()).put("nom", memoire.lire("tele_nom"));
  }
  private void devient(Etat e) {
    if (etat == e) return;
    etat = e;
    prevenir.run();
  }

  /* ---------- Ce que demande le téléphone ---------- */

  void ordre(String v) {
    switch (v) {
      case "relier": file.execute(this::relier); break;
      case "marche": file.execute(() -> essayer(this::marche)); break;
      default: if (PERMISES.contains(v)) file.execute(() -> essayer(() -> touche(v)));
    }
  }

  /** La télécommande est ouverte : on regarde si la télé est allumée, sans la harceler. */
  void regarder() {
    long t = System.nanoTime() / 1_000_000;
    if (!reliee() || etat == Etat.ACCORD || etat == Etat.CHERCHE || (vueLe != 0 && t - vueLe < 2500)) return;
    vueLe = t;
    file.execute(this::relever);
  }

  private interface Acte { void faire() throws Exception; }
  private void essayer(Acte a) {
    if (!reliee()) return;
    try {
      a.faire();
    } catch (Exception e) {
      couper();
      relever();
    }
  }
  private boolean reliee() { return memoire.lire("tele_ip") != null; }

  private void relever() {
    if (!reliee()) return;
    if (memoire.lire("tele_jeton") == null) { devient(Etat.REFUSEE); return; }
    devient(allumee(infos(memoire.lire("tele_ip"))) ? Etat.ALLUMEE : Etat.ETEINTE);
  }

  private void relier() {
    couper();
    devient(Etat.CHERCHE);
    try {
      if (!chercher(null)) { devient(Etat.INTROUVABLE); return; }
      memoire.garder("tele_jeton", null);
      ouvrir(45_000);
      devient(Etat.ALLUMEE);
    } catch (Exception e) {
      if (etat != Etat.REFUSEE) devient(reliee() ? Etat.REFUSEE : Etat.INTROUVABLE);
    }
  }

  private void touche(String k) throws Exception {
    Trames f = fil;
    if (f == null) {
      if (infos(memoire.lire("tele_ip")) == null && !chercher(memoire.lire("tele_id"))) { devient(Etat.ETEINTE); return; }
      try {
        f = ouvrir(memoire.lire("tele_jeton") == null ? 45_000 : 8000);
      } catch (IOException e) {
        // Allumée mais fermée à notre jeton : elle l'a oublié, il faut redemander.
        if (memoire.lire("tele_jeton") == null || !allumee(infos(memoire.lire("tele_ip")))) throw e;
        memoire.garder("tele_jeton", null);
        f = ouvrir(45_000);
      }
    }
    derniere = k;
    servie = System.nanoTime();
    f.ecrire(new JSONObject().put("method", "ms.remote.control").put("params", new JSONObject()
        .put("Cmd", "Click").put("DataOfCmd", k).put("Option", "false").put("TypeOfRemote", "SendRemoteKey")).toString());
  }

  /**
   * La même touche allume et éteint : on regarde donc d'abord. Une télé en veille légère répond encore, et se réveille avec
   * la touche. En veille profonde elle ne répond plus : seul le paquet de réveil l'atteint (« Allumer avec un mobile »).
   */
  private void marche() throws Exception {
    String ip = memoire.lire("tele_ip");
    JSONObject i = infos(ip);
    if (allumee(i)) {
      touche("KEY_POWER");
      attendre(false, 6000);
      couper();
      return;
    }
    if (i == null) {
      i = patienter(ip, 12_000);
      if (i == null && chercher(memoire.lire("tele_id"))) i = infos(memoire.lire("tele_ip"));
      if (i == null) { devient(Etat.ETEINTE); return; }
      // Juste après un réveil, la télé peut dire « en veille » un instant alors qu'elle s'allume.
      if (attendre(true, 5000)) return;
    }
    couper();
    touche("KEY_POWER");
    if (attendre(true, 10_000)) return;
    for (int n = 0; n < 3; n++) { reveiller(ip); Thread.sleep(400); }
    attendre(true, 8000);
  }

  private boolean attendre(boolean voulu, long ms) throws InterruptedException {
    long fin = System.nanoTime() + ms * 1_000_000;
    do {
      if (allumee(infos(memoire.lire("tele_ip"))) == voulu) {
        devient(voulu ? Etat.ALLUMEE : Etat.ETEINTE);
        return true;
      }
      Thread.sleep(500);
    } while (System.nanoTime() < fin);
    return false;
  }
  private JSONObject patienter(String ip, long ms) throws InterruptedException {
    long fin = System.nanoTime() + ms * 1_000_000;
    while (System.nanoTime() < fin) {
      JSONObject i = infos(ip);
      if (i != null) return i;
      reveiller(ip);
      Thread.sleep(500);
    }
    return null;
  }

  /* ---------- Trouver la télé ---------- */

  /** Sa fiche, ou rien si elle ne répond pas. */
  private JSONObject infos(String ip) {
    HttpURLConnection c = null;
    try {
      c = (HttpURLConnection) new URL("http://" + ip + ":" + INFOS + "/api/v2/").openConnection(java.net.Proxy.NO_PROXY);
      c.setConnectTimeout(1500);
      c.setReadTimeout(2000);
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      byte[] b = new byte[4096];
      try (InputStream e = c.getInputStream()) {
        for (int n; (n = e.read(b)) > 0 && o.size() < 65536; ) o.write(b, 0, n);
      }
      JSONObject d = new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8)).getJSONObject("device");
      return d.optString("type").contains("Samsung") || d.optString("OS").contains("Tizen") ? d : null;
    } catch (IOException | JSONException e) {
      return null;
    } finally {
      if (c != null) c.disconnect();
    }
  }
  /** Les modèles qui ne disent rien de leur veille ne répondent que s'ils sont allumés. Une réponse vide veut dire « en veille ». */
  private static boolean allumee(JSONObject d) {
    return d != null && (!d.has("PowerState") || d.optString("PowerState").equals("on"));
  }

  /** Essaie les adresses du réseau de la box. `id` : ne reprendre que cette télé-là (elle a pu changer d'adresse). */
  private boolean chercher(String id) {
    ExecutorService tous = Executors.newFixedThreadPool(48);
    try {
      List<Future<String>> f = new ArrayList<>();
      for (String ip : adresses()) f.add(tous.submit(() -> {
        try (Socket s = new Socket()) {
          s.connect(new InetSocketAddress(ip, INFOS), 1200);
          return ip;
        } catch (IOException e) {
          return null;
        }
      }));
      for (Future<String> x : f) {
        String ip = x.get();
        JSONObject d = ip == null ? null : infos(ip);
        if (d == null || (id != null && !id.equals(d.optString("id")))) continue;
        memoire.garder("tele_ip", ip);
        memoire.garder("tele_id", d.optString("id"));
        memoire.garder("tele_mac", d.optString("wifiMac"));
        memoire.garder("tele_nom", d.optString("name"));
        return true;
      }
    } catch (Exception e) { /* réseau absent */ } finally {
      tous.shutdownNow();
    }
    return false;
  }

  /** Les 254 voisines de la box. */
  List<String> adresses() throws IOException {
    List<String> l = new ArrayList<>();
    for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
      if (i.isLoopback() || !i.isUp()) continue;
      for (InterfaceAddress a : i.getInterfaceAddresses()) {
        if (!(a.getAddress() instanceof Inet4Address) || !a.getAddress().isSiteLocalAddress()) continue;
        String moi = a.getAddress().getHostAddress(), debut = moi.substring(0, moi.lastIndexOf('.') + 1);
        for (int n = 1; n < 255; n++) if (!moi.equals(debut + n)) l.add(debut + n);
      }
    }
    return l;
  }

  private void reveiller(String ip) {
    String mac = memoire.lire("tele_mac");
    if (mac == null || !mac.matches("([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}")) return;
    byte[] p = new byte[102];
    Arrays.fill(p, 0, 6, (byte) 0xff);
    for (int n = 6; n < 102; n++) p[n] = (byte) Integer.parseInt(mac.substring((n % 6) * 3, (n % 6) * 3 + 2), 16);
    try (DatagramSocket s = new DatagramSocket()) {
      s.setBroadcast(true);
      for (String a : new String[] {"255.255.255.255", ip.substring(0, ip.lastIndexOf('.') + 1) + "255", ip}) {
        try { s.send(new DatagramPacket(p, p.length, InetAddress.getByName(a), 9)); } catch (IOException e) { /* l'adresse suivante */ }
      }
    } catch (IOException e) { /* pas de réseau */ }
  }

  /* ---------- Lui parler ---------- */

  /** Son certificat est fait maison : on l'accepte, mais le jeton ne part qu'à celui qu'on a vu le jour de l'accord. */
  private Trames ouvrir(int patience) throws Exception {
    String ip = memoire.lire("tele_ip"), api = memoire.lire("tele_api") == null ? "v2" : memoire.lire("tele_api");
    SSLContext x = SSLContext.getInstance("TLS");
    x.init(null, new TrustManager[] {new X509TrustManager() {
      @Override public void checkClientTrusted(X509Certificate[] c, String a) { }
      @Override public void checkServerTrusted(X509Certificate[] c, String a) { }
      @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
    }}, new SecureRandom());
    SSLSocket s = (SSLSocket) x.getSocketFactory().createSocket();
    try {
      s.connect(new InetSocketAddress(ip, ORDRES), 4000);
      s.setSoTimeout(patience);
      s.setTcpNoDelay(true);
      s.startHandshake();
      String empreinte = Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(s.getSession().getPeerCertificates()[0].getEncoded()));
      String jeton = empreinte.equals(memoire.lire("tele_cert")) ? memoire.lire("tele_jeton") : null;
      if (jeton == null) devient(Etat.ACCORD);
      Trames f = new Trames(s, ip + ":" + ORDRES, "/api/" + (jeton == null ? "v2" : api) + "/channels/samsung.remote.control?name=" + NOM.replace("=", "%3D") + (jeton == null || jeton.equals("0") ? "" : "&token=" + jeton));
      while (true) {
        JSONObject m = new JSONObject(f.lire());
        String e = m.optString("event");
        if (e.equals("ms.channel.connect")) {
          String neuf = m.optJSONObject("data") == null ? "" : m.getJSONObject("data").optString("token");
          if (!neuf.isEmpty()) memoire.garder("tele_jeton", neuf);
          else if (jeton == null) memoire.garder("tele_jeton", "0"); // certains modèles ne donnent pas de jeton
          memoire.garder("tele_cert", empreinte);
          break;
        }
        if (e.equals("ms.channel.unauthorized") || e.equals("ms.channel.timeOut")) {
          memoire.garder("tele_jeton", null);
          devient(Etat.REFUSEE);
          throw new IOException("la télé a dit non");
        }
      }
      if (jeton == null) devient(Etat.ALLUMEE);
      s.setSoTimeout(0);
      servie = System.nanoTime();
      fil = f;
      suivre(f, api);
      return f;
    } catch (Exception e) {
      s.close();
      throw e;
    }
  }

  /** Écoute la télé tant que le fil est ouvert, et le ferme après deux minutes sans servir. */
  private void suivre(Trames f, String api) {
    Thread t = new Thread(() -> {
      try {
        while (true) {
          JSONObject m = new JSONObject(f.lire());
          if (!m.optString("event").equals("ms.error") || !m.toString().contains("ms.remote.control")) continue;
          // Selon son logiciel, la télé prend les touches sur v2 ou sur v3 : elle ne le dit qu'à la première.
          if (memoire.lire("tele_api") != null && !api.equals("v2")) continue;
          memoire.garder("tele_api", "v3");
          String k = derniere;
          fil = null;
          if (k != null) file.execute(() -> essayer(() -> touche(k)));
          return;
        }
      } catch (IOException | JSONException e) { /* télé éteinte, ou fil fermé par nous */ } finally {
        if (fil == f) fil = null;
        f.fermer();
      }
    }, "tele-ecoute");
    t.setDaemon(true);
    t.start();
    Thread r = new Thread(() -> {
      try {
        while (fil == f && System.nanoTime() - servie < REPOS * 1_000_000) Thread.sleep(5000);
      } catch (InterruptedException e) { /* on ferme */ }
      f.fermer();
    }, "tele-repos");
    r.setDaemon(true);
    r.start();
  }

  private void couper() {
    Trames f = fil;
    fil = null;
    if (f != null) f.fermer();
  }
}
