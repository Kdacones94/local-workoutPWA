#!/usr/bin/env python3
"""Generate a CycloneDX SBOM for the local-first IronGrindr app."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
PACKAGE = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
LOCK = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def npm_components() -> list[dict]:
    components = []
    for name, meta in sorted((LOCK.get("packages") or {}).items()):
        if not name or name == "":
            continue
        package_name = name.split("node_modules/")[-1]
        version = meta.get("version")
        if not version:
            continue
        components.append(
            {
                "type": "library",
                "name": package_name,
                "version": version,
                "purl": f"pkg:npm/{package_name}@{version}",
            }
        )
    return components


def python_components() -> list[dict]:
    components = []
    requirements = ROOT / "requirements.txt"
    if not requirements.is_file():
        return components
    for raw in requirements.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        components.append({"type": "library", "name": line, "purl": f"pkg:pypi/{line}"})
    return components


def wasm_components() -> list[dict]:
    components = []
    for relative in ("public/sql-wasm.wasm", "public/sql-wasm-browser.wasm", "dist/sql-wasm.wasm", "dist/sql-wasm-browser.wasm"):
        path = ROOT / relative
        if not path.is_file():
            continue
        components.append(
            {
                "type": "file",
                "name": relative,
                "description": "sql.js SQLite 3 WebAssembly runtime",
                "hashes": [{"alg": "SHA-256", "content": sha256(path)}],
            }
        )
    return components


def main() -> None:
    components = npm_components() + python_components() + wasm_components()
    if not any(item.get("name", "").endswith(".wasm") for item in components):
        raise SystemExit("SBOM is missing the SQLite WASM runtime")
    RELEASE.mkdir(parents=True, exist_ok=True)
    payload = {
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "version": 1,
        "metadata": {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "component": {
                "type": "application",
                "name": PACKAGE["name"],
                "version": PACKAGE["version"],
            },
        },
        "components": components,
    }
    target = RELEASE / "irongrindr.sbom.json"
    target.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
