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
}
