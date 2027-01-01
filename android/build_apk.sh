#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
BUILD_DIR="$ANDROID_DIR/build"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
BUILD_TOOLS="$SDK/build-tools/35.0.0"
PLATFORM_JAR="$SDK/platforms/android-35/android.jar"
OUT_APK="$ROOT/SurtoNaVila-v2.6.apk"
KEYSTORE="$ANDROID_DIR/surto-na-vila.keystore"
KEYSTORE_PASS="${SURTO_KEYSTORE_PASS:-}"
KEY_ALIAS="${SURTO_KEY_ALIAS:-surtonavila}"

if [ -z "$KEYSTORE_PASS" ]; then
  echo "ERROR: Set SURTO_KEYSTORE_PASS environment variable before running build_apk.sh." >&2
  exit 1
fi

echo "=== Copying dist/index.html into android/assets/www/ ==="
mkdir -p "$ANDROID_DIR/assets/www"
cp "$ROOT/dist/index.html" "$ANDROID_DIR/assets/www/index.html"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

echo "=== 1. aapt2 compile ==="
"$BUILD_TOOLS/aapt2" compile --dir "$ANDROID_DIR/res" -o "$BUILD_DIR/res.zip"

echo "=== 2. aapt2 link ==="
"$BUILD_TOOLS/aapt2" link \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -I "$PLATFORM_JAR" \
  -A "$ANDROID_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  -o "$BUILD_DIR/unsigned.apk" \
  "$BUILD_DIR/res.zip"

echo "=== 3. javac ==="
javac --release 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/com/surtonavila/game/R.java" \
  "$ANDROID_DIR/java/com/surtonavila/game/MainActivity.java"

echo "=== 4. d8 ==="
mapfile -t CLASS_FILES < <(find "$BUILD_DIR/classes" -name '*.class')
"$BUILD_TOOLS/d8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_DIR/dex" \
  "${CLASS_FILES[@]}"

echo "=== 5. Insert classes.dex preserving uncompressed resources.arsc ==="
python3 - <<PY
import zipfile, shutil
src = "$BUILD_DIR/unsigned.apk"
dst = "$BUILD_DIR/unsigned_with_dex.apk"
with zipfile.ZipFile(src, 'r') as zin, zipfile.ZipFile(dst, 'w') as zout:
    for info in zin.infolist():
        data = zin.read(info.filename)
        ct = zipfile.ZIP_STORED if info.filename == 'resources.arsc' else info.compress_type
        zi = zipfile.ZipInfo(info.filename)
        zi.compress_type = ct
        zi.external_attr = info.external_attr
        zout.writestr(zi, data)
    zout.write("$BUILD_DIR/dex/classes.dex", "classes.dex", compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(dst, 'r') as zchk:
    arsc = zchk.getinfo('resources.arsc')
    assert arsc.compress_type == zipfile.ZIP_STORED, f"resources.arsc must be ZIP_STORED, got {arsc.compress_type}"
    print("Verified resources.arsc is ZIP_STORED.")
PY

echo "=== 6. zipalign ==="
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unsigned_with_dex.apk" "$BUILD_DIR/aligned.apk"

echo "=== 7. Keystore + apksigner (v1+v2+v3) ==="
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass:env SURTO_KEYSTORE_PASS \
    -keypass:env SURTO_KEYSTORE_PASS \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Surto na Vila, OU=Game, O=SurtoNaVila, L=Sao Paulo, S=SP, C=BR"
fi

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass env:SURTO_KEYSTORE_PASS \
  --key-pass env:SURTO_KEYSTORE_PASS \
  --ks-key-alias "$KEY_ALIAS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

echo "=== 8. Verify APK ==="
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$OUT_APK"
"$BUILD_TOOLS/aapt2" dump badging "$OUT_APK" | head -n 20
ls -lh "$OUT_APK"
