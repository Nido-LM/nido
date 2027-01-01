package fr.nido.box;

import java.io.Closeable;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;
import java.util.zip.CRC32;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.bouncycastle.tls.DTLSServerProtocol;
import org.bouncycastle.tls.DTLSTransport;
import org.bouncycastle.tls.DatagramTransport;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * L'envoi en direct vers des navigateurs, par WebRTC, dans le réseau de la maison. Le strict nécessaire : la box envoie, le navigateur
 * vient à elle (« ICE-lite »), une vidéo H.264 et un son Opus. Ne dépend pas d'Android, pour s'essayer sur ordinateur.
 */
final class Direct implements Closeable {
  static final int PLACES = 3;
  private static final int MORCEAU = 1150, GARDES = 1024, SILENCE = 20_000;
  private static final SecureRandom HASARD = new SecureRandom();

  interface Regie {
    /** Un spectateur a besoin d'une image complète. */
    void imageComplete();
    /** Part de paquets perdus (0 à 1) chez le moins bien servi, environ chaque seconde. */
    void pertes(double part);
    /** Le nombre de spectateurs a changé. */
    void public_(int n);
  }

  private final Regie regie;
  private final DatagramSocket prise;
  private final Poignee.Identite moi = new Poignee.Identite();
  private final Map<String, Spectateur> parNom = new ConcurrentHashMap<>();
  private final Map<InetSocketAddress, Spectateur> parAdresse = new ConcurrentHashMap<>();
  private volatile boolean fini;
  private long derniereDemande;

  Direct(int port, Regie regie) throws IOException {
    this.regie = regie;
    prise = new DatagramSocket(port);
    prise.setSendBufferSize(1 << 20);
    prise.setSoTimeout(1000);
    fil("direct", this::ecouter);
  }

  private static void fil(String nom, Runnable r) {
    Thread t = new Thread(r, nom);
    t.setDaemon(true);
    t.start();
  }

  static int entier(byte[] o, int i) { return (o[i] & 255) << 24 | (o[i + 1] & 255) << 16 | (o[i + 2] & 255) << 8 | o[i + 3] & 255; }
  private static int court(byte[] o, int i) { return (o[i] & 255) << 8 | o[i + 1] & 255; }
  private static void poser(byte[] o, int i, int v) { for (int k = 0; k < 4; k++) o[i + k] = (byte) (v >>> (24 - 8 * k)); }
  private static String nom(int n) {
    StringBuilder s = new StringBuilder();
    while (s.length() < n) s.append("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".charAt(HASARD.nextInt(62)));
    return s.toString();
  }

  int nombre() { return parNom.size(); }

  /** Une demande de la télécommande : { id, empreinte, video, son }. Rend de quoi se connecter, ou null s'il n'y a plus de place. */
  synchronized JSONObject accepter(JSONObject o) throws JSONException, IOException {
    String id = o.getString("id");
    retirer(id);
    if (parNom.size() >= PLACES) return null;
    Spectateur s = new Spectateur(id, o.getString("empreinte"), o.getInt("video") & 127, o.getInt("son") & 127);
    parNom.put(s.nom, s);
    regie.public_(parNom.size());
    JSONArray ou = new JSONArray();
    for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
      if (!i.isUp() || i.isLoopback() || i.isPointToPoint()) continue;
      for (InetAddress a : Collections.list(i.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) ou.put(a.getHostAddress());
    }
    return new JSONObject().put("id", id).put("nom", s.nom).put("mdp", s.mdp).put("empreinte", moi.empreinte()).put("ou", ou)
        .put("port", prise.getLocalPort()).put("ssrc", new JSONArray().put(s.video.ssrc & 0xffffffffL).put(s.son.ssrc & 0xffffffffL));
  }

  void retirer(String id) {
    for (Spectateur s : parNom.values()) if (s.id.equals(id)) s.partir();
  }

  /** Une image H.264 (format « Annex B »). `quand` en microsecondes, sur la même horloge que le son. */
  void video(byte[] image, long quand) {
    int ts = (int) (quand * 9 / 100);
    for (int d = suivant(image, 0); d < image.length; ) {
      int f = suivant(image, d), n = finNal(image, d, f);
      boolean dernier = f >= image.length;
      if (n > 0) for (Spectateur s : parNom.values()) s.video.nal(image, d, n, ts, quand, dernier);
      d = f;
    }
  }

