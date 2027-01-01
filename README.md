<p align="center">
  <img src="./docs/images/app-icon.png" alt="IronGrindr app icon" width="96" height="96" />
</p>

# IronGrindr — Free Mobile Local-First App & Open Source Strength Tracker
> A SmartGYM ios inspired application | FREE | Own Your Data | No Cloud or External Servers Needed | Progressive Web Application | NO MORE PAYWALLS | IOS | ANDROID | MULTI-PLATFORM

This application was inspired by the free user features of the SmartGYM app. I thought to myself... If they can provide a generous amount of features for free.. Lets see if I can build one that is local only.. I have had my own version of this application for a while now. So I decided to put out a beta version to see how it works with different systems. I plan on updating a lot of functionality. However, build this app as a Cloudflare Worker at first. So I am in the process of transitioning the entire app to a Progressive Web App that runs like a native app. I also am going to make sure to update the analytics because they aren't up to speed. I did add a bunch of visualizations and a cool highlighter tool that shows the body parts you workout and forgot to make this production ready. 

USE AT OWN RISK. This is a beta test version that is just wanting to get feedback. Establish lists of features people want to see. Maybe get some feedback on design of the ui and also other related features. You can also create a custom automated export workflow on your own hardware to back up the data. You can also export the database file and EVEN USE SQL IN THE APP THE VIEW IT.... It also has basic starter info for those of you who are new to using fitness apps. 

> **IronGrindr** is a **100% local-first & open-source** strength training Progressive Web App (PWA) styled in an Obsidian & Dark Emerald Liquid Glass aesthetic. Every workout, superset timer, RPE rating, body-weight weigh-in, and progressive overload milestone runs offline in your browser backed by an embedded **WebAssembly SQLite 3 (`sql.js`)** engine + **IndexedDB v2**—zero cloud logins, zero geolocation, and zero telemetry.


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
- *(Optional)* **Python 3** to serve `dist/` with `python3 -m http.server`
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

nginx is optional. The built app runs from `dist/` on a plain static server.

Another same-computer option after the build:

```bash
python3 -m http.server --directory dist
```

Open the localhost URL that server prints.

After the first successful load, the service worker caches the app files. Later launches open from that cache. Workouts stay in the browser SQLite database (persisted with IndexedDB / OPFS). IndexedDB is the on-device database store, not the HTTP cache.

### Phones, HTTPS, and the site root

`http://localhost` is a secure context on the same computer. Phones and other devices need HTTPS, with the app at the site root. The service worker, install, Web Crypto, and OPFS need a secure context.

Plain HTTP on the local network can show the UI. Install, offline use, and the encryption APIs stay unavailable on that HTTP address.

Opening `dist/index.html` as a file stays blank.

GitHub project Pages at `/local-workoutPWA/` fails. This build uses root-absolute URLs such as `/assets/...`, `/manifest.webmanifest`, and `/sql-wasm-browser.wasm`.

On iPhone, open the HTTPS URL in Safari, then Share, then Add to Home Screen.

### Run the committed `dist/` build

`main` does not include `dist/` yet. Build locally with the steps above, then serve `dist/`.

After a built `dist/` is on `main`, clone or download the repository and serve that folder as the site root. A local build is still the way to get files from the current source. Opening `dist/index.html` as a file stays blank.

```bash
# From the repository root, after dist/ is on main
python3 -m http.server --directory dist
# Open the localhost URL that server prints
```

The same `dist/` tree is the deployable static site. Point a static host at `dist/` (or copy its contents to the document root) and serve it over HTTPS at the site root. Serve `.wasm` as `application/wasm`. GitHub project Pages at `/local-workoutPWA/` fails with this build.

When [`.github/workflows/commit-pwa-build.yml`](./.github/workflows/commit-pwa-build.yml) is on `main`, that workflow builds the PWA and commits the complete browser-ready output into `dist/`. The workflow needs **Settings → Actions → General → Workflow permissions** set to **Read and write** so it can commit `dist/` back to `main`.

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
- **[Deployment Runbook](./docs/DEPLOYMENT.md)** — PWA-first hosting on a plain static server, HTTPS for phones, local nginx, and optional Docker or Compose.
- **[GitHub Environments & Variables](./docs/GITHUB_ENVIRONMENTS.md)** — Build-once Actions, verified artifacts, SBOM, immutable tagged beta releases, and environment variables.
- **[Project Structure & Architecture](./docs/PROJECT_STRUCTURE.md)** — Complete codebase map, React component inventory, IndexedDB/SQLite WASM schemas, and FastAPI companion endpoints.
- **[Configuration](./conf/README.md)** — nginx templates, Vite environment files, and path variables for `dist/`, the project document root, nginx site directory, icons, and companion SQLite files.
- **[Docker files](./docker/README.md)** — Optional standalone PWA and Compose container builds.
- **[Optional companion](./companion/README.md)** — FastAPI companion code, including the `services/` helpers that save drafts, finished workouts, and exports.
- **[Data Pipeline & Orchestration](./docs/DATA_PIPELINE.md)** — Exact file anatomy produced by *Download Pipeline Package (.zip)* and *Export Now to Folder*, plus Pandas & DuckDB ingestion recipes.
- **[Visual User Guide & FAQ](./docs/USER_GUIDE_AND_FAQ.md)** — Step-by-step feature walkthroughs with pictures and answers to common setup, PWA, SQLite, and Gainz Cliff questions.


> ⚠️ **Personal-Use & Non-Medical Disclaimer:** IronGrindr is a personal open-source training project built for personal gym logging. The author is **not** a medical professional, physical therapist, or certified strength coach. Nothing in this application (including 1RM formulas, Gainz Cliff plateau curves, or Push/Pull variation suggestions) constitutes medical, health, or rehabilitation advice.


---

## License

Open source under the **MIT License**.
