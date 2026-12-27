# Vendor information

This directory records the third-party pieces IronGrindr depends on. It is documentation for the local project, not a copy of `node_modules`.

## Runtime vendors

| Vendor | Role | Where it shows up |
| :--- | :--- | :--- |
| React 19 | UI runtime | `src/` |
| Vite 8 | Build and preview server | `vite.config.ts` |
| Tailwind CSS v4 | Styling | `src/index.css` |
| vite-plugin-pwa / Workbox | Installable PWA and offline file cache | `vite.config.ts`, `dist/sw.js` |
| sql.js | Embedded SQLite 3 WebAssembly | `public/sql-wasm.wasm` |
| nginx | Optional local static host | `nginx.local.conf`, `IRONGRINDR_NGINX_ROOT` |
| FastAPI | Optional companion API | `main.py`, `routers/`, `services/` |

## Hosting vendor notes

- Local nginx serves the built PWA as static files.
- Debian paths are derived from `IRONGRINDR_NGINX_SITE_NAME` in [`env/paths.env`](../env/paths.env).
- The machine site directory is `/var/www/irongrindr`.
- The machine document root is `/var/www/irongrindr/html`.
- The vhost is installed at `/etc/nginx/sites-available/irongrindr` and enabled from `/etc/nginx/sites-enabled/irongrindr`.
- Docker and Compose are the only optional container hosts.
- PHP is not part of this hosting path.

## Package lock

Exact resolved versions live in [`../package.json`](../package.json) and [`../package-lock.json`](../package-lock.json). Python companion packages live in [`../requirements.txt`](../requirements.txt).
