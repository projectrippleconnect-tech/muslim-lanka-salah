#!/usr/bin/env bash
# Add the permissions and usage descriptions Muslim Lanka needs to the generated native projects.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  android)
    M=android/app/src/main/AndroidManifest.xml
    for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS SCHEDULE_EXACT_ALARM RECEIVE_BOOT_COMPLETED WAKE_LOCK CAMERA; do
      grep -q "android.permission.$p\"" "$M" || sed -i "s#</manifest>#    <uses-permission android:name=\"android.permission.$p\" />\n</manifest>#" "$M"
    done
    # The camera, GPS and compass help but are not required: without these lines Play hides the app from phones that lack one.
    for f in hardware.camera hardware.camera.autofocus hardware.location hardware.location.gps hardware.sensor.compass hardware.sensor.accelerometer; do
      grep -q "android.$f\"" "$M" || sed -i "s#</manifest>#    <uses-feature android:name=\"android.$f\" android:required=\"false\" />\n</manifest>#" "$M"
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
    # Icon, splash screen and notification icon.
    R=android/app/src/main/res
    rm -f "$R"/mipmap-*/ic_launcher*.png "$R"/drawable*/splash.png "$R"/drawable/ic_launcher_background.xml "$R"/drawable-v24/ic_launcher_foreground.xml "$R"/values/ic_launcher_background.xml
    cp -R android-res/. "$R"/
    # Version, and signing with the owner's upload key when the build provides it (never stored in this repo).
    G=android/app/build.gradle
    CODE=$(node -p "require('./package.json').androidVersionCode"); NAME=$(node -p "require('./package.json').version")
    sed -i -E "s/versionCode [0-9]+/versionCode $CODE/; s/versionName \"[^\"]*\"/versionName \"$NAME\"/" "$G"
    grep -q "versionCode $CODE" "$G" && grep -q "versionName \"$NAME\"" "$G"
    grep -q ML_KEYSTORE "$G" || cat >> "$G" <<'GRADLE'

if (System.getenv('ML_KEYSTORE')) {
    android {
        signingConfigs { upload {
            storeFile file(System.getenv('ML_KEYSTORE'))
            storePassword System.getenv('ML_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ML_KEY_ALIAS')
            keyPassword System.getenv('ML_KEY_PASSWORD') ?: System.getenv('ML_KEYSTORE_PASSWORD')
        } }
        buildTypes { release { signingConfig signingConfigs.upload } }
    }
}
GRADLE
    # Google Play: new apps must target Android 16 (API 36) or higher.
    test "$(sed -nE 's/.*targetSdkVersion = ([0-9]+).*/\1/p' android/variables.gradle)" -ge 36
    ;;
  ios)
    P=ios/App/App/Info.plist
    LOC="Muslim Lanka uses your location only on this phone, to suggest your ACJU prayer zone, show the Qibla direction and sort nearby mosques. It is never uploaded."
    /usr/libexec/PlistBuddy -c "Add :NSLocationWhenInUseUsageDescription string $LOC" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :NSLocationWhenInUseUsageDescription $LOC" "$P"
    /usr/libexec/PlistBuddy -c "Print :NSLocationWhenInUseUsageDescription" "$P"
    CAM="Muslim Lanka uses the camera only when you scan a product barcode, photograph a label or open the camera Qibla view."
    /usr/libexec/PlistBuddy -c "Add :NSCameraUsageDescription string $CAM" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :NSCameraUsageDescription $CAM" "$P"
    ;;
  *) echo "usage: setup-native.sh android|ios" >&2; exit 2 ;;
esac