  /** Le son part deux fois, la copie avec le paquet suivant : un navigateur ne redemande pas un bout de son perdu, on l'entendrait. */
  void son(byte[] paquet, long quand) {
    for (Spectateur s : parNom.values()) {
      s.son.envoyer(paquet, 0, paquet.length, null, (int) (quand * 48 / 1000), quand, false);
      s.son.renvoyer((int) (s.son.numero - 2) & 0xffff);
    }
  }

  /** Début du contenu qui suit le prochain 00 00 01, ou la fin. */
  private static int suivant(byte[] o, int i) {
    for (; i + 2 < o.length; i++) if (o[i] == 0 && o[i + 1] == 0 && o[i + 2] == 1) return i + 3;
    return o.length;
  }
  private static int finNal(byte[] o, int debut, int suivant) {
    int f = suivant < o.length ? suivant - 3 : suivant;
    while (f > debut && o[f - 1] == 0) f--;
    return f - debut;
  }

  /* ---------- Ce qui arrive ---------- */

  private void ecouter() {
    byte[] b = new byte[2048];
    long menage = 0;
    while (!fini) {
      DatagramPacket p = new DatagramPacket(b, b.length);
      try {
        prise.receive(p);
        byte[] d = Arrays.copyOf(b, p.getLength());
        InetSocketAddress de = new InetSocketAddress(p.getAddress(), p.getPort());
        if (d.length >= 20) {
          if ((d[0] & 255) < 4) stun(d, de);
          else {
            Spectateur s = parAdresse.get(de);
            if (s != null) s.recu(d);
          }
        }
      } catch (java.net.SocketTimeoutException e) { /* le ménage, puis on reprend */
      } catch (Exception e) {
        if (fini) return;
      }
      long t = System.nanoTime() / 1_000_000;
      if (t - menage < 1000) continue;
      menage = t;
      double pire = -1;
      for (Spectateur s : parNom.values()) {
        if (t - s.vu > SILENCE) s.partir();
        else { s.horloge(); pire = Math.max(pire, s.pertes); s.pertes = -1; }
      }
      if (pire >= 0) regie.pertes(pire);
    }
  }

  /** « Es-tu là ? » du navigateur. On ne répond qu'à qui connaît le mot de passe donné par la télécommande. */
  private void stun(byte[] d, InetSocketAddress de) throws GeneralSecurityException, IOException {
    if (court(d, 0) != 1 || entier(d, 4) != 0x2112A442 || court(d, 2) + 20 != d.length) return;
    Spectateur s = null;
    boolean choisi = false, sur = false;
    for (int i = 20; i + 4 <= d.length; ) {
      int type = court(d, i), n = court(d, i + 2);
      if (i + 4 + n > d.length) return;
      if (type == 6) s = parNom.get(new String(d, i + 4, n, StandardCharsets.UTF_8).split(":")[0]);
      else if (type == 0x25) choisi = true;
      else if (type == 8 && n == 20 && s != null) {
        byte[] x = Arrays.copyOf(d, i);
        x[2] = (byte) ((i + 4) >> 8);
        x[3] = (byte) (i + 4);
        sur = java.security.MessageDigest.isEqual(sceau(s.mdp, x), Arrays.copyOfRange(d, i + 4, i + 24));
        break;
      }
      i += 4 + (n + 3 & ~3);
    }
    if (s == null || !sur) return;
    s.vu = System.nanoTime() / 1_000_000;
    if (s.adresse == null || choisi) s.adresse = de;
    parAdresse.put(de, s);
    byte[] r = new byte[20 + 12 + 24 + 8];
    r[0] = 1;
    r[1] = 1;
    System.arraycopy(d, 4, r, 4, 16);
    byte[] ip = de.getAddress().getAddress();
    if (ip.length != 4) return;
    r[21] = 0x20;
    r[23] = 8;
    r[25] = 1;
    int port = de.getPort() ^ 0x2112;
    r[26] = (byte) (port >> 8);
    r[27] = (byte) port;
    for (int i = 0; i < 4; i++) r[28 + i] = (byte) (ip[i] ^ d[4 + i]);
    r[3] = 36;
    System.arraycopy(new byte[] {0, 8, 0, 20}, 0, r, 32, 4);
    System.arraycopy(sceau(s.mdp, Arrays.copyOf(r, 32)), 0, r, 36, 20);
    r[3] = 44;
    CRC32 c = new CRC32();
    c.update(r, 0, 56);
    r[56] = (byte) 0x80;
    r[57] = 0x28;
    r[59] = 4;
    poser(r, 60, (int) c.getValue() ^ 0x5354554e);
    prise.send(new DatagramPacket(r, r.length, de));
  }

