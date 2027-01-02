package fr.diay.ateliers

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Au démarrage de l'appareil, relance Nido si le mode tablette est actif.
 * Depuis Android 10, une appli ne peut s'ouvrir seule qu'avec l'autorisation
 * « Afficher par-dessus les autres applis » (bouton dans les Réglages de Nido).
 */
class Demarrage : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action != Intent.ACTION_BOOT_COMPLETED && action != "android.intent.action.QUICKBOOT_POWERON") return
    if (!Reglages.tablette(context)) return
    val ouvrir = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(ouvrir)
    } catch (_: Exception) {
      // Autorisation absente : l'utilisateur ouvrira Nido à la main.
    }
  }
}
