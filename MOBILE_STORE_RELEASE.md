# aimfiniti — Apple App Store (iOS) & Google Play (Android) Packaging Guide

**Small steps. Limitless possibilities. Live intentionally. Grow consistently.**

This project is pre-configured with **Capacitor** so the exact same 100% local-only, zero-AI React codebase packages into native iOS and Android binaries for the Apple App Store and Google Play Store.

## Prerequisites

- **iOS (Apple App Store):** macOS with Xcode 16+ and an Apple Developer account.
- **Android (Google Play):** Android Studio (Ladybug or newer) and a Google Play Console account.

---

## 1. Sync & Build Native Projects

The native `ios/` (Xcode) and `android/` (Gradle) folders are already generated and pre-configured with microphone and speech permissions for on-device voice capture.

After exporting this repository to your local machine:

```bash
npm install
npm run mobile:sync
```

---

## 2. Open Native IDEs & Release to Stores

- **Open in Xcode (iOS):** `npm run mobile:ios`
  - Select your Team under **Signing & Capabilities**, confirm Bundle Identifier (`app.aimfiniti.goals`), set your App Icon from `public/pwa-512x512.png`, and choose **Product → Archive** to upload to App Store Connect.
- **Open in Android Studio (Android):** `npm run mobile:android`
  - Configure your release keystore, confirm Application ID (`app.aimfiniti.goals`), and choose **Build → Generate Signed App Bundle (`.aab`)** to upload to Google Play Console.

---

## Native Enhancements Included Automatically

- **Tactile Haptics (`@capacitor/haptics`):** Gentle native haptics on goal completion, Low-Energy Mode toggling, and voice goal locking.
- **Adaptive Status Bar (`@capacitor/status-bar`):** Automatically matches the system status bar color to Standard Mode (`#F6F7F9`) and Low-Energy Mode (`#F2F6F4`).
- **Android Hardware Back Button (`@capacitor/app`):** Closes open sheets/modals or navigates back to the Today screen cleanly instead of exiting abruptly.

---

## 3. Automated Cloud Builds with Codemagic (`codemagic.yaml`)

This repository includes a ready-to-use `codemagic.yaml` with three workflows (`web-ci`, `ios-release`, and `android-release`) so you can build and publish to TestFlight and Google Play without needing a local Mac.

Configure these three items in your **Codemagic Dashboard** (never commit keys to Git):

1. **iOS App Store Connect Integration:** In Codemagic Team Settings → Integrations, add your App Store Connect API key and name the integration `aimfiniti_asc`.
2. **Android Keystore:** In Codemagic Code Signing Identities → Android keystores, upload your release `.jks`/`.keystore` file with reference name `aimfiniti_keystore` (wired automatically in `android/app/build.gradle`).
3. **Google Play Credentials:** In Codemagic Environment Variables, create a group named `google_play` with variable `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` containing your Google Play service account JSON.
