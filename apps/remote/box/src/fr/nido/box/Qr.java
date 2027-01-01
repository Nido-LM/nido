package fr.nido.box;

import java.nio.charset.StandardCharsets;

/** QR code de taille fixe (version 4, correction L, masque 0) : assez pour l'adresse de liaison, 78 octets au plus. */
final class Qr {
  static final int COTE = 33;

  static boolean[][] dessiner(String texte) {
    byte[] t = texte.getBytes(StandardCharsets.UTF_8);
    if (t.length > 78) throw new IllegalArgumentException("trop long");
    int[] mots = new int[100];
    int p = 0;
    p = bits(mots, p, 4, 4);
    p = bits(mots, p, t.length, 8);
    for (byte b : t) p = bits(mots, p, b & 255, 8);
    p += 4;
    for (int i = (p + 7) / 8, k = 0; i < 80; i++, k++) mots[i] = k % 2 == 0 ? 0xec : 0x11;
    corriger(mots);

    int[][] g = new int[COTE][COTE]; // 0 libre, 1 blanc réservé, 2 noir réservé
    repere(g, 0, 0);
    repere(g, 0, COTE - 7);
    repere(g, COTE - 7, 0);
    for (int i = 8; i < COTE - 8; i++) g[6][i] = g[i][6] = i % 2 == 0 ? 2 : 1;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) g[26 + y][26 + x] = Math.max(Math.abs(x), Math.abs(y)) == 1 ? 1 : 2;
    int format = 0b111011111000100;
    for (int i = 0; i < 15; i++) {
      int v = (format >> i & 1) + 1;
      if (i < 6) g[i][8] = v;
      else if (i < 8) g[i + 1][8] = v;
      else if (i == 8) g[8][7] = v;
      else g[8][14 - i] = v;
      if (i < 8) g[8][COTE - 1 - i] = v;
      else g[COTE - 15 + i][8] = v;
    }
    g[COTE - 8][8] = 2;

    boolean[][] r = new boolean[COTE][COTE];
    int k = 0;
    boolean monte = true;
    for (int x = COTE - 1; x > 0; x -= 2) {
      if (x == 6) x--;
      for (int j = 0; j < COTE; j++) {
        int y = monte ? COTE - 1 - j : j;
        for (int c = x; c > x - 2; c--) {
          if (g[y][c] != 0) continue;
          boolean b = k < 800 && (mots[k / 8] >> (7 - k % 8) & 1) == 1;
          k++;
          r[y][c] = b ^ (y + c) % 2 == 0;
        }
      }
      monte = !monte;
    }
    for (int y = 0; y < COTE; y++) for (int x = 0; x < COTE; x++) if (g[y][x] != 0) r[y][x] = g[y][x] == 2;
    return r;
  }

  private static int bits(int[] m, int p, int v, int n) {
    for (int i = n - 1; i >= 0; i--, p++) m[p / 8] |= (v >> i & 1) << (7 - p % 8);
    return p;
  }

  private static void repere(int[][] g, int y0, int x0) {
    for (int y = -1; y <= 7; y++) for (int x = -1; x <= 7; x++) {
      int yy = y0 + y, xx = x0 + x;
      if (yy < 0 || xx < 0 || yy >= COTE || xx >= COTE) continue;
      int d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
      g[yy][xx] = d == 2 || d == 4 ? 1 : 2;
    }
  }

  /** Reed-Solomon : 20 octets de correction après les 80 de données. */
  private static void corriger(int[] m) {
    int[] gen = {1};
    for (int i = 0, a = 1; i < 20; i++, a = fois(a, 2)) {
      int[] s = new int[gen.length + 1];
      for (int j = 0; j < gen.length; j++) {
        s[j] ^= gen[j];
        s[j + 1] ^= fois(gen[j], a);
      }
      gen = s;
    }
    int[] r = m.clone();
    for (int i = 0; i < 80; i++) {
      int q = r[i];
      for (int j = 0; j <= 20; j++) r[i + j] ^= fois(gen[j], q);
    }
    System.arraycopy(r, 80, m, 80, 20);
  }

  private static int fois(int a, int b) {
    int r = 0;
    for (; b > 0; b >>= 1) {
      if ((b & 1) == 1) r ^= a;
      a = a << 1 ^ (a > 127 ? 0x11d : 0);
    }
    return r;
  }
}
