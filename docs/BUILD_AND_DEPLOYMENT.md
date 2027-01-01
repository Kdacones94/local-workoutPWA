# Build & Deployment Instructions (PWA, WebAssembly & Docker)

This guide documents how **IronGrindr** (**Local-First & Open Source**) compiles into a standalone Progressive Web App, how WebAssembly SQLite 3 (`.wasm`) assets are packaged and served cleanly, and how to host those same static files on a plain static server, with local nginx, or with optional containers. nginx is optional.

---

## 1. Building the Standalone PWA (`dist/`)

IronGrindr compiles using **Vite 8**, **React 19**, **Tailwind CSS v4**, and **vite-plugin-pwa (Workbox)**.

```bash
# Clean install of locked dependencies
npm ci

# Run TypeScript check, build dist/, and assert every required PWA + WASM artifact exists
npm run build:verify

# Serve the built PWA locally
npm start
```

The primary deployment is the installable PWA in `dist/`. After the first load, the service worker serves cached app files and workouts persist in the browser SQLite database. Docker is optional. nginx is optional. The built app runs from `dist/` on a plain static server.

On the same computer, serve the build with `npm start` or `python3 -m http.server --directory dist`, then open the localhost URL. Phones and other devices need HTTPS, with `dist/` at the site root. See [`docs/DEPLOYMENT.md`](./DEPLOYMENT.md) for local-network HTTP limits, opening `dist/index.html` as a file, GitHub project Pages, and iPhone install.

`main` does not include `dist/` yet. Build locally first. After a built `dist/` is on `main`, serve that committed folder the same way.

When [`.github/workflows/commit-pwa-build.yml`](../.github/workflows/commit-pwa-build.yml) is on `main`, GitHub Actions builds the PWA and commits `dist/`. The workflow file sets `permissions.contents: write`; the repository Actions setting must allow read and write so the commit can land on `main`.

Behind the scenes, `scripts/build.sh` runs:
1. `npm run lint` (`tsc --noEmit`)
2. `rm -rf dist`
3. `npm run build` (`vite build`, then `scripts/write-manifests.py` so `dist/manifest.json` is always written)
4. Artifact checks confirming all critical files exist:
   - `dist/index.html`
   - `dist/sw.js` (Workbox service worker)
   - `dist/manifest.webmanifest` and `dist/manifest.json`
   - `dist/pwa-192x192.png`, `dist/pwa-512x512.png`, `dist/apple-touch-icon.png`
   - Icons are generated from `application/IronGrindr.png` with `npm run generate:icons`
   - `dist/sql-wasm.wasm` and `dist/sql-wasm-browser.wasm`

### Environment-Specific Builds
Vite loads `conf/.env.development`, `conf/.env.staging`, or `conf/.env.production` based on `--mode`, or consumes explicit shell environment variables. File storage locations are separate and live in [`conf/paths.env`](../conf/paths.env):

```bash
# Development build
npx vite build --mode development

# Staging build (with /api proxy enabled)
npx vite build --mode staging

# Production build (standalone local-first PWA)
npx vite build --mode production
```

> **Note:** `IronGrindr` cannot be renamed via environment variables. Branding is intentionally hardcoded across `index.html`, `vite.config.ts`, and `src/`.

---

## 2. WebAssembly (`sql.js` `.wasm`) Packaging & MIME Rules

IronGrindr runs an authentic **SQLite 3 engine compiled to WebAssembly (`sql.js`)** inside the browser (`src/lib/sqliteEngine.ts`).

### How WASM Binaries Are Bundled
1. Both `/public/sql-wasm.wasm` and `/public/sql-wasm-browser.wasm` are tracked inside `public/` so Vite copies them directly to `dist/` at root paths (`/sql-wasm.wasm` and `/sql-wasm-browser.wasm`).
2. Every binary starts with the strict WebAssembly magic header `0x00 0x61 0x73 0x6d` (`\0asm`), verified automatically on every commit in `tests/functional/commit-verify.test.ts`.
3. In `vite.config.ts`, `workbox.navigateFallbackDenylist` includes `[/^\/api\//, /\.wasm$/]`. This guarantees the service worker **never** intercepts `/sql-wasm.wasm` with `index.html` (which would cause `CompileError: module doesn't start with '\0asm'`).
4. `workbox.globPatterns` includes `wasm` so Workbox precaches both binaries for 100% offline SQL execution and `.sqlite` file export/import.

### Critical Nginx Configuration (`conf/nginx.conf` & `conf/nginx.compose.conf`)
When hosting outside Vite, including local nginx or the optional Docker image, ensure `.wasm` files always return `Content-Type: application/wasm`:

```nginx
location ~* \.wasm$ {
    types { application/wasm wasm; }
    default_type application/wasm;
    expires 30d;
    add_header Cache-Control "public, max-age=2592000";
}
```

Repeat the security headers, including the Content Security Policy, inside every `location` that sets `Cache-Control`. nginx drops parent `add_header` lines in those blocks.

Also disable caching on `/sw.js` and `/registerSW.js` so PWA updates take effect immediately:

```nginx
location ~* (sw\.js|registerSW\.js)$ {
    add_header Cache-Control "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0" always;
    expires -1;
}
```

---

## 3. Optional local nginx virtual host

nginx can serve the built PWA as static files. This is ordinary static hosting, not PHP.

```bash
npm run build
npm run publish:nginx
```

