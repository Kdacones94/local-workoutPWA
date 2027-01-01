# Multi-Environment GitHub Setup (`development`, `staging`, `production`)

**IronGrindr** ships with a build-once GitHub Actions pipeline (`.github/workflows/ci-and-deploy.yml`) and matching Vite environment files (`conf/.env.development`, `conf/.env.staging`, `conf/.env.production`).

> **Immutable App Name Rule:** There is intentionally **no** app-name environment variable or runtime override anywhere in the codebase. Every environment builds and serves **IronGrindr** with its hardcoded name and dark-emerald Liquid Glass branding.

---

## 1. Environments Overview

| Environment | Git Trigger | Companion Backend Sync | Default `VITE_API_BASE_URL` | Intended Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`development`** | Push to `develop` (or manual dispatch) | Disabled (`false`) by default | `""` (empty) | Local PWA development; companion sync stays off unless you opt in |
| **`staging`** | Push to `staging` or `main` (or manual dispatch) | Disabled (`false`) by default | `""` (empty) | Pre-release PWA verification; enable companion sync only for Compose tests |
| **`production`** | Git tag `v*` (or manual dispatch) | Disabled (`false`) by default | `""` (empty) | 100% standalone local-first PWA + browser SQLite 3 WASM deployment |

---

## 2. Environment Variables Reference

All browser-visible build variables are typed in `src/vite-env.d.ts`:

| Variable | Allowed Values | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_APP_ENV` | `development` \| `staging` \| `production` | `development` | Displayed read-only in **Database → IronGrindr · Local-First & Open Source** card |
| `VITE_API_BASE_URL` | URL or `/api` or `""` | `""` | Default companion API endpoint before user overrides in Settings (`sl_backend_url`) |
| `VITE_ENABLE_COMPANION_SYNC` | `true` \| `false` | `false` | Enables or suppresses optional companion backend `PUT`/`POST` sync calls |
| `VITE_DEFAULT_UNIT` | `lbs` \| `kg` | `lbs` | Initial unit preference for fresh browser profiles |
| `DATABASE_FILE` *(Server only)* | File path | `irongrindr.db` locally, `/data/irongrindr.db` in Compose | FastAPI + SQLModel SQLite WAL path. Local default comes from `conf/paths.env` |

Storage locations for the built PWA, project vhost, nginx static root, icons, and companion SQLite files are configured in [`conf/paths.env`](../conf/paths.env), not in the Vite `.env.*` files. See [`conf/README.md`](../conf/README.md).

> Never place secrets into `VITE_*` variables. Vite inlines every `VITE_*` variable into client JavaScript bundles. Store registry tokens or deploy credentials in **GitHub Environment Secrets**.

---

## 3. Configuring GitHub Repository Environments

1. Open your GitHub repository → **Settings → Environments**.
2. Create three environments named exactly:
   - `development`
   - `staging`
   - `production`
3. *(Recommended for `production`)* Enable **Required reviewers** and restrict **Deployment branches and tags** to `v*` tags.
4. Under each environment, define **Environment Variables** (non-sensitive):
   - `DEPLOY_URL` — Public URL shown in GitHub Deployment badges (e.g., `https://staging.irongrindr.example.com`)
   - `VITE_API_BASE_URL` — e.g. `/api` for `staging`, `""` for `production`
   - `VITE_ENABLE_COMPANION_SYNC` — `false` by default in `development`, `staging`, and `production`. Enable it only for a later companion test, after that server has login and a tight origin list
   - `VITE_DEFAULT_UNIT` — `lbs` or `kg`
5. Optional container deploys use Docker or Compose.

---

## 4. Workflow Execution Flow (`.github/workflows/ci-and-deploy.yml`)

Reusable actions live under `.github/actions/`. Later jobs fetch the verified artifact instead of rebuilding.

1. **`build`** runs on every push, pull request, and `v*` tag:
   - Checks out the repo, installs Node and Python, then runs `.github/actions/build`.
   - That action executes `npm run test:commit`, writes `dist/manifest.json` and `release/manifest.json`, generates a CycloneDX SBOM, captures screenshots, and uploads `irongrindr-build`.
2. **`compare-production`** runs on `main` and `v*` tags:
   - Fetches the artifact, verifies manifests, checksums, WASM files, and SBOM.
   - Places current production screenshots beside the candidate screenshots. If no previous production image set exists, it records the new screenshots as the baseline.
3. **`deploy-web-app`** and **`deploy-container`** run on non-PR events:
   - Fetch and verify the same artifact.
   - `deploy-web-app` confirms the static PWA files are ready for hosting.
   - `deploy-container` builds the optional Docker image from the verified source tree.
4. **`deploy-release`** runs for tags such as `v0.5.0-beta.1`:
   - Fetches and verifies the artifact.
   - Packages versioned files, including `irongrindr-0.5.0-beta.1-dist.tar.gz`, the release manifest, checksums, SBOM, and screenshots.
   - Publishes a GitHub prerelease.
   - Refuses to overwrite an existing tag release or replace assets on an already published release.
5. You can also trigger the workflow on demand from **Actions → IronGrindr CI & Release → Run workflow**.

A separate workflow, [`.github/workflows/commit-pwa-build.yml`](../.github/workflows/commit-pwa-build.yml), rebuilds the PWA on `main` and commits the complete `dist/` folder so the runnable app is in the repository. Grant the workflow read and write repository contents under **Settings → Actions → General → Workflow permissions**.
