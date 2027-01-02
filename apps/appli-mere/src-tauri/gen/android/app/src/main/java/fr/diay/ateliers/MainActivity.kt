package fr.diay.ateliers

import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * Nido sur Android : la fenêtre qui affiche le portail.
 *
 * En plus de Tauri, elle ajoute `window.NidoAndroid` (voir NidoAndroid.kt) :
 * mises à jour de l'appli et mode « tablette d'entrée » (plein écran, écran
 * toujours allumé, ouverture sur l'écran d'entrée, relance au démarrage).
 */
class MainActivity : TauriActivity() {
  lateinit var pont: NidoAndroid
    private set

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    pont = NidoAndroid(this)
    // Un APK de mise à jour déjà installé (ou abandonné) ne sert plus : on le supprime.
    pont.nettoyerTelechargements()
    super.onCreate(savedInstanceState)
    appliquerModeTablette()
  }

  override fun onWebViewCreate(webView: WebView) {
    pont.attacher(webView)
  }

  override fun onWebViewHistoryChanged(webView: WebView) {
    pont.pageChangee(webView.url)
  }

  override fun onResume() {
    super.onResume()
    appliquerModeTablette()
    pont.retourAuPremierPlan()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) appliquerModeTablette()
  }

  /** Plein écran et écran toujours allumé en mode tablette ; comportement normal sinon. */
  fun appliquerModeTablette() {
    val tablette = Reglages.tablette(this)
    val controleur = WindowCompat.getInsetsController(window, window.decorView)
    if (tablette) {
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      controleur.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      controleur.hide(WindowInsetsCompat.Type.systemBars())
    } else {
      window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      controleur.show(WindowInsetsCompat.Type.systemBars())
    }
  }
}
