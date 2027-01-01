# IronGrindr PWA — Deployment Runbook

> **Local-First & Open Source** · For the people who use the gym to work out — doesn't tell you anyone's location based on distance in feet!

This runbook covers the installable PWA, serving the built files on a plain static server, local nginx hosting, and the optional Docker and Compose targets. nginx is optional. For Vite, WebAssembly (`sql.js`), and container build details, see [`docs/BUILD_AND_DEPLOYMENT.md`](./BUILD_AND_DEPLOYMENT.md) and [`docs/GITHUB_ENVIRONMENTS.md`](./GITHUB_ENVIRONMENTS.md).

---

## 1. Core PWA & SQLite WASM Requirements

| Requirement | Specification | IronGrindr Implementation |
| :--- | :--- | :--- |
| **Protocol** | Served over **HTTPS** (or `localhost` in dev) | TLS handled by host/reverse-proxy |
| **Web App Manifest** | Valid JSON (`application/manifest+json`) | Hardcoded `IronGrindr` manifests at `/manifest.webmanifest` and `/manifest.json` |
| **Service Worker** | Registered with scope `/` & auto-update | Workbox `/sw.js` with `no-store` cache policy |
| **Icons** | 192x192, 512x512, maskable, Apple Touch | Generated from `application/IronGrindr.png` into `/public` & `/dist` |
| **Local SQLite WASM** | Served with `application/wasm` MIME type | `dist/sql-wasm.wasm` & `dist/sql-wasm-browser.wasm` precached by Workbox |
| **App Name Policy** | Immutable source branding | Hardcoded `IronGrindr` (cannot be overridden via `.env`) |

---

## 2. Primary path: install the PWA

nginx is optional. `npm run build` writes the app into `dist/`. A plain static server can host that folder when `dist/` is the site root.

On the same computer:

```bash
npm install
npm run build
npm start
```

Or, after the build:

```bash
python3 -m http.server --directory dist
```

Open the localhost URL. `npm start` serves `http://localhost:3000`. Python prints its own URL. Install the app, then use it offline. No companion API is required.

`main` does not include `dist/` yet. Build locally first. After a built `dist/` is on `main`, serve that committed folder the same way. A local build is still the way to produce files from the current source.

`npm run build` writes both `dist/manifest.webmanifest` and `dist/manifest.json`. Local nginx on port 8080 is HTTP and is meant for this computer.

### Phones, other devices, and HTTPS

`http://localhost` is a secure context on the same computer. Phones and other devices need HTTPS, with the app at the site root. The service worker, install, Web Crypto, and OPFS need a secure context.

Plain HTTP on the local network can show the UI. Install, offline use, and the encryption APIs need the HTTPS URL. Encrypted backups use Web Crypto, which requires HTTPS or localhost.

Opening `dist/index.html` as a file stays blank. The built page requests `/assets/...`, `/manifest.webmanifest`, and `/sql-wasm-browser.wasm` from the site root.

GitHub project Pages at `/local-workoutPWA/` fails, because this build uses those root-absolute URLs.

On iPhone, open the HTTPS URL in Safari, then Share, then Add to Home Screen.

### Optional local nginx

```bash
npm run build
npm run publish:nginx
```

`scripts/publish-nginx.sh` copies `dist/` into the project document root `vhost/html`, then `scripts/install-nginx-site.sh` writes that tree into `/var/www/irongrindr/html`. The vhost is installed in `/etc/nginx/sites-available/irongrindr` and enabled from `/etc/nginx/sites-enabled/irongrindr`. The published site is available at `http://localhost:8080`.

nginx workers cannot read files under `/home/kyle`, so the machine document root is a copied tree. The source template [`conf/nginx.local.conf`](../conf/nginx.local.conf) is left unchanged; the installed vhost is rendered from `IRONGRINDR_NGINX_ROOT` and `IRONGRINDR_NGINX_PORT`.

---

## 3. Optional container hosting

Docker and Compose are the only optional deploy targets.

### Option A: Standalone PWA Container
Runs the React app and standalone **SQLite 3 WASM (`sql.js`)** database inside a lightweight Nginx Alpine container. Workouts stay on the client device.

```bash
./scripts/deploy.sh docker

# Or manual Docker build & run
docker build -f docker/Dockerfile -t irongrindr-pwa:latest .
docker run -d --name irongrindr_pwa -p 3000:80 --restart unless-stopped irongrindr-pwa:latest
```

### Option B: Full-Stack Docker Compose
Runs the Nginx PWA container (`irongrindr-pwa` on port `3000`) and the optional Python FastAPI companion (`irongrindr-api` on port `8000`) with a persistent SQLite WAL volume (`irongrindr_sqlite_data:/data`, `DATABASE_FILE=/data/irongrindr.db`). Nginx proxies `/api/*` to `irongrindr-api:8000` via `conf/nginx.compose.conf`.

```bash
./scripts/deploy.sh compose
# (or: docker compose -f docker/docker-compose.yml up -d --build)
```

The companion source lives in [`companion/`](../companion/README.md). In **Database → FastAPI & SQLite Backend Connection**, leave the URL blank (or `/api`) to use the Nginx reverse proxy, or point directly to `http://127.0.0.1:8000`.

---

## 4. GitHub Actions release flow

`.github/workflows/ci-and-deploy.yml` builds once, then later jobs fetch that artifact:

1. `build` runs the verified PWA build, writes manifests and an SBOM, captures screenshots, and uploads `dist/` plus `release/`
2. Later jobs call `fetch-artifacts` instead of rebuilding
3. `verify-assets` checks `index.html`, `sw.js`, WASM files, icons, both PWA manifests, checksums, and the SBOM
4. `compare-images` places current production screenshots beside the candidate screenshots before a production migration. If no previous production image set exists, it records the new screenshots as the baseline
5. A `v*` tag runs `deploy-release`, which packages versioned assets and publishes an immutable GitHub prerelease. An existing release is left unchanged
6. `deploy-web-app` and `deploy-container` consume the same verified artifact contract for static hosting or Docker

---

## 5. Verification & Git Hooks

```bash
# Run full pre-commit gate (TypeScript, unit tests, functional tests, Python compile, PWA + WASM build)
npm run test:commit

# Check manifests, checksums, WASM files, and SBOM after a build
npm run verify:assets

# Optional: Install local git pre-commit hook
bash ./scripts/install-git-hooks.sh
```
