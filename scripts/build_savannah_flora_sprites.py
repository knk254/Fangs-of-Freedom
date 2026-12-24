"""High-detail 16-bit pixel-art savannah flora generator (12 distinct specimens).

Follows docs/reference/acacia_trees.jpeg as a blueprint (zero image reuse):
- Feathery, jagged horizontal leaf sprays (no bubbly circles!) in 5 warm savannah tones
- Multi-strand ribbed bark grain & sprawling gnarled roots
- Lacy twigs peeking through the canopy underside
- 12 unique tree/flora sprites so the savannah horizon never looks repetitive.
"""

from __future__ import annotations

import math
import random
from pathlib import Path
import numpy as np
from PIL import Image

# Rich 16-bit Savannah Military / Sunset Palette
OUTLINE = (26, 17, 12, 255)
BARK_DEEP = (46, 28, 17, 255)
BARK_DARK = (74, 47, 28, 255)
BARK_MID = (114, 77, 45, 255)
BARK_LIGHT = (158, 114, 70, 255)

LEAF_DEEP = (28, 40, 18, 255)
LEAF_DARK = (52, 74, 28, 255)
LEAF_MID = (88, 112, 42, 255)
LEAF_LIGHT = (138, 158, 58, 255)
LEAF_TIP = (188, 198, 86, 255)

VINE_COL = (68, 96, 34, 255)
ROPE_DARK = (112, 80, 44, 255)
ROPE_LIGHT = (184, 146, 90, 255)
PLANK_DARK = (86, 54, 28, 255)
PLANK_LIGHT = (158, 112, 64, 255)
SILHOUETTE = (36, 22, 16, 255)


def put_px(arr: np.ndarray, x: int, y: int, col: tuple[int, int, int, int]) -> None:
    h, w, _ = arr.shape
    if 0 <= x < w and 0 <= y < h:
        arr[y, x] = col


def draw_disc(arr: np.ndarray, cx: float, cy: float, r: float, col: tuple[int, int, int, int]) -> None:
    h, w, _ = arr.shape
    ir = int(math.ceil(r))
    x0, x1 = max(0, int(cx) - ir), min(w - 1, int(cx) + ir)
    y0, y1 = max(0, int(cy) - ir), min(h - 1, int(cy) + ir)
    r2 = r * r
    for y in range(y0, y1 + 1):
        dy = y - cy
        for x in range(x0, x1 + 1):
            dx = x - cx
            if dx * dx + dy * dy <= r2:
                arr[y, x] = col


def draw_bark_branch(
    arr: np.ndarray,
    p0: tuple[float, float],
    p1: tuple[float, float],
    p2: tuple[float, float],
    r0: float,
    r1: float,
    rng: random.Random,
    silhouette: bool = False,
) -> None:
    """Quadratic Bezier branch with vertical pixel bark grooves & sunlit left edge."""
    dist = math.hypot(p2[0] - p0[0], p2[1] - p0[1])
    steps = max(28, int(dist * 2.0))
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]
        y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]
        r = r0 * (1 - t) + r1 * t

        if silhouette:
            draw_disc(arr, x, y, r, SILHOUETTE)
            continue

        draw_disc(arr, x, y, r, BARK_DEEP)
        if r >= 1.8:
            draw_disc(arr, x - r * 0.14, y - r * 0.10, r * 0.80, BARK_DARK)
        if r >= 2.8:
            draw_disc(arr, x - r * 0.24, y - r * 0.14, r * 0.56, BARK_MID)
        if r >= 4.2:
            draw_disc(arr, x - r * 0.42, y - r * 0.16, r * 0.28, BARK_LIGHT)
            # Pixelated bark fissures running along the grain
            if i % 3 == 0:
                put_px(arr, int(x + r * 0.18), int(y), BARK_DEEP)
                if rng.random() < 0.5:
                    put_px(arr, int(x - r * 0.05), int(y), BARK_DEEP)


