package fr.nido.box;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import org.json.JSONObject;

/** Essais sur ordinateur des parties qui ne dépendent pas d'Android. « qr <texte> » · « cle » · « chiffre <secret> » · « tele <adresse> » */
public final class Essais {
  public static void main(String[] a) throws Exception {
    if (a[0].equals("qr")) {
      for (boolean[] l : Qr.dessiner(a[1])) {
        StringBuilder s = new StringBuilder();
        for (boolean b : l) s.append(b ? '1' : '0');
        System.out.println(s);
      }
    } else if (a[0].equals("cle")) {
      KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
      g.initialize(2048);
      KeyPair k = g.generateKeyPair();
      java.nio.file.Files.write(java.nio.file.Paths.get(a[1]), k.getPrivate().getEncoded());
      System.out.println(Adb.clePublique((RSAPublicKey) k.getPublic()));
      java.security.Signature s = java.security.Signature.getInstance("NONEwithRSA");
      byte[] jeton = new byte[20];
      s.initVerify(k.getPublic());
      byte[] entete = {0x30, 0x21, 0x30, 0x09, 0x06, 0x05, 0x2b, 0x0e, 0x03, 0x02, 0x1a, 0x05, 0x00, 0x04, 0x14};
      s.update(entete);
      s.update(jeton);
      if (!s.verify(Adb.signer(k, jeton))) throw new AssertionError("signature");
    } else if (a[0].equals("chiffre")) {
      Chiffre c = new Chiffre(a[1]);
      String s = "abc." + (System.currentTimeMillis() / 1000 + 60);
      String d = c.fermer(s, "bonjour é");
      long t = System.currentTimeMillis();
      if (!c.ouvrir(s, d, t).equals("bonjour é")) throw new AssertionError();
      refuse(() -> c.ouvrir(s, d, t + 120_000));
      refuse(() -> new Chiffre("autre").ouvrir(s, d, t));
      refuse(() -> c.ouvrir("abd" + s.substring(3), d, t));
      if (!c.neuf(s, 5, t) || c.neuf(s, 5, t) || c.neuf(s, 4, t) || !c.neuf(s, 6, t)) throw new AssertionError("numéros");
      System.out.println(c.canal());
    } else if (a[0].equals("direct")) {
      // « direct <film.h264> <son.opus> » : envoie un film en boucle à un vrai navigateur. Entrée et sortie : un message JSON par ligne.
      direct(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(a[1])), java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(a[2])), a.length > 3 ? Integer.parseInt(a[3]) : 25);
    } else if (a[0].equals("adb")) {
      // « adb <port> <fichier apk sur la box> <jeton> » : lance l'injecteur d'un Android simulé, comme le fait Nido Box.
      KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
      g.initialize(2048);
      try (Adb b = new Adb(Integer.parseInt(a[1]), g.generateKeyPair(), true, () -> System.out.println("question"))) {
        for (String c : Adb.commandes("fr.nido.box", a[2], a[3])) System.out.println("> " + b.resultat(c));
      }
    } else if (a[0].equals("tele")) {
      // « tele <adresse> » : une télé (vraie ou fausse) à cette adresse ; les ordres arrivent par l'entrée, un par ligne.
      Tele[] t = new Tele[1];
      t[0] = tele(a[1], () -> { try { System.out.println("etat " + t[0].dire()); } catch (Exception e) { throw new RuntimeException(e); } });
      java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
      for (String l; (l = r.readLine()) != null; ) if (l.equals("regarder")) t[0].regarder(); else t[0].ordre(l);
    } else if (a[0].equals("canal")) {
      // Aller-retour par le vrai Supabase, en passant par le proxy local s'il y en a un.
      java.net.URI p = new java.net.URI(System.getenv("HTTPS_PROXY"));
      java.net.Socket s = new java.net.Socket(p.getHost(), p.getPort());
      String auth = p.getUserInfo() == null ? "" : "Proxy-Authorization: Basic " + java.util.Base64.getEncoder().encodeToString(p.getUserInfo().getBytes()) + "\r\n";
      s.getOutputStream().write(("CONNECT " + a[1] + ":443 HTTP/1.1\r\nHost: " + a[1] + ":443\r\n" + auth + "\r\n").getBytes());
      StringBuilder r = new StringBuilder();
      while (r.indexOf("\r\n\r\n") < 0) r.append((char) s.getInputStream().read());
      if (!r.toString().contains(" 200")) throw new Exception(r.toString());
      Chiffre c = new Chiffre(a[3]);
      Canal k = new Canal(s, a[1], a[2], c.canal());
      // « canal … <version> <adresse> » : joue aussi la télé, avec la vraie classe.
      String[] derniere = new String[1];
      Tele[] tt = new Tele[1];
      Runnable dire = () -> {
        try {
          k.diffuser("r", new JSONObject().put("s", derniere[0]).put("d", c.fermer(derniere[0], new JSONObject().put("n", 1).put("touches", "PRET")
              .put("version", a.length > 4 ? Integer.parseInt(a[4]) : 1).put("tele", tt[0].dire()).toString())));
        } catch (Exception e) { System.out.println("raté " + e); }
      };
      Tele t = tt[0] = tele(a.length > 5 ? a[5] : "127.0.0.9", dire);
      k.ecouter(new Canal.Oreille() {
        public void joint() { System.out.println("joint"); }
        public void recu(JSONObject m) {
          try {
            String seance = m.getString("s");
            JSONObject o = new JSONObject(c.ouvrir(seance, m.getString("d"), System.currentTimeMillis()));
            System.out.println("ordre " + o);
            if (o.getString("q").equals("tele")) t.ordre(o.getString("v"));
            if (!o.getString("q").equals("salut")) return;
            derniere[0] = seance;
            dire.run();
            t.regarder();
          } catch (Exception e) { System.out.println("refus " + e); }
        }
      });
    }
  }
  private static Tele tele(String adresse, Runnable prevenir) {
    java.util.Map<String, String> m = new java.util.concurrent.ConcurrentHashMap<>();
    return new Tele(new Tele.Memoire() {
      public String lire(String n) { return m.get(n); }
      public void garder(String n, String v) { if (v == null) m.remove(n); else m.put(n, v); }
    }, prevenir) {
      @Override java.util.List<String> adresses() { return java.util.Arrays.asList("127.0.0.9", adresse); }
    };
  }
  private interface Acte { Object faire() throws Exception; }
  private static void refuse(Acte a) {
    try { a.faire(); } catch (Exception e) { return; }
    throw new AssertionError("aurait dû refuser");
  }

  /** Une image par élément : coupée à chaque délimiteur (type 9). */
  private static java.util.List<byte[]> images(byte[] h) {
    java.util.List<byte[]> l = new java.util.ArrayList<>();
    int debut = -1;
    for (int i = 0; i + 4 < h.length; i++)
      if (h[i] == 0 && h[i + 1] == 0 && h[i + 2] == 0 && h[i + 3] == 1 && (h[i + 4] & 31) == 9) {
        if (debut >= 0) l.add(java.util.Arrays.copyOfRange(h, debut, i));
        debut = i;
      }
    return l;
  }

  /** Les paquets Opus d'un fichier Ogg, sans ses deux en-têtes. */
  private static java.util.List<byte[]> paquets(byte[] o) {
    java.util.List<byte[]> l = new java.util.ArrayList<>();
    java.io.ByteArrayOutputStream p = new java.io.ByteArrayOutputStream();
    for (int i = 0; i + 27 < o.length; ) {
      int n = o[i + 26] & 255, d = i + 27 + n;
      for (int k = 0; k < n; k++) {
        int m = o[i + 27 + k] & 255;
        p.write(o, d, m);
        d += m;
        if (m < 255) { l.add(p.toByteArray()); p.reset(); }
      }
      i = d;
    }
    return l.subList(2, l.size());
  }

  private static void direct(byte[] film, byte[] ogg, int parSeconde) throws Exception {
    java.util.List<byte[]> images = images(film), sons = paquets(ogg);
    java.util.concurrent.atomic.AtomicBoolean complete = new java.util.concurrent.atomic.AtomicBoolean();
    Direct d = new Direct(0, new Direct.Regie() {
      public void imageComplete() { complete.set(true); }
      public void pertes(double p) { if (p > 0) System.out.println("pertes " + p); }
      public void public_(int n) { System.out.println("public " + n); }
    });
    Thread t = new Thread(() -> {
      long debut = System.nanoTime() / 1000;
      boolean envoie = false;
      for (long i = 0, j = 0; ; ) {
        long v = i * 1_000_000 / parSeconde, s = j * 20_000, quand = Math.min(v, s), attente = debut + quand - System.nanoTime() / 1000;
        if (attente > 0) java.util.concurrent.locks.LockSupport.parkNanos(attente * 1000);
        if (s <= v) { d.son(sons.get((int) (j++ % sons.size())), debut + s); continue; }
        byte[] im = images.get((int) (i++ % images.size()));
        // Comme un vrai encodeur : rien d'utile avant une image complète.
        if (!envoie || complete.get()) { envoie = new String(im, java.nio.charset.StandardCharsets.ISO_8859_1).contains("\0\0\1e") || new String(im, java.nio.charset.StandardCharsets.ISO_8859_1).contains("\0\0\1%"); if (envoie) complete.set(false); }
        if (envoie) d.video(im, debut + v);
      }
    }, "film");
    t.setDaemon(true);
    t.start();
    java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
    for (String l; (l = r.readLine()) != null; ) {
      JSONObject o = new JSONObject(l);
      if (o.has("quitter")) d.retirer(o.getString("quitter"));
      else System.out.println("direct " + d.accepter(o));
    }
    d.close();
  }
}
