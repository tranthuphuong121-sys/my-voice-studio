#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
B="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
J="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
: "${KEYSTORE:?Set KEYSTORE}" "${KS_PASS:?Set KS_PASS}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,assets}
cp dist/index.html "$work/assets/"
"$B/aapt2" compile --dir android/res -o "$work/res.zip"
"$B/aapt2" link -I "$J" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/unsigned.apk" "$work/res.zip"
if [ -n "${ECJ:-}" ];then
 java -jar "$ECJ" -8 -proc:none -bootclasspath "$J:$B/core-lambda-stubs.jar" -d "$work/classes" android/Studio.java
else
 javac -source 8 -target 8 -bootclasspath "$J:$B/core-lambda-stubs.jar" -d "$work/classes" android/Studio.java
fi
"$B/d8" --min-api 29 --lib "$J" --output "$work" "$work"/classes/vn/may/voicestudio/*.class
(cd "$work";zip -q -0 unsigned.apk classes.dex)
"$B/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
"$B/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out MyVoiceStudio_1.9.apk "$work/aligned.apk"
"$B/apksigner" verify --verbose MyVoiceStudio_1.9.apk
