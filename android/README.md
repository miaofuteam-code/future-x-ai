# Android preview 5.0

Android WebView wrapper, application ID `com.miaofuteam.futurexai.preview` for debug builds, Android 8.0+ (API 26), Java 17, compile and target API 35. The icon and launcher entry are native. The app loads the existing live HTTPS GitHub Pages interface, so it requires internet for startup and AI inference; it is not a separately trained AI or offline app.

## Build and test
GitHub Actions `FUTURE X Android Preview` builds on main pushes that affect Android sources/workflow, or manual dispatch. Uses a standard Linux hosted runner, pinned Gradle/AGP, unit tests for navigation/export policies, APK signature verification and SHA-256 checksum, and an emulator smoke test. Download the artifact named `FUTURE-X-AI-5.0-Android-Preview` from the successful build job. The ZIP includes the debug APK and checksum. Artifact retention is 3 days.

Locally with Android SDK 35, JDK 17 and Gradle 8.11.1:
```sh
cd android
gradle :app:testDebugUnitTest :app:assembleDebug
```

## Features and boundaries
- Native launcher, original blue orb and existing 5.0 web interface.
- Android document-picker for Excel/CSV and images. Original local transaction calculations remain in the WebView; image recognition sends only the explicitly chosen image to Workers AI.
- Origin-bound, main-frame-only WebMessage bridge for report exports via Android's document creation picker, native speech recognizer and text-to-speech. No unrestricted filesystem, overlay, camera, contacts, bank or other broad permissions. The device's speech services and languages must be available.
- HTTPS only, restricted top-level navigation, no SSL bypass, no injected general-purpose Java interface. Direct web browser use remains unchanged.
- Debug preview signing only; each fresh hosted runner may generate a different debug key, so updates may require uninstall/reinstall (which deletes local app data). Do not use a public debug key or the preview build for mass distribution. For a stable release, use an owner-controlled release key held in secure GitHub secrets or an appropriate secure signing workflow.
- This is not an offline app, Play Store listing, or system-wide overlay; user account/authentication and public AI quota abuse remain unresolved. A successful smoke test verifies startup/display, not every Android device feature. Test document import, save, voice and AI on a real device before distribution.
