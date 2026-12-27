# Serenly
An independent, dark-mode personal reflection and general well-being educational web app. Run by Parvizul. Not affiliated with the reference Android app or its developer.

## Run locally
Serve this directory using a static web server, e.g. `python3 -m http.server 8080`, and open http://localhost:8080. No build process, credentials, paid services, analytics or server are required. Local files can be previewed, but microphone and offline installation require localhost or HTTPS and a supported browser.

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
Entries, recordings, profile and progress are stored on-device in browser local storage. No AI, account service, cloud synchronization or diagnostic algorithm is included. Recording requires explicit browser permission and is short, local-only; voice-to-text is not implemented. Reminders are in-app when opening Serenly, not device-level notifications. Import/export is manual, unencrypted, and requires confirmation before replacement. All educational content is free to read without gates or advertisements. This is a web app, not an Android APK.

### Added diary features
The independent `assets/daybook.js` module contains quick entries, custom activities/templates, goal tracking, search, calendar, year pixels, private photo gallery, statistics, exports and mindful pause. The `assets/private-backup.js` module implements passphrase-encrypted backup and restore (AES-GCM/PBKDF2). Run `node tests/encryption.cjs` in addition to the logic test. Live journal storage itself remains local browser storage, not an encrypted diary vault. Images are compressed locally, and photos/voice can use up browser storage; save failures are reported without claiming persistence. No external network receives these records.
