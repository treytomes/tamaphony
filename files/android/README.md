# Tamaphony Android app (Issue #14)

Tamaphony is available as an independent Android app. This folder holds the
Android shell, the build helper and the build/test plan. The release signing
key is held privately by the owner outside the repository.

## Decision

**Shell: small WebView shell that bundles the game files.**

- `MainActivity.java` is a full-screen WebView. At build time Gradle copies the
  published game files from `files/tamaphony` into `assets/www` (page,
  `rules.js`, `rules.json`, `simulation.js`, `save_files.js`, `sfx.js`, `manifest.webmanifest`, 5 icons and 126
  sprites). `sw.js` and `android.html` are left out.
- The shell serves those files from the local HTTPS origin
  `https://appassets.androidplatform.net/` (entry `/lcd-demo.html`). No remote
  content is loaded.
- A Trusted Web Activity was not used: it needs a Digital Asset Links file on
  the site's domain root and a real browser install. A native rewrite was not
  used: the game rules, sounds and sprites already live in the web app and stay
  in one place (`files/tamaphony`).
- App facts: name Tamaphony, package `com.treytomes.tamaphony`, version 2.1.0
  (versionCode 7), minSdk 24 (Android 7.0), compileSdk/targetSdk 35, label
  Tamaphony, launcher activity `MainActivity`.
- No permissions. The app has no INTERNET permission, no network requests, no
  ads, no analytics and no accounts. `allowBackup` is false, so the save stays
  on the device.
- Offline play: all assets are inside the APK.

### Save file handoff (Issue #44)

Save files use the system file picker and stay offline. For loading, `MainActivity.java`
overrides `onShowFileChooser` and opens `ACTION_OPEN_DOCUMENT` with local files only; the
chosen document goes to the page's file input. For saving, the page calls the small
`TamaphonyFiles.saveFile(name, text)` JavaScript bridge, which opens
`ACTION_CREATE_DOCUMENT` and writes the UTF-8 text to the chosen document. The bridge only
hands file text between the WebView and the system picker: format, validation, migration,
preview, recovery copies and rollback logic stay in JavaScript (`save_files.js` and
`lcd-demo.html`). No permission, network access or storage logic is added to the native shell.

- Saving: DOM storage is on; the pet saves to `localStorage` as on the web.
  On pause the shell sends a `pagehide` event so the pet saves before the
  WebView pauses. A killed app reloads through the normal save and offline
  catch-up (R29).
- Sound: Web Audio starts after the first tap
  (`mediaPlaybackRequiresUserGesture` is true), like the web app.
- full screen: the app is always immersive (status and navigation bars hidden,
  edge to edge, shortEdges cutout mode). The page hides its own Full screen
  button when the browser has no Fullscreen API.
