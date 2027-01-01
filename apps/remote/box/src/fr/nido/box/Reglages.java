package fr.nido.box;

import android.content.Context;
import android.content.SharedPreferences;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

/** Ce que la box garde, dans le dossier privé de l'appli. */
final class Reglages implements Tele.Memoire {
  private final SharedPreferences p;

  Reglages(Context c) {
    p = c.getSharedPreferences("nido", Context.MODE_PRIVATE);
  }

  synchronized String secret() {
    String s = p.getString("secret", null);
    return s != null ? s : nouveauSecret();
  }
  synchronized String nouveauSecret() {
    String s = Chiffre.nouveauSecret();
    p.edit().putString("secret", s).putBoolean("relie", false).commit();
    return s;
  }

  @Override public String lire(String nom) { return p.getString(nom, null); }
  @Override public void garder(String nom, String v) { p.edit().putString(nom, v).apply(); }

  boolean relie() { return p.getBoolean("relie", false); }
  void relie(boolean v) { if (v != relie()) p.edit().putBoolean("relie", v).apply(); }

  /** Mot de passe entre l'appli et son injecteur, sur la box seulement. */
  synchronized String jeton() {
    String j = p.getString("jeton", null);
    if (j == null) p.edit().putString("jeton", j = Chiffre.nouveauSecret()).commit();
    return j;
  }

  /** Android a déjà dit oui une fois. */
  boolean autorise() { return p.getBoolean("autorise", false); }
  void autorise(boolean v) { if (v != autorise()) p.edit().putBoolean("autorise", v).apply(); }

  synchronized KeyPair cleAdb() throws Exception {
    String a = p.getString("adb_privee", null), b = p.getString("adb_publique", null);
    if (a != null && b != null) {
      KeyFactory f = KeyFactory.getInstance("RSA");
      return new KeyPair(f.generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(b))),
          f.generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(a))));
    }
    KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
    g.initialize(2048);
    KeyPair k = g.generateKeyPair();
    p.edit().putString("adb_privee", Base64.getEncoder().encodeToString(k.getPrivate().getEncoded()))
        .putString("adb_publique", Base64.getEncoder().encodeToString(k.getPublic().getEncoded())).commit();
    return k;
  }
}
