#!/usr/bin/env bash
# Verify the built PWA, manifests, WASM runtime, and release metadata.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

python3 ./scripts/write-manifests.py
python3 ./scripts/generate-sbom.py

REQUIRED_FILES=(
  "dist/index.html"
  "dist/sw.js"
  "dist/manifest.webmanifest"
  "dist/manifest.json"
  "dist/pwa-192x192.png"
  "dist/pwa-512x512.png"
  "dist/pwa-maskable-512x512.png"
  "dist/apple-touch-icon.png"
  "dist/favicon.ico"
  "dist/sql-wasm.wasm"
  "dist/sql-wasm-browser.wasm"
  "release/manifest.json"
  "release/checksums.txt"
  "release/irongrindr.sbom.json"
)

for file in "${REQUIRED_FILES[@]}"; do
  if [ ! -f "${file}" ]; then
    echo "Missing required asset: ${file}"
    exit 1
  fi
done

python3 - <<'PY'
import hashlib
import json
from pathlib import Path

root = Path(".")
pwa = json.loads((root / "dist/manifest.json").read_text())
webmanifest = json.loads((root / "dist/manifest.webmanifest").read_text())
if pwa != webmanifest:
    raise SystemExit("dist/manifest.json does not match dist/manifest.webmanifest")
if pwa.get("short_name") != "IronGrindr":
    raise SystemExit("PWA manifest is not IronGrindr")

release = json.loads((root / "release/manifest.json").read_text())
for item in release["files"]:
    path = root / "dist" / item["path"]
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != item["sha256"]:
        raise SystemExit(f"Checksum mismatch: {item['path']}")

sbom = json.loads((root / "release/irongrindr.sbom.json").read_text())
names = [component.get("name", "") for component in sbom.get("components", [])]
if not any(name.endswith(".wasm") for name in names):
    raise SystemExit("SBOM does not include the SQLite WASM runtime")

for wasm in (root / "dist/sql-wasm.wasm", root / "dist/sql-wasm-browser.wasm"):
    if wasm.read_bytes()[:4] != b"\x00asm":
        raise SystemExit(f"{wasm} is not a WebAssembly binary")

print("Verified PWA assets, manifests, checksums, WASM runtime, and SBOM")
PY
