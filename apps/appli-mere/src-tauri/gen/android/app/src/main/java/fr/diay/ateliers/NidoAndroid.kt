package fr.diay.ateliers

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * `window.NidoAndroid`, l'objet que les pages de Nido utilisent sur Android.
 *
 * Mises à jour : la dernière version est lue à une adresse fixe du dépôt Nido
 * ([VERSION_URL]). L'APK n'est téléchargé que depuis les releases du dépôt, puis
 * vérifié avant l'installation : empreinte SHA-256 annoncée, même nom d'appli,
 * numéro de version plus grand et MÊME CLÉ DE SIGNATURE que l'appli installée.
 * Android demande toujours à l'utilisateur de confirmer l'installation.
 * L'APK est supprimé au lancement suivant (donc après la mise à jour).
 *
 * Les pages ne choisissent ni l'adresse ni le fichier : elles appellent
 * seulement `verifierMaj()` et `installerMaj()`. Les réponses arrivent en
 * évènements `nido-android` sur `window` (detail = objet JSON).
 */
class NidoAndroid(private val activite: MainActivity) {
  companion object {
    const val VERSION_URL = "https://github.com/Nido-LM/nido/releases/download/nido-android/latest-android.json"
    const val PREFIXE_APK = "https://github.com/Nido-LM/nido/releases/download/"
    private const val HOTE_PORTAIL = "diay-ten.vercel.app"
    private const val DOSSIER = "maj"

    /** Compare deux versions « 0.5.0 » : vrai si [a] est plus récente que [b]. */
    fun plusRecente(a: String, b: String): Boolean {
      val pa = a.trim().split('.').map { it.toIntOrNull() ?: 0 }
      val pb = b.trim().split('.').map { it.toIntOrNull() ?: 0 }
      for (i in 0 until maxOf(pa.size, pb.size)) {
        val x = pa.getOrElse(i) { 0 }
        val y = pb.getOrElse(i) { 0 }
        if (x != y) return x > y
      }
      return false
    }

    fun sha256(fichier: File): String {
      val md = MessageDigest.getInstance("SHA-256")
      fichier.inputStream().use { entree ->
        val tampon = ByteArray(64 * 1024)
        while (true) {
          val n = entree.read(tampon)
          if (n < 0) break
          md.update(tampon, 0, n)
        }
      }
      return md.digest().joinToString("") { "%02x".format(it) }
    }
  }

  private var webView: WebView? = null
  @Volatile private var urlCourante: String? = null
  private val travail = Executors.newSingleThreadExecutor()
  @Volatile private var derniere: JSONObject? = null
  @Volatile private var attenteAutorisation = false

  fun attacher(vue: WebView) {
    webView = vue
    vue.addJavascriptInterface(this, "NidoAndroid")
  }

  fun pageChangee(url: String?) {
    urlCourante = url
  }

  /** Seules les pages de Nido (portail et page d'accueil embarquée) peuvent agir. */
  private fun pageDeNido(): Boolean {
    val u = urlCourante ?: return true // page d'accueil embarquée, avant la première navigation
    val hote = try { Uri.parse(u).host } catch (_: Exception) { null }
    return hote == HOTE_PORTAIL || hote == "tauri.localhost" || u.startsWith("tauri://")
  }

  private fun envoyer(detail: JSONObject) {
    val vue = webView ?: return
    val script = "window.dispatchEvent(new CustomEvent('nido-android',{detail:${detail}}))"
    activite.runOnUiThread { vue.evaluateJavascript(script, null) }
  }

  private fun infoInstallee(flags: Int = 0): PackageInfo =
    activite.packageManager.getPackageInfo(activite.packageName, flags)

  private fun code(info: PackageInfo): Long =
    if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else @Suppress("DEPRECATION") info.versionCode.toLong()

  // ---------------------------------------------------------------- version

