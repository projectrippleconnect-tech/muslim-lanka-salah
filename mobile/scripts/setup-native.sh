#!/usr/bin/env bash
# Add the permissions and usage descriptions Muslim Lanka needs to the generated native projects.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  android)
    M=android/app/src/main/AndroidManifest.xml
    for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS SCHEDULE_EXACT_ALARM RECEIVE_BOOT_COMPLETED WAKE_LOCK; do
      grep -q "android.permission.$p\"" "$M" || sed -i "s#</manifest>#    <uses-permission android:name=\"android.permission.$p\" />\n</manifest>#" "$M"
    done
    grep -c "uses-permission" "$M"
    ;;
  ios)
    P=ios/App/App/Info.plist
    LOC="Muslim Lanka uses your location only on this phone, to suggest your ACJU prayer zone, show the Qibla direction and sort nearby mosques. It is never uploaded."
    /usr/libexec/PlistBuddy -c "Add :NSLocationWhenInUseUsageDescription string $LOC" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :NSLocationWhenInUseUsageDescription $LOC" "$P"
    /usr/libexec/PlistBuddy -c "Print :NSLocationWhenInUseUsageDescription" "$P"
    ;;
  *) echo "usage: setup-native.sh android|ios" >&2; exit 2 ;;
esac
