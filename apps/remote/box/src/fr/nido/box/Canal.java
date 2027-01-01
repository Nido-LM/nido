package fr.nido.box;

import java.io.IOException;
import java.net.Socket;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONException;
import org.json.JSONObject;

/** Une connexion sortante vers Supabase Realtime. */
final class Canal {
  interface Oreille {
    void joint();
    void recu(JSONObject message);
  }

  private static final int BATTEMENT = 25_000;
  private final Trames fil;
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
    fil = new Trames(s, hote, "/realtime/v1/websocket?apikey=" + cle + "&vsn=1.0.0");
  }

  private void envoyer(String sujet, String evenement, JSONObject corps) throws IOException, JSONException {
    fil.ecrire(new JSONObject().put("topic", sujet).put("event", evenement).put("payload", corps)
        .put("ref", String.valueOf(++ref)).put("join_ref", "1").toString());
  }

  void diffuser(String evenement, JSONObject corps) throws IOException, JSONException {
    envoyer(sujet, "broadcast", new JSONObject().put("type", "broadcast").put("event", evenement).put("payload", corps));
  }

  void fermer() {
    fil.fermer();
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
      while (true) {
        JSONObject m = new JSONObject(fil.lire());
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
