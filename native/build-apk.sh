#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

rm -rf native-build
npx create-expo-app@latest native-build --template blank-typescript --yes
cp native/App.tsx native-build/App.tsx

cd native-build
npx expo install expo-image-picker expo-clipboard react-native-safe-area-context

node - <<'NODE'
const fs=require("fs");
const p=JSON.parse(fs.readFileSync("app.json","utf8"));
p.expo.name="Mini";
p.expo.slug="mini-native";
p.expo.version="1.0.0";
p.expo.android={...(p.expo.android||{}),package:"com.mini.ai"};
fs.writeFileSync("app.json",JSON.stringify(p,null,2)+"\n");
NODE

npx expo prebuild --platform android --non-interactive --clean
cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon

echo
echo "APK: $PWD/app/build/outputs/apk/debug/app-debug.apk"
