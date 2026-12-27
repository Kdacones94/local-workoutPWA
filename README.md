# IronGrindr — Local-First & Open Source Strength Tracker

<p align="center">
  <img src="./docs/images/app-icon.png" alt="IronGrindr app icon" width="96" height="96" />
</p>

> **For the people who use the gym to work out — doesn't tell you anyone's location based on distance in feet!**

**IronGrindr** is a **100% local-first & open-source** strength training Progressive Web App (PWA) styled in an Obsidian & Dark Emerald Liquid Glass aesthetic. Every workout, superset timer, RPE rating, body-weight weigh-in, and progressive overload milestone runs offline in your browser backed by an embedded **WebAssembly SQLite 3 (`sql.js`)** engine + **IndexedDB v2**—zero cloud logins, zero geolocation, and zero telemetry.

> ⚠️ **Personal-Use & Non-Medical Disclaimer:** IronGrindr is a personal open-source training project built for personal gym logging. The author is **not** a medical professional, physical therapist, or certified strength coach. Nothing in this application (including 1RM formulas, Gainz Cliff plateau curves, or Push/Pull variation suggestions) constitutes medical, health, or rehabilitation advice.

---

## Visual Feature Tour

| Live Workout, Supersets & RPE | 1RM Asymptote & The Gainz Cliff |
| :---: | :---: |
| ![IronGrindr Live Workout & Superset Timer](./docs/images/workout_superset.jpg) | ![IronGrindr 1RM Asymptote & Gainz Cliff Explorer](./docs/images/asymptote_explorer.jpg) |
| **Superset A/B/C blocks**, dedicated per-block rest timers (*End of Round* vs *Every Set*), per-set RPE (`6.0–10.0`), and live Brzycki 1RM estimates. | **Horizontal asymptote 1RM projection** modeling **The Gainz Cliff** plateau inflection plus 6–8 week Push/Pull variation planning. |

| Embedded SQLite 3 WASM & Pipeline | Routines, Quick Notes & Barbell Plates |
| :---: | :---: |
| ![IronGrindr SQLite Inspector & Data Pipeline](./docs/images/sqlite_pipeline.jpg) | ![IronGrindr Routines, Plate Loader & Notes](./docs/images/routines_plates.jpg) |
| Built-in read-only **SQL Inspector**, `.sqlite` binary import/export, AES-256-GCM encrypted vaults, and 1-click `.zip` Data Pipeline exports. | Custom **gym plate inventory & milestone targets**, quick slide-over **Form Cue Notes**, and reusable **Routine templates**. |

---

## Core Capabilities

- **Embedded Standalone SQLite 3 WASM + IndexedDB v2**: Automatically mirrors all sessions into a real SQLite 3 database stored locally via OPFS & IndexedDB. Inspect live SQL tables right in the UI or download `IronGrindr_YYYY-MM-DD.sqlite`.
- **Superset Blocks & Dedicated Rest Intervals**: Group 2+ exercises into color-coded blocks (`Superset A`, `B`, `C`) with independent countdown durations and trigger rules (*End of Round* or *Every Set*).
- **Customizable Data Explorer & The Gainz Cliff**: Track your estimated 1RM curve against its horizontal strength asymptote (`M∞`), inspect **The Gainz Cliff** (the week where your gains begin to plateau fastest at 75% velocity decay), compare low-rep heavy `4×5 @ ~85%` tonnage efficiency, and spin up 6–8 week Push/Pull variation routines in one tap.
- **In-App `?` Help, Math & Terms Guide**: Tap the **`?`** icon in the top navigation bar or inside **Analytics** charts anytime to read plain-English explanations of **The Gainz Cliff**, `Epley` vs. `Brzycki` formulas, RPE/RIR scales, supersets, and SQLite exports.
- **Automated Data Pipeline & Encrypted Vaults**: Export 1-click `.zip` archives (`_Workouts.csv`, `_Schema.json`, `_Summary.json`, `PIPELINE_README.md`), sync directly to a local folder via File System Access API, or lock backups with AES-256-GCM passphrases (`.strongvault.json`).
- **Strong CSV Interoperability**: Lossless import and export with standard `Strong.csv` files.
- **Zero Synthetic Placeholder Logs**: Starts cleanly out of the box with opt-in demo loading when testing analytics.

