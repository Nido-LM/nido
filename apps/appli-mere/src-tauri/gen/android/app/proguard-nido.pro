# Nido : méthodes appelées depuis les pages (window.NidoAndroid) et récepteur du démarrage.
-keepclassmembers class fr.diay.ateliers.NidoAndroid {
  @android.webkit.JavascriptInterface public <methods>;
}
-keep class fr.diay.ateliers.Demarrage
