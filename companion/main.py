import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

COMPANION_DIR = Path(__file__).resolve().parent
if str(COMPANION_DIR) not in sys.path:
    sys.path.insert(0, str(COMPANION_DIR))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config.database import init_db
from domain import models as _models  # noqa: F401  register SQLModel tables
from domain import outbox_models as _outbox_models  # noqa: F401
from routers.state_router import router as state_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Initialize SQLite database and tables with WAL mode
    init_db()
    yield


app = FastAPI(
    title="IronGrindr SQLite Companion Backend",
    version="0.5.0",
    description="Optional companion SQLite WAL microservice for IronGrindr PWA (Local-First & Open Source).",
    lifespan=lifespan,
)

# Enable CORS for local PWA clients talking to an optional companion
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(state_router)


@app.get("/")
def root():
    return {
        "service": "IronGrindr Companion Backend",
        "status": "online",
        "storage": "SQLite WAL Mode",
        "endpoints": [
            "/api/health",
            "/api/state/active",
            "/api/state/complete",
            "/api/state/summary/{user_id}",
            "/api/state/export/csv",
        ],
    }


@app.get("/api/health")
def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
