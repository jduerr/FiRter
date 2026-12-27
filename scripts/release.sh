#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
if [[ ${1:-v$version} != "v$version" ]]; then
  echo "Erwartet: v$version" >&2
  exit 1
fi
tools="${ANDROID_HOME:?ANDROID_HOME fehlt}/build-tools/37.0.0"
dir="${FIRTER_SIGNING_DIR:-$HOME/.local/share/firter/signing}"
cert=9010162a1095214384e506c0d7eb275bd35e6fa1a0fc6bdca020fcb5064be194
out="releases/v$version"
name="FiRter-$version.apk"

npm run lint
npm test -- --watch=false
npm run build
npx --no-install cap sync android
android/gradlew -p android assembleRelease
unsigned=android/app/build/outputs/apk/release/app-release-unsigned.apk
meta=$("$tools/aapt" dump badging "$unsigned")
[[ "$meta" == "package: name='de.whilecoffee.firterapp' "*"versionName='$version'"* ]]
[[ "$meta" != *application-debuggable* ]]
mkdir -p "$out"
stage=$(mktemp -d "$out/.build.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
"$tools/zipalign" -c -P 16 4 "$unsigned"
password=$(systemd-creds decrypt --user --name=firter-password "$dir/password.cred" -)
FIRTER_PASS="$password" "$tools/apksigner" sign --ks "$dir/firter.p12" --ks-key-alias firter \
  --ks-pass env:FIRTER_PASS --v4-signing-enabled false --out "$stage/$name" "$unsigned"
unset password
report=$("$tools/apksigner" verify --verbose --print-certs "$stage/$name")
echo "$report"
grep -Fx "Number of signers: 1" <<< "$report"
grep -Fx "V3.0 Signer: certificate SHA-256 digest: $cert" <<< "$report"
(cd "$stage" && sha256sum "$name" > "$name.sha256")
mv "$stage/$name" "$stage/$name.sha256" "$out/"
echo "Verifiziert: $out/$name"
