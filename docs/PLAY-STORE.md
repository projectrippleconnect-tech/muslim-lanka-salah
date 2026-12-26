# Google Play: rules, answers and steps

Checked against Google's published rules on 2026-12-25. App `lk.muslimlanka.salah`, version 1.0.0 (code 6201), built from `mobile/`.
This replaces the Google Play parts of `docs/STORE-SUBMISSION.md`.

## 1. Rules and where the app stands

| Google's rule | App |
|---|---|
| New apps target Android 16 (API 36) | Done: Capacitor 8, target 36. `mobile/scripts/check-apk.sh` fails the build otherwise |
| Upload an App Bundle (.aab) signed with an upload key | Built unsigned on every PR. Signed by `android-release.yml` once the owner adds the key |
| Privacy policy at a public address and inside the app | In the app (Discover → Privacy policy). Public page `bridge-v20/privacy.html` → `/privacy`, **needs a Vercel production deploy** |
| Data safety form, accurate | Answers in section 3 |
| Only permissions the app needs | Location (while in use), camera, notifications, exact alarms, start after restart. CI fails on any other |
| Exact alarms: `USE_EXACT_ALARM` is only for alarm and calendar apps | We use `SCHEDULE_EXACT_ALARM`, which the user allows in settings. Reminders still arrive without it, but may be late |
| Government information needs source links, and a statement that the app is not a government app | In About, on the LIVE tab and in the store text below. Never use "official" in the title or screenshots |
| News apps declare themselves | Do not choose the News category or call the app a news app. Answer "No" to the news declaration |
| No misleading or broken features | Section 2 |
| Personal developer accounts: 12 testers for 14 days in a row before release | Owner (section 5) |

## 2. Fixed for the store build

Quran, Ask a Scholar, the boycott check, brand reports and the Quran font called an address inside the app and failed; the camera
had no permission and Android's WebView has no dependable barcode reader (now bundled, ZXing); sharing and backup files did nothing;
refreshing prayer reminders deleted planner reminders; the Friday reminder switch did nothing; the back button closed the app; some texts
described the website. On Android 14+ reminders were not set until the user came back from a settings page that opened by itself; now they
are set at once, and exact timing is offered by a button. LIVE could stay hidden for 15 minutes on a slow first open.

## 3. Play Console answers (App content)

- **Privacy policy:** `https://muslim-lanka-live.vercel.app/privacy`
- **App access:** everything is available without a login. **Ads:** none. **Advertising ID:** no.
- **Government app:** no. **News app:** no. **Financial features:** none. **Health features:** none.
- **Target audience:** 13–15, 16–17 and 18+. (Including under 13 brings in the stricter Families rules.)
- **Content rating:** no violence, sex, drugs or gambling. "Users can interact or share content": answer **yes**, because a brand name typed for a barcode can be shown to others.
- **Data safety:** encrypted in transit: yes. Users can ask for deletion: yes, by email. No data sold or used for advertising. Declare:

| Data type | Why declared | Collected | Purpose |
|---|---|---|---|
| Approximate location | Map pictures of the area on screen are requested from MapTiler. GPS itself is never sent | Yes, optional | App functionality |
| Other user-generated content | Facility suggestions, brand names, mistake reports | Yes, optional | App functionality |
| In-app search history | Barcodes and Ask a Scholar searches are sent to get an answer; not stored with a person | Yes, processed for the request only | App functionality |
| Device or other IDs | A random code made by the app, stored as a hash with reports | Yes, optional | Fraud prevention and security |

  If label reading by photo is ever switched on (an AI key on the server), add **Photos** (optional, processed for the request only) first.
- **Exact alarm:** if asked, "Prayer time reminders that the user switches on must arrive at the minute of prayer."

## 4. Store listing

- **Name:** Muslim Lanka: Prayer Times
- **Short description:** Prayer times, Qibla, mosques and halal guide for Sri Lanka. Free, no ads.
- **Category:** Lifestyle. **Graphics:** `mobile/store/` (icon 512, feature graphic, phone screenshots).
- **Full description:**

> Muslim Lanka brings together what Sri Lankan Muslims need each day, in English, Tamil and Sinhala. Free, with no ads and no account.
>
> PRAYER TIMES: ACJU timetable times for your zone, with a countdown and reminders before and at each prayer, even when the app is closed. Works offline.
> QIBLA: a live compass, and a camera view that shows the direction.
> MOSQUES NEAR YOU: a map-based list across Sri Lanka, with facilities confirmed by the community.
> HALAL GUIDE: scan a barcode or search a brand to see its status in the Halal Assessment Council directory (hac.lk).
> QURAN AND TOOLS: Quran with translation and recitation, duas, zakat calculator, Hajj and Umrah guide, a private Fajr tracker and a day planner built around prayer times.
> LIVE NOTICES: public notices and news for your district, each showing its publisher with a link to the original.
>
> PRIVATE BY DESIGN: your settings and records stay on your phone. Your GPS position is never sent to our server.
>
> IMPORTANT: Muslim Lanka is an independent app. It is not affiliated with or endorsed by any government body, ACJU or HAC. Government notices come from public websites, including: https://muslimaffairs.gov.lk · https://www.dmc.gov.lk · https://www.health.gov.lk · https://www.immigration.gov.lk · https://labourdept.gov.lk · https://www.ird.gov.lk · https://www.customs.gov.lk · https://www.pucsl.gov.lk · https://www.ntc.gov.lk. Please confirm prayer times with your local masjid.

## 5. Owner steps

1. **Play developer account** (US$25 once, own name and ID, a card that is not prepaid): https://play.google.com/console/signup. **Owner chose a personal account (26 Dec 2026), so find 12 or more testers with Android phones and Google accounts now.** *Organisation* needs a D-U-N-S number (free, up to 30 days) and skips the 12-tester rule. *Personal* is quicker to open but needs 12 testers opted in for 14 days in a row.
2. **Confirm the public contact email** in `data/privacy-policy.json`, then approve the merge and the Vercel deploy that publishes `/privacy`.
3. **Upload key**, on a computer with Java. Keep the file and password safe, never in chat or the repo:
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`
   Then GitHub → Settings → Secrets and variables → Actions: `ANDROID_KEYSTORE_BASE64` (the file as base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`), `ANDROID_KEY_PASSWORD`.
4. Run **Android store release** in the Actions tab, download the `.aab`, and upload it to a closed test in Play Console.
5. **Try it on a real phone** before release: Qibla direction, reminders at the exact minute with the app closed and after a restart, scanning in a shop.

For every later upload, raise `androidVersionCode` in `mobile/package.json`; Google refuses a number used before.

## 6. Review risks to know about

- **Boycott check.** Google removed the "No Thanks" boycott app in November 2023 over a sentence in its description and restored it days later after the wording changed. Keep our wording factual and sourced, and keep the feature out of the store description and screenshots.
- **Content of others.** IslamQA is links only while permission is sought. The HAC directory is copied from its public site without a formal agreement. Written permission from HAC would remove the risk of a complaint.
- **Brand names typed by people** can be shown to others after a scan. There is no word filter yet; reports go to the owner.
