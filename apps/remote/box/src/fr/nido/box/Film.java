package fr.nido.box;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.projection.MediaProjection;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Surface;
import java.nio.ByteBuffer;

/**
 * Filme l'écran de la box et prend le son des applis, une seule fois pour tous les spectateurs. Android laisse en noir ce qu'une appli
 * protège, et muet ce qu'elle refuse de partager : on n'y touche pas. La télé garde son image et son son.
 */
final class Film {
  private static final int LARGE = 1280, HAUT = 720, DEBIT = 3_500_000, DEBIT_MIN = 700_000, SON = 48_000, TRAME = SON / 50 * 4;

  interface Soucis { void souci(String lequel); }

  private final Context contexte;
  private final MediaProjection projection;
  private final Direct direct;
  private final Soucis soucis;
  private volatile boolean fini;
  private volatile MediaCodec image;
  private int debit = DEBIT;
  private final Thread fVideo = new Thread(this::filmer, "image"), fSon = new Thread(this::ecouter, "son");

  Film(Context c, MediaProjection p, Direct d, Soucis s) {
    contexte = c;
    projection = p;
    direct = d;
    soucis = s;
    fVideo.start();
    if (Build.VERSION.SDK_INT >= 29) fSon.start(); else s.souci("son");
  }

  void arreter() {
    fini = true;
    try { fVideo.join(2000); fSon.join(2000); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
  }

  boolean vivant() { return !fini; }

  void imageComplete() { regler(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0); }

  /** Wi-Fi chargé : on baisse la qualité, puis on remonte doucement. */
  void pertes(double part) {
    int d = part > 0.1 ? Math.max(DEBIT_MIN, debit * 3 / 4) : part < 0.02 ? Math.min(DEBIT, debit + 150_000) : debit;
    if (d == debit) return;
    debit = d;
    regler(MediaCodec.PARAMETER_KEY_VIDEO_BITRATE, d);
  }

  private void regler(String quoi, int v) {
    MediaCodec c = image;
    if (c == null) return;
    Bundle b = new Bundle();
    b.putInt(quoi, v);
    try { c.setParameters(b); } catch (IllegalStateException e) { /* en train de s'arrêter */ }
  }

  private static MediaFormat format(boolean simple) {
    MediaFormat f = MediaFormat.createVideoFormat("video/avc", LARGE, HAUT);
    f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
    f.setInteger(MediaFormat.KEY_BIT_RATE, DEBIT);
    f.setInteger(MediaFormat.KEY_FRAME_RATE, 30);
    f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 10);
    f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 200_000);
    if (simple) return f;
    f.setFloat("max-fps-to-encoder", 30);
    f.setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR);
    f.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline);
    f.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel31);
    return f;
  }

  private void filmer() {
    MediaCodec c = null;
    Surface s = null;
    VirtualDisplay e = null;
    try {
      c = MediaCodec.createEncoderByType("video/avc");
      try {
        c.configure(format(false), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
      } catch (Exception x) { // toutes les puces n'acceptent pas tous les réglages
        c.release();
        c = MediaCodec.createEncoderByType("video/avc");
        c.configure(format(true), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
      }
      s = c.createInputSurface();
      c.start();
      e = projection.createVirtualDisplay("nido", LARGE, HAUT, 160, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, s, null, null);
      image = c;
      byte[] reglages = new byte[0];
      MediaCodec.BufferInfo i = new MediaCodec.BufferInfo();
      while (!fini) {
        int n = c.dequeueOutputBuffer(i, 200_000);
        if (n < 0) continue;
        byte[] o = prendre(c.getOutputBuffer(n), i);
        c.releaseOutputBuffer(n, false);
        if ((i.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) { reglages = o; continue; }
        if (o.length == 0) continue;
        if ((i.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0 && (o.length < 5 || (o[o[2] == 1 ? 3 : 4] & 31) != 7)) {
          byte[] x = java.util.Arrays.copyOf(reglages, reglages.length + o.length);
          System.arraycopy(o, 0, x, reglages.length, o.length);
          o = x;
        }
        direct.video(o, i.presentationTimeUs);
      }
    } catch (Exception x) {
      Log.i("nido", "image : " + x);
      if (!fini) soucis.souci("image");
    } finally {
      fini = true;
      image = null;
      if (e != null) e.release();
      fermer(c);
      if (s != null) s.release();
    }
  }

  private static byte[] prendre(ByteBuffer b, MediaCodec.BufferInfo i) {
    byte[] o = new byte[i.size];
    b.position(i.offset);
    b.get(o);
    return o;
  }

  private static void fermer(MediaCodec c) {
    if (c == null) return;
    try { c.stop(); } catch (IllegalStateException e) { /* jamais parti */ }
    c.release();
  }

  private void ecouter() {
    AudioRecord r = null;
    MediaCodec c = null;
    try {
      r = new AudioRecord.Builder()
          .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(SON).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build())
          .setBufferSizeInBytes(TRAME * 10)
          .setAudioPlaybackCaptureConfig(new AudioPlaybackCaptureConfiguration.Builder(projection)
              .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build())
          .build();
      c = MediaCodec.createEncoderByType("audio/opus");
      MediaFormat f = MediaFormat.createAudioFormat("audio/opus", SON, 2);
      f.setInteger(MediaFormat.KEY_BIT_RATE, 128_000);
      f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, TRAME);
      c.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
      c.start();
      r.startRecording();
      MediaCodec.BufferInfo i = new MediaCodec.BufferInfo();
      byte[] son = new byte[TRAME];
      long quand = 0;
      while (!fini) {
        for (int n = 0; n < TRAME; ) {
          int lu = r.read(son, n, TRAME - n);
          if (lu <= 0) throw new java.io.IOException("lecture " + lu);
          n += lu;
        }
        // Le temps avance d'une trame à la fois ; on ne le recale que s'il s'est vraiment écarté de l'horloge.
        long ici = System.nanoTime() / 1000 - 20_000;
        quand = Math.abs(ici - quand) > 120_000 ? ici : quand + 20_000;
        int e = c.dequeueInputBuffer(20_000);
        if (e >= 0) {
          ByteBuffer b = c.getInputBuffer(e);
          b.clear();
          b.put(son);
          c.queueInputBuffer(e, 0, TRAME, quand, 0);
        }
        for (int n; (n = c.dequeueOutputBuffer(i, 0)) != MediaCodec.INFO_TRY_AGAIN_LATER; ) {
          if (n < 0) continue;
          if ((i.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && i.size > 0) direct.son(prendre(c.getOutputBuffer(n), i), i.presentationTimeUs);
          c.releaseOutputBuffer(n, false);
        }
      }
    } catch (Exception x) {
      Log.i("nido", "son : " + x);
      if (!fini) soucis.souci("son");
    } finally {
      if (r != null) r.release();
      fermer(c);
    }
  }
}
