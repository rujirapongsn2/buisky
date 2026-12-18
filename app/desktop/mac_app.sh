#!/bin/bash
# Makes BuiSky.app on a Mac.   ./mac_app.sh [--release] [--slim]
# SLIM=1 or --slim: build a lightweight external-provider app without bundling llama-server, GGUF models, or Earlybird voice files.
# SIGN: the name or number of a certificate in your keychain. With one, macOS remembers the permissions after the next build; without, they have to be given again.
# ENGINE: a folder with llama-server (llama.cpp b13368 or newer) to put into the app (ignored in --slim mode).
# MODEL: a folder with the two model files to put into the app (ignored in --slim mode).
set -e
cd "$(dirname "$0")/.."
kind=debug
slim="${SLIM:-0}"
for arg in "$@"; do
  case "$arg" in
    --release) kind=release ;;
    --slim) slim=1 ;;
  esac
done
cargo build -p buisky -j "${JOBS:-4}" $([ "$kind" = release ] && echo --release)
A="target/$kind/BuiSky.app"
rm -rf "$A"
mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources"
cp "target/$kind/buisky" "$A/Contents/MacOS/"
cp desktop/icons/icon.icns "$A/Contents/Resources/"
if [ "$slim" != "1" ]; then
  [ ! -d desktop/voice ] || cp -R desktop/voice "$A/Contents/Resources/"
  [ -z "$ENGINE" ] || cp -R "$ENGINE" "$A/Contents/Resources/engine"
  [ -z "$MODEL" ] || cp -R "$MODEL" "$A/Contents/Resources/models"
fi
V=$(sed -n 's/^  "version": "\(.*\)",/\1/p' desktop/tauri.conf.json)
cat > "$A/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>ai.buisky.app</string>
<key>CFBundleName</key><string>BuiSky</string>
<key>CFBundleDisplayName</key><string>BuiSky</string>
<key>CFBundleExecutable</key><string>buisky</string>
<key>CFBundleIconFile</key><string>icon.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$V</string>
<key>CFBundleVersion</key><string>$V</string>
<key>LSMinimumSystemVersion</key><string>13.3</string>
<key>LSUIElement</key><true/>
<key>NSHighResolutionCapable</key><true/>
<key>NSMicrophoneUsageDescription</key><string>BuiSky listens while you hold its key, so that you can say what to do.</string>
<key>NSAppleEventsUsageDescription</key><string>BuiSky opens the apps you ask for.</string>
</dict></plist>
P
if [ -d "$A/Contents/Resources/engine" ]; then find "$A/Contents/Resources/engine" -type f \( -name "*.dylib" -o -perm +111 \) -exec codesign --force --sign "${SIGN:--}" {} + ; fi
codesign --force --sign "${SIGN:--}" --identifier ai.buisky.app "$A"
codesign --verify --strict "$A" && echo "ready: $PWD/$A (slim=$slim)"