  /** {"version":"0.5.0","code":5000,"tablette":false,"demarrageAutorise":true} */
  @JavascriptInterface
  fun infos(): String {
    val info = infoInstallee()
    return JSONObject()
      .put("version", info.versionName ?: "")
      .put("code", code(info))
      .put("tablette", Reglages.tablette(activite))
      .put("demarrageAutorise", demarrageAutorise())
      .toString()
  }

  // ---------------------------------------------------------------- mises à jour

  /** Lit la dernière version publiée. Réponse : {type:'maj', etat:'a-jour'|'disponible'|'erreur', …}. */
  @JavascriptInterface
  fun verifierMaj() {
    if (!pageDeNido()) return
    travail.execute {
      try {
        val json = JSONObject(lireTexte(VERSION_URL))
        derniere = json
        val actuelle = infoInstallee().versionName ?: "0"
        val version = json.getString("version")
        val dispo = plusRecente(version, actuelle)
        envoyer(
          JSONObject().put("type", "maj").put("etat", if (dispo) "disponible" else "a-jour")
            .put("actuelle", actuelle).put("derniere", version).put("notes", json.optString("notes", ""))
        )
      } catch (e: Exception) {
        envoyer(JSONObject().put("type", "maj").put("etat", "erreur").put("message", "Impossible de lire la dernière version (${e.message ?: "réseau"})."))
      }
    }
  }

