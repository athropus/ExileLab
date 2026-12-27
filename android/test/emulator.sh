#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../build"
adb install -r ExileLab-Android.apk
adb install -r -t instrumentation.apk
adb shell am instrument -w app.exilelab.market.test/app.exilelab.market.TabTest | tee result.txt
grep -F EXILELAB_ANDROID_OK result.txt
