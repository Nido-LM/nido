# R8 ne garde de Bouncy Castle (la poignée de main DTLS du direct) que ce qui sert. Notre code reste entier : Android et app_process l'appellent par son nom.
-keep class fr.nido.box.** { *; }
-dontwarn **
-keepattributes Signature,InnerClasses,EnclosingMethod
