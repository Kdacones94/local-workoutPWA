# Application information

IronGrindr is a local-first strength-tracking Progressive Web App. The installed PWA is the primary runtime. Workouts stay in the browser SQLite database.

## Identity

| Field | Value |
| :--- | :--- |
| Name | IronGrindr |
| Package | `irongrindr` |
| Version | `0.5.0` |
| Tagline | Local-First & Open Source |
| Theme | Obsidian and dark emerald |
| Canonical icon | [`IronGrindr.png`](./IronGrindr.png) |

## Icons

All app icons are generated from `IRONGRINDR_ICON_SOURCE` (`application/IronGrindr.png` by default) by `scripts/generate-icons.py`.

| File | Use |
| :--- | :--- |
| `public/pwa-192x192.png` | Manifest, favicon, in-app brand mark |
| `public/pwa-512x512.png` | Manifest and install splash |
| `public/pwa-maskable-512x512.png` | Android adaptive / maskable icon |
| `public/apple-touch-icon.png` | iOS home screen |
| `public/favicon.ico` | Browser tab |
| `public/icon.svg` | SVG favicon wrapping the same PNG art |

Regenerate with:

```bash
npm run generate:icons
```

## Local static hosting

Storage locations come from [`conf/paths.env`](../conf/paths.env). Debian nginx paths are derived from `IRONGRINDR_NGINX_SITE_NAME`:

- Built files: `IRONGRINDR_DIST_DIR` (`dist/`)
- Project document root: `IRONGRINDR_VHOST_DIR` (`vhost/html/`)
- Machine site directory: `/var/www/irongrindr`
- Machine document root: `/var/www/irongrindr/html`

```bash
npm run build
npm run publish:nginx
```

`scripts/publish-nginx.sh` copies the build into the project document root. `scripts/install-nginx-site.sh` then stages that tree, swaps it into `/var/www/irongrindr/html`, and enables the local nginx vhost through `sites-available` and `sites-enabled`.
