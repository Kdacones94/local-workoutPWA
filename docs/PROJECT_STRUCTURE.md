# IronGrindr — Project Structure & Architecture

**IronGrindr** (**Local-First & Open Source**) separates client-side browser persistence, relational SQLite WASM mirroring, workout math/projections, and optional Python companion syncing into modular layers.

---

## 1. Directory Layout

```text
.
├── .github/
│   ├── actions/                   # Reusable build, fetch, verify, compare, deploy, and release actions
│   └── workflows/
│       └── ci-and-deploy.yml      # Build once, verify artifacts, compare screenshots, release or deploy
├── application/                   # Application identity, canonical icon, and generated icon sizes
├── config/
│   └── database.py                # FastAPI SQLModel SQLite engine + WAL pragmas
├── docs/
│   ├── images/                    # Feature screenshot examples used in documentation
│   ├── BUILD_AND_DEPLOYMENT.md    # PWA, WASM, and Docker build instructions
│   ├── DATA_PIPELINE.md           # Export archive, folder sync, and analytics schema spec
│   ├── GITHUB_ENVIRONMENTS.md     # GitHub Environments & variable/secret reference
│   ├── PROJECT_STRUCTURE.md       # This architecture document
│   └── USER_GUIDE_AND_FAQ.md      # Feature walkthroughs + FAQ
├── env/
│   ├── README.md                  # Storage-location variable reference
│   ├── paths.env                  # Active file and hosting locations
│   └── paths.example.env          # Documented default storage locations
├── domain/
│   ├── models.py                  # Pydantic/SQLModel workout, set, and routine schemas
│   └── outbox_models.py           # Companion sync & outbox models
├── public/
│   ├── icon.svg                   # SVG favicon wrapping the canonical IronGrindr PNG
│   ├── pwa-*.png / apple-*.png    # PNG icons generated from application/IronGrindr.png
│   ├── sql-wasm.wasm              # Official sql.js SQLite 3 WebAssembly runtime
│   └── sql-wasm-browser.wasm      # Browser-bundled sql.js SQLite 3 WebAssembly copy
├── routers/
│   └── state_router.py            # FastAPI endpoints (/api/state/*)
├── scripts/
│   ├── build.sh                   # Typecheck + Vite build + dist PWA/WASM/manifest assertion
│   ├── deploy.sh                  # CLI helper for docker | compose
│   ├── generate-icons.py          # Build consistent PNG/ICO icons from IRONGRINDR_ICON_SOURCE
│   ├── generate-sbom.py           # CycloneDX SBOM for npm, Python, and sql.js WASM
│   ├── load-paths.sh              # Load env/paths.env and derive Debian nginx paths
│   ├── load_paths.py              # Shared Python path loader
│   ├── publish-nginx.sh           # Copy dist/ into the project document root, then install the nginx site
│   ├── install-nginx-site.sh      # Root helper: stage, swap, enable vhost, reload nginx
│   ├── setup-nginx.sh             # One-time sites-enabled include and leftover cleanup
│   ├── verify-assets.sh           # Manifests, checksums, WASM, and SBOM checks
│   ├── write-manifests.py         # PWA manifest.json and hashed release manifest
│   ├── package-release.sh         # Versioned immutable release archives
│   ├── capture-screenshots.sh     # Standard screenshots of the main screens
│   ├── compare-images.py          # Side-by-side production vs candidate screenshots
│   ├── install-git-hooks.sh       # Installs .git/hooks/pre-commit running npm run test:commit
│   └── verify-commit.sh           # Full pre-commit gate
├── services/
│   ├── analytics_service.py       # Companion analytics queries
│   ├── draft_service.py           # Active draft persistence service
│   └── workout_service.py         # Completed session persistence service
├── src/
│   ├── App.tsx                    # Top navigation, immutable IronGrindr header, dock, & modal host
│   ├── index.css                  # Tailwind v4 theme + Obsidian & Emerald Liquid Glass utilities
│   ├── main.tsx                   # React 19 entry point + safe Workbox SW registration
│   ├── vite-env.d.ts              # Typed ImportMetaEnv (NO app-name override variable)
│   ├── components/                # UI views, interactive modals, and charts (see Section 2)
│   ├── hooks/
│   │   └── usePWAInstall.ts       # BeforeInstallPrompt, iOS Safari detection & SW update state
│   ├── lib/                       # Pure math, storage, crypto, CSV, WASM SQLite, & exports
│   └── types/
│       └── index.ts               # Shared TypeScript interfaces
├── vendor/                        # Vendor and hosting information for the local static stack
├── vhost/
│   └── html/                      # Project document root for the built PWA
├── tests/
│   ├── unit/                      # Calculations, projections/Gainz Cliff, & Strong CSV tests
│   └── functional/                # End-to-end SQLite WASM roundtrip, clean state & brand guards
├── .env.example / .env.{development,staging,production}  # Vite client build variables
├── main.py / requirements.txt     # Optional FastAPI companion entry point
├── Dockerfile / Dockerfile.api / docker-compose.yml
├── nginx.conf / nginx.compose.conf / nginx.local.conf
└── vite.config.ts                 # Vite + Tailwind v4 + Workbox  PWA manifest & WASM denylist
```

