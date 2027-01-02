package fr.diay.ateliers

import android.content.Context

/** Réglages propres à cet appareil (pas synchronisés : ils décrivent l'appareil). */
object Reglages {
  private const val FICHIER = "nido"
  private const val TABLETTE = "tablette"

  fun tablette(context: Context): Boolean =
    context.getSharedPreferences(FICHIER, Context.MODE_PRIVATE).getBoolean(TABLETTE, false)

  fun definirTablette(context: Context, actif: Boolean) {
    context.getSharedPreferences(FICHIER, Context.MODE_PRIVATE).edit().putBoolean(TABLETTE, actif).apply()
  }
}
