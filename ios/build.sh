#!/bin/bash
# Нужен Mac с Xcode. ios/build.sh → build/Perekup.ipa; ios/build.sh sim → приложение для симулятора
set -euo pipefail
cd "$(dirname "$0")/.."; sim=${1:-}
if [ "$sim" = sim ]; then sdk=iphonesimulator; target=$(uname -m)-apple-ios16.4-simulator; else sdk=iphoneos; target=arm64-apple-ios16.4; fi
app=build/$sdk/Payload/Perekup.app; rm -rf "build/$sdk"; mkdir -p "$app"
xcrun -sdk $sdk swiftc -O -parse-as-library -target $target ios/App.swift -o "$app/Perekup"
cp ios/Info.plist ios/icons/*.png "$app/"; bash ios/web.sh "$app/www"
if [ "$sim" = sim ]; then plutil -replace CFBundleSupportedPlatforms -json '["iPhoneSimulator"]' "$app/Info.plist"; codesign -s - "$app"
else plutil -convert binary1 "$app/Info.plist"; rm -f build/Perekup.ipa; (cd build/$sdk && zip -qr ../Perekup.ipa Payload); fi
