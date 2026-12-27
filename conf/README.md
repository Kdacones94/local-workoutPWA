# Configuration

This folder is the single configuration location for IronGrindr. nginx templates, Vite environment files, and machine storage paths all live here.

## Files

| File | Purpose |
| :--- | :--- |
| `nginx.local.conf` | Local Debian nginx vhost template |
| `nginx.conf` | Standalone Docker nginx config |
| `nginx.compose.conf` | Compose nginx config with `/api` proxy |
| `paths.env` | Active storage and hosting locations for this machine |
| `paths.example.env` | Documented defaults for a new checkout |
| `.env.example` | Documented Vite client defaults |
| `.env.development` / `.env.staging` / `.env.production` | Vite client settings for each build mode |

Vite `VITE_*` values are bundled into the PWA. Path variables stay on the machine and are loaded by the publish, icon, and companion scripts. `conf/paths.env` and the machine `.env.*` files are gitignored. If `paths.env` is missing, the loaders copy [`paths.example.env`](./paths.example.env).

## Path variables

| Variable | Default | Storage place |
| :--- | :--- | :--- |
| `IRONGRINDR_DIST_DIR` | `dist` | Built PWA output |
| `IRONGRINDR_PUBLIC_DIR` | `public` | Source static assets and generated icons |
| `IRONGRINDR_VENDOR_DIR` | `vendor` | Vendor information |
| `IRONGRINDR_APPLICATION_DIR` | `application` | Application information and canonical icon |
| `IRONGRINDR_ICON_SOURCE` | `application/IronGrindr.png` | Canonical app icon |
| `IRONGRINDR_ICON_OUTPUT_DIR` | `application/icons` | Generated application icon sizes |
| `IRONGRINDR_DOCS_ICON` | `docs/images/app-icon.png` | README / docs icon |
| `IRONGRINDR_VHOST_DIR` | `vhost/html` | Project document root |
| `IRONGRINDR_VHOST_BACKUP_DIR` | `vhost/html.backup` | Previous published document-root copy |
| `IRONGRINDR_NGINX_SITE_NAME` | `irongrindr` | nginx site name used to derive Debian paths |
| `IRONGRINDR_NGINX_CONF_SRC` | `conf/nginx.local.conf` | Project nginx vhost template |
| `IRONGRINDR_NGINX_PORT` | `8080` | Local nginx listen port rendered into the installed vhost |
| `DATABASE_FILE` | `irongrindr.db` | Optional local companion SQLite file |
| `IRONGRINDR_COMPANION_DATABASE_FILE` | `/data/irongrindr.db` | Docker / Compose companion SQLite file |
| `IRONGRINDR_BROWSER_IDB_NAME` | `StrongLocalDB` | Label only. The app still hardcodes IndexedDB `StrongLocalDB` |
| `IRONGRINDR_BROWSER_SQLITE_IDB_NAME` | `IronGrindrSQLiteBinaryDB` | Label only. The app still hardcodes this SQLite binary store |
| `IRONGRINDR_BROWSER_SQLITE_FILE` | `irongrindr_main.sqlite` | Label only. Changing these values does not move existing phone or browser data |

## Derived nginx paths

These locations are derived from `IRONGRINDR_NGINX_SITE_NAME`. They are printed by `npm run show:paths` and are not stored as separate knobs in `paths.env`.

| Derived path | Default |
| :--- | :--- |
| Machine nginx site directory | `/var/www/irongrindr` |
| nginx document root | `/var/www/irongrindr/html` |
| Installed vhost | `/etc/nginx/sites-available/irongrindr` |
| Enabled vhost | `/etc/nginx/sites-enabled/irongrindr` |

The site directory contains the document root: `/var/www/irongrindr/html`.

## How the scripts use these values

```bash
# Print the resolved storage locations
npm run show:paths

# Rebuild icons from IRONGRINDR_ICON_SOURCE
npm run generate:icons

# Publish dist to the project document root, then install the machine nginx site
npm run publish:nginx
```

`scripts/load-paths.sh` and `scripts/load_paths.py` read `conf/paths.env` and resolve relative paths against the project root. Existing shell variables override the file, so a one-off publish can still use:

```bash
IRONGRINDR_NGINX_SITE_NAME=irongrindr npm run publish:nginx
```
