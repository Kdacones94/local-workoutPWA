#!/usr/bin/env python3
"""Place previous production screenshots beside the candidate build screenshots."""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]


def load(path: Path) -> Image.Image:
    return Image.open(path).convert("RGB")


def side_by_side(left: Image.Image, right: Image.Image, title: str) -> Image.Image:
    height = max(left.height, right.height) + 36
    canvas = Image.new("RGB", (left.width + right.width, height), (3, 6, 4))
    canvas.paste(left, (0, 36))
    canvas.paste(right, (left.width, 36))
    draw = ImageDraw.Draw(canvas)
    draw.text((12, 10), title, fill=(16, 185, 129), font=ImageFont.load_default())
    return canvas


def main() -> None:
    previous = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "release" / "screenshots-production"
    candidate = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "release" / "screenshots"
    output = Path(sys.argv[3]) if len(sys.argv) > 3 else ROOT / "release" / "comparison"
    output.mkdir(parents=True, exist_ok=True)

    candidate_shots = sorted(candidate.glob("*.png"))
    if not candidate_shots:
        raise SystemExit(f"No candidate screenshots in {candidate}")

    if not previous.is_dir() or not any(previous.glob("*.png")):
        for shot in candidate_shots:
            target = output / shot.name
            target.write_bytes(shot.read_bytes())
        (output / "BASELINE.txt").write_text(
            "No previous production image set was available. Candidate screenshots were recorded as the baseline.\n",
            encoding="utf-8",
        )
        print("No previous production image set was available")
        return

    for shot in candidate_shots:
        previous_shot = previous / shot.name
        if not previous_shot.is_file():
            continue
        comparison = side_by_side(load(previous_shot), load(shot), f"{shot.name}: production | candidate")
        comparison.save(output / f"compare-{shot.name}")
        print(f"wrote {output / f'compare-{shot.name}'}")


if __name__ == "__main__":
    main()
