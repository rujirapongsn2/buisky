BuiSky v0.1.0 for Mac

Download `BuiSky-Mac.dmg`, open it, and drag `BuiSky.app` into Applications.

- Lightweight build (about 16 MB installed) without bundled local GGUF models or llama-server.
- Main model uses OpenRouter or another OpenAI-compatible API. Enter the API URL, key, and model in Settings.
- Voice recognition can use an external OpenAI-compatible transcription API, such as OpenThai 2.1 ASR.
- The optional Jev decision model uses a TypeSafe-compatible API (`/v1/systemone`).
- Automatic updates are disabled.
- Supports Thai voice commands.

For Macs with an Apple chip (M1 or newer), running macOS 13.3 or later.

The app is ad-hoc signed and is not notarized by Apple. If macOS blocks it the first time, open System Settings, go to Privacy & Security, and choose Open Anyway. Allow Accessibility, Screen Recording, and Microphone access when asked.

SHA-256 of `BuiSky-Mac.dmg`:
```
9374af00a7c329f71f236a71305be83b1cad67b063d1639246906003bf2d9070
```

BuiSky is derived from [kareem-g/swooplet](https://github.com/kareem-g/swooplet) and is licensed under the PolyForm Noncommercial License 1.0.0. Commercial use is not allowed without permission.
