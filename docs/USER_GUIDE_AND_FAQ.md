# IronGrindr — User Guide, Feature Examples & FAQ

> **For the people who use the gym to work out — doesn't tell you anyone's location based on distance in feet!**
> *Local-First & Open Source · Embedded SQLite 3 WASM · Built for Personal Use*

---

## 1. Feature Walkthroughs with Visual Examples

### A. Live Workout, Supersets & Dedicated Rest Timers
![Live Workout and Superset Timers](./images/workout_superset.jpg)

1. **Start a Session**: Open the **Workout** tab and either tap **Start Empty Workout** or start any saved Routine card.
2. **Create a Superset Block**:
   - Tap **Create Superset** at the bottom of your workout (or open the exercise `...` menu) to link **2 or more exercises** into `Superset A`, `Superset B`, etc.
   - Each linked block gets an emerald/teal accent bar and its own **Superset Rest Timer** header (`e.g. 90s`).
   - Toggle **End of Round** (countdown starts only after finishing all exercises in that circuit round) or **Every Set** (countdown triggers after every single set).
3. **Log Weight, Reps & RPE**:
   - Enter weight and reps; live **Brzycki Est. 1RM** calculates automatically in the header.
   - Tap **RPE** (`6.0`–`10.0`) to record perceived difficulty (`@8` = ~2 reps left in reserve, `@10` = true max).
   - Tap set badges (`1`, `2`) to mark warm-ups (`W`), drop sets (`D`), or failure (`F`). Warm-up sets are stored in SQLite but excluded from working tonnage.
   - Use **Copy Last** to fill previous weights/reps or **+Overload** to automatically bump load (`+5 lbs / +2.5 kg` at 8+ reps) or add `+1 rep`.

---

### B. Customizable Data Explorer & "The Gainz Cliff"
![1RM Asymptote Explorer and The Gainz Cliff](./images/asymptote_explorer.jpg)

1. Navigate to **Analytics** and expand **Customizable Strength Explorer & Asymptote**.
2. **Pick Any Lift & Set Controls**:
   - Select any tracked exercise, customize your **Goal 1RM**, adjust **Time Horizon** (`12–36 weeks`), **Sessions / Week** (`2×–4×`), **Split Focus** (`Push / Pull` or `Upper / Lower`), and **Training Style** (`Low-Rep Heavy 4×5 @ 85%` vs `Moderate 3×10 @ 70%`).
3. **Understand the Curves & The Gainz Cliff**:
   - **Dashed Gold Line (`M∞`)**: Your theoretical horizontal 1RM asymptote if you keep doing the exact same routine without changing stimulus.
   - **Solid Teal Curve**: Where your current unchanging trajectory bends toward that ceiling.
   - **Red Vertical Marker (`Gainz Cliff`)**: The week where you start to **plateau the most**—when your weekly gain rate falls by 75% (`t = ln(4) / k`) because your muscles have adapted to the same stimulation.
   - **Dashed Emerald Curve (`6–8w Variation Plan`)**: Models swapping in a complementary lift variation + adding `+5 lbs / +2.5 kg` overload right before hitting the cliff.
4. **Push/Pull Low-Rep Heavy Advantage & 1-Tap Builder**:
   - Inspect the live **Low-Rep Heavy Push/Pull Efficiency** card showing how `4×5 @ ~85%` delivers strong working tonnage in ~30–40% fewer total reps than `3×10`.
   - Click **Create 6–8w Push/Pull Routine** to immediately add a ready-to-run variation superset block to your Routines tab.

---

### C. In-App `?` Help, Math & Terms Guide
Tap the **`?` Help** button in the top navigation bar—or the inline **`?`** buttons next to **The Gainz Cliff** and **1RM Calculator**—to open the interactive reference modal covering:
- **Gainz Cliff & Math**: Exact `1RM(t)` saturation and `ln(4) / k` plateau formulas explained in plain English.
- **Lifting Terms**: `Epley` vs. `Brzycki` 1RM equations, `RPE / RIR` scale, and `Working` vs. `Warm-up` tonnage.
- **App Features**: Supersets, `+Overload`, custom plates, and Quick Notes.
- **SQLite & Pipeline**: How local storage, `.sqlite` dumps, `.zip` bundles, and encrypted vaults work.

---

### D. Embedded SQLite 3 WASM, Inspector & Data Pipeline
![SQLite Inspector and Data Pipeline](./images/sqlite_pipeline.jpg)

1. Open the **Database** tab to inspect live row counts across all 8 SQLite tables (`workouts`, `workout_exercises`, `workout_sets`, `exercises`, `routines`, `personal_records`, `body_weights`, `quick_notes`).
2. **SQL Inspector**: Tap **SQL Inspector** to run read-only `SELECT` / `PRAGMA` / `WITH` queries live in your browser (with quick presets for *Top PRs*, *Superset Sets*, and *RPE >= 8.5*).
3. **Download or Restore `.sqlite`**: Click **Download .sqlite** to save `IronGrindr_YYYY-MM-DD.sqlite` for DB Browser, Python, or DuckDB, or **Import .sqlite** to restore/switch databases.
4. **AES-256-GCM Vault & Pipeline `.zip`**: Lock full backups with a passphrase of at least 8 characters (`IronGrindr_Encrypted_*.strongvault.json`) or click **Download Pipeline Package (.zip)** for CSV + normalized JSON + weekly KPI summaries.

