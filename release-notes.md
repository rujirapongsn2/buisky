BuiSky v0.1.2 for Mac

**What's new:**
- Fixed the Settings page: the labels Required, Optional, and Add-on no longer overlap the section headings, and the Save, Test, and Allow buttons have their button style again.
- The new BuiSky app icon: a smiling blue cloud on an orange background with a blue "S" in a white circle at the lower right.

Download `BuiSky-Mac-ui-fix.dmg`, open it, and drag `BuiSky.app` into Applications. If an older BuiSky is already installed, quit it first and replace it.

- Lightweight build (about 16 MB installed) without bundled local GGUF models or llama-server.
- Main model uses OpenRouter or another OpenAI-compatible API. Enter the API URL, key, and model in Settings.
- Voice recognition can use an external OpenAI-compatible transcription API, such as OpenThai 2.1 ASR.
- The optional Jev decision model uses a TypeSafe-compatible API (`/v1/systemone`).
- Automatic updates are disabled.
- Supports Thai voice commands.

For Macs with an Apple chip (M1 or newer), running macOS 13.3 or later.

The app is ad-hoc signed and is not notarized by Apple. If macOS blocks it the first time, open System Settings, go to Privacy & Security, and choose Open Anyway. Allow Accessibility, Screen Recording, and Microphone access when asked.

SHA-256 of `BuiSky-Mac-ui-fix.dmg`:
```
36718fed0c1ae92324d34763544cd30cb4f9fdcf3425b3e9f49dafd6f67fb1b0
```

The previous release [v0.1.0](https://github.com/rujirapongsn2/buisky/releases/tag/v0.1.0) with `BuiSky-Mac.dmg` remains available. That file is from before the icon change and the Settings fix.

BuiSky is derived from [kareem-g/swooplet](https://github.com/kareem-g/swooplet) and is licensed under the PolyForm Noncommercial License 1.0.0. Commercial use is not allowed without permission.
