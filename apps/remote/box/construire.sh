#!/usr/bin/env bash
# Fabrique nido-box.apk avec les seuls outils d'Android (pas de Gradle). Une seule bibliothèque : Bouncy Castle (licence MIT), réduite par R8.
#   SDK=<dossier de platforms/android-30> OUTILS=<dossier build-tools> CLE=<fichier .jks> MDP=<mot de passe> ./construire.sh
# La clé de signature n'est PAS dans le dépôt (il est public). Sans la même clé, la box refuse la mise à jour.
set -euo pipefail
cd "$(dirname "$0")"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
"$OUTILS/aapt2" compile --dir res -o "$T/res.zip"
"$OUTILS/aapt2" link -o "$T/base.apk" -I "$SDK/android.jar" --manifest AndroidManifest.xml --java "$T/gen" "$T/res.zip"
BC=${BC:-$HOME/.cache/nido-box}; mkdir -p "$T/classes" "$BC"
while read -r somme nom; do
  [ -f "$BC/$nom-1.87.jar" ] || curl -fsS -o "$BC/$nom-1.87.jar" "https://repo1.maven.org/maven2/org/bouncycastle/$nom/1.87/$nom-1.87.jar"
  echo "$somme  $BC/$nom-1.87.jar" | sha256sum -c --quiet
done <<'BC'
2366fc66e2a6ee121cb903e6bb63fdd0546aa57c95a4b20066f05ac35c3c6cfb bctls-jdk15to18
0f1ae1e90adbdf1804f53c5bd3b5e43085ae367c0bd82f1035911a810d9e796d bcprov-jdk15to18
103a4bd0665d328ead3e52488f52e21a3ab01f0c0937c3c4ffdf8eefb8c93df3 bcutil-jdk15to18
BC
javac -encoding UTF-8 -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$SDK/android.jar:$SDK/core-for-system-modules.jar" -classpath "$(echo "$BC"/bc*-1.87.jar | tr ' ' ':')" -d "$T/classes" $(find src "$T/gen" -name '*.java')
java -cp "$OUTILS/lib/d8.jar" com.android.tools.r8.R8 --release --min-api 26 --lib "$SDK/android.jar" --pg-conf regles.pro --output "$T" $(find "$T/classes" -name '*.class') "$BC"/bc*-1.87.jar
(cd "$T" && zip -qj base.apk classes.dex)
"$OUTILS/zipalign" -f 4 "$T/base.apk" "$T/aligne.apk"
java -jar "$OUTILS/lib/apksigner.jar" sign --ks "$CLE" --ks-pass env:MDP --out ../public/nido-box.apk "$T/aligne.apk"
rm -f ../public/nido-box.apk.idsig
ls -l ../public/nido-box.apk
# Ce que la box lit pour savoir s'il y a du nouveau.
echo "{\"version\":$(grep -oP 'versionCode="\K\d+' AndroidManifest.xml),\"nom\":\"$(grep -oP 'versionName="\K[^"]+' AndroidManifest.xml)\"}" > ../public/nido-box.json
