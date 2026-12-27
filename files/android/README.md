# Tamaphony Android app (Issue #14)

Tamaphony is available as an independent Android app. This folder holds the
Android shell, the signing key, the build helper and the build/test plan.

## Decision

**Shell: small WebView shell that bundles the game files.**

- `MainActivity.java` is a full-screen WebView. At build time Gradle copies the
  published game files from `files/tamaphony` into `assets/www` (page, `rules.js`,
  `rules.json`, `sfx.js`, `manifest.webmanifest`, 5 icons and 126 sprites).
  `sw.js` and `android.html` are left out.
- The shell serves those files from the local HTTPS origin
  `https://appassets.androidplatform.net/` (entry `/lcd-demo.html`). No remote
  content is loaded.
- A Trusted Web Activity was not used: it needs a Digital Asset Links file on
  the site's domain root and a real browser install. A native rewrite was not
  used: the game rules, sounds and sprites already live in the web app and stay
  in one place (`files/tamaphony`).
- App facts: name Tamaphony, package `com.treytomes.tamaphony`, version 1.4.0
  (versionCode 5), minSdk 24 (Android 7.0), compileSdk/targetSdk 35, label
  Tamaphony, launcher activity `MainActivity`.
- No permissions. The app has no INTERNET permission, no network requests, no
  ads, no analytics and no accounts. `allowBackup` is false, so the save stays
  on the device.
- Offline play: all assets are inside the APK.
- Saving: DOM storage is on; the pet saves to `localStorage` as on the web.
  On pause the shell sends a `pagehide` event so the pet saves before the
  WebView pauses. A killed app reloads through the normal save and offline
  catch-up (R29).
- Sound: Web Audio starts after the first tap
  (`mediaPlaybackRequiresUserGesture` is true), like the web app.
- Full screen: the app is always immersive (status and navigation bars hidden,
  edge to edge, shortEdges cutout mode). The page hides its own Full screen
  button when the browser has no Fullscreen API.
- The game page shows the Android download link only in browsers; the shell
  adds the class `in-android-app` after the page loads and the link hides.
  In version 1.4.0 the download link sits in the top menu (Download for
  Android) and hides the same way; Sprite demo stays. The rest of the game
  page uses the normal app shell (R55, Issue #26).

## Publish decision

**Direct APK download now; Google Play later.**

- The signed release APK is attached to GitHub release `v1.4.0` as
  `tamaphony-1.4.0.apk` and is also kept in `files/android/dist/` with
  `BUILD-INFO.json` (size, SHA-256, signer, bundled assets).
- `files/tamaphony/android.html` is the download page: install steps, file
  size, SHA-256, privacy note and Play status. The game page links to it.
- Google Play comes later. It needs the owner's Play Console account, a
  one-time fee, a store listing and review, and a private upload key with Play
  App Signing.

### Store items

| Item | Where |
| --- | --- |
| App name | Tamaphony |
| Icon | `files/tamaphony/icons/icon-512.png` and launcher mipmaps from `icons/icon-maskable-512.png` |
| Screenshots | `files/tamaphony/play-mode-egg-mobile.png`, `play-mode-lesson-mobile.png`, `play-mode-v2-mobile.png`, `pwa-offline-child.png` |
| Privacy note | `files/android/PRIVACY.md` and the Privacy note on `android.html` |
| Signing key | `files/android/keystore/tamaphony-release.keystore` (alias `tamaphony`, RSA 4096, PKCS12) |
| Signing settings | `files/android/keystore.properties` |

The keystore in this folder signs the direct-download APK. It lives in the
repository so builds stay reproducible and updates keep the same signature.
Before Google Play, create a private upload key (or use Play App Signing) and
keep it out of the repository.

## Build locally

Needs JDK 17 and the Android SDK with platform 35 and build-tools 35.0.0.

```sh
cd files/android
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
./gradlew assembleRelease
python3 publish_apk.py
```

`publish_apk.py` copies the APK to `dist/tamaphony-1.4.0.apk`, writes
`dist/BUILD-INFO.json` and fills the size and SHA-256 on
`files/tamaphony/android.html`.

`.github/workflows/android.yml` runs the same build, runs the audit and uploads
the APK as an artifact. On a `v*` tag it attaches the APK and `BUILD-INFO.json`
to the GitHub release.

## Test

What was checked (see `RULES.md` for the full record):

- `./gradlew assembleRelease` builds the signed release APK.
- `aapt2 dump badging`: package `com.treytomes.tamaphony`, versionName 1.4.0,
  versionCode 5, minSdk 24, targetSdk 35, label Tamaphony, launcher activity
  `MainActivity`, no permissions.
- `apksigner verify`: verifies with APK Signature Scheme v2; signer SHA-256
  `c8ff93666f558bdbb89fb9fe77ee26e8c0e9975a2226ff6446a482ae12ffc4e7`.
- The APK holds 136 assets (page, rules, sound engine, manifest, 5 icons,
  126 sprites). `audit_rules.py` compares every bundled asset with
  `files/tamaphony` and checks `BUILD-INFO.json`, `android.html` and the dist
  APK hash.
- Android 11 (API 30, x86_64) emulator: the signed release APK installs and
  `MainActivity` starts. The first build crashed at launch on API 30
  (`PhoneWindow.getInsetsController()` NullPointerException because full screen
  was set before the decor view existed); the fix moves `enterImmersive()`
  after `setContentView()` and uses the decor view's controller. After the
  fix, WebView loaded `https://appassets.androidplatform.net/lcd-demo.html`
  (title "Tamaphony · Play and sprite demo", Android System WebView 83).

What was not checked:

- Full interaction checks inside the Android WebView (sound unlocked by a tap,
  saving across a cold start, offline start, full-screen viewport, hidden
  Android link) were not completed. On this small headless VM the
  software-rendered emulator became unstable (system UI ANR, hard CPU load,
  QEMU watchdog hang) after the app launched. Repeat these checks on a real
  Android phone or a normal emulator before Google Play.

Manual test steps on a phone:

1. Install the APK with no Wi-Fi and no mobile data; the game must start and
   hatch an egg.
2. Tap Feed or the pet; a chip sound must play and the speaker button must
   toggle sound.
3. Feed, wait for the save, close the app from the app switcher, reopen it; the
   pet must keep its Care, Joy and stage.
4. Check that the status and navigation bars are hidden and the top bar reaches
   the top edge.
5. Check that the "Tamaphony for Android · download the APK" link is not shown
   in the app, and that it is shown in a mobile browser on the web page.
