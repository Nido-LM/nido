package fr.nido.box;

import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.interfaces.RSAPublicKey;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;

/** Le strict nécessaire du protocole ADB, pour que l'appli se connecte au débogage de sa propre box (127.0.0.1). */
final class Adb implements Closeable {
  /** La box ne connaît pas encore cette appli : il faut que quelqu'un accepte à l'écran. */
  static final class AAutoriser extends IOException {
    AAutoriser() { super("à autoriser"); }
  }

  private static final int CNXN = 0x4e584e43, AUTH = 0x48545541, OPEN = 0x4e45504f, OKAY = 0x59414b4f, CLSE = 0x45534c43, WRTE = 0x45545257;
  private final Socket prise = new Socket();
  private final DataInputStream entree;
  private final OutputStream sortie;
  private final Map<Integer, Flux> flux = new ConcurrentHashMap<>();
  private int numero = 1;

  private static final class Trame {
    int code, a, b;
    byte[] d;
  }

  /** `demander` : montrer la question « Autoriser le débogage ? » si la clé n'est pas connue. */
  Adb(int port, KeyPair cle, boolean demander, Runnable attente) throws IOException {
    prise.connect(new InetSocketAddress("127.0.0.1", port), 3000);
    prise.setTcpNoDelay(true);
    prise.setSoTimeout(8000);
    entree = new DataInputStream(prise.getInputStream());
    sortie = prise.getOutputStream();
    try {
      envoyer(CNXN, 0x01000000, 4096, "host::\0".getBytes(StandardCharsets.UTF_8));
      boolean signe = false, montre = false;
      while (true) {
        Trame t = lireTrame();
        if (t.code == CNXN) break;
        if (t.code != AUTH || t.a != 1) throw new IOException("réponse ADB inattendue");
        if (!signe) {
          signe = true;
          envoyer(AUTH, 2, 0, signer(cle, t.d));
        } else {
          if (!demander || montre) throw new AAutoriser();
          montre = true;
          prise.setSoTimeout(120_000);
          attente.run();
          envoyer(AUTH, 3, 0, (clePublique((RSAPublicKey) cle.getPublic()) + " nido@box\0").getBytes(StandardCharsets.UTF_8));
        }
      }
      prise.setSoTimeout(0);
    } catch (IOException | RuntimeException e) {
      prise.close();
      throw e;
    }
    Thread l = new Thread(this::boucle, "adb");
    l.setDaemon(true);
    l.start();
  }

  private synchronized void envoyer(int code, int a, int b, byte[] d) throws IOException {
    int somme = 0;
    for (byte x : d) somme += x & 255;
    ByteBuffer t = ByteBuffer.allocate(24 + d.length).order(ByteOrder.LITTLE_ENDIAN);
    t.putInt(code).putInt(a).putInt(b).putInt(d.length).putInt(somme).putInt(~code).put(d);
    sortie.write(t.array());
    sortie.flush();
  }

  private Trame lireTrame() throws IOException {
    byte[] e = new byte[24];
    entree.readFully(e);
    ByteBuffer b = ByteBuffer.wrap(e).order(ByteOrder.LITTLE_ENDIAN);
    Trame t = new Trame();
    t.code = b.getInt();
    t.a = b.getInt();
    t.b = b.getInt();
    int n = b.getInt();
    if (n < 0 || n > 1 << 20) throw new IOException("trame ADB trop longue");
    t.d = new byte[n];
    entree.readFully(t.d);
    return t;
  }

  private void boucle() {
    try {
      while (true) {
        Trame t = lireTrame();
        Flux f = flux.get(t.b);
        if (f == null) continue;
        if (t.code == OKAY) {
          f.autre = t.a;
          f.libre.release();
        } else if (t.code == WRTE) {
          f.recus.add(t.d);
          envoyer(OKAY, t.b, t.a, new byte[0]);
        } else if (t.code == CLSE) {
          flux.remove(t.b);
          f.finir();
        }
      }
    } catch (IOException e) {
      close();
    }
  }

  @Override public void close() {
    try { prise.close(); } catch (IOException e) { /* déjà fermée */ }
    for (Flux f : flux.values()) f.finir();
    flux.clear();
  }

  /** Lance une commande avec les droits du débogage. */
  Flux lancer(String commande) throws IOException {
    Flux f;
    synchronized (this) {
      f = new Flux(++numero);
      flux.put(f.moi, f);
    }
    envoyer(OPEN, f.moi, 0, ("exec:" + commande + "\0").getBytes(StandardCharsets.UTF_8));
    f.attendre();
    return f;
  }

  String resultat(String commande) throws IOException {
    Flux f = lancer(commande);
    StringBuilder s = new StringBuilder();
    try {
      for (String l; (l = f.ligne()) != null; ) s.append(l).append('\n');
    } finally {
      f.close();
    }
    return s.toString();
  }

