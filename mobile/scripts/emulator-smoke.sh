#!/usr/bin/env bash
# Installs the APK on the running emulator and drives it through the WebView's debugging port (debug builds only).
set -euo pipefail
cd "$(dirname "$0")/.."; PKG=lk.muslimlanka.salah; mkdir -p shots
adb install -r "$1"; adb logcat -c
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS CAMERA; do adb shell pm grant $PKG android.permission.$p; done
adb emu geo fix 80.5353 7.0560 || true
adb shell am start -W -n $PKG/.MainActivity; sleep 20
PID=$(adb shell pidof $PKG | tr -d '\r'); test -n "$PID"
adb forward tcp:9333 localabstract:webview_devtools_remote_$PID
node scripts/emulator-smoke.mjs && OK=1 || OK=0
adb shell dumpsys alarm | grep -c "$PKG" | sed 's/^/alarm entries for the app: /' || true
# Screenshots also go into the log, for reviewers who cannot download artifacts.
for f in shots/*.png; do python3 -c "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2],quality=80)" "$f" /tmp/s.jpg && { echo "IMG-BEGIN $(basename "$f" .png)"; base64 -w 2000 /tmp/s.jpg; echo IMG-END; }; done
if adb logcat -d | grep -E "FATAL EXCEPTION" -A12 | grep -q "$PKG"; then adb logcat -d | grep -E "FATAL EXCEPTION" -A25; exit 1; fi
echo 'no crash in the log'
test "$OK" = 1