- The game page shows the Android download link only in browsers; the shell
  adds the class `in-android-app` after the page loads and the link hides.
  In version 2.1.0 the download link sits in the top menu (Download for
  Android) and hides the same way; Sprite demo stays. The rest of the game
  page uses the normal app shell (R55, Issue #26).

## Clean-key v2.0.0 release

The old key that signed v1.0.0 through v1.4.0 was in the public repository with
its password. It is compromised and retired. The old keystore files and old APK
build files are removed from the current tree.

Version 2.0.0 is a fresh install:

- The package stays `com.treytomes.tamaphony`, but the signing key is new.
- There is no bridge release, no save export/import and no migration from old
  installs.
- Uninstall any old Tamaphony app before installing v2.0.0. Android rejects an
  update with a different certificate. The old saved pet, angel memories and
  sound setting are deleted. This is expected.
- The old APK downloads are withdrawn. Do not publish or link the old APKs as
  current downloads.
- The download page shows **signing pending** until a signed APK is built and
  `publish_apk.py` updates it. The v2.0.0 clean-key release used asset
  `tamaphony-2.0.0.apk`; the next release is `v2.1.0`, asset
  `tamaphony-2.1.0.apk`.

### Signing key storage

The new release key is created and held by the owner outside the repository:

- Keystore file: `tamaphony-release-v2.keystore` (PKCS12, RSA 4096).
- Alias: `tamaphony-release-v2`.
- Keep the keystore and password in the owner's password manager and in
  encrypted offline backups.
- For automated releases, use the protected GitHub release environment named
  `release`, with the owner as required reviewer. Store these secrets there:
  - `ANDROID_KEYSTORE_BASE64` — the keystore file, base64 encoded.
  - `ANDROID_KEYSTORE_PASSWORD` — the keystore password.
  - `ANDROID_KEY_PASSWORD` — the key password.
- Store these non-secret environment variables:
  - `ANDROID_KEY_ALIAS` — `tamaphony-release-v2`.
  - `ANDROID_RELEASE_SIGNER_SHA256` — the new certificate SHA-256, lower-case
    hex.
- Keep the key files and passwords out of the repository, issues, logs,
  artifacts and chat.
- The release job checks that the built APK signer equals
  `ANDROID_RELEASE_SIGNER_SHA256`, rejects the retired signer
  `c8ff93...c4e7`, runs `publish_apk.py`, and deletes the temporary key file.
- `publish_apk.py` reads the signer from the built APK, not from a keystore
  file in the repository.

The old key copy in Git history is not used. Do not rewrite history as a
security fix; the old key is public and permanently retired.

## Normal build without release keys

Normal builds do not use or need the release key.

```sh
cd files/android
./gradlew assembleDebug
```

`.github/workflows/android.yml` runs this debug build, checks the package,
version, no permissions and 138 assets, runs `audit_rules.py`, and uploads the
debug APK. It has no release secrets.

`assembleRelease` signs only when all four environment values are supplied
from outside the repository:

```sh
export TAMAPHONY_KEYSTORE=/path/outside/repo/tamaphony-release-v2.keystore
export TAMAPHONY_KEYSTORE_PASSWORD='...'   # set in the shell; never commit
export TAMAPHONY_KEY_ALIAS=tamaphony-release-v2
export TAMAPHONY_KEY_PASSWORD='...'
cd files/android
./gradlew assembleRelease
python3 publish_apk.py
```

Without those values, `assembleRelease` stays unsigned. Do not add a fallback
key or committed `keystore.properties`.

## Publish decision

**Direct APK download now; Google Play later.**

- The signed release APK is attached to GitHub release `v2.1.0` as
  `tamaphony-2.1.0.apk` and is kept in `files/android/dist/` with
  `BUILD-INFO.json` (size, SHA-256, signer, bundled assets) after publishing.
- `files/tamaphony/android.html` is the download page. It shows pending
  signing until `publish_apk.py` fills the file size, SHA-256 and download
  link from the signed APK.
- Google Play comes later. It needs the owner's Play Console account, a
  one-time fee, a store listing and review, and Play App Signing. Use the new
  private key as the upload key and keep it out of the repository.

### Store items

| Item | Where |
| --- | --- |
| App name | Tamaphony |
| Icon | `files/tamaphony/icons/icon-512.png` and launcher mipmaps from `icons/icon-maskable-512.png` |
| Screenshots | `files/tamaphony/play-mode-egg-mobile.png`, `play-mode-lesson-mobile.png`, `play-mode-v2-mobile.png`, `pwa-offline-child.png` |
| Privacy note | `files/android/PRIVACY.md` and the Privacy note on `android.html` |
| Signing key | Private key held by the owner outside the repository (alias `tamaphony-release-v2`) |
| Signing storage | Owner password manager and encrypted offline backups; protected GitHub environment `release` for the release job |

## Build and publish locally

Needs JDK 17 and the Android SDK with platform 35 and build-tools 35.0.0.

```sh
cd files/android
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
./gradlew assembleDebug   # normal build; no release key
```

After the owner supplies the new key outside the repository:

```sh
cd files/android
./gradlew assembleRelease
python3 publish_apk.py
```

`publish_apk.py` reads the signer with `apksigner`, copies the APK to
`dist/tamaphony-2.1.0.apk`, writes `dist/BUILD-INFO.json`, and fills the size,
SHA-256 and download state on `files/tamaphony/android.html`.

`.github/workflows/release.yml` builds the signed APK through the protected
`release` environment and publishes the release. A `v*` tag must match
`versionName` and `versionCode` in `rules.json` and `build.gradle`.

## Test

The v2.1.0 APK is built by the release workflow from tag `v2.1.0`. The v2.0.0
clean-key release is published; a fresh-install phone check is still pending.

Historical check of the v1.4.0 build (old key, retired):

- `./gradlew assembleRelease` built the signed release APK.
- `aapt2 dump badging`: package `com.treytomes.tamaphony`, versionName 1.4.0,
  versionCode 5, minSdk 24, targetSdk 35, label Tamaphony, launcher activity
  `MainActivity`, no permissions.
- `apksigner verify` passed with APK Signature Scheme v2. The old signer is
  retired and must not appear in a new release.
- The APK held 136 assets (page, rules, sound engine, manifest, 5 icons,
  126 sprites).
- Android 11 (API 30, x86_64) emulator: the old signed APK installed and
  `MainActivity` started. Full interaction checks inside the Android WebView
  were not completed because the headless emulator became unstable on this
  VM. Repeat the checks on a real Android phone or a normal emulator.

What to check for release v2.1.0:

- [ ] `./gradlew assembleDebug` works with no release key.
- [ ] The protected release job builds with the new key and its signer matches
      `ANDROID_RELEASE_SIGNER_SHA256` (not the retired signer).
- [ ] `apksigner verify` passes with APK Signature Scheme v2.
- [ ] The APK asks for no permissions, holds 138 assets and matches
      `files/tamaphony`.
- [ ] On a phone: update v2.0.0 to v2.1.0 and confirm the saved pet stays.
- [ ] On a phone: uninstall an old-key app, install v2.1.0 fresh, hatch an egg,
      tap Feed, close and reopen the app, and confirm the pet is saved.
- [ ] Confirm offline start works and the Android download link is hidden in
      the app.
- [ ] Confirm the old-key APK cannot update the clean-key install.
- [ ] `audit_rules.py` passes and `android.html` shows the new APK size,
      SHA-256 and download link.
