#!/usr/bin/env bash
# One-time Debian nginx setup for the IronGrindr site.
# Adds the sites-enabled include when missing and removes leftover nonstandard installs.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/load-paths.sh
source "${ROOT_DIR}/scripts/load-paths.sh"

if [ "$(id -u)" -ne 0 ]; then
  echo "setup-nginx.sh must run as root."
  exit 1
fi

python3 - <<'PY'
from pathlib import Path

conf = Path("/etc/nginx/nginx.conf")
text = conf.read_text()
include_line = "include /etc/nginx/sites-enabled/*;"
if include_line not in text:
    backup = Path("/etc/nginx/nginx.conf.bak.irongrindr")
    if not backup.exists():
        backup.write_text(text)
    needle = "include /etc/nginx/conf.d/*.conf;"
    if needle in text:
        text = text.replace(needle, needle + "\n    " + include_line, 1)
    else:
        idx = text.rfind("}")
        if idx == -1:
            raise SystemExit("Could not find http block in /etc/nginx/nginx.conf")
        text = text[:idx] + "    " + include_line + "\n" + text[idx:]
    conf.write_text(text)
PY

rm -f "/etc/nginx/conf.d/${IRONGRINDR_NGINX_SITE_NAME}.conf"
rm -rf "/srv/nginx/${IRONGRINDR_NGINX_SITE_NAME}"
if [ -d /srv/nginx ] && [ -z "$(ls -A /srv/nginx 2>/dev/null || true)" ]; then
  rmdir /srv/nginx
fi

mkdir -p "${IRONGRINDR_NGINX_SITES_AVAILABLE}" "${IRONGRINDR_NGINX_SITES_ENABLED}"
echo "nginx sites-enabled include is ready"