  private static byte[] sceau(String mdp, byte[] d) throws GeneralSecurityException {
    Mac m = Mac.getInstance("HmacSHA1");
    m.init(new SecretKeySpec(mdp.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
    return m.doFinal(d);
  }

  private synchronized void demanderImage() {
    long t = System.nanoTime() / 1_000_000;
    if (t - derniereDemande < 700) return;
    derniereDemande = t;
    regie.imageComplete();
  }

  @Override public void close() {
    fini = true;
    for (Spectateur s : parNom.values()) s.partir();
    prise.close();
  }

  /* ---------- Un spectateur ---------- */

  private final class Spectateur implements DatagramTransport {
    final String id, empreinte, nom = nom(8), mdp = nom(24);
    final Piste video, son;
    final LinkedBlockingQueue<byte[]> poignee = new LinkedBlockingQueue<>(200);
    volatile long vu = System.nanoTime() / 1_000_000;
    volatile InetSocketAddress adresse;
    volatile double pertes = -1;
    volatile Srtp versLui, deLui;
    private volatile DTLSTransport lien;
    private volatile boolean parti;

    Spectateur(String id, String empreinte, int video, int son) {
      this.id = id;
      this.empreinte = empreinte;
      this.video = new Piste(this, video, 90);
      this.son = new Piste(this, son, 48);
      fil("spectateur", this::saluer);
    }

    private void saluer() {
      try {
        Poignee p = new Poignee(moi, empreinte);
        // Rien ne sert de commencer avant son premier paquet : l'attente de la poignée de main serait déjà entamée.
        while (poignee.isEmpty()) { if (parti) return; Thread.sleep(20); }
        lien = new DTLSServerProtocol().accept(p, this);
        byte[] m = p.matiere;
        deLui = new Srtp(Arrays.copyOfRange(m, 0, 16), Arrays.copyOfRange(m, 32, 46));
        versLui = new Srtp(Arrays.copyOfRange(m, 16, 32), Arrays.copyOfRange(m, 46, 60));
        demanderImage();
        byte[] b = new byte[2048];
        while (!parti) lien.receive(b, 0, b.length, 1000); // répond s'il répète la fin de la poignée, et sort s'il raccroche
      } catch (Exception e) { /* raccroché, ou pas lui */ }
      partir();
    }

    void recu(byte[] d) throws GeneralSecurityException {
      int a = d[0] & 255;
      if (a >= 20 && a < 64) poignee.offer(d);
      else if (a >= 128 && a < 192 && deLui != null) {
        byte[] r = deLui.ouvrirRtcp(d);
        if (r != null) retour(r);
      }
    }

    /** Ses retours : image perdue, paquets à renvoyer, qualité de la réception. */
    private void retour(byte[] r) {
      for (int i = 0; i + 8 <= r.length; ) {
        int sorte = r[i] & 31, type = r[i + 1] & 255, n = 4 * (court(r, i + 2) + 1);
        if (i + n > r.length) return;
        if (type == 206 && (sorte == 1 || sorte == 4)) demanderImage();
        else if (type == 205 && sorte == 1) {
          for (int k = i + 12; k + 4 <= i + n; k += 4) {
            int pid = court(r, k), masque = court(r, k + 2);
            Piste p = entier(r, i + 8) == video.ssrc ? video : son;
            p.renvoyer(pid);
            for (int b = 0; b < 16; b++) if ((masque >> b & 1) == 1) p.renvoyer(pid + b + 1 & 0xffff);
          }
        } else if (type == 200 || type == 201) {
          for (int k = i + (type == 200 ? 28 : 8), j = 0; j < sorte && k + 24 <= i + n; j++, k += 24)
            if (entier(r, k) == video.ssrc) pertes = Math.max(pertes, (r[k + 4] & 255) / 256.0);
        }
        i += n;
      }
    }

    void horloge() {
      video.horloge();
      son.horloge();
    }

    void partir() {
      synchronized (this) {
        if (parti) return;
        parti = true;
      }
      parNom.remove(nom);
      parAdresse.values().removeIf(x -> x == this);
      DTLSTransport f = lien;
      if (f != null) fil("adieu", () -> { try { f.close(); } catch (IOException e) { /* déjà parti */ } });
      regie.public_(parNom.size());
    }

    void poster(byte[] d) {
      InetSocketAddress a = adresse;
      if (a == null) return;
      try { prise.send(new DatagramPacket(d, d.length, a)); } catch (IOException e) { /* perdu : il redemandera */ }
    }

    @Override public int getReceiveLimit() { return 1500; }
    @Override public int getSendLimit() { return 1200; }
    @Override public int receive(byte[] b, int off, int len, int ms) throws IOException {
      try {
        byte[] d = poignee.poll(Math.max(1, ms), TimeUnit.MILLISECONDS);
        if (d == null) return -1;
        int n = Math.min(len, d.length);
        System.arraycopy(d, 0, b, off, n);
        return n;
      } catch (InterruptedException e) {
        throw new IOException(e);
      }
    }
    @Override public void send(byte[] b, int off, int len) { poster(Arrays.copyOfRange(b, off, off + len)); }
    @Override public void close() { }
  }

  /** La vidéo ou le son d'un spectateur : numérote, chiffre, envoie, et garde de quoi renvoyer un paquet perdu. */
  private static final class Piste {
    final int ssrc = HASARD.nextInt();
    private final Spectateur lui;
    private final int type, rythme;
    private final byte[][] gardes = new byte[GARDES][];
    private final byte[] p = new byte[12 + 2 + MORCEAU + 100];
    private volatile long numero = 2 + HASARD.nextInt(1000);
    private long paquets, octets;
    private long dernier;
    private int dernierTs, rafale;

    Piste(Spectateur lui, int type, int rythme) {
      this.lui = lui;
      this.type = type;
      this.rythme = rythme;
    }

    void nal(byte[] o, int d, int n, int ts, long quand, boolean fin) {
      if (n <= MORCEAU) { envoyer(o, d, n, null, ts, quand, fin); return; }
      byte[] tete = {(byte) (o[d] & 0xe0 | 28), 0};
      for (int i = 1; i < n; i += MORCEAU) {
        int m = Math.min(MORCEAU, n - i);
        tete[1] = (byte) (o[d] & 31 | (i == 1 ? 0x80 : 0) | (i + m == n ? 0x40 : 0));
        envoyer(o, d + i, m, tete, ts, quand, fin && i + m == n);
      }
    }

    void envoyer(byte[] o, int d, int n, byte[] tete, int ts, long quand, boolean fin) {
      Srtp c = lui.versLui;
      if (c == null || n > MORCEAU + 100) return;
      byte[] x;
      synchronized (this) {
        int h = 12;
        p[0] = (byte) 0x80;
        p[1] = (byte) (type | (fin ? 0x80 : 0));
        p[2] = (byte) (numero >> 8);
        p[3] = (byte) numero;
        poser(p, 4, ts);
        poser(p, 8, ssrc);
        if (tete != null) for (byte b : tete) p[h++] = b;
        System.arraycopy(o, d, p, h, n);
        try { x = c.fermer(p, h + n, ssrc, numero); } catch (GeneralSecurityException e) { return; }
        gardes[(int) (numero % GARDES)] = x;
        numero++;
        paquets++;
        octets += n;
        dernier = quand;
        dernierTs = ts;
      }
      lui.poster(x);
      // Une image complète fait beaucoup de paquets : par petites salves, le Wi-Fi en perd moins.
      if (fin) rafale = 0;
      else if (type != lui.son.type && ++rafale % 12 == 0) LockSupport.parkNanos(1_000_000);
    }

    void renvoyer(int n) {
      byte[] x;
      synchronized (this) { x = gardes[n % GARDES]; }
      if (x != null && court(x, 2) == (n & 0xffff)) lui.poster(x);
    }

    /** L'heure commune au son et à l'image, pour que le navigateur les accorde. */
    void horloge() {
      Srtp c = lui.versLui;
      if (c == null || paquets == 0) return;
      byte[] r = new byte[28 + 8 + 8];
      synchronized (this) {
        long us = System.nanoTime() / 1000, ms = us / 1000;
        r[0] = (byte) 0x80;
        r[1] = (byte) 200;
        r[3] = 6;
        poser(r, 4, ssrc);
        poser(r, 8, (int) (ms / 1000 + 2208988800L));
        poser(r, 12, (int) ((us % 1_000_000 << 32) / 1_000_000));
        poser(r, 16, dernierTs + (int) ((us - dernier) * rythme / 1000));
        poser(r, 20, (int) paquets);
        poser(r, 24, (int) octets);
      }
      // Un nom commun aux deux pistes : c'est lui qui les lie.
      r[28] = (byte) 0x81;
      r[29] = (byte) 202;
      r[31] = 3;
      poser(r, 32, ssrc);
      System.arraycopy(new byte[] {1, 4, 'n', 'i', 'd', 'o', 0, 0}, 0, r, 36, 8);
      try { lui.poster(c.fermerRtcp(r, ssrc)); } catch (GeneralSecurityException e) { /* au prochain tour */ }
    }
  }
}