Storage locations are configured in [`env/paths.env`](../env/paths.env). `npm run show:paths` prints the resolved directories. The main file stores are:

| Store | Variable | Default |
| :--- | :--- | :--- |
| Built PWA | `IRONGRINDR_DIST_DIR` | `dist/` |
| Project document root | `IRONGRINDR_VHOST_DIR` | `vhost/html/` |
| nginx site name | `IRONGRINDR_NGINX_SITE_NAME` | `irongrindr` |
| nginx site directory | derived from site name | `/var/www/irongrindr` |
| nginx document root | derived from site name | `/var/www/irongrindr/html` |
| nginx sites-available | derived from site name | `/etc/nginx/sites-available/irongrindr` |
| nginx sites-enabled | derived from site name | `/etc/nginx/sites-enabled/irongrindr` |
| Canonical icon | `IRONGRINDR_ICON_SOURCE` | `application/IronGrindr.png` |
| Companion SQLite | `DATABASE_FILE` | `irongrindr.db` locally, `/data/irongrindr.db` in Compose |
| Browser workout DB | `IRONGRINDR_BROWSER_IDB_NAME` | IndexedDB `StrongLocalDB` |
| Browser SQLite WASM | `IRONGRINDR_BROWSER_SQLITE_FILE` | `irongrindr_main.sqlite` in OPFS / IndexedDB |

---

## 2. React Components (`src/components/`)

| Component | Responsibility |
| :--- | :--- |
| `ActiveWorkoutView.tsx` | Live training logger: set weights/reps/RPE (`6.0–10.0`), Warm-up/Drop/Failure tags, per-set cues, **Superset A/B/C** linking, dedicated **Superset Rest Timer** (*End of Round* vs. *Every Set*), Copy Last / `+Overload`, inline Quick Plate Calculator, and live Brzycki 1RM readout. |
| `RoutinesView.tsx` | Saved workout templates organized by folder, custom template builder/editor with superset grouping, and instant "Start Workout" pre-fill. |
| `HistoryView.tsx` | Interactive monthly training calendar with workout indicators, date filtering, full session cards with superset & RPE badges, Quick Edit modal (inline validation), Repeat Workout, and template cloning. |
| `ExercisesView.tsx` | Searchable movement library (Barbell, Dumbbell, Machine, Cable, Bodyweight, Kettlebell) filtered by muscle group, personal record badges, and custom exercise creation. |
| `AnalyticsView.tsx` | Dashboard hub for **Volume & Tonnage** area charts, **Specific Exercise Progression** curves, **Customizable Data Explorer** (`DataExplorerPanel`), **Body Weight Tracker**, **30-Day Muscle Heatmap**, interactive **1RM Calculator** (with `?` help link), and session breakdowns. |
| `DataExplorerPanel.tsx` | Customizable multi-horizon 1RM & **The Gainz Cliff** plateau projection explorer. Renders current asymptotic trajectory (`M∞`), optimal 6–8 week Push/Pull variation trajectory, low-rep heavy `4×5 @ 85%` effort-saved calculator, and 1-tap Push/Pull routine generator. |
| `BodyWeightTracker.tsx` | Daily weigh-in log + 7-day smoothed moving-average trendline chart. |
| `MuscleHeatmap.tsx` | 30-day stimulus balance analyzer across Chest, Back, Legs, Shoulders, Arms, and Core. |
| `ExerciseSparkline.tsx` | Inline SVG 1RM progression sparkline rendered inside workout cards. |
| `HelpGuideModal.tsx` | Tabbed interactive `?` guide explaining **The Gainz Cliff & Math**, **Lifting Terms** (1RM, RPE/RIR, Working vs Warm-up Volume), **App Features**, **SQLite & Pipeline**, and the non-medical disclaimer. |
| `SettingsAndDataView.tsx` | **SQLite 3 WASM** table diagnostics, `.sqlite` import/export, live read-only **SQL Inspector**, Strong CSV import/export, Automated Data Pipeline folder/zip sync, Gym Plate & target weight configurator, SHA-256 integrity verification, AES-256-GCM vault lock/restore, FastAPI companion test, demo seed / clean wipe, and environment info card. |
| `QuickNotesDrawer.tsx` | Slide-over training notes & pinned cues drawer accessible anywhere from the top bar. |
| `QuickPlateCalculatorBar.tsx` / `PlateCalculatorModal.tsx` | Interactive barbell sleeve visualizer using the user's exact configured bar & plate denominations. |
| `RestTimerModal.tsx` | Floating iOS Liquid Glass countdown overlay with sound chimes and quick `+15s / -15s` adjustments. |
| `WorkoutSummaryModal.tsx` | End-of-session celebration summary (duration, working volume, avg RPE, best sets, auto-pipeline sync, and "Save as Routine"). |
| `AddExerciseModal.tsx` | Multi-select movement picker with muscle/equipment chips and custom movement creator. |
| `PWAInstallButton.tsx` | Cross-platform install prompt for Chromium/Android and guided Share/Dock modal for iOS Safari / macOS Safari. |

