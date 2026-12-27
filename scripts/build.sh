#!/usr/bin/env bash
# ========================================================
# IronGrindr Workout Tracker - Production PWA Build Script
# ========================================================
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}====================================================${NC}"
echo -e "${BLUE}  IronGrindr Workout Tracker - PWA Production Build${NC}"
echo -e "${BLUE}====================================================${NC}"

# Step 1: Type Checking
echo -e "\n${YELLOW}[1/4] Running TypeScript validation...${NC}"
npm run lint
echo -e "${GREEN}✓ TypeScript validation passed without errors.${NC}"

# Step 2: Clean previous dist
echo -e "\n${YELLOW}[2/4] Cleaning previous build output...${NC}"
rm -rf dist
echo -e "${GREEN}✓ Previous output cleaned.${NC}"

# Step 3: Production Build
echo -e "\n${YELLOW}[3/4] Building production assets & service worker with Vite...${NC}"
npm run build
python3 ./scripts/write-manifests.py
echo -e "${GREEN}✓ Vite compilation and PWA service worker generation complete.${NC}"

# Step 4: Verification of PWA & SQLite WASM Artifacts
echo -e "\n${YELLOW}[4/4] Verifying PWA & SQLite WASM compliance...${NC}"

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
)

MISSING=0
for file in "${REQUIRED_FILES[@]}"; do
  if [ -f "$file" ]; then
    echo -e "  ${GREEN}✓ Found: $file${NC}"
  else
    echo -e "  ${RED}✗ Missing required artifact: $file${NC}"
    MISSING=$((MISSING + 1))
  fi
done

if [ $MISSING -gt 0 ]; then
  echo -e "\n${RED}Build verification failed: $MISSING required PWA/WASM file(s) missing!${NC}"
  exit 1
fi

echo -e "\n${GREEN}====================================================${NC}"
echo -e "${GREEN}✓ All PWA & SQLite WASM pre-flight checks passed!${NC}"
echo -e "${GREEN}  Output Directory: ./dist${NC}"
echo -e "${GREEN}  Service Worker:   ./dist/sw.js${NC}"
echo -e "${GREEN}  Web Manifest:     ./dist/manifest.webmanifest${NC}"
echo -e "${GREEN}  SQLite WASM:      ./dist/sql-wasm.wasm${NC}"
echo -e "${GREEN}====================================================${NC}"

if [ "${PUBLISH_NGINX:-}" = "1" ]; then
  echo -e "\n${YELLOW}Publishing static PWA files to local nginx root...${NC}"
  bash ./scripts/publish-nginx.sh
fi
