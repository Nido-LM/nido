package fr.nido.box;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/** Un WebSocket écrit à la main : aucune bibliothèque à embarquer. */
final class Trames {
  private final Socket prise;
  private final DataInputStream entree;
  private final OutputStream sortie;
  private final SecureRandom hasard = new SecureRandom();

  /** `s` : prise déjà connectée et chiffrée. */
  Trames(Socket s, String hote, String chemin) throws IOException {
    prise = s;
    entree = new DataInputStream(new BufferedInputStream(s.getInputStream()));
    sortie = s.getOutputStream();
    byte[] k = new byte[16];
    hasard.nextBytes(k);
    sortie.write(("GET " + chemin + " HTTP/1.1\r\nHost: " + hote + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
        + "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + Base64.getEncoder().encodeToString(k) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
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
    ByteArrayOutputStream o = new ByteArrayOutputStream(n + 14);
    o.write(0x80 | code);
    if (n < 126) o.write(0x80 | n);
    else if (n < 65536) { o.write(0x80 | 126); o.write(n >> 8); o.write(n); }
    else throw new IOException("trop long");
    o.write(m);
    for (int i = 0; i < n; i++) o.write(d[i] ^ m[i & 3]);
    sortie.write(o.toByteArray());
    sortie.flush();
  }

  void ecrire(String texte) throws IOException {
    trame(1, texte.getBytes(StandardCharsets.UTF_8));
  }

  /** Attend le prochain message ; répond tout seul aux « ping ». */
  String lire() throws IOException {
    ByteArrayOutputStream texte = new ByteArrayOutputStream();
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
      if (code == 8) throw new IOException("fermé par l'autre côté");
      if (code == 9) trame(10, d);
      if (code > 2) continue;
      texte.write(d, 0, d.length);
      if ((a & 0x80) != 0) return new String(texte.toByteArray(), StandardCharsets.UTF_8);
    }
  }

  void fermer() {
    try { prise.close(); } catch (IOException e) { /* déjà fermée */ }
  }
}
