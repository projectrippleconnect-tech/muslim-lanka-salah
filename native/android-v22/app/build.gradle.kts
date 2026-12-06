plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "lk.salah.alarms"
    compileSdk = 36
    defaultConfig { applicationId = "lk.muslimlanka.salah"; minSdk = 26; targetSdk = 36; versionCode = 22; versionName = "22.0-dev" }
    buildTypes { getByName("debug") { applicationIdSuffix = ".dev" } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
kotlin { jvmToolchain(17) }
dependencies { testImplementation("junit:junit:4.13.2") }
