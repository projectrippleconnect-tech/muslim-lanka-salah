#!/usr/bin/env bash
# Build a separate .dev Android test APK using verified Android SDK tools and Gradle's bundled Kotlin compiler.
# Requires JAVA_HOME, ANDROID_HOME, GRADLE_HOME and a local, disposable debug key. Never distributes signing keys.
set -euo pipefail
: "${JAVA_HOME:?JDK 17 path}" "${ANDROID_HOME:?Android SDK path}" "${GRADLE_HOME:?Gradle 8.13 path}"
base="$(cd "$(dirname "$0")" && pwd)"
src="$base/native-v21/app/src"
out="${BUILD_DIR:-$base/android-debug-build}"
mkdir -p "$out"/{classes,tests,dex}
G="$GRADLE_HOME/lib"; SDK="$ANDROID_HOME/platforms/android-36/android.jar"; BT="$ANDROID_HOME/build-tools/36.0.0"
export PATH="$JAVA_HOME/bin:$PATH"
cp="$G/kotlin-compiler-embeddable-2.0.21.jar:$G/kotlin-stdlib-2.0.21.jar:$G/kotlin-reflect-2.0.21.jar:$G/kotlin-script-runtime-2.0.21.jar:$G/trove4j-1.0.20200330.jar:$G/kotlinx-coroutines-core-jvm-1.6.4.jar:$G/annotations-24.0.1.jar"
mapfile -t sources < <(find "$src/main/java" -name '*.kt' | sort)
mapfile -t tests < <(find "$src/test/java" -name '*.kt' | sort)
java -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -jvm-target 17 -classpath "$SDK:$G/kotlin-stdlib-2.0.21.jar:$G/annotations-24.0.1.jar" -d "$out/classes" "${sources[@]}"
java -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -jvm-target 17 -classpath "$out/classes:$G/kotlin-stdlib-2.0.21.jar:$G/junit-4.13.2.jar:$G/hamcrest-core-1.3.jar" -d "$out/tests" "${tests[@]}"
java -cp "$out/classes:$out/tests:$G/kotlin-stdlib-2.0.21.jar:$G/junit-4.13.2.jar:$G/hamcrest-core-1.3.jar" org.junit.runner.JUnitCore lk.salah.alarms.PrayerPlanTest lk.salah.alarms.RecordedAudioPolicyTest
jar cf "$out/app.jar" -C "$out/classes" .
"$BT/d8" --debug --min-api 26 --lib "$SDK" --output "$out/dex" "$out/app.jar" "$G/kotlin-stdlib-2.0.21.jar"
python - "$src/main/AndroidManifest.xml" "$out/AndroidManifest.xml" <<'PY'
import sys,xml.etree.ElementTree as E
src,out=sys.argv[1:];ns='http://schemas.android.com/apk/res/android';E.register_namespace('android',ns)
tree=E.parse(src);m=tree.getroot();m.attrib['package']='lk.muslimlanka.salah.dev'
m.set('{'+ns+'}versionCode','21');m.set('{'+ns+'}versionName','21.0-dev')
u=E.Element('uses-sdk',{'{'+ns+'}minSdkVersion':'26','{'+ns+'}targetSdkVersion':'36'});m.insert(0,u)
app=m.find('application');app.set('{'+ns+'}debuggable','true');app.set('{'+ns+'}label','Muslim Lanka · Salah (Test)')
for e in app:
 n=e.get('{'+ns+'}name')
 if n and n.startswith('.'):e.set('{'+ns+'}name','lk.salah.alarms'+n)
tree.write(out,encoding='utf-8',xml_declaration=True)
PY
"$BT/aapt2" compile --dir "$src/main/res" -o "$out/resources.zip"
"$BT/aapt2" link -I "$SDK" --manifest "$out/AndroidManifest.xml" -A "$src/main/assets" -o "$out/unsigned.apk" "$out/resources.zip"
(cd "$out/dex" && zip -q -j "$out/unsigned.apk" classes*.dex)
"$BT/zipalign" -f -p 4 "$out/unsigned.apk" "$out/aligned.apk"
if [[ ! -f "$out/debug.jks" ]]; then
  keytool -genkeypair -keystore "$out/debug.jks" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Muslim Lanka Test,C=LK" >/dev/null
fi
"$BT/apksigner" sign --ks "$out/debug.jks" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out "$out/Muslim_Lanka_Salah_v21_Android_Test.apk" "$out/aligned.apk"
"$BT/apksigner" verify --verbose "$out/Muslim_Lanka_Salah_v21_Android_Test.apk"
"$BT/zipalign" -c -p 4 "$out/Muslim_Lanka_Salah_v21_Android_Test.apk"
"$BT/aapt" dump badging "$out/Muslim_Lanka_Salah_v21_Android_Test.apk" | head -20
