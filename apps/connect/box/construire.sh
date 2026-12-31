#!/usr/bin/env bash
# Fabrique nido-box.apk avec les seuls outils d'Android (pas de Gradle, pas de bibliothèque).
#   SDK=<dossier de platforms/android-30> OUTILS=<dossier build-tools> CLE=<fichier .jks> MDP=<mot de passe> ./construire.sh
# La clé de signature n'est PAS dans le dépôt (il est public). Sans la même clé, la box refuse la mise à jour.
set -euo pipefail
cd "$(dirname "$0")"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
"$OUTILS/aapt2" compile --dir res -o "$T/res.zip"
"$OUTILS/aapt2" link -o "$T/base.apk" -I "$SDK/android.jar" --manifest AndroidManifest.xml --java "$T/gen" "$T/res.zip"
mkdir "$T/classes"
javac -encoding UTF-8 -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$SDK/android.jar:$SDK/core-for-system-modules.jar" -d "$T/classes" $(find src "$T/gen" -name '*.java')
java -cp "$OUTILS/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$SDK/android.jar" --output "$T" $(find "$T/classes" -name '*.class')
(cd "$T" && zip -qj base.apk classes.dex)
"$OUTILS/zipalign" -f 4 "$T/base.apk" "$T/aligne.apk"
java -jar "$OUTILS/lib/apksigner.jar" sign --ks "$CLE" --ks-pass env:MDP --out ../public/nido-box.apk "$T/aligne.apk"
rm -f ../public/nido-box.apk.idsig
ls -l ../public/nido-box.apk
