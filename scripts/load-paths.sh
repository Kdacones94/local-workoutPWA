#!/usr/bin/env bash
# Load IronGrindr storage-location variables from conf/paths.env.
# Existing environment variables win over the file.

ROOT_DIR="${ROOT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PATHS_FILE="${IRONGRINDR_PATHS_FILE:-${ROOT_DIR}/conf/paths.env}"
PATHS_EXAMPLE="${ROOT_DIR}/conf/paths.example.env"

resolve_path() {
  local value="$1"
  if [ -z "${value}" ]; then
    printf '%s\n' ""
    return
  fi
  case "${value}" in
    /*) printf '%s\n' "${value}" ;;
    *) printf '%s\n' "${ROOT_DIR}/${value}" ;;
  esac
}

ensure_paths_file() {
  if [ ! -f "${PATHS_FILE}" ] && [ -f "${PATHS_EXAMPLE}" ] && [ "${PATHS_FILE}" = "${ROOT_DIR}/conf/paths.env" ]; then
    cp "${PATHS_EXAMPLE}" "${PATHS_FILE}"
  fi
}

load_paths_file() {
  ensure_paths_file
  if [ ! -f "${PATHS_FILE}" ]; then
    echo "Missing storage path file: ${PATHS_FILE}"
    return 1
  fi

  local line key value
  while IFS= read -r line || [ -n "${line}" ]; do
    case "${line}" in
      ''|\#*) continue ;;
    esac
    key="${line%%=*}"
    value="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"
    key="${key#"${key%%[![:space:]]*}"}"
    value="${value%\"}"
    value="${value#\"}"
    if [ -z "${!key+x}" ]; then
      export "${key}=${value}"
    fi
  done < "${PATHS_FILE}"
}

load_paths_file

IRONGRINDR_DIST_DIR="$(resolve_path "${IRONGRINDR_DIST_DIR:-dist}")"
IRONGRINDR_PUBLIC_DIR="$(resolve_path "${IRONGRINDR_PUBLIC_DIR:-public}")"
IRONGRINDR_VENDOR_DIR="$(resolve_path "${IRONGRINDR_VENDOR_DIR:-vendor}")"
IRONGRINDR_APPLICATION_DIR="$(resolve_path "${IRONGRINDR_APPLICATION_DIR:-application}")"
IRONGRINDR_DOCS_DIR="$(resolve_path "${IRONGRINDR_DOCS_DIR:-docs}")"
IRONGRINDR_ICON_SOURCE="$(resolve_path "${IRONGRINDR_ICON_SOURCE:-application/IronGrindr.png}")"
IRONGRINDR_ICON_OUTPUT_DIR="$(resolve_path "${IRONGRINDR_ICON_OUTPUT_DIR:-application/icons}")"
IRONGRINDR_DOCS_ICON="$(resolve_path "${IRONGRINDR_DOCS_ICON:-docs/images/app-icon.png}")"
IRONGRINDR_VHOST_DIR="$(resolve_path "${IRONGRINDR_VHOST_DIR:-vhost/html}")"
IRONGRINDR_VHOST_BACKUP_DIR="$(resolve_path "${IRONGRINDR_VHOST_BACKUP_DIR:-vhost/html.backup}")"
IRONGRINDR_NGINX_CONF_SRC="$(resolve_path "${IRONGRINDR_NGINX_CONF_SRC:-conf/nginx.local.conf}")"
IRONGRINDR_NGINX_SITE_NAME="${IRONGRINDR_NGINX_SITE_NAME:-irongrindr}"
IRONGRINDR_NGINX_PARENT="${IRONGRINDR_NGINX_PARENT:-/var/www/${IRONGRINDR_NGINX_SITE_NAME}}"
IRONGRINDR_NGINX_ROOT="${IRONGRINDR_NGINX_ROOT:-${IRONGRINDR_NGINX_PARENT}/html}"
IRONGRINDR_NGINX_SITES_AVAILABLE="${IRONGRINDR_NGINX_SITES_AVAILABLE:-/etc/nginx/sites-available}"
IRONGRINDR_NGINX_SITES_ENABLED="${IRONGRINDR_NGINX_SITES_ENABLED:-/etc/nginx/sites-enabled}"
IRONGRINDR_NGINX_CONF_DST="${IRONGRINDR_NGINX_SITES_AVAILABLE}/${IRONGRINDR_NGINX_SITE_NAME}"
IRONGRINDR_NGINX_ENABLED_DST="${IRONGRINDR_NGINX_SITES_ENABLED}/${IRONGRINDR_NGINX_SITE_NAME}"
IRONGRINDR_NGINX_PORT="${IRONGRINDR_NGINX_PORT:-8080}"
DATABASE_FILE="${DATABASE_FILE:-irongrindr.db}"
IRONGRINDR_COMPANION_DATA_DIR="${IRONGRINDR_COMPANION_DATA_DIR:-/data}"
IRONGRINDR_COMPANION_DATABASE_FILE="${IRONGRINDR_COMPANION_DATABASE_FILE:-/data/irongrindr.db}"

export ROOT_DIR
export IRONGRINDR_DIST_DIR IRONGRINDR_PUBLIC_DIR IRONGRINDR_VENDOR_DIR
export IRONGRINDR_APPLICATION_DIR IRONGRINDR_DOCS_DIR
export IRONGRINDR_ICON_SOURCE IRONGRINDR_ICON_OUTPUT_DIR IRONGRINDR_DOCS_ICON
export IRONGRINDR_VHOST_DIR IRONGRINDR_VHOST_BACKUP_DIR
export IRONGRINDR_NGINX_SITE_NAME IRONGRINDR_NGINX_PARENT IRONGRINDR_NGINX_ROOT
export IRONGRINDR_NGINX_SITES_AVAILABLE IRONGRINDR_NGINX_SITES_ENABLED
export IRONGRINDR_NGINX_CONF_SRC IRONGRINDR_NGINX_CONF_DST IRONGRINDR_NGINX_ENABLED_DST
export IRONGRINDR_NGINX_PORT
export DATABASE_FILE IRONGRINDR_COMPANION_DATA_DIR IRONGRINDR_COMPANION_DATABASE_FILE

if [ "${BASH_SOURCE[0]}" = "$0" ] && [ "${1:-}" = "--print" ]; then
  cat <<EOF
Project root:                 ${ROOT_DIR}
Build output:                 ${IRONGRINDR_DIST_DIR}
Public assets:                ${IRONGRINDR_PUBLIC_DIR}
Vendor information:           ${IRONGRINDR_VENDOR_DIR}
Application information:      ${IRONGRINDR_APPLICATION_DIR}
Canonical icon:               ${IRONGRINDR_ICON_SOURCE}
Generated application icons:  ${IRONGRINDR_ICON_OUTPUT_DIR}
Docs icon:                    ${IRONGRINDR_DOCS_ICON}
Project document root:        ${IRONGRINDR_VHOST_DIR}
Virtual host backup:          ${IRONGRINDR_VHOST_BACKUP_DIR}
nginx site directory:         ${IRONGRINDR_NGINX_PARENT}
nginx document root:          ${IRONGRINDR_NGINX_ROOT}
nginx vhost source:           ${IRONGRINDR_NGINX_CONF_SRC}
nginx sites-available:        ${IRONGRINDR_NGINX_CONF_DST}
nginx sites-enabled:          ${IRONGRINDR_NGINX_ENABLED_DST}
nginx listen port:            ${IRONGRINDR_NGINX_PORT}
Companion SQLite file:        ${DATABASE_FILE}
Compose companion SQLite:     ${IRONGRINDR_COMPANION_DATABASE_FILE}
EOF
fi
