# Optional companion

This folder is the optional FastAPI companion. The installed PWA does not use it. Workouts stay in the browser SQLite database unless you turn companion sync on.

## Layout

| Path | Purpose |
| :--- | :--- |
| `main.py` | Companion entry point and health check |
| `config/` | SQLite connection and WAL settings |
| `domain/` | Database tables for workouts, sets, drafts, and outbox events |
| `routers/` | HTTP routes under `/api/state` |
| `services/` | The database work behind those routes |

`services/` is not a system-service folder. It holds the companion's working logic:

- `draft_service.py` saves, loads, or discards an in-progress workout
- `workout_service.py` saves a finished workout and its sets
- `analytics_service.py` totals sessions and volume, and exports a Strong CSV

## Run it locally

Python package requirements stay in the project-root [`requirements.txt`](../requirements.txt).

```bash
python3 -m pip install -r requirements.txt
python3 companion/main.py
```

The companion listens on `http://127.0.0.1:8000`.
