"""Extract the Scorched Borderlands sky & horizon panorama from docs/reference/background.jpeg.

Crops below the mockup HUD header (y >= 14.5%) and above the foreground cliff/characters
so the user's sunset clouds, distant mountains, Regime guard towers, camo tents, barbed-wire
fences, and golden savannah plains form a crisp seamless parallax backdrop.
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image


def main() -> None:
    proj = Path(__file__).resolve().parent.parent
    src = proj / "docs" / "reference" / "background.jpeg"
    out = proj / "public" / "assets" / "bg" / "scorched-borderlands-bg.png"
    out.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(src).convert("RGB")
    w, h = im.size

    # Crop clean sky + distant mountains + guard towers + tents + savannah plains (no HUD, no foreground characters)
    y0 = int(h * 0.145)
    y1 = int(h * 0.545)
    strip = im.crop((0, y0, w, y1))

    # Resize cleanly to crisp pixel-art 960x380 tile
    tile_w, tile_h = 960, 380
    tile = strip.resize((tile_w, tile_h), Image.Resampling.BOX)

    # Create a 1920x380 seamless mirrored panorama for wide parallax scrolling
    pano = Image.new("RGB", (tile_w * 2, tile_h))
    pano.paste(tile, (0, 0))
    pano.paste(tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (tile_w, 0))
    pano.save(out, optimize=True)
    print(f"Saved Scorched Borderlands parallax backdrop ({pano.width}x{pano.height}) to {out}")


if __name__ == "__main__":
    main()
