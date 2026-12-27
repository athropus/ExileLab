#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$sdk"
tools="${BUILD_TOOLS:-$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | grep -E '/[0-9]+\.[0-9]+\.[0-9]+$' |sort -V | tail -1)}"
platform="$(find "$sdk/platforms" -mindepth 1 -maxdepth 1 -type d | grep -E '/android-[0-9]+$' | sort -V |tail -1)"
test -r "$platform/android.jar"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
mkdir -p "$temp/classes" "$temp/tests" "$temp/dex" build
printf 'Android SDK %s, tools %s\n' "$platform" "$tools"
javac --release 8 -encoding UTF-8 -d "$temp/tests" src/Search.java test/SearchTest.java
java -cp "$temp/tests" app.exilelab.market.SearchTest
javac --release 8 -encoding UTF-8 -cp "$platform/android.jar" -d "$temp/classes" src/*.java
"$tools/aapt2" compile --dir res -o "$temp/resources.zip"
"$tools/aapt2" link --manifest AndroidManifest.xml -I "$platform/android.jar" -o "$temp/app.apk" "$temp/resources.zip"
"$tools/d8" --lib "$platform/android.jar" --min-api 26 --output "$temp/dex" "$temp"/classes/app/exilelab/market/*.class
jar uf "$temp/app.apk" -C "$temp/dex" classes.dex
"$tools/zipalign" -f -v 4 "$temp/app.apk" "$temp/aligned.apk" > /dev/null
# One-use preview key. Never export it or use this APK for production updates.
keytool -genkeypair -keystore "$temp/preview.p12" -storepass android -keypass android -storetype PKCS12 \
    -alias preview -keyalg RSA -keysize 2048 -validity 180 -dname "CN=ExileLab Preview"
apk="build/ExileLab-Android.apk"
"$tools/apksigner" sign --ks "$temp/preview.p12" --ks-pass pass:android --ks-key-alias preview --out "$apk" "$temp/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$apk"
"$tools/aapt2" dump badging "$apk" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity):'
(cd build && sha256sum ExileLab-Android.apk > SHA256SUMS && cat SHA256SUMS)
if [[ "${ANDROID_INSTRUMENTATION:-0}" == 1 ]]; then
  mkdir -p "$temp/testclasses" "$temp/testdex"
  javac --release 8 -encoding UTF-8 -cp "$platform/android.jar:$temp/classes" -d "$temp/testclasses" test/TabTest.java
  "$tools/aapt2" link --manifest test/AndroidManifest.xml -I "$platform/android.jar" -o "$temp/test.apk"
  "$tools/d8" --lib "$platform/android.jar" --classpath "$temp/classes" --min-api 26 --output "$temp/testdex" "$temp"/testclasses/app/exilelab/market/*.class
  jar uf "$temp/test.apk" -C "$temp/testdex" classes.dex
  "$tools/zipalign" -f 4 "$temp/test.apk" "$temp/test-aligned.apk"
  "$tools/apksigner" sign --ks "$temp/preview.p12" --ks-pass pass:android --ks-key-alias preview --out build/instrumentation.apk "$temp/test-aligned.apk"
fi
