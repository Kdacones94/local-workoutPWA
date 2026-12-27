#!/usr/bin/env python3
"""Write the PWA manifest.json and a hashed release manifest from the verified build."""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
RELEASE = ROOT / "release"
PACKAGE = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def git_value(args: list[str], fallback: str) -> str:
    try:
        return subprocess.check_output(
            ["git", *args],
            cwd=ROOT,
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip() or fallback
    except (subprocess.CalledProcessError, FileNotFoundError):
        return fallback


def write_pwa_manifest() -> Path:
    source = DIST / "manifest.webmanifest"
    if not source.is_file():
        raise SystemExit("Missing dist/manifest.webmanifest")
    payload = json.loads(source.read_text(encoding="utf-8"))
    if payload.get("short_name") != "IronGrindr" or payload.get("start_url") != "/":
        raise SystemExit("PWA manifest identity does not match IronGrindr")
    target = DIST / "manifest.json"
    target.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return target


def write_release_manifest() -> Path:
    RELEASE.mkdir(parents=True, exist_ok=True)
    files = []
    for path in sorted(DIST.rglob("*")):
        if path.is_file():
            files.append(
                {
                    "path": str(path.relative_to(DIST)),
                    "sha256": sha256(path),
                    "bytes": path.stat().st_size,
                }
            )
    payload = {
        "name": "IronGrindr",
        "version": PACKAGE["version"],
        "tag": os.environ.get("GITHUB_REF_NAME") or git_value(["describe", "--tags", "--exact-match"], ""),
        "commit": os.environ.get("GITHUB_SHA") or git_value(["rev-parse", "HEAD"], ""),
        "files": files,
    }
    target = RELEASE / "manifest.json"
    target.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    checksums = RELEASE / "checksums.txt"
    checksums.write_text(
        "".join(f"{item['sha256']}  {item['path']}\n" for item in files),
        encoding="utf-8",
    )
    return target


def main() -> None:
    pwa = write_pwa_manifest()
    release = write_release_manifest()
    print(f"wrote {pwa.relative_to(ROOT)}")
    print(f"wrote {release.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
