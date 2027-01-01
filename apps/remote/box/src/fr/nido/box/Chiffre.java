package fr.nido.box;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Le secret de la box ne circule jamais : le relais en tire une clé par séance (dix minutes), et chaque message est chiffré
 * et signé avec elle. Connaître le canal ne suffit donc pas pour commander la box.
 */
final class Chiffre {
  private static final SecureRandom HASARD = new SecureRandom();
  private final byte[] secret;
  private final Map<String, Long> dernier = new HashMap<>();

  Chiffre(String secret) {
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
  }

  static String nouveauSecret() {
    byte[] o = new byte[16];
    HASARD.nextBytes(o);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(o);
  }

  private byte[] tirer(String quoi) throws GeneralSecurityException {
    Mac m = Mac.getInstance("HmacSHA256");
    m.init(new SecretKeySpec(secret, "HmacSHA256"));
    return m.doFinal(quoi.getBytes(StandardCharsets.UTF_8));
  }

  String canal() throws GeneralSecurityException {
    StringBuilder s = new StringBuilder("box-");
    byte[] h = tirer("canal");
    for (int i = 0; i < 16; i++) s.append(String.format("%02x", h[i]));
    return s.toString();
  }

  private Cipher cle(int sens, String seance, byte[] iv) throws GeneralSecurityException {
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(sens, new SecretKeySpec(tirer("seance|" + seance), "AES"), new GCMParameterSpec(128, iv));
    c.updateAAD(seance.getBytes(StandardCharsets.UTF_8));
    return c;
  }

  /** Texte d'un message, ou une erreur s'il est faux ou si la séance est finie. */
  String ouvrir(String seance, String donnees, long maintenant) throws GeneralSecurityException {
    if (fin(seance) < maintenant) throw new GeneralSecurityException("séance finie");
    byte[] o = Base64.getDecoder().decode(donnees);
    if (o.length < 28) throw new GeneralSecurityException("trop court");
    byte[] iv = java.util.Arrays.copyOf(o, 12);
    return new String(cle(Cipher.DECRYPT_MODE, seance, iv).doFinal(o, 12, o.length - 12), StandardCharsets.UTF_8);
  }

  /** Vrai une seule fois par numéro : un message recopié puis renvoyé ne marche pas. */
  synchronized boolean neuf(String seance, long n, long maintenant) {
    dernier.keySet().removeIf(s -> fin(s) < maintenant);
    Long avant = dernier.get(seance);
    if (avant != null && n <= avant) return false;
    dernier.put(seance, n);
    return true;
  }

  String fermer(String seance, String texte) throws GeneralSecurityException {
    byte[] iv = new byte[12];
    HASARD.nextBytes(iv);
    byte[] c = cle(Cipher.ENCRYPT_MODE, seance, iv).doFinal(texte.getBytes(StandardCharsets.UTF_8));
    byte[] o = java.util.Arrays.copyOf(iv, 12 + c.length);
    System.arraycopy(c, 0, o, 12, c.length);
    return Base64.getEncoder().encodeToString(o);
  }

  /** Une séance s'écrit « hasard.fin », la fin en secondes. */
  private static long fin(String seance) {
    try {
      return Long.parseLong(seance.substring(seance.indexOf('.') + 1)) * 1000;
    } catch (RuntimeException e) {
      return 0;
    }
  }
}