---

### E. Routines, Quick Notes & Barbell Plate Loader
![Routines, Barbell Plate Loader and Quick Notes](./images/routines_plates.jpg)

1. **Barbell Plate Setup**: In **Database → Plate Calculator Denominations**, configure your gym's exact bar weight (`45`, `35`, `25`, `15 lbs` or `20`, `15`, `10`, `7.5 kg`), available plates (including `55 lb` plates or microplates), and 1-tap milestone targets (`135`, `225`, `315`, etc.).
2. **Quick Notes Drawer**: Tap **Notes** in the top bar during any screen to pin form cues (e.g., *"Leg drive before unrack"*), nutrition reminders, or mesocycle goals.
3. **Routine Builder**: Create reusable Push/Pull or Upper/Lower templates with default sets, weights, and superset links.

---

## 2. Frequently Asked Questions (FAQ)

### Setup & Installation
- **Does IronGrindr need an account, internet connection, or cloud database?**
  No. IronGrindr is **100% local-first & open source**. All training data lives locally inside your browser using IndexedDB v2 + WebAssembly SQLite 3 (OPFS & IndexedDB binary persistence). IndexedDB is the on-device database, not the HTTP cache. The service worker cache only stores app files so the installed PWA can open offline. It works completely offline once loaded.
- **Does it track my location or distance to anyone?**
  No—zero geolocation permissions, zero background location, and zero distance-in-feet nonsense. It is strictly for people who go to the gym to lift weights and track progress.
- **How do I install IronGrindr on iPhone / iPad or Android?**
  - **iOS / iPadOS Safari**: Tap **Share** → **Add to Home Screen** → **Add**.
  - **Android / Desktop Chrome / Edge**: Tap **Install App** in the top navigation bar (or click the address bar install icon).
- **Why does the app start empty without fake workouts?**
  By design, IronGrindr starts in a clean real-world state with zero fake logs. If you want to test charts right away, tap **Database → Load Demo Workouts & Metrics**, then **Clear All Data** whenever you're ready to log your real training.

### Functionality & Math
- **What is "The Gainz Cliff" and why isn't it called something robotic?**
  When you keep doing the exact same exercise and stimulation forever, your muscles adapt and progress tapers off steeply. **The Gainz Cliff** is the point along your progression curve where weekly gains drop by 75% (`t = ln(4) / k`)—the exact moment you start to plateau the most and should rotate in a fresh 6–8 week variation or increase load.
- **Why is Push/Pull with low-rep heavy sets recommended?**
  Heavy compound sets around `4×5 @ ~85% 1RM` generate high mechanical tension and weekly tonnage with roughly 30–40% fewer total reps than `3×10`, helping manage fatigue while alternating Push and Pull movements cleanly in supersets.
- **Are Warm-up sets counted in my volume charts?**
  Sets tagged `[W]` are saved in your logs and SQLite database for full accuracy, but automatically excluded from working tonnage totals, 1RM curves, and the 30-day muscle heatmap.
- **What happens if I change my mind on plate inventory?**
  The Plate Calculator strictly uses your configured denominations from the **Database** tab and warns if you try to remove the final remaining plate or target preset.

### Privacy, Backups & Companion Server
- **Is the embedded SQLite database real?**
  Yes! Every change syncs transactionally to an authentic SQLite 3 database running via `sql.js` WebAssembly. Any file downloaded via **Download .sqlite** opens directly in desktop SQLite tools.
- **Can I encrypt my backups?**
  Yes. Enter a passphrase in **Database → Encrypted Backup Vault (AES-256-GCM)** to derive a PBKDF2-SHA256 key in Web Crypto and export a `.strongvault.json` archive.
- **Do I need the Python FastAPI Docker container?**
  No, it is completely optional. The installed PWA already runs browser-local SQLite 3 WASM with zero backend. The companion code lives in `companion/` and is not used unless you configure a URL. If a companion is configured, the app checks once at startup and again when you return to the PWA or tap Test Connection. It does not keep polling a server that is not running.
- **Where do the built files and local nginx site live?**
  The Vite build writes `dist/`. `npm run publish:nginx` copies that build into the project document root `vhost/html`, then installs it at `/var/www/irongrindr/html`. The vhost lives in `/etc/nginx/sites-available/irongrindr` and is enabled from `/etc/nginx/sites-enabled/irongrindr`. Those machine paths are derived from the site name in `conf/paths.env`. The default local nginx URL is `http://localhost:8080`.

---

## 3. Personal-Use & Non-Medical Disclaimer

IronGrindr is a personal, open-source workout tracking app built for personal gym use. The author is **not** a medical professional, doctor, physical therapist, or certified strength coach. Nothing shown in the app—including estimated 1RMs, RPE/RIR guidelines, Gainz Cliff plateau metrics, or 6–8 week Push/Pull suggestions—constitutes medical, health, or injury advice. Train safely and consult a qualified professional regarding injuries or medical conditions.
