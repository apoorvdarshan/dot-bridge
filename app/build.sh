#!/bin/zsh
set -euo pipefail

cd "${0:A:h}"
ROOT="$(cd .. && pwd)"
APP="${APP_OUTPUT_DIR:-$ROOT/build}/dot-bridge.app"

swift build -c release --arch arm64 --arch x86_64
BIN="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)/DotBridge"

if [[ -n "${APP_OUTPUT_DIR:-}" && -e "$APP" ]]; then
  echo "Refusing to overwrite $APP" >&2
  exit 1
fi
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/server"
cp "$BIN" "$APP/Contents/MacOS/DotBridge"
cp Info.plist "$APP/Contents/Info.plist"
cp icon-src/desk-dot.png "$APP/Contents/Resources/desk-dot.png"
cp AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
cp "$ROOT/server.mjs" "$ROOT/package.json" "$ROOT/package-lock.json" "$APP/Contents/Resources/server/"
(cd "$APP/Contents/Resources/server" && npm ci --omit=dev --ignore-scripts --silent)

codesign --force --deep --sign - "$APP"
echo "Built $APP"
