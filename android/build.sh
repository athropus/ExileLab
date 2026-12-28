#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
tools="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | grep -E '/[0-9]+\.[0-9]+\.[0-9]+$' |sort -V |tail -1)"
mkdir -p build/tests
javac --release 8 -encoding UTF-8 -d build/tests src/Search.java src/CardText.java test/SearchTest.java test/CardTextTest.java
java -cp build/tests app.exilelab.market.SearchTest
java -cp build/tests app.exilelab.market.CardTextTest
gradle --no-daemon assembleDebug assembleDebugAndroidTest
cp build/outputs/apk/debug/*-debug.apk build/ExileLab-Android.apk
cp build/outputs/apk/androidTest/debug/*-androidTest.apk build/instrumentation.apk
apk=build/ExileLab-Android.apk
"$tools/apksigner" verify --verbose --print-certs "$apk"
"$tools/aapt2" dump badging "$apk" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity|uses-permission):'
(cd build && sha256sum ExileLab-Android.apk > SHA256SUMS && cat SHA256SUMS)
