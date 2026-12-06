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
    # Rijal Al-Fajr (v31): Fajr records live only in this app's storage on the phone. Keep them (and the rest of
    # the app's data) out of Google cloud backups and device-to-device transfers.
    grep -q 'android:allowBackup="true"' "$M" && sed -i 's#android:allowBackup="true"#android:allowBackup="false" android:dataExtractionRules="@xml/data_extraction_rules"#' "$M"
    grep -q 'android:allowBackup="false"' "$M" && grep -q 'data_extraction_rules' "$M"
    mkdir -p android/app/src/main/res/xml
    cat > android/app/src/main/res/xml/data_extraction_rules.xml <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="root" path="." /><exclude domain="file" path="." /><exclude domain="database" path="." /><exclude domain="sharedpref" path="." /><exclude domain="external" path="." />
  </cloud-backup>
  <device-transfer>
    <exclude domain="root" path="." /><exclude domain="file" path="." /><exclude domain="database" path="." /><exclude domain="sharedpref" path="." /><exclude domain="external" path="." />
  </device-transfer>
</data-extraction-rules>
XML
    ;;
  ios)
    P=ios/App/App/Info.plist
    LOC="Muslim Lanka uses your location only on this phone, to suggest your ACJU prayer zone, show the Qibla direction and sort nearby mosques. It is never uploaded."
    /usr/libexec/PlistBuddy -c "Add :NSLocationWhenInUseUsageDescription string $LOC" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :NSLocationWhenInUseUsageDescription $LOC" "$P"
    /usr/libexec/PlistBuddy -c "Print :NSLocationWhenInUseUsageDescription" "$P"
    ;;
  *) echo "usage: setup-native.sh android|ios" >&2; exit 2 ;;
esac
