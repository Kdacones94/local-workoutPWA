#!/usr/bin/env python3
"""Generate consistent IronGrindr PNG/ICO icons from the canonical source art."""

from __future__ import annotations

import base64
from pathlib import Path

from PIL import Image

from load_paths import ROOT, path_value

BG = (3, 6, 4, 255)

SOURCE = path_value("IRONGRINDR_ICON_SOURCE", "application/IronGrindr.png")
PUBLIC = path_value("IRONGRINDR_PUBLIC_DIR", "public")
APP_ICONS = path_value("IRONGRINDR_ICON_OUTPUT_DIR", "application/icons")
DOCS_ICON = path_value("IRONGRINDR_DOCS_ICON", "docs/images/app-icon.png")


def load_source() -> Image.Image:
    if not SOURCE.is_file():
        raise SystemExit(f"Missing canonical icon: {SOURCE}")
    image = Image.open(SOURCE).convert("RGBA")
    if image.size != (512, 512):
        image = image.resize((512, 512), Image.Resampling.LANCZOS)
    return image


def flatten(image: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BG)
    fitted = image.resize((size, size), Image.Resampling.LANCZOS)
    canvas.alpha_composite(fitted)
    return canvas


def maskable(image: Image.Image, size: int = 512, safe_ratio: float = 0.80) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BG)
    inner = max(1, int(size * safe_ratio))
    fitted = flatten(image, inner)
    offset = (size - inner) // 2
    canvas.alpha_composite(fitted, (offset, offset))
    return canvas


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)


def save_ico(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    largest = flatten(image, 48)
    largest.save(path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])


def write_svg(png_512: Path, svg_path: Path) -> None:
    encoded = base64.b64encode(png_512.read_bytes()).decode("ascii")
    svg_path.write_text(
        (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" '
            'width="512" height="512" role="img" aria-label="IronGrindr">\n'
            f'  <image href="data:image/png;base64,{encoded}" width="512" height="512"/>\n'
            "</svg>\n"
        ),
        encoding="utf-8",
    )


def main() -> None:
    source = load_source()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    APP_ICONS.mkdir(parents=True, exist_ok=True)

    outputs = {
        PUBLIC / "pwa-512x512.png": flatten(source, 512),
        PUBLIC / "pwa-192x192.png": flatten(source, 192),
        PUBLIC / "pwa-maskable-512x512.png": maskable(source, 512),
        PUBLIC / "apple-touch-icon.png": flatten(source, 180),
        PUBLIC / "favicon-32x32.png": flatten(source, 32),
        PUBLIC / "favicon-16x16.png": flatten(source, 16),
        APP_ICONS / "icon-512.png": flatten(source, 512),
        APP_ICONS / "icon-192.png": flatten(source, 192),
        APP_ICONS / "icon-180.png": flatten(source, 180),
        APP_ICONS / "icon-32.png": flatten(source, 32),
        DOCS_ICON: flatten(source, 192),
    }

    for path, image in outputs.items():
        save_png(image, path)
        print(f"wrote {path.relative_to(ROOT)}")

    save_ico(source, PUBLIC / "favicon.ico")
    print("wrote public/favicon.ico")

    write_svg(PUBLIC / "pwa-512x512.png", PUBLIC / "icon.svg")
    print("wrote public/icon.svg")

    leftover = PUBLIC / "media_1794780475975_1bd3e688.png"
    if leftover.exists():
        leftover.unlink()
        print(f"removed leftover {leftover.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
