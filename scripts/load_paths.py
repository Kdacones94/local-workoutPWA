"""Shared IronGrindr path loading for Python scripts."""

from __future__ import annotations

import os
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATHS_FILE = Path(os.environ.get("IRONGRINDR_PATHS_FILE", ROOT / "conf" / "paths.env"))
EXAMPLE_FILE = ROOT / "conf" / "paths.example.env"


def ensure_paths_file() -> Path:
    if not PATHS_FILE.is_file() and EXAMPLE_FILE.is_file() and PATHS_FILE == ROOT / "conf" / "paths.env":
        shutil.copyfile(EXAMPLE_FILE, PATHS_FILE)
    return PATHS_FILE


def load_paths() -> dict[str, str]:
    ensure_paths_file()
    values: dict[str, str] = {}
    if not PATHS_FILE.is_file():
        return values
    for raw in PATHS_FILE.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"')
    return values


def resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else ROOT / path


def path_value(key: str, default: str) -> Path:
    paths = load_paths()
    return resolve_path(os.environ.get(key, paths.get(key, default)))
