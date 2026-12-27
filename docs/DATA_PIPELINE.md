# Data Pipeline & Orchestration Specification

When you click **"Download Pipeline Package (.zip)"** or **"Export Now to Folder"** inside **Database → Automated Weekly Data Pipeline**, IronGrindr (`src/lib/pipelineExport.ts`) compiles your local IndexedDB/SQLite history into an analytics-ready ETL bundle—100% inside your browser.

---

## 1. Orchestration Flow

```text
User Trigger
  ├── Manual: "Download Pipeline Package (.zip)"
  ├── Manual: "Export Now to Folder"
  └── Auto:   Workout Completion (when Pipeline Enabled & schedule = EveryWorkout | Daily)
        │
        ▼
createWeeklyPipelineArchive(workouts)
  ├── 1. exportToStrongCSV(workouts)              ──▶ <Base>_Workouts.csv
  ├── 2. generateNormalizedJSONSchema(workouts)   ──▶ <Base>_Schema.json (v2.0.0)
  ├── 3. generateMetricsSummary(workouts)         ──▶ <Base>_Summary.json
  └── 4. Generate PIPELINE_README.md              ──▶ Included inside .zip archive
        │
        ├── Browser Download:  IronGrindr_Pipeline_<YYYY-MM-DD>_W<NN>.zip
        └── Folder Sync (FSA): IronGrindr_Workouts_<YYYY-MM-DD>.csv
                               IronGrindr_Schema_<YYYY-MM-DD>.json
                               IronGrindr_Summary_<YYYY-MM-DD>.json
```

---

## 2. Archive Contents (Clicking "Download Pipeline Package (.zip)")

Downloaded filename format: **`IronGrindr_Pipeline_<YYYY-MM-DD>_W<ISO_WEEK>.zip`**
*(Example: `IronGrindr_Pipeline_2026-12-18_W51.zip`)*

Inside the `.zip`, `JSZip` writes 4 deterministic files:

### File 1: `<Base>_Workouts.csv`
100% compatible with the official Strong CSV schema (UTF-8, quoted fields).
Columns: `Date`, `Workout Name`, `Duration`, `Exercise Name`, `Set Order`, `Weight`, `Reps`, `Distance`, `Seconds`, `Notes`, `Workout Notes`, `RPE`.

### File 2: `<Base>_Schema.json` (`schema_version: "2.0.0"`)
Normalized two-table relational JSON export built for Pandas, Polars, DuckDB, or SQL warehouse ingestion:

```json
{
  "schema_version": "2.0.0",
  "generated_at": "2026-12-18T12:00:00.000Z",
  "generator": "IronGrindr Local-First & Open Source Data Pipeline Exporter",
  "tables": {
    "workouts": [
      {
        "id": "workout_1760000000000",
        "name": "Heavy Push/Pull Block",
        "start_time": "2026-12-18T08:00:00.000Z",
        "end_time": "2026-12-18T08:50:00.000Z",
        "duration_seconds": 3000,
        "duration_minutes": 50.0,
        "total_volume": 12450,
        "notes": null,
        "routine_id": "routine_1"
      }
    ],
    "sets": [
      {
        "workout_id": "workout_1760000000000",
        "workout_date": "2026-12-18T08:00:00.000Z",
        "workout_name": "Heavy Push/Pull Block",
        "exercise_id": "ex_bench_press_barbell",
        "exercise_name": "Bench Press (Barbell)",
        "category": "Chest",
        "exercise_order": 1,
        "set_order": 1,
        "set_type": "normal",
        "weight": 225,
        "reps": 5,
        "volume": 1125,
        "rpe": 8.5,
        "distance_meters": 0,
        "duration_seconds": 0,
        "completed": true,
        "notes": null
      }
    ]
  }
}
```

### File 3: `<Base>_Summary.json`
Pre-aggregated KPI rollup JSON for lightweight dashboards:
- `export_timestamp`
- `total_workouts_logged`
- `total_volume_lifted`
- `total_sets_completed`
- `total_training_hours`
- `volume_by_muscle_group` (keyed by muscle group)
- `sets_by_muscle_group` (keyed by muscle group)

### File 4: `PIPELINE_README.md`
Self-contained archive manifest and copy-paste **Python / Pandas** starter script referencing the exact file names in that weekly bundle.

---

## 3. Direct Folder Sync ("Export Now to Folder")

On Chromium-based desktop browsers supporting the **File System Access API** (`window.showDirectoryPicker`), you can connect a local directory once (e.g., an Obsidian vault, iCloud/Dropbox folder, or local `data/` directory):

1. Click **Connect Folder** and grant `readwrite` permission. The handle persists inside IndexedDB (`directoryHandles` store).
2. Clicking **Export Now to Folder** (or completing a workout with **EveryWorkout** / **Daily** enabled) writes three standalone files straight to disk:
   - `IronGrindr_Workouts_<YYYY-MM-DD>.csv`
   - `IronGrindr_Schema_<YYYY-MM-DD>.json`
   - `IronGrindr_Summary_<YYYY-MM-DD>.json`

*(Firefox and iOS Safari lack `showDirectoryPicker` and cleanly display an inline hint to use **Download Pipeline Package (.zip)** instead.)*

---

## 4. Direct `.sqlite` & Encrypted Vault Exports

Alongside the JSON/CSV pipeline archive, the **Database** tab also offers:
- **`IronGrindr_<YYYY-MM-DD>.sqlite`**: Full relational SQLite 3 binary dump exported directly from `sql.js` WASM. Open it in **DB Browser for SQLite**, **Datasette**, **DuckDB**, or Python `sqlite3`.
- **`IronGrindr_Backup_<YYYY-MM-DD>.json`**: Full app state snapshot signed with a deterministic **SHA-256** integrity checksum.
- **`IronGrindr_Encrypted_<YYYY-MM-DD>.strongvault.json`**: Client-side **PBKDF2-SHA256 + AES-256-GCM** encrypted backup locked with your passphrase before touching disk.

---

## 5. Downstream Ingestion Examples

### Python / DuckDB Example (Querying `.sqlite` or `_Schema.json`)
```python
import duckdb
import json
import pandas as pd

# Option A: Query the exported .sqlite database directly
con = duckdb.connect()
con.execute("INSTALL sqlite; LOAD sqlite;")
df_prs = con.execute("""
    SELECT exercise_name, max_weight, estimated_1rm, best_set_reps
    FROM sqlite_scan('IronGrindr_2026-12-18.sqlite', 'personal_records')
    ORDER BY estimated_1rm DESC
""").df()
print(df_prs)

# Option B: Ingest the normalized JSON Pipeline Schema
with open("IronGrindr_Pipeline_2026-12-18_W51_Schema.json") as f:
    schema = json.load(f)

df_sets = pd.DataFrame(schema["tables"]["sets"])
print(df_sets.groupby("category")["volume"].sum())
```

### Optional Companion FastAPI Sync
If `VITE_ENABLE_COMPANION_SYNC=true` and a FastAPI server is configured:
- Active workouts send to `PUT /api/state/active` on each change (including `superset_id`, `superset_rest_seconds`, and `rpe`). Companion sync stays off until that later server is locked down.
- Finished sessions commit to `POST /api/state/complete` into SQLite WAL storage (`DATABASE_FILE=/data/irongrindr.db`).