---

## 3. Core Libraries (`src/lib/`)

- **`storage.ts`**: `LocalStorageManager` orchestrating **IndexedDB v2** (`workouts`, `workoutSets`, `personalRecords`, `bodyWeights`, `routines`, `exercises`, `quickNotes`, `directoryHandles`), SHA-256 integrity digests, and automatic mirror syncs into `SQLiteLocalEngine`. IndexedDB is the browser's persistent database, not the HTTP/service-worker file cache.
- **`sqliteEngine.ts`**: `SQLiteLocalEngine` wrapping `sql.js` WebAssembly (`IronGrindrSQLiteBinaryDB` in IndexedDB + `irongrindr_main.sqlite` in OPFS). Exposes full transactional sync, parameterized read-only SQL execution, `.sqlite` binary exports, and `.sqlite` database restores.
- **`projections.ts`**: Asymptotic exponential saturation solver (`1RM(t) = Current + (M∞ − Current) · (1 − e^(-k·t))`), **The Gainz Cliff** plateau detector (`t = ln(4) / k`), 6–8 week Push/Pull variation simulator, low-rep heavy tonnage efficiency comparison, and routine builder.
- **`pipelineExport.ts`**: `createWeeklyPipelineArchive` & `syncToLocalDirectory` generating CSV + relational JSON + summary KPI bundles.
- **`dbSecurity.ts`**: Web Crypto API **PBKDF2-SHA256** (150,000 iterations) + **AES-256-GCM** encrypted snapshot vault (`.strongvault.json`) and canonical SHA-256 integrity verification.
- **`strongCsv.ts`**: Parser and serializer 100% compatible with the Strong CSV schema.
- **`calculations.ts`**: Epley/Brzycki 1RM calculators, working tonnage (excluding `[W]` warm-up sets), barbell plate loading solver, and formatting helpers.
- **`backendSync.ts`**: Optional companion adapter. Default PWA builds leave sync off. If a companion URL is configured, the app probes `/api/health` once at boot and again when the PWA becomes visible or the user tests the connection. It does not poll.
- **`pwa.ts` / `sound.ts` / `defaultExercises.ts`**: Service-worker install helpers, rest-timer audio, and the starter exercise library.

---

## 4. Local SQLite 3 WASM Relational Schema

`SQLiteLocalEngine` maintains 8 relational tables with foreign keys enabled (`PRAGMA foreign_keys = ON`):
1. `workouts` (`id`, `name`, `start_time`, `end_time`, `duration_seconds`, `notes`, `energy_level`, `routine_id`, `superset_rest_json`, `superset_modes_json`)
2. `workout_exercises` (`id`, `workout_id`, `exercise_id`, `exercise_name`, `category`, `exercise_order`, `superset_id`, `notes`)
3. `workout_sets` (`id`, `workout_id`, `workout_exercise_id`, `exercise_id`, `set_order`, `set_type`, `weight`, `reps`, `rpe`, `distance`, `seconds`, `completed`, `notes`)
4. `exercises` (`id`, `name`, `category`, `equipment`, `is_custom`, `default_rest_seconds`, `notes`)
5. `routines` (`id`, `name`, `folder`, `notes`, `exercises_json`, `last_performed`, `superset_rest_json`)
6. `personal_records` (`exercise_id`, `exercise_name`, `max_weight`, `max_volume`, `estimated_1rm`, `best_set_weight`, `best_set_reps`, `best_set_date`)
7. `body_weights` (`id`, `date`, `weight`, `unit`, `notes`, `created_at`)
8. `quick_notes` (`id`, `title`, `content`, `category`, `is_pinned`, `color`, `created_at`, `updated_at`)
