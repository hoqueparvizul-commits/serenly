# Serenly
An independent, dark-mode personal reflection and general well-being educational web app. Run by Parvizul. Not affiliated with the reference Android app or its developer.

## Run locally
Serve this directory using a static web server, e.g. `python3 -m http.server 8080`, and open http://localhost:8080. No build process, paid services, analytics or custom server are required for the local experience. Optional account sync requires an internet connection to the separately configured Firebase project. Local files can be previewed, but microphone and offline installation require localhost or HTTPS and a supported browser.

## Editable structure
- `index.html`: app shell and accessible navigation.
- `assets/style.css`: visual design system, responsive layout, colors and components.
- `assets/content.js`: all 25 original reflection check-ins and 16 courses / 66 lessons; edit content independently of logic. Keep clinically sensitive topics educational and non-diagnostic.
- `assets/app.js`: five primary tabs, navigation, journaling, lesson progress, test results, calendar, settings and validated backup.
- `assets/icon.svg`, `manifest.webmanifest`, `sw.js`: original brand icon, installable app metadata, offline shell.
- `tests/logic.cjs`, `tests/browser.cjs`: local state tests and actual-browser interaction tests.
- `REFERENCE-AUDIT.md`: time-based source-screen map and remaining differences.

## Contributing
Create a branch from main, edit only the relevant source file, run `node tests/logic.cjs` and open a pull request. For browser tests, install Playwright locally via `npm install --no-save playwright` and `npx playwright install chromium`, then run `node tests/browser.cjs`. GitHub Actions runs these checks at each push or pull request. Do not commit health data, personal backup files, account identifiers, private recording footage or access credentials. If new features change data schema, include a compatible migration and regression tests. Keep title and content independent; do not reproduce third-party assets, proprietary clinical instruments or medical advice.

## Privacy & present limits
Entries, recordings, profile and progress are kept in browser local storage by default. Optional verified Google sign-in and encrypted cross-device sync are described below. There is no AI or diagnostic algorithm. Recording requires explicit browser permission and is short; recordings stay on-device unless the user enables encrypted sync. Voice-to-text is not implemented. Reminders are in-app when opening Serenly, not device-level notifications. Import/export is manual and requires confirmation before replacement; plain JSON/CSV is readable, and an encrypted backup option is available. All educational content is free to read without gates or advertisements. This is a web app, not an Android APK.

### Added diary features
The independent `assets/daybook.js` module contains quick entries, custom activities/templates, goal tracking, search, calendar, year pixels, private photo gallery, statistics, exports and mindful pause. The `assets/private-backup.js` module implements passphrase-encrypted backup and restore (AES-GCM/PBKDF2). Run `node tests/encryption.cjs` in addition to the logic test. Live journal storage itself remains local browser storage, not an encrypted diary vault. Images are compressed locally, and photos/voice can use up browser storage; save failures are reported without claiming persistence. No external network receives diary records unless the user separately enables encrypted synchronization; only encrypted snapshots are uploaded in that case.

## Optional Google account and encrypted synchronization

Serenly uses a separate free Firebase project, Serenly Wellness, with only verified Google sign-in. The guest journal and each Google account's local journal use separate browser storage namespaces; the guest journal is never copied automatically. Sign-in alone sends no journal data. Unlock encrypted sync explicitly with a user-held passphrase. The active browser derives an AES-256-GCM key using PBKDF2-SHA256 (600,000 rounds); the passphrase and key never leave memory. The snapshot is encrypted before sending, with a fresh IV and UID/project/revision binding. Firestore stores only bounded ciphertext chunks and a small revision manifest. Atomic revision transactions and a real-time listener prevent silent cross-device overwrites; conflicts require an explicit choice. If the device is offline or over capacity, the full local data stays intact. Each new device must enter the same passphrase; lost passphrases cannot be recovered. Raw local browser caches are not an encrypted vault. The free snapshot cap is about 5.8MB encrypted data and cannot silently omit attachments. Settings support pause, sign-out, and explicit cloud-copy deletion. Firebase Authentication stores identity information; analytics and AI assistance are off.

Run `node tests/cloud.cjs` for synthetic account isolation and crypto/controller regression; `node tests/account-browser.cjs` for synthetic UI tests. `.github/tests/serenly-sync` contains the production-shaped owner-only security rules and an isolated emulator test. No real wellness data, credential, or backup belongs in GitHub. Public release of encrypted sync requires the actual emulator checks and exact restrictive rules in the separate Firebase project.

Google Sign-In button uses the unmodified official [Google identity brand asset](https://developers.google.com/identity/branding-guidelines).
