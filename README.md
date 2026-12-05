# aimfiniti

**Small steps. Limitless possibilities.**  
**Live intentionally. Grow consistently.**

A 100% on-device, privacy-first, zero-AI **Personal Life Operating System** for **iOS**, **Android**, and **Web (PWA)** combining aligned goals, independent to-do lists, and a local calendar.

## Core Principles

- **100% Local-Only & Zero AI:** No accounts, no cloud servers, no analytics, and zero AI/LLM calls. All data stays strictly on your device (`localStorage`) with manual JSON backup & restore.
- **Goals vs. Everyday To-Dos:** Every `DailyGoal` anchors strictly to **Weekly → Monthly → Long-Term → Life Compass Pillar** (feeding progress roll-ups), while independent `TodoItem`s handle everyday errands with custom lists and priorities without distorting strategic progress.
- **Unified Today Dashboard & Local Calendar:** Answers *Where am I going?*, *What do I need to do?*, and *When will I do it?* across a calm Today dashboard and Day / Week / Month calendar views with opt-in local device reminders.
- **Calm, Adaptive Momentum:** Single-tap **Low-Energy Mode** filters out high-effort goals and tucks away lower-priority errands without guilt-driven streak penalties.
- **On-Device Voice Capture:** Captures spoken notes locally and routes them cleanly as either a linked Daily Goal, a quick General To-Do, or a Triage Tray item.

## Tech Stack

- **UI:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **PWA / Offline:** `vite-plugin-pwa` (Workbox service worker + iOS & Android home-screen icons)
- **Native Mobile:** Capacitor 7 (`ios/` Xcode project + `android/` Android Studio project, native haptics, adaptive status bar, Android hardware back-button support)

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Vite dev server on port 3000 |
| `npm run build` | Build production web + PWA bundle into `dist/` |
| `npm run lint` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run mobile:sync` | Build `dist/` and sync assets & plugins into `ios/` and `android/` |
| `npm run mobile:ios` | Open the native iOS project in Xcode |
| `npm run mobile:android` | Open the native Android project in Android Studio |

## Releasing to Apple App Store & Google Play

See [`MOBILE_STORE_RELEASE.md`](./MOBILE_STORE_RELEASE.md) for Xcode signing, Android App Bundle (`.aab`) generation, and on-device microphone permission notes.
