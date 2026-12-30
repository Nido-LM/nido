package fr.nido.box;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONException;
import org.json.JSONObject;

/** Une connexion sortante vers Supabase Realtime (WebSocket écrit à la main : aucune bibliothèque à embarquer). */
final class Canal {
  interface Oreille {
    void joint();
    void recu(JSONObject message);
  }

  private static final int BATTEMENT = 25_000;
  private final Socket prise;
  private final DataInputStream entree;
  private final OutputStream sortie;
  private final SecureRandom hasard = new SecureRandom();
  private final String sujet;
  private int ref = 1;

  /** `brute` : prise déjà connectée au serveur. */
  Canal(Socket brute, String hote, String cle, String canal) throws IOException {
    sujet = "realtime:" + canal;
    SSLSocket s = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(brute, hote, 443, true);
    s.setSoTimeout(BATTEMENT * 2 + 10_000);
    javax.net.ssl.SSLParameters p = s.getSSLParameters();
    p.setEndpointIdentificationAlgorithm("HTTPS"); // refuse un certificat qui n'est pas celui du serveur
    s.setSSLParameters(p);
    s.startHandshake();
    prise = s;
    entree = new DataInputStream(new BufferedInputStream(s.getInputStream()));
    sortie = s.getOutputStream();
    byte[] k = new byte[16];
    hasard.nextBytes(k);
    sortie.write(("GET /realtime/v1/websocket?apikey=" + cle + "&vsn=1.0.0 HTTP/1.1\r\nHost: " + hote
        + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: "
        + Base64.getEncoder().encodeToString(k) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
    String l = ligne();
    if (!l.contains(" 101")) throw new IOException("refus : " + l);
    while (!ligne().isEmpty()) { /* en-têtes */ }
  }

  private String ligne() throws IOException {
    StringBuilder s = new StringBuilder();
    for (int c; (c = entree.readUnsignedByte()) != '\n'; ) {
      if (c != '\r') s.append((char) c);
      if (s.length() > 8192) throw new IOException("en-tête trop long");
    }
    return s.toString();
  }

  private synchronized void trame(int code, byte[] d) throws IOException {
    byte[] m = new byte[4];
    hasard.nextBytes(m);
    int n = d.length;
    java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(n + 14);
    o.write(0x80 | code);
    if (n < 126) o.write(0x80 | n);
    else if (n < 65536) { o.write(0x80 | 126); o.write(n >> 8); o.write(n); }
    else throw new IOException("trop long");
    o.write(m);
    for (int i = 0; i < n; i++) o.write(d[i] ^ m[i & 3]);
    sortie.write(o.toByteArray());
    sortie.flush();
  }

  private void envoyer(String sujet, String evenement, JSONObject corps) throws IOException, JSONException {
    trame(1, new JSONObject().put("topic", sujet).put("event", evenement).put("payload", corps)
        .put("ref", String.valueOf(++ref)).put("join_ref", "1").toString().getBytes(StandardCharsets.UTF_8));
  }

  void diffuser(String evenement, JSONObject corps) throws IOException, JSONException {
    envoyer(sujet, "broadcast", new JSONObject().put("type", "broadcast").put("event", evenement).put("payload", corps));
  }

  void fermer() {
    try { prise.close(); } catch (IOException e) { /* déjà fermée */ }
  }

  /** Écoute jusqu'à la coupure (qui sort toujours en erreur). */
  void ecouter(Oreille o) throws IOException, JSONException {
    envoyer(sujet, "phx_join", new JSONObject().put("config", new JSONObject()
        .put("broadcast", new JSONObject().put("ack", false).put("self", false))
        .put("presence", new JSONObject().put("key", "")).put("private", false)));
    Thread coeur = new Thread(() -> {
      try {
        while (true) {
          Thread.sleep(BATTEMENT);
          envoyer("phoenix", "heartbeat", new JSONObject());
        }
      } catch (Exception e) {
        fermer();
      }
    }, "battement");
    coeur.setDaemon(true);
    coeur.start();
    try {
      java.io.ByteArrayOutputStream texte = new java.io.ByteArrayOutputStream();
      while (true) {
        int a = entree.readUnsignedByte();
        int b = entree.readUnsignedByte();
        long n = b & 127;
        if (n == 126) n = entree.readUnsignedShort();
        else if (n == 127) n = entree.readLong();
        if (n < 0 || n + texte.size() > 1 << 20) throw new IOException("message trop long");
        byte[] d = new byte[(int) n];
        entree.readFully(d);
        int code = a & 15;
        if (code == 8) throw new IOException("fermé par le serveur");
        if (code == 9) trame(10, d);
        if (code > 2) continue;
        texte.write(d);
        if ((a & 0x80) == 0) continue;
        JSONObject m = new JSONObject(new String(texte.toByteArray(), StandardCharsets.UTF_8));
        texte.reset();
        if (!sujet.equals(m.optString("topic"))) continue;
        JSONObject p = m.optJSONObject("payload");
        switch (m.optString("event")) {
          case "phx_reply":
            if (p == null || !"ok".equals(p.optString("status"))) throw new IOException("canal refusé");
            o.joint();
            break;
          case "phx_error":
          case "phx_close":
            throw new IOException("canal fermé");
          case "broadcast":
            if (p != null && "o".equals(p.optString("event")) && p.optJSONObject("payload") != null) o.recu(p.getJSONObject("payload"));
            break;
          default:
        }
      }
    } finally {
      coeur.interrupt();
      fermer();
    }
  }
}
