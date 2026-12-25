#!/usr/bin/env bash
# Google Play checks on a built APK: target API 36+, only the permissions we declare in the store form, 16 KB memory pages.
set -euo pipefail
APK="$1"; BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$BT/aapt2" dump badging "$APK" > /tmp/badging.txt
grep -E "^package|targetSdkVersion|minSdkVersion|sdkVersion|application-label:" /tmp/badging.txt
T=$(sed -nE "s/^targetSdkVersion:'([0-9]+)'.*/\1/p" /tmp/badging.txt); test "$T" -ge 36
ALLOWED='INTERNET ACCESS_NETWORK_STATE ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS SCHEDULE_EXACT_ALARM RECEIVE_BOOT_COMPLETED WAKE_LOCK CAMERA'
BAD=0; for p in $(sed -nE "s/^uses-permission: name='([^']+)'.*/\1/p" /tmp/badging.txt | sort -u); do
  case "$p" in lk.muslimlanka.salah.*) continue;; esac
  if grep -qw "${p#android.permission.}" <<<"$ALLOWED"; then echo "permission ok: $p"; else echo "UNEXPECTED permission: $p"; BAD=1; fi; done
test "$BAD" = 0
unzip -l "$APK" | grep -E '\.so$' || echo 'no native libraries'
"$BT/zipalign" -c -P 16 4 "$APK" && echo '16 KB page alignment ok'
unzip -l "$APK" | grep -q 'assets/public/vendor/zxing_reader.wasm' && echo 'barcode reader bundled'
