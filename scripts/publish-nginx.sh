#!/usr/bin/env bash
# Publish the built PWA into the project document root, then install that
# tree into the Debian nginx site directory.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/load-paths.sh
source "${ROOT_DIR}/scripts/load-paths.sh"

DIST_DIR="${IRONGRINDR_DIST_DIR}"
PROJECT_ROOT="${IRONGRINDR_VHOST_DIR}"
BACKUP_DIR="${IRONGRINDR_VHOST_BACKUP_DIR}"

run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif sudo -n true >/dev/null 2>&1; then
    sudo "$@"
  elif command -v pkexec >/dev/null 2>&1; then
    pkexec "$@"
  else
    echo "Need root privileges to write ${IRONGRINDR_NGINX_ROOT}."
    exit 1
  fi
}

if [ ! -f "${DIST_DIR}/index.html" ]; then
  echo "Build output is missing at ${DIST_DIR}. Run npm run build first."
  exit 1
fi

mkdir -p "${PROJECT_ROOT}"
if [ -d "${PROJECT_ROOT}" ] && [ "$(ls -A "${PROJECT_ROOT}" 2>/dev/null || true)" ]; then
  rm -rf "${BACKUP_DIR}"
  cp -a "${PROJECT_ROOT}" "${BACKUP_DIR}"
  echo "Backed up previous nginx files to ${BACKUP_DIR}"
fi

find "${PROJECT_ROOT}" -mindepth 1 -maxdepth 1 ! -name '.gitkeep' -exec rm -rf {} +
cp -a "${DIST_DIR}/." "${PROJECT_ROOT}/"
echo "Published IronGrindr PWA to ${PROJECT_ROOT}"

run_root bash "${ROOT_DIR}/scripts/install-nginx-site.sh"

echo "nginx document root ${IRONGRINDR_NGINX_ROOT}"
echo "Open http://localhost:${IRONGRINDR_NGINX_PORT}"
