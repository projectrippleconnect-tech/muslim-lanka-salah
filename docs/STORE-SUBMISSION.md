# Publishing Muslim Lanka to Google Play and the App Store

> **Google Play:** use [`PLAY-STORE.md`](PLAY-STORE.md), which is newer. The privacy policy is now `data/privacy-policy.json`; the draft below is out of date.

**App:** Muslim Lanka (free, no sign-in, no ads) · **ID:** `lk.muslimlanka.salah` · **Code:** `mobile/` (Capacitor 7, wraps the tested web app)

## 1. Owner tasks (only you can do these)

| Task | Where | Cost |
|---|---|---|
| Create a Google Play developer account (organisation or personal; ID verification takes a few days) | play.google.com/console | US$25 once |
| Join the Apple Developer Program | developer.apple.com/programs | US$99 a year |
| Create an upload/signing key for Android (Play App Signing keeps the real key). **Never commit it or share it in chat.** | Android Studio or `keytool` | free |
| Confirm the app name, support email and a public website URL for the listings | – | – |

Once the accounts exist, the remaining work (signed release builds from CI, uploading, store forms) can be done with your approval.

## 2. Built and tested already

- **Android debug APK** built in CI on every change (`.github/workflows/mobile.yml` → artifact `muslim-lanka-android-debug`). Install it on a test phone.
- **iOS simulator build**: run "Mobile builds" manually in GitHub Actions (macOS runner).
- Prayer reminders through the phone's own notifications (they work with the app closed); official ACJU times apply automatically; offline by design; English, Tamil, Sinhala.

## 3. Still needed before submission

1. **Real-phone test pass** (Android and iPhone): zone selection, GPS, Qibla compass, reminders firing on time with the app closed and after a restart, language switch.
2. **App icon and screenshots**: 512×512 (Play) and 1024×1024 (Apple) icons; phone screenshots in English (Tamil and Sinhala optional).
3. **Signed release builds**: Android App Bundle (`.aab`) signed with the upload key; iOS archive signed through the Apple account.
4. **Privacy policy at a public URL** (draft below). This can be served from the live site in the next release.
5. **Android exact alarms**: on Android 14+, users must allow "Alarms & reminders" for to-the-minute notifications. Add an in-app prompt (next iteration). Declare the use in Play Console as a prayer-time reminder.

## 4. Store answers (draft)

- **Category:** Lifestyle (or Books & Reference). **Content rating:** Everyone. **Ads:** none. **In-app purchases:** none.
- **Data safety / App privacy:** no account; no personal data collected or shared. Location is used **only on the device** (zone suggestion, Qibla, mosque sorting) and never sent. Preferences stay on the device. The app downloads public settings and the mosque list from the Muslim Lanka server; standard server logs (IP address, time) are kept briefly by the hosting providers.
- **Permissions:** location (while using), notifications, exact alarms (Android), run at startup (Android, to restore reminders after a restart).

## 5. Privacy policy (draft for review)

> **Muslim Lanka – Privacy Policy** (effective [date])
>
> Muslim Lanka is a free prayer-times app for Sri Lanka. It has no accounts and no advertising.
>
> **Location.** If you allow it, the app uses your phone's location on the device to suggest your ACJU prayer zone, show the Qibla direction and sort nearby mosques. Your location is not sent to us or to anyone else.
>
> **Your settings.** Your zone, language, reminder choices and any prayer times you adjust are stored only on your phone. Uninstalling the app deletes them.
>
> **Notifications.** Prayer reminders are scheduled on your phone. We do not send push messages.
>
> **Information from our server.** The app downloads public information (app announcements and the mosque directory) from our server. Like most websites, our hosting providers (Vercel and Supabase) briefly keep standard technical logs such as IP address and time of request, for security and reliability. We do not use them to identify you.
>
> **Prayer times.** Times come from the All Ceylon Jamiyyathul Ulama (ACJU) published timetables. Muslim Lanka is independent and not endorsed by ACJU. Please check your local mosque for the final word.
>
> **Children.** The app is suitable for all ages and collects no personal information from anyone.
>
> **Contact.** [support email]