  /** Télécharge, vérifie et propose l'installation de la dernière version. */
  @JavascriptInterface
  fun installerMaj() {
    if (!pageDeNido()) return
    travail.execute {
      try {
        val json = derniere ?: JSONObject(lireTexte(VERSION_URL)).also { derniere = it }
        val url = json.getString("apk")
        val attendu = json.getString("sha256").lowercase()
        require(url.startsWith(PREFIXE_APK)) { "adresse de téléchargement refusée" }
        require(attendu.matches(Regex("[0-9a-f]{64}"))) { "empreinte absente" }

        if (Build.VERSION.SDK_INT >= 26 && !activite.packageManager.canRequestPackageInstalls()) {
          attenteAutorisation = true
          envoyer(JSONObject().put("type", "maj").put("etat", "autorisation"))
          activite.runOnUiThread {
            activite.startActivity(
              Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activite.packageName}"))
            )
          }
          return@execute
        }

        val dossier = File(activite.cacheDir, DOSSIER).apply { mkdirs() }
        val apk = File(dossier, "nido.apk")
        telecharger(url, apk)

        val obtenu = sha256(apk)
        if (obtenu != attendu) {
          apk.delete()
          throw IllegalStateException("fichier abîmé ou modifié (empreinte différente)")
        }
        verifierApk(apk)

        envoyer(JSONObject().put("type", "maj").put("etat", "installation"))
        val uri = FileProvider.getUriForFile(activite, "${activite.packageName}.fileprovider", apk)
        val installer = Intent(Intent.ACTION_VIEW)
          .setDataAndType(uri, "application/vnd.android.package-archive")
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        activite.runOnUiThread { activite.startActivity(installer) }
      } catch (e: Exception) {
        envoyer(JSONObject().put("type", "maj").put("etat", "erreur").put("message", "Mise à jour impossible : ${e.message ?: "erreur inconnue"}."))
      }
    }
  }

  /** Même appli, version plus récente, même clé de signature que l'appli installée. */
  private fun verifierApk(apk: File) {
    val pm = activite.packageManager
    val flags = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else @Suppress("DEPRECATION") PackageManager.GET_SIGNATURES
    val nouvelle = pm.getPackageArchiveInfo(apk.path, flags) ?: throw IllegalStateException("fichier illisible")
    val installee = infoInstallee(flags)
    require(nouvelle.packageName == activite.packageName) { "ce n'est pas Nido" }
    require(code(nouvelle) > code(installee)) { "cette version n'est pas plus récente" }
    require(signatures(nouvelle) == signatures(installee) && signatures(installee).isNotEmpty()) {
      "signature différente de l'appli installée"
    }
  }

  private fun signatures(info: PackageInfo): Set<String> {
    val sigs = if (Build.VERSION.SDK_INT >= 28) {
      val s = info.signingInfo ?: return emptySet()
      if (s.hasMultipleSigners()) s.apkContentsSigners else s.signingCertificateHistory
    } else {
      @Suppress("DEPRECATION") info.signatures
    } ?: return emptySet()
    val md = MessageDigest.getInstance("SHA-256")
    return sigs.map { sig -> md.digest(sig.toByteArray()).joinToString("") { "%02x".format(it) } }.toSet()
  }

  /** Après l'écran « autoriser l'installation », on reprend tout seul. */
  fun retourAuPremierPlan() {
    if (!attenteAutorisation) return
    attenteAutorisation = false
    if (Build.VERSION.SDK_INT >= 26 && activite.packageManager.canRequestPackageInstalls()) installerMaj()
    else envoyer(JSONObject().put("type", "maj").put("etat", "erreur").put("message", "Autorisation d'installer refusée : la mise à jour n'a pas été faite."))
  }

  fun nettoyerTelechargements() {
    File(activite.cacheDir, DOSSIER).deleteRecursively()
  }

  private fun ouvrir(url: String): HttpURLConnection {
    var adresse = url
    repeat(5) {
      val c = URL(adresse).openConnection() as HttpURLConnection
      c.connectTimeout = 15_000
      c.readTimeout = 30_000
      c.instanceFollowRedirects = false
      c.setRequestProperty("User-Agent", "Nido-Android")
      val statut = c.responseCode
      if (statut in 300..399) {
        val suite = c.getHeaderField("Location") ?: throw IllegalStateException("redirection sans adresse")
        c.disconnect()
        val prochaine = URL(URL(adresse), suite)
        require(prochaine.protocol == "https") { "redirection non sécurisée" }
        adresse = prochaine.toString()
        return@repeat
      }
      if (statut != 200) throw IllegalStateException("réponse $statut")
      return c
    }
    throw IllegalStateException("trop de redirections")
  }

  private fun lireTexte(url: String): String = ouvrir(url).let { c ->
    try { c.inputStream.bufferedReader().readText() } finally { c.disconnect() }
  }

  private fun telecharger(url: String, cible: File) {
    val c = ouvrir(url)
    try {
      val total = c.contentLengthLong
      var recu = 0L
      var dernierPourcent = -1
      c.inputStream.use { entree ->
        cible.outputStream().use { sortie ->
          val tampon = ByteArray(64 * 1024)
          while (true) {
            val n = entree.read(tampon)
            if (n < 0) break
            sortie.write(tampon, 0, n)
            recu += n
            if (total > 0) {
              val p = (recu * 100 / total).toInt()
              if (p != dernierPourcent && p % 5 == 0) {
                dernierPourcent = p
                envoyer(JSONObject().put("type", "telechargement").put("pourcent", p))
              }
            }
          }
        }
      }
    } finally {
      c.disconnect()
    }
  }

  // ---------------------------------------------------------------- mode tablette

  @JavascriptInterface
  fun tablette(): Boolean = Reglages.tablette(activite)

  /** Active ou coupe le mode tablette d'entrée sur cet appareil. */
  @JavascriptInterface
  fun definirTablette(actif: Boolean) {
    if (!pageDeNido()) return
    Reglages.definirTablette(activite, actif)
    activite.runOnUiThread { activite.appliquerModeTablette() }
    envoyer(JSONObject().put("type", "tablette").put("actif", actif).put("demarrageAutorise", demarrageAutorise()))
  }

  /** Depuis Android 10, il faut « Afficher par-dessus les autres applis » pour s'ouvrir au démarrage. */
  @JavascriptInterface
  fun demarrageAutorise(): Boolean = Build.VERSION.SDK_INT < 29 || Settings.canDrawOverlays(activite)

  @JavascriptInterface
  fun autoriserDemarrage() {
    if (!pageDeNido()) return
    activite.runOnUiThread {
      activite.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${activite.packageName}")))
    }
  }
}