  final class Flux implements Closeable {
    private final byte[] FIN = new byte[0];
    private final int moi;
    private volatile int autre;
    private volatile boolean fini;
    private final Semaphore libre = new Semaphore(0);
    private final LinkedBlockingQueue<byte[]> recus = new LinkedBlockingQueue<>();
    private final ByteArrayOutputStream reste = new ByteArrayOutputStream();
    private byte[] courant = new byte[0];
    private int pos;

    private Flux(int moi) { this.moi = moi; }

    private void finir() {
      fini = true;
      recus.add(FIN);
      libre.release();
    }

    private void attendre() throws IOException {
      try {
        if (!libre.tryAcquire(10, TimeUnit.SECONDS)) throw new IOException("ADB ne répond plus");
      } catch (InterruptedException e) {
        throw new IOException(e);
      }
      // Une commande très courte peut avoir déjà fini : seul un refus n'a jamais donné de numéro.
      if (autre == 0) throw new EOFException("commande refusée");
    }

    /** Ligne suivante, ou null à la fin. */
    String ligne() throws IOException {
      while (true) {
        while (pos < courant.length) {
          byte c = courant[pos++];
          if (c == '\n') {
            String s = new String(reste.toByteArray(), StandardCharsets.UTF_8).trim();
            reste.reset();
            return s;
          }
          reste.write(c);
        }
        try {
          courant = recus.take();
        } catch (InterruptedException e) {
          throw new IOException(e);
        }
        pos = 0;
        if (courant == FIN) {
          recus.add(FIN);
          return null;
        }
      }
    }

    @Override public void close() {
      if (flux.remove(moi) == null) return;
      try { envoyer(CLSE, moi, autre, new byte[0]); } catch (IOException e) { /* connexion perdue */ }
      finir();
    }
  }

  /** Ce que Nido Box lance avec les droits du débogage, dans l'ordre. */
  static String[] commandes(String moi, String fichier, String jeton) {
    return new String[] {
        // Un injecteur resté bloqué garderait la place. Les crochets : pour que « pkill » ne se trouve pas lui-même.
        "pkill -f 'nido.box.[I]njecteur'",
        // Les fichiers d'installation pris par le navigateur de la box : cette version est installée, ils ne servent plus.
        "rm -f /sdcard/Download/nido-box*.apk",
        // Filmer l'écran, copier le son et savoir où en est le programme, sans question sur la télé : on le demande parfois d'une autre pièce.
        "appops set " + moi + " REQUEST_INSTALL_PACKAGES allow; appops set " + moi + " PROJECT_MEDIA allow; pm grant " + moi + " android.permission.RECORD_AUDIO; appops set " + moi + " RECORD_AUDIO allow; "
            + "cmd notification allow_listener " + moi + "/.Lecture",
        // Dessiner la flèche par-dessus les applis, ne pas être endormi par Android, et garder l'autorisation
        // (Android 11 et plus oublie sinon une clé restée sept jours sans servir, par exemple box débranchée).
        "appops set " + moi + " SYSTEM_ALERT_WINDOW allow; dumpsys deviceidle whitelist +" + moi + "; settings put global adb_allowed_connection_time 0; "
            + "CLASSPATH=" + fichier + " setsid app_process / " + moi + ".Injecteur " + jeton + " </dev/null >/dev/null 2>&1 &"};
  }

  /* ---------- Clé, au format d'Android ---------- */

  /** Signature PKCS#1 d'un jeton de 20 octets, traité comme une empreinte SHA-1 déjà faite. */
  static byte[] signer(KeyPair cle, byte[] jeton) throws IOException {
    byte[] entete = {0x30, 0x21, 0x30, 0x09, 0x06, 0x05, 0x2b, 0x0e, 0x03, 0x02, 0x1a, 0x05, 0x00, 0x04, 0x14};
    byte[] m = new byte[256];
    java.util.Arrays.fill(m, (byte) 0xff);
    int debut = 256 - entete.length - jeton.length;
    m[0] = 0;
    m[1] = 1;
    m[debut - 1] = 0;
    System.arraycopy(entete, 0, m, debut, entete.length);
    System.arraycopy(jeton, 0, m, debut + entete.length, jeton.length);
    try {
      Cipher c = Cipher.getInstance("RSA/ECB/NoPadding");
      c.init(Cipher.ENCRYPT_MODE, cle.getPrivate());
      return c.doFinal(m);
    } catch (java.security.GeneralSecurityException e) {
      throw new IOException(e);
    }
  }

  static String clePublique(RSAPublicKey k) {
    BigInteger n = k.getModulus(), r32 = BigInteger.ONE.shiftLeft(32);
    ByteBuffer b = ByteBuffer.allocate(4 * (64 + 64 + 3)).order(ByteOrder.LITTLE_ENDIAN);
    b.putInt(64).putInt(r32.subtract(n.modInverse(r32)).intValue());
    mots(b, n);
    mots(b, BigInteger.ONE.shiftLeft(4096).mod(n));
    b.putInt(k.getPublicExponent().intValue());
    return Base64.getEncoder().encodeToString(b.array());
  }
  private static void mots(ByteBuffer b, BigInteger v) {
    for (int i = 0; i < 64; i++) b.putInt(v.shiftRight(32 * i).intValue());
  }
}
