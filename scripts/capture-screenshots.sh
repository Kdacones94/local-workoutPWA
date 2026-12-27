#!/usr/bin/env bash
# Capture the standard IronGrindr screens used for production comparison.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${1:-${ROOT_DIR}/release/screenshots}"
URL="${2:-http://127.0.0.1:4173}"
CHROME="${CHROME:-google-chrome}"

mkdir -p "${OUT_DIR}"

if ! command -v "${CHROME}" >/dev/null 2>&1; then
  echo "Chrome is required to capture screenshots."
  exit 1
fi

capture() {
  local name="$1"
  local target="$2"
  "${CHROME}" --headless --disable-gpu --no-sandbox --window-size=1280,800 \
    --screenshot="${OUT_DIR}/${name}.png" "${target}" >/dev/null 2>&1
}

capture workout "${URL}/?tab=workout"
capture history "${URL}/?tab=history"
capture exercises "${URL}/?tab=exercises"
capture analytics "${URL}/?tab=analytics"
capture settings "${URL}/?tab=settings"

echo "Wrote screenshots to ${OUT_DIR}"