---

## Quick Start (Install the PWA)

IronGrindr is a local-first Progressive Web App. You do **not** need Docker, FastAPI, or a database server to log workouts.

### Prerequisites
- **Node.js 20+** and **npm**
- *(Optional)* **nginx** on this machine if you want a local virtual host for the built files
- *(Optional)* **Python 3.11+** or **Docker** only if you want the companion FastAPI SQLite WAL server

```bash
# 1. Install dependencies
npm install

# 2. Build the installable PWA into dist/ (writes manifest.webmanifest and manifest.json)
npm run build

# 3. Serve the built files once, then install the app
npm start
# Open http://localhost:3000 and use Install App / Add to Home Screen
```

After the first successful load, the service worker caches the app files. Later launches open from that cache. Workouts stay in the browser SQLite database (persisted with IndexedDB / OPFS). IndexedDB is the on-device database store, not the HTTP cache.

### Optional: serve the same files with local nginx

nginx can host the built PWA as static files. This is not PHP.

Storage locations are configured in [`conf/paths.env`](./conf/paths.env). Print the resolved paths with `npm run show:paths`.

```bash
npm run build
npm run publish:nginx
```

`scripts/publish-nginx.sh` copies the build into the project document root `vhost/html`, then `scripts/install-nginx-site.sh` stages that tree beside the live site and swaps it into `/var/www/irongrindr/html`. The vhost is installed in `/etc/nginx/sites-available/irongrindr` and enabled from `/etc/nginx/sites-enabled/irongrindr`. Open `http://localhost:8080` after publishing. If this machine has never hosted the site, `scripts/setup-nginx.sh` adds the Debian `sites-enabled` include once.

App icons are generated from `application/IronGrindr.png` with `npm run generate:icons`.

### Development only

```bash
npm run dev
npm run test:commit
```

---

## Where the files live

The project root keeps the README, packaging files (`package.json`, `package-lock.json`, `requirements.txt`), and tool config (`vite.config.ts`, `tsconfig.json`).

| Folder | What it holds |
| :--- | :--- |
| `src/` | The IronGrindr app |
| `conf/` | nginx templates, Vite environment files, and machine paths |
| `docker/` | Optional Docker and Compose files |
| `companion/` | Optional FastAPI companion, including `services/` |
| `scripts/` | Build, publish, verify, and release commands |
| `docs/` | Longer guides |

## Documentation Index

- **[Build & Deployment Guide (PWA, WebAssembly & Docker)](./docs/BUILD_AND_DEPLOYMENT.md)** — Production Vite + Workbox PWA builds, `.wasm` MIME type requirements, standalone Nginx Docker container, and full-stack Compose setup.
- **[Deployment Runbook](./docs/DEPLOYMENT.md)** — PWA-first hosting, local nginx, and optional Docker or Compose.
- **[GitHub Environments & Variables](./docs/GITHUB_ENVIRONMENTS.md)** — Build-once Actions, verified artifacts, SBOM, immutable tagged beta releases, and environment variables.
- **[Project Structure & Architecture](./docs/PROJECT_STRUCTURE.md)** — Complete codebase map, React component inventory, IndexedDB/SQLite WASM schemas, and FastAPI companion endpoints.
- **[Configuration](./conf/README.md)** — nginx templates, Vite environment files, and path variables for `dist/`, the project document root, nginx site directory, icons, and companion SQLite files.
- **[Docker files](./docker/README.md)** — Optional standalone PWA and Compose container builds.
- **[Optional companion](./companion/README.md)** — FastAPI companion code, including the `services/` helpers that save drafts, finished workouts, and exports.
- **[Data Pipeline & Orchestration](./docs/DATA_PIPELINE.md)** — Exact file anatomy produced by *Download Pipeline Package (.zip)* and *Export Now to Folder*, plus Pandas & DuckDB ingestion recipes.
- **[Visual User Guide & FAQ](./docs/USER_GUIDE_AND_FAQ.md)** — Step-by-step feature walkthroughs with pictures and answers to common setup, PWA, SQLite, and Gainz Cliff questions.

---

## License

Open source under the **MIT License**.
