#!/usr/bin/env bash
# Install the built IronGrindr PWA into the Debian site directory and enable the vhost.
# This script must run as root. It stages the new document root, swaps it in, then reloads nginx.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/load-paths.sh
source "${ROOT_DIR}/scripts/load-paths.sh"

if [ "$(id -u)" -ne 0 ]; then
  echo "install-nginx-site.sh must run as root."
  exit 1
fi

VHOST_DIR="${IRONGRINDR_VHOST_DIR}"
SYSTEM_PARENT="${IRONGRINDR_NGINX_PARENT}"
SYSTEM_ROOT="${IRONGRINDR_NGINX_ROOT}"
SITE_NAME="${IRONGRINDR_NGINX_SITE_NAME}"
STAGE_ROOT="${SYSTEM_PARENT}/html.new"
PREV_ROOT="${SYSTEM_PARENT}/html.prev"
RENDERED_CONF="$(mktemp)"

cleanup() {
  rm -f "${RENDERED_CONF}"
}
trap cleanup EXIT

if [ ! -f "${VHOST_DIR}/index.html" ]; then
  echo "Project document root ${VHOST_DIR} does not contain index.html."
  exit 1
fi

case "${SYSTEM_ROOT}" in
  "${SYSTEM_PARENT}"/*) ;;
  *)
    echo "Document root ${SYSTEM_ROOT} must live inside the site directory ${SYSTEM_PARENT}."
    exit 1
    ;;
esac

if ! grep -qE 'include[[:space:]]+/etc/nginx/sites-enabled/' /etc/nginx/nginx.conf; then
  bash "${ROOT_DIR}/scripts/setup-nginx.sh"
fi

mkdir -p "${SYSTEM_PARENT}" "${IRONGRINDR_NGINX_SITES_AVAILABLE}" "${IRONGRINDR_NGINX_SITES_ENABLED}"
rm -rf "${STAGE_ROOT}"
mkdir -p "${STAGE_ROOT}"
cp -a "${VHOST_DIR}/." "${STAGE_ROOT}/"
rm -f "${STAGE_ROOT}/.gitkeep"
chmod -R a+rX "${STAGE_ROOT}"
chmod 755 "${STAGE_ROOT}"

awk -v root_path="${SYSTEM_ROOT}" -v port="${IRONGRINDR_NGINX_PORT}" '
  BEGIN { root_done = 0; listen_done = 0 }
  /^[[:space:]]*root[[:space:]]+/ && root_done == 0 {
    print "    root " root_path ";"
    root_done = 1
    next
  }
  /^[[:space:]]*listen[[:space:]]+/ && listen_done == 0 {
    print "    listen " port ";"
    listen_done = 1
    next
  }
  { print }
' "${IRONGRINDR_NGINX_CONF_SRC}" > "${RENDERED_CONF}"

cp "${RENDERED_CONF}" "${IRONGRINDR_NGINX_CONF_DST}"
chmod 644 "${IRONGRINDR_NGINX_CONF_DST}"
ln -sfn "../sites-available/${SITE_NAME}" "${IRONGRINDR_NGINX_ENABLED_DST}"

rm -rf "${PREV_ROOT}"
if [ -e "${SYSTEM_ROOT}" ] || [ -L "${SYSTEM_ROOT}" ]; then
  mv "${SYSTEM_ROOT}" "${PREV_ROOT}"
fi
mv "${STAGE_ROOT}" "${SYSTEM_ROOT}"

chmod 755 "$(dirname "${SYSTEM_PARENT}")" "${SYSTEM_PARENT}" "${SYSTEM_ROOT}"

if ! nginx -t; then
  rm -rf "${SYSTEM_ROOT}"
  if [ -e "${PREV_ROOT}" ]; then
    mv "${PREV_ROOT}" "${SYSTEM_ROOT}"
  fi
  echo "nginx configuration test failed; restored the previous document root."
  exit 1
fi

if command -v systemctl >/dev/null 2>&1; then
  systemctl reload nginx
else
  nginx -s reload
fi

rm -rf "${PREV_ROOT}"
echo "Published ${SYSTEM_ROOT}"
echo "Enabled ${IRONGRINDR_NGINX_ENABLED_DST} -> ${IRONGRINDR_NGINX_CONF_DST}"
