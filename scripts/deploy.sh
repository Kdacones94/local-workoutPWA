#!/usr/bin/env bash
# IronGrindr optional container deploy helper.
# Usage: ./scripts/deploy.sh [docker|compose]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

TARGET="${1:-help}"

case "${TARGET}" in
  docker)
    echo "Building standalone PWA container..."
    docker build -f docker/Dockerfile -t irongrindr-pwa:latest .
    docker run -d --name irongrindr_pwa -p 3000:80 --restart unless-stopped irongrindr-pwa:latest
    echo "IronGrindr PWA is live at http://localhost:3000"
    ;;
  compose)
    echo "Starting PWA + optional FastAPI companion..."
    docker compose -f docker/docker-compose.yml up -d --build
    echo "IronGrindr PWA is live at http://localhost:3000"
    echo "Optional companion API is live at http://localhost:8000"
    ;;
  *)
    echo "Usage: ./scripts/deploy.sh [docker|compose]"
    echo "  docker   - Build and run the standalone Nginx PWA container"
    echo "  compose  - Build and run the PWA plus optional FastAPI companion"
    exit 1
    ;;
esac
