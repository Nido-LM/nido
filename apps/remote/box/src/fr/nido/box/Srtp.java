package fr.nido.box;

import java.security.GeneralSecurityException;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** SRTP et SRTCP (RFC 3711), profil AES_CM_128_HMAC_SHA1_80 : le seul que tous les navigateurs acceptent. Un sens par instance. */
final class Srtp {
  private static final int SCEAU = 10;
  private final Cipher rtp, rtcp;
  private final SecretKeySpec cleRtp, cleRtcp;
  private final byte[] selRtp, selRtcp;
  private final Mac sceauRtp, sceauRtcp;
  private int indexRtcp;

  Srtp(byte[] cle, byte[] sel) throws GeneralSecurityException {
    cleRtp = new SecretKeySpec(tirer(cle, sel, 0, 16), "AES");
    sceauRtp = mac(tirer(cle, sel, 1, 20));
    selRtp = tirer(cle, sel, 2, 14);
    cleRtcp = new SecretKeySpec(tirer(cle, sel, 3, 16), "AES");
    sceauRtcp = mac(tirer(cle, sel, 4, 20));
    selRtcp = tirer(cle, sel, 5, 14);
    rtp = Cipher.getInstance("AES/CTR/NoPadding");
    rtcp = Cipher.getInstance("AES/CTR/NoPadding");
  }

  private static byte[] tirer(byte[] cle, byte[] sel, int quoi, int n) throws GeneralSecurityException {
    byte[] iv = Arrays.copyOf(sel, 16);
    iv[7] ^= quoi;
    Cipher c = Cipher.getInstance("AES/CTR/NoPadding");
    c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cle, "AES"), new IvParameterSpec(iv));
    return c.doFinal(new byte[n]);
  }

  private static Mac mac(byte[] cle) throws GeneralSecurityException {
    Mac m = Mac.getInstance("HmacSHA1");
    m.init(new SecretKeySpec(cle, "HmacSHA1"));
    return m;
  }

  /** `index` : numéro de paquet sur 48 bits (tours complets, puis les 16 bits du paquet). */
  private static IvParameterSpec iv(byte[] sel, int ssrc, long index) {
    byte[] v = Arrays.copyOf(sel, 16);
    for (int i = 0; i < 4; i++) v[4 + i] ^= ssrc >>> (24 - 8 * i);
    for (int i = 0; i < 6; i++) v[8 + i] ^= index >>> (40 - 8 * i);
    return new IvParameterSpec(v);
  }

  /** Paquet RTP à en-tête de 12 octets. */
  synchronized byte[] fermer(byte[] p, int n, int ssrc, long index) throws GeneralSecurityException {
    byte[] o = Arrays.copyOf(p, n + SCEAU);
    rtp.init(Cipher.ENCRYPT_MODE, cleRtp, iv(selRtp, ssrc, index));
    rtp.doFinal(p, 12, n - 12, o, 12);
    sceauRtp.update(o, 0, n);
    for (int i = 0; i < 4; i++) sceauRtp.update((byte) (index >>> (40 - 8 * i)));
    System.arraycopy(sceauRtp.doFinal(), 0, o, n, SCEAU);
    return o;
  }

  synchronized byte[] fermerRtcp(byte[] p, int ssrc) throws GeneralSecurityException {
    int n = p.length, index = indexRtcp++ & 0x7fffffff;
    byte[] o = Arrays.copyOf(p, n + 4 + SCEAU);
    rtcp.init(Cipher.ENCRYPT_MODE, cleRtcp, iv(selRtcp, ssrc, index));
    rtcp.doFinal(p, 8, n - 8, o, 8);
    int e = index | 0x80000000;
    for (int i = 0; i < 4; i++) o[n + i] = (byte) (e >>> (24 - 8 * i));
    sceauRtcp.update(o, 0, n + 4);
    System.arraycopy(sceauRtcp.doFinal(), 0, o, n + 4, SCEAU);
    return o;
  }

  /** Le message RTCP en clair, ou null s'il n'est pas de notre spectateur. */
  synchronized byte[] ouvrirRtcp(byte[] p) throws GeneralSecurityException {
    int n = p.length - SCEAU - 4;
    if (n < 8) return null;
    sceauRtcp.update(p, 0, n + 4);
    if (!java.security.MessageDigest.isEqual(Arrays.copyOf(sceauRtcp.doFinal(), SCEAU), Arrays.copyOfRange(p, n + 4, p.length))) return null;
    int e = Direct.entier(p, n);
    byte[] o = Arrays.copyOf(p, n);
    if (e < 0) {
      rtcp.init(Cipher.DECRYPT_MODE, cleRtcp, iv(selRtcp, Direct.entier(p, 4), e & 0x7fffffff));
      rtcp.doFinal(p, 8, n - 8, o, 8);
    }
    return o;
  }
}
