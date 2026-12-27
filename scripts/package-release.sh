#!/usr/bin/env bash
# Package verified, versioned release assets for an immutable tagged beta.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

VERSION="$(python3 - <<'PY'
import json
from pathlib import Path
print(json.loads(Path("package.json").read_text())["version"])
PY
)"
TAG="${GITHUB_REF_NAME:-v${VERSION}-beta.1}"
VERSION_LABEL="${TAG#v}"
ASSET_DIR="release/${TAG}"

bash ./scripts/verify-assets.sh

rm -rf "${ASSET_DIR}"
mkdir -p "${ASSET_DIR}"
tar -czf "${ASSET_DIR}/irongrindr-${VERSION_LABEL}-dist.tar.gz" -C dist .
cp release/manifest.json "${ASSET_DIR}/irongrindr-${VERSION_LABEL}-manifest.json"
cp release/checksums.txt "${ASSET_DIR}/irongrindr-${VERSION_LABEL}-checksums.txt"
cp release/irongrindr.sbom.json "${ASSET_DIR}/irongrindr-${VERSION_LABEL}.sbom.json"
if [ -d release/screenshots ]; then
  tar -czf "${ASSET_DIR}/irongrindr-${VERSION_LABEL}-screenshots.tar.gz" -C release screenshots
fi

echo "Packaged immutable release assets in ${ASSET_DIR}"
ls -1 "${ASSET_DIR}"