def draw_leaf_sprig(
    arr: np.ndarray,
    cx: int,
    cy: int,
    half_w: int,
    half_h: int,
    col: tuple[int, int, int, int],
    rng: random.Random,
) -> None:
    """Draw a jagged horizontal feathery pixel leaf sprig (instead of round circles!)."""
    h, w, _ = arr.shape
    for dy in range(-half_h, half_h + 1):
        # Taper horizontal width sharply toward top/bottom for flat layered acacia look
        row_span = max(1, int(round(half_w * (1.0 - abs(dy) / (half_h + 1.15)))))
        jitter_l = rng.randint(0, 1)
        jitter_r = rng.randint(0, 1)
        y = cy + dy
        if not (0 <= y < h):
            continue
        for dx in range(-row_span + jitter_l, row_span + 1 - jitter_r):
            x = cx + dx
            if 0 <= x < w:
                arr[y, x] = col


def draw_feathery_canopy(
    arr: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    rng: random.Random,
    silhouette: bool = False,
) -> None:
    """Builds an authentic flat-topped, serrated pixel-art Acacia canopy from feathery sprigs."""
    sprig_count = max(24, int(rx * 1.65))
    sprigs: list[tuple[int, int, int, int]] = []

    for _ in range(sprig_count):
        # Distribute densely across wide horizontal shelf with ragged jagged edges
        u = rng.uniform(-1.0, 1.0)
        # Push slightly toward horizontal spread
        x_off = math.copysign(abs(u) ** 0.82, u) * rx
        # Flat underside, gently domed stepped top
        arch = math.sqrt(max(0.0, 1.0 - (x_off / (rx + 1.0)) ** 2))
        y_top = -ry * (0.45 + 0.55 * arch)
        y_bot = ry * 0.34 * arch
        y_off = rng.uniform(y_top, y_bot)

        sw = rng.randint(4, max(6, int(rx * 0.19)))
        sh = rng.randint(2, max(3, int(ry * 0.24)))
        sprigs.append((int(round(cx + x_off)), int(round(cy + y_off)), sw, sh))

    if silhouette:
        for sx, sy, sw, sh in sprigs:
            draw_leaf_sprig(arr, sx, sy, sw, sh, SILHOUETTE, rng)
        return

    # 5-layer crisp pixel foliage shading (bottom-up painter's pass)
    # 1. Deep shadow underside
    for sx, sy, sw, sh in sprigs:
        draw_leaf_sprig(arr, sx, sy + 2, sw, sh, LEAF_DEEP, rng)
    # 2. Dark olive core
    for sx, sy, sw, sh in sprigs:
        draw_leaf_sprig(arr, sx, sy + 1, max(3, sw - 1), sh, LEAF_DARK, rng)
    # 3. Mid savannah olive
    for sx, sy, sw, sh in sprigs:
        if sy < cy + ry * 0.14:
            draw_leaf_sprig(arr, sx - 1, sy, max(3, sw - 1), max(1, sh - 1), LEAF_MID, rng)
    # 4. Sunlit warm sage crown
    for sx, sy, sw, sh in sprigs:
        if sy < cy - ry * 0.12:
            draw_leaf_sprig(arr, sx - 1, sy - 1, max(2, sw - 2), 1, LEAF_LIGHT, rng)
    # 5. Crisp golden-hour sunlit leaf tips along the upper ridge
    for sx, sy, sw, _sh in sprigs:
        if sy < cy - ry * 0.34 and rng.random() < 0.72:
            for k in range(-max(1, sw // 2), max(1, sw // 2)):
                if (sx + k) % 2 == 0:
                    put_px(arr, sx + k - 1, sy - 2, LEAF_TIP)


def add_pixel_outline(arr: np.ndarray, outline_col: tuple[int, int, int, int] = OUTLINE) -> np.ndarray:
    opaque = arr[:, :, 3] > 0
    padded = np.pad(opaque, 1, mode="constant", constant_values=False)
    neighbor = (
        padded[:-2, 1:-1]
        | padded[2:, 1:-1]
        | padded[1:-1, :-2]
        | padded[1:-1, 2:]
    )
    border = neighbor & (~opaque)
    out = arr.copy()
    out[border] = outline_col
    return out


def draw_hanging_vine(arr: np.ndarray, x: int, y0: int, length: int, sway: float) -> None:
    for i in range(length):
        vx = int(round(x + math.sin(i * 0.28) * sway))
        put_px(arr, vx, y0 + i, VINE_COL)
        if i % 3 == 0:
            put_px(arr, vx + 1, y0 + i, LEAF_MID)


def draw_knotted_rope(arr: np.ndarray, x: int, y0: int, length: int) -> None:
    for i in range(length):
        put_px(arr, x, y0 + i, ROPE_DARK)
        put_px(arr, x + 1, y0 + i, ROPE_LIGHT if i % 2 == 0 else ROPE_DARK)
    draw_disc(arr, x + 0.5, y0 + length, 2.2, ROPE_DARK)
    put_px(arr, x, y0 + length - 1, ROPE_LIGHT)


def draw_plank(arr: np.ndarray, x0: int, y0: int, width: int) -> None:
    for x in range(x0, x0 + width):
        put_px(arr, x, y0, OUTLINE)
        put_px(arr, x, y0 + 1, PLANK_LIGHT)
        put_px(arr, x, y0 + 2, PLANK_LIGHT)
        put_px(arr, x, y0 + 3, PLANK_DARK)
        put_px(arr, x, y0 + 4, PLANK_DARK)
        put_px(arr, x, y0 + 5, OUTLINE)


def save_pixel_png(arr: np.ndarray, path: Path, max_colors: int = 48) -> None:
    opaque = arr[:, :, 3] > 0
    rgb = Image.fromarray(arr[:, :, :3], mode="RGB")
    q = rgb.quantize(colors=max_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    qrgb = np.array(q.convert("RGB"))
    final = np.zeros_like(arr)
    final[opaque, :3] = qrgb[opaque]
    final[opaque, 3] = 255
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(final, mode="RGBA").save(path, optimize=True)
    print(f"Saved {path.name} ({arr.shape[1]}x{arr.shape[0]})")


# ---------------------------------------------------------------------------
# 12 DISTINCT SAVANNAH SPECIMENS
# ---------------------------------------------------------------------------

def build_acacia_wide_1(out: Path) -> None:
    """Grand Umbrella Acacia with wide roots, side sub-canopies, vines & plank/rope."""
    w, h = 284, 198
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(1001)
    by, cx = h - 6, 138

    for p0, p1, p2, r0, r1 in [
        ((cx - 4, by - 22), (cx - 24, by - 7), (cx - 58, by), 7.5, 1.8),
        ((cx - 2, by - 18), (cx - 12, by - 4), (cx - 28, by + 1), 6.0, 1.8),
        ((cx + 4, by - 22), (cx + 26, by - 7), (cx + 60, by), 7.5, 1.8),
        ((cx + 2, by - 18), (cx + 16, by - 4), (cx + 34, by + 1), 5.8, 1.8),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    draw_bark_branch(arr, (cx, by - 8), (cx + 7, by - 46), (cx - 5, by - 84), 14.0, 9.2, rng)

    boughs = [
        ((cx - 5, by - 66), (cx - 44, by - 78), (cx - 90, by - 84), 5.8, 1.8),
        ((cx + 4, by - 68), (cx + 46, by - 76), (cx + 90, by - 82), 5.6, 1.8),
        ((cx - 5, by - 78), (cx - 42, by - 114), (cx - 104, by - 128), 7.2, 2.0),
        ((cx - 46, by - 106), (cx - 68, by - 128), (cx - 86, by - 140), 4.0, 1.5),
        ((cx - 3, by - 82), (cx - 18, by - 120), (cx - 46, by - 148), 6.4, 1.8),
        ((cx + 2, by - 82), (cx + 26, by - 120), (cx + 54, by - 146), 6.4, 1.8),
        ((cx + 4, by - 76), (cx + 50, by - 110), (cx + 108, by - 126), 7.0, 2.0),
        ((cx + 52, by - 104), (cx + 78, by - 124), (cx + 94, by - 136), 3.8, 1.4),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    draw_plank(arr, cx - 54, by - 80, 44)
    draw_plank(arr, cx + 10, by - 76, 46)
    draw_knotted_rope(arr, cx + 40, by - 71, 46)
    draw_hanging_vine(arr, cx - 44, by - 110, 28, 2.0)
    draw_hanging_vine(arr, cx + 56, by - 106, 24, 1.8)

    for px, py, rx, ry in [
        (cx - 90, by - 90, 34, 12),
        (cx + 92, by - 88, 32, 11),
        (cx - 88, by - 134, 48, 16),
        (cx + 94, by - 132, 48, 16),
        (cx - 34, by - 150, 58, 18),
        (cx + 38, by - 148, 58, 18),
        (cx + 2, by - 160, 68, 18),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_acacia_wide_2(out: Path) -> None:
    """Windswept asymmetrical double-deck umbrella acacia leaning strongly right."""
    w, h = 264, 178
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(2002)
    by, cx = h - 6, 98

    draw_bark_branch(arr, (cx, by - 16), (cx - 18, by - 5), (cx - 42, by), 6.5, 1.8, rng)
    draw_bark_branch(arr, (cx, by - 16), (cx + 22, by - 5), (cx + 46, by), 6.5, 1.8, rng)
    # Strong wind-bent trunk leaning right
    draw_bark_branch(arr, (cx, by - 6), (cx + 16, by - 46), (cx + 36, by - 88), 11.5, 7.0, rng)

    boughs = [
        ((cx + 18, by - 64), (cx - 18, by - 84), (cx - 56, by - 94), 5.6, 1.8),
        ((cx + 32, by - 82), (cx + 6, by - 112), (cx - 26, by - 126), 5.4, 1.8),
        ((cx + 36, by - 86), (cx + 62, by - 116), (cx + 96, by - 130), 6.2, 2.0),
        ((cx + 30, by - 76), (cx + 76, by - 94), (cx + 124, by - 104), 5.8, 1.8),
        ((cx + 72, by - 96), (cx + 96, by - 114), (cx + 118, by - 120), 3.6, 1.4),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    draw_hanging_vine(arr, cx + 68, by - 102, 22, 1.8)

    for px, py, rx, ry in [
        (cx - 52, by - 98, 40, 13),
        (cx - 14, by - 130, 48, 15),
        (cx + 46, by - 138, 62, 17),
        (cx + 106, by - 126, 48, 15),
        (cx + 120, by - 104, 34, 11),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_acacia_wide_3(out: Path) -> None:
    """Twin-trunk forked V-acacia with wide airy lacy crown."""
    w, h = 256, 176
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(3003)
    by, cx = h - 6, 128

    draw_bark_branch(arr, (cx, by - 14), (cx - 22, by - 4), (cx - 44, by), 6.0, 1.8, rng)
    draw_bark_branch(arr, (cx, by - 14), (cx + 22, by - 4), (cx + 44, by), 6.0, 1.8, rng)
    # Split twin trunks rising from base!
    draw_bark_branch(arr, (cx - 4, by - 6), (cx - 18, by - 44), (cx - 38, by - 88), 9.0, 5.2, rng)
    draw_bark_branch(arr, (cx + 4, by - 6), (cx + 22, by - 42), (cx + 44, by - 84), 8.8, 5.0, rng)

    boughs = [
        ((cx - 38, by - 86), (cx - 66, by - 108), (cx - 94, by - 118), 4.8, 1.6),
        ((cx - 36, by - 86), (cx - 22, by - 114), (cx - 8, by - 132), 4.6, 1.6),
        ((cx + 44, by - 82), (cx + 24, by - 112), (cx + 12, by - 128), 4.6, 1.6),
        ((cx + 44, by - 82), (cx + 72, by - 104), (cx + 98, by - 114), 4.8, 1.6),
        ((cx + 22, by - 64), (cx + 58, by - 72), (cx + 86, by - 78), 3.6, 1.4),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for px, py, rx, ry in [
        (cx - 84, by - 122, 38, 13),
        (cx - 28, by - 136, 48, 15),
        (cx + 26, by - 132, 46, 15),
        (cx + 84, by - 118, 40, 13),
        (cx + 82, by - 82, 26, 10),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_acacia_tall_1(out: Path) -> None:
    """Tall graceful Fever-Tree Acacia with slender S-curve trunk & high stepped canopies."""
    w, h = 196, 204
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(4004)
    by, cx = h - 6, 98

    draw_bark_branch(arr, (cx, by - 14), (cx - 16, by - 3), (cx - 30, by), 5.5, 1.6, rng)
    draw_bark_branch(arr, (cx, by - 14), (cx + 16, by - 3), (cx + 32, by), 5.5, 1.6, rng)
    # Tall slender S-curve trunk
    draw_bark_branch(arr, (cx, by - 6), (cx + 14, by - 58), (cx - 8, by - 118), 8.5, 4.8, rng)

    boughs = [
        ((cx + 2, by - 92), (cx - 34, by - 104), (cx - 64, by - 112), 4.2, 1.5),
        ((cx - 8, by - 116), (cx - 38, by - 142), (cx - 68, by - 154), 4.4, 1.5),
        ((cx - 6, by - 118), (cx + 8, by - 148), (cx + 22, by - 166), 4.2, 1.5),
        ((cx - 4, by - 112), (cx + 34, by - 134), (cx + 66, by - 144), 4.4, 1.5),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for px, py, rx, ry in [
        (cx - 62, by - 116, 30, 11),
        (cx - 54, by - 158, 38, 13),
        (cx + 8, by - 170, 52, 15),
        (cx + 58, by - 148, 36, 12),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_acacia_med_1(out: Path) -> None:
    """Medium Spreading Acacia with delicate lacy branching."""
    w, h = 224, 152
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(5005)
    by, cx = h - 5, 124

    draw_bark_branch(arr, (cx, by - 12), (cx - 14, by - 3), (cx - 28, by), 5.0, 1.5, rng)
    draw_bark_branch(arr, (cx, by - 12), (cx + 14, by - 3), (cx + 26, by), 5.0, 1.5, rng)
    draw_bark_branch(arr, (cx, by - 4), (cx + 10, by - 36), (cx - 6, by - 68), 8.2, 5.2, rng)

    boughs = [
        ((cx - 6, by - 64), (cx - 44, by - 80), (cx - 90, by - 92), 4.6, 1.5),
        ((cx - 30, by - 74), (cx - 48, by - 94), (cx - 64, by - 104), 3.2, 1.3),
        ((cx - 4, by - 66), (cx - 12, by - 94), (cx - 22, by - 116), 4.4, 1.5),
        ((cx - 2, by - 64), (cx + 24, by - 92), (cx + 46, by - 110), 4.4, 1.5),
        ((cx + 2, by - 60), (cx + 44, by - 78), (cx + 78, by - 88), 4.0, 1.4),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for px, py, rx, ry in [
        (cx - 78, by - 96, 36, 12),
        (cx - 26, by - 116, 48, 15),
        (cx + 28, by - 112, 46, 14),
        (cx + 68, by - 94, 34, 11),
        (cx, by - 124, 52, 14),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_acacia_med_2(out: Path) -> None:
    """Low gnarled flat-top bushveld acacia with low spreading limbs."""
    w, h = 212, 132
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(6006)
    by, cx = h - 5, 92

    draw_bark_branch(arr, (cx, by - 10), (cx - 16, by - 3), (cx - 32, by), 5.5, 1.6, rng)
    draw_bark_branch(arr, (cx, by - 10), (cx + 18, by - 3), (cx + 34, by), 5.5, 1.6, rng)
    draw_bark_branch(arr, (cx, by - 4), (cx - 10, by - 28), (cx + 6, by - 54), 9.0, 5.8, rng)

    boughs = [
        ((cx + 4, by - 50), (cx - 32, by - 66), (cx - 72, by - 76), 5.0, 1.6),
        ((cx + 6, by - 52), (cx + 12, by - 76), (cx + 18, by - 92), 4.6, 1.5),
        ((cx + 8, by - 48), (cx + 52, by - 64), (cx + 96, by - 74), 5.2, 1.6),
        ((cx + 48, by - 60), (cx + 66, by - 78), (cx + 82, by - 88), 3.2, 1.3),
    ]
    for p0, p1, p2, r0, r1 in boughs:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for px, py, rx, ry in [
        (cx - 58, by - 80, 34, 11),
        (cx + 12, by - 96, 52, 14),
        (cx + 76, by - 84, 42, 13),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_silhouette_1(out: Path) -> None:
    """Wide flat-topped Sunset Silhouette Umbrella Acacia."""
    w, h = 216, 142
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(7007)
    by, cx = h - 4, 108

    draw_bark_branch(arr, (cx, by - 14), (cx - 18, by - 3), (cx - 38, by), 6.0, 1.8, rng, True)
    draw_bark_branch(arr, (cx, by - 14), (cx + 18, by - 3), (cx + 38, by), 6.0, 1.8, rng, True)
    draw_bark_branch(arr, (cx, by - 4), (cx + 4, by - 34), (cx - 2, by - 64), 10.2, 6.2, rng, True)

    for p0, p1, p2, r0, r1 in [
        ((cx - 2, by - 54), (cx - 36, by - 62), (cx - 70, by - 66), 4.6, 1.6),
        ((cx + 2, by - 54), (cx + 36, by - 62), (cx + 70, by - 66), 4.6, 1.6),
        ((cx - 2, by - 62), (cx - 38, by - 88), (cx - 82, by - 98), 5.2, 1.8),
        ((cx, by - 64), (cx - 14, by - 94), (cx - 28, by - 112), 4.8, 1.6),
        ((cx, by - 64), (cx + 16, by - 94), (cx + 32, by - 110), 4.8, 1.6),
        ((cx + 2, by - 60), (cx + 40, by - 86), (cx + 82, by - 96), 5.2, 1.8),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng, True)

    for px, py, rx, ry in [
        (cx - 66, by - 70, 26, 9),
        (cx + 66, by - 70, 26, 9),
        (cx - 64, by - 102, 40, 13),
        (cx + 64, by - 102, 40, 13),
        (cx, by - 116, 62, 15),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng, True)

    save_pixel_png(arr, out, max_colors=4)


def build_silhouette_2(out: Path) -> None:
    """Tall asymmetrical double-tier Sunset Silhouette Acacia."""
    w, h = 188, 158
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(8008)
    by, cx = h - 4, 88

    draw_bark_branch(arr, (cx, by - 12), (cx - 16, by - 3), (cx - 30, by), 5.2, 1.6, rng, True)
    draw_bark_branch(arr, (cx, by - 12), (cx + 16, by - 3), (cx + 32, by), 5.2, 1.6, rng, True)
    draw_bark_branch(arr, (cx, by - 4), (cx + 12, by - 44), (cx + 4, by - 92), 8.2, 4.6, rng, True)

    for p0, p1, p2, r0, r1 in [
        ((cx + 6, by - 68), (cx - 26, by - 78), (cx - 56, by - 84), 4.2, 1.5),
        ((cx + 4, by - 90), (cx - 24, by - 114), (cx - 54, by - 124), 4.4, 1.5),
        ((cx + 4, by - 90), (cx + 34, by - 112), (cx + 68, by - 120), 4.6, 1.6),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng, True)

    for px, py, rx, ry in [
        (cx - 52, by - 88, 28, 9),
        (cx - 40, by - 128, 38, 12),
        (cx + 22, by - 134, 48, 13),
        (cx + 62, by - 122, 32, 10),
    ]:
        draw_feathery_canopy(arr, px, py, rx, ry, rng, True)

    save_pixel_png(arr, out, max_colors=4)


def build_baobab_1(out: Path) -> None:
    """Ancient bottle-trunk Baobab."""
    w, h = 192, 188
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(9009)
    by, cx = h - 6, 96

    draw_bark_branch(arr, (cx - 10, by - 6), (cx - 18, by - 54), (cx - 6, by - 104), 20.0, 14.0, rng)
    draw_bark_branch(arr, (cx + 10, by - 6), (cx + 18, by - 54), (cx + 6, by - 104), 20.0, 14.0, rng)
    draw_bark_branch(arr, (cx, by - 8), (cx, by - 58), (cx, by - 106), 22.0, 15.0, rng)

    for p0, p1, p2, r0, r1 in [
        ((cx - 12, by - 100), (cx - 44, by - 124), (cx - 72, by - 136), 8.0, 2.2),
        ((cx - 6, by - 104), (cx - 24, by - 138), (cx - 40, by - 156), 7.0, 2.0),
        ((cx + 4, by - 106), (cx + 12, by - 140), (cx + 16, by - 160), 7.4, 2.0),
        ((cx + 12, by - 100), (cx + 46, by - 122), (cx + 72, by - 138), 8.0, 2.2),
        ((cx + 28, by - 120), (cx + 50, by - 142), (cx + 60, by - 154), 4.4, 1.6),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for tx, ty, rx, ry in [
        (cx - 68, by - 140, 24, 10),
        (cx - 38, by - 158, 28, 11),
        (cx + 14, by - 162, 30, 12),
        (cx + 56, by - 154, 26, 10),
        (cx + 70, by - 140, 24, 10),
    ]:
        draw_feathery_canopy(arr, tx, ty, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_baobab_2(out: Path) -> None:
    """Multi-stemmed split ancient Baobab."""
    w, h = 196, 176
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(1010)
    by, cx = h - 6, 98

    draw_bark_branch(arr, (cx - 12, by - 6), (cx - 22, by - 48), (cx - 28, by - 92), 18.0, 11.5, rng)
    draw_bark_branch(arr, (cx + 12, by - 6), (cx + 22, by - 48), (cx + 26, by - 90), 18.0, 11.5, rng)
    draw_bark_branch(arr, (cx, by - 8), (cx, by - 36), (cx, by - 68), 16.0, 12.0, rng)

    for p0, p1, p2, r0, r1 in [
        ((cx - 28, by - 88), (cx - 56, by - 114), (cx - 78, by - 126), 7.0, 2.0),
        ((cx - 24, by - 90), (cx - 16, by - 124), (cx - 8, by - 142), 6.5, 2.0),
        ((cx + 24, by - 88), (cx + 18, by - 122), (cx + 14, by - 140), 6.5, 2.0),
        ((cx + 26, by - 86), (cx + 56, by - 110), (cx + 78, by - 124), 7.0, 2.0),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for tx, ty, rx, ry in [
        (cx - 72, by - 130, 24, 10),
        (cx - 12, by - 144, 30, 11),
        (cx + 22, by - 142, 28, 11),
        (cx + 72, by - 128, 24, 10),
    ]:
        draw_feathery_canopy(arr, tx, ty, rx, ry, rng)

    save_pixel_png(add_pixel_outline(arr), out)


def build_scrub_acacia(out: Path) -> None:
    w, h = 128, 94
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(1111)
    by, cx = h - 4, 64

    draw_bark_branch(arr, (cx, by - 4), (cx + 8, by - 22), (cx - 4, by - 44), 5.8, 3.2, rng)
    for p0, p1, p2, r0, r1 in [
        ((cx - 2, by - 36), (cx - 24, by - 46), (cx - 44, by - 52), 3.4, 1.3),
        ((cx - 2, by - 40), (cx - 10, by - 58), (cx - 16, by - 68), 3.2, 1.3),
        ((cx + 2, by - 38), (cx + 20, by - 52), (cx + 40, by - 56), 3.4, 1.3),
        ((cx + 2, by - 30), (cx + 24, by - 38), (cx + 40, by - 42), 2.6, 1.2),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    draw_feathery_canopy(arr, cx - 36, by - 56, 22, 10, rng)
    draw_feathery_canopy(arr, cx - 6, by - 70, 30, 12, rng)
    draw_feathery_canopy(arr, cx + 30, by - 58, 24, 10, rng)

    save_pixel_png(add_pixel_outline(arr), out, max_colors=40)


def build_sapling(out: Path) -> None:
    w, h = 68, 54
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rng = random.Random(1212)
    by, cx = h - 3, 34

    for p0, p1, p2, r0, r1 in [
        ((cx, by), (cx - 8, by - 16), (cx - 22, by - 30), 2.2, 0.9),
        ((cx, by), (cx - 2, by - 20), (cx - 6, by - 38), 2.2, 0.9),
        ((cx, by), (cx + 6, by - 18), (cx + 20, by - 34), 2.2, 0.9),
        ((cx, by - 6), (cx + 12, by - 16), (cx + 24, by - 22), 1.6, 0.8),
    ]:
        draw_bark_branch(arr, p0, p1, p2, r0, r1, rng)

    for lx, ly in [(12, 20), (26, 14), (38, 12), (50, 18), (54, 28), (18, 30), (40, 26)]:
        draw_feathery_canopy(arr, lx, ly, 8.0, 4.5, rng)

    save_pixel_png(add_pixel_outline(arr), out, max_colors=32)


def main() -> None:
    proj = Path(__file__).resolve().parent.parent
    out_dir = proj / "public" / "assets" / "flora"
    build_acacia_wide_1(out_dir / "acacia-wide-1.png")
    build_acacia_wide_2(out_dir / "acacia-wide-2.png")
    build_acacia_wide_3(out_dir / "acacia-wide-3.png")
    build_acacia_tall_1(out_dir / "acacia-tall-1.png")
    build_acacia_med_1(out_dir / "acacia-med-1.png")
    build_acacia_med_2(out_dir / "acacia-med-2.png")
    build_silhouette_1(out_dir / "acacia-sil-1.png")
    build_silhouette_2(out_dir / "acacia-sil-2.png")
    build_baobab_1(out_dir / "baobab-1.png")
    build_baobab_2(out_dir / "baobab-2.png")
    build_scrub_acacia(out_dir / "acacia-scrub.png")
    build_sapling(out_dir / "acacia-sapling.png")


if __name__ == "__main__":
    main()