`scripts/publish-nginx.sh` reads storage locations from [`conf/paths.env`](../conf/paths.env). It copies `IRONGRINDR_DIST_DIR` to the project document root `IRONGRINDR_VHOST_DIR` and keeps a backup at `IRONGRINDR_VHOST_BACKUP_DIR`. `scripts/install-nginx-site.sh` then stages that tree beside the live document root, swaps it into `IRONGRINDR_NGINX_ROOT` (`/var/www/irongrindr/html`), installs the rendered vhost in `/etc/nginx/sites-available/irongrindr`, enables it from `/etc/nginx/sites-enabled/irongrindr`, and reloads nginx. [`conf/nginx.local.conf`](../conf/nginx.local.conf) stays a template: the installed file is rendered from the site name, document root, and listen port. The vhost serves `.wasm` as `application/wasm` and falls back to `index.html` for the SPA. Print the resolved locations with `npm run show:paths`.

One-time machine setup lives in `scripts/setup-nginx.sh`. That step adds `include /etc/nginx/sites-enabled/*;` when it is missing and removes leftover `/srv/nginx` or `conf.d` installs. This machine already has the include.

## 4. Building & Running the Docker Containers

### Target 1: Standalone PWA Container (`docker/Dockerfile`)
Uses a two-stage multi-arch friendly build:
- **Stage 1 (`node:20-alpine`)**: Installs dependencies and Python, copies `scripts/`, passes environment build-args (`VITE_APP_ENV`, `VITE_API_BASE_URL`, `VITE_ENABLE_COMPANION_SYNC`, `VITE_DEFAULT_UNIT`), runs `npm run lint && npm run build`, and asserts both `.wasm` files plus `dist/manifest.json` exist in `/app/dist`.
- **Stage 2 (`nginx:1.27-alpine`)**: Serves `/usr/share/nginx/html` with `conf/nginx.conf` on port `80` and configures container healthchecks (`wget http://localhost/`).

```bash
# Build production container
docker build -f docker/Dockerfile -t irongrindr-pwa:latest .

# Build staging container with companion sync enabled
docker build \
  --build-arg VITE_APP_ENV=staging \
  --build-arg VITE_API_BASE_URL=/api \
  --build-arg VITE_ENABLE_COMPANION_SYNC=true \
  -f docker/Dockerfile \
  -t irongrindr-pwa:staging .

# Run on http://localhost:3000
docker run -d --name irongrindr_pwa -p 3000:80 --restart unless-stopped irongrindr-pwa:latest
```

### Target 2: Companion FastAPI SQLite WAL Container (`docker/Dockerfile.api`)
Packages the optional Python 3.11 FastAPI backend from [`companion/`](../companion/README.md) with persistent SQLite WAL storage mounted at `/data/irongrindr.db`:

```bash
docker build -f docker/Dockerfile.api -t irongrindr-api:latest .
docker run -d --name irongrindr_api -p 8000:8000 -v irongrindr_data:/data irongrindr-api:latest
```

### Target 3: Full-Stack Docker Compose (`docker/docker-compose.yml`)
Orchestrates both `irongrindr-pwa` (`:3000`) and `irongrindr-api` (`:8000`) with automatic health-checked startup ordering and a shared `/api/` reverse proxy via `conf/nginx.compose.conf`:

```bash
# Start both services in detached mode
docker compose -f docker/docker-compose.yml up -d --build

# Tail logs
docker compose -f docker/docker-compose.yml logs -f

# Tear down (keeps persistent SQLite volume)
docker compose -f docker/docker-compose.yml down
```

---

## 5. Commit Verification Pipeline

Run before every commit or push:

```bash
npm run test:commit
```

This executes `scripts/verify-commit.sh`:
1. `npm run lint` (`tsc --noEmit`)
2. `npm run test:unit` (`tsx --test tests/unit/*.test.ts`)
3. `npm run test:functional` (`tsx --test tests/functional/*.test.ts` including SQLite WASM `.sqlite` roundtrips and `.wasm` header byte checks)
4. `python3 -m py_compile ...` on the FastAPI modules in `companion/`
5. `bash ./scripts/build.sh` (production Vite + Workbox + WASM bundle check, including `dist/manifest.json`)

## 6. GitHub Actions, manifests, SBOM, and tagged betas

CI builds once and reuses that artifact:

1. `.github/actions/build` runs `npm run test:commit`, writes `dist/manifest.json` and `release/manifest.json`, generates a CycloneDX SBOM, captures screenshots, and uploads one artifact
2. Later jobs call `.github/actions/fetch-artifacts` instead of checking out and rebuilding
3. `.github/actions/verify-assets` fails if a manifest is missing or malformed, if checksums do not match the built files, or if the SBOM omits the SQLite WASM runtime
4. `.github/actions/compare-images` writes a side-by-side comparison for a production migration, or records the candidate screenshots as the baseline when no previous production set exists
5. A tag such as `v0.5.0-beta.1` runs `.github/actions/deploy-release`, which packages versioned files (`irongrindr-0.5.0-beta.1-dist.tar.gz` and matching manifest, checksum, SBOM, and screenshot archives) and publishes a GitHub prerelease
6. The release stays immutable: if that tag already has a published release, the action fails instead of replacing assets
7. `.github/actions/deploy-web-app` and `.github/actions/deploy-container` consume the verified artifact for static PWA hosting or Docker

Local equivalents:

```bash
npm run build:verify
npm run verify:assets
npm run generate:sbom
npm run package:release
```

