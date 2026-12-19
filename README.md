# Hasi – AI Personal Assistant (Gemini 3.8 Live)

Cross-platform Expo / React Native AI Personal Assistant powered by **Gemini 3.8 Live** (`models/gemini-3.8-live`) with real-time 16 kHz PCM voice input, 24 kHz PCM voice output, **Echo Guard**, **Session Resumption & Auto-Reconnect**, **Hey Hasi** wake word (Picovoice Porcupine on Android), **Background Foreground Service Notification**, **Android Keystore Encrypted Key Storage**, **Document Q&A**, **Phone Control**, **App Lock**, and **Safety Tools**.

## Quick Setup
1. Install dependencies (already managed with `pnpm`):
   - `pnpm run typecheck` to verify TypeScript.
   - `pnpm run start` / `pnpm run web` / `pnpm run build:apk` (EAS Android APK build).
2. Open **Settings → Personal**, paste your Google AI Studio **Gemini API Key**, and tap **Verify & Save Key**.
3. On **Home** or **Orb**, tap the **♥ Heart** button to start talking!

## Enabling "Hey Hasi" Wake Word (Android APK)
1. Create a free account at [console.picovoice.ai](https://console.picovoice.ai) and copy your **AccessKey**.
2. In the Picovoice Console → Porcupine, create a custom wake word:
   - Phrase: `Hey Hasi`
   - Language: `English`
   - Platform: **Android**
3. Download the `.ppn` file, rename it to `hey_hasi.ppn`, and place it at:
   `assets/hey_hasi.ppn`
   (The Expo config plugin `plugins/withHasiAndroid.js` automatically copies it to `android/app/src/main/assets/hey_hasi.ppn` during EAS/prebuild.)
4. Build the Android APK (`pnpm run build:apk`).
5. In the app: **Settings → Advanced → "Hey Hasi" (Wake Word)** → enter & save your **Picovoice AccessKey**.
6. Fix any ⚠️ items in **Settings → Advanced → Keep Alive When Screen Off** (Microphone, Notifications, Battery Optimization exemption).
7. On Xiaomi / Oppo / realme / vivo / Infinix phones, also enable **Autostart** and set Battery to **No restrictions** in system settings.
8. Toggle the **Hey Hasi** switch ON from **Home** or **Orb**.

## Verification Checklist
- [ ] Tapping ♥ connects and enters **Listening** without any system beep.
- [ ] Speaking in **Bengali / English / Hindi** replies in the same language.
- [ ] Tapping ♥ while Hasi is speaking immediately **interrupts** her voice and returns to **Listening**.
- [ ] Tapping ♥ while Listening / Connecting / Thinking stops cleanly and does not drop unexpectedly on long sessions (`sessionResumption` + `contextWindowCompression` + `goAway` reconnect).
- [ ] Airplane mode / offline shows a clear dismissible error banner without crashing.
- [ ] Mute / Unmute pauses mic uploads while keeping the live session open.
- [ ] Notification bar shows pinned status with Mute/Unmute & Stop controls during active voice / standby on Android.
- [ ] Wake-word sessions automatically end after the configured **Inactivity Timeout** (`0` = never), while ♥ sessions stay active until stopped manually.
