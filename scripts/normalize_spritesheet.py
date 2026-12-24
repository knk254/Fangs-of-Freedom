"""Deterministic sprite-sheet normalizer for Savannah Guerillas.

Takes a raw generated NxM chroma-key sprite sheet, removes the background with
edge de-fringing, segments each grid cell, normalizes scale across all frames
using a shared character height, anchors every frame at bottom-center, and
quantizes to a crisp pixel-art palette with hard binary alpha.
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image


def remove_chroma_background(
    img: Image.Image,
    tol: float = 85.0,
    despill: bool = True,
) -> Image.Image:
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    h, w, _ = rgba.shape

    # Sample background color from the four corners
    corners = np.array([
        rgba[2, 2, :3],
        rgba[2, w - 3, :3],
        rgba[h - 3, 2, :3],
        rgba[h - 3, w - 3, :3],
    ])
    bg = np.median(corners, axis=0)

    # Distance from background color
    dist = np.linalg.norm(rgba[:, :, :3] - bg, axis=2)

    # Also catch magenta-ish pixels (high R and B, low G) if bg is magenta
    is_magenta_bg = (bg[0] > 180 and bg[2] > 180 and bg[1] < 90)
    if is_magenta_bg:
        magenta_score = np.minimum(rgba[:, :, 0], rgba[:, :, 2]) - rgba[:, :, 1]
        bg_candidate = (dist < tol) | ((magenta_score > 95) & (rgba[:, :, 1] < 130))
    else:
        bg_candidate = dist < tol

    # Flood-fill from all border pixels so enclosed areas of similar color aren't wrongly erased
    # Plus also remove interior magenta holes (between legs, tail, arms) using strict threshold
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also remove pure interior chroma holes (e.g. gaps between legs/arms/tail)
    if is_magenta_bg:
        strict_bg = (dist < tol * 0.72) | ((magenta_score > 130) & (rgba[:, :, 1] < 95))
        visited |= strict_bg

    alpha = np.where(visited, 0, 255).astype(np.uint8)

    # Erode 1px halo if pixels adjacent to transparent have strong magenta spill
    if despill and is_magenta_bg:
        padded = np.pad(visited, 1, mode="constant", constant_values=True)
        near_bg = (
            padded[:-2, 1:-1]
            | padded[2:, 1:-1]
            | padded[1:-1, :-2]
            | padded[1:-1, 2:]
        )
        spill = near_bg & (~visited) & ((np.minimum(rgba[:, :, 0], rgba[:, :, 2]) - rgba[:, :, 1]) > 40)
        alpha[spill] = 0

        # Clamp any residual magenta tint on surviving border pixels
        edge = near_bg & (alpha > 0)
        r = rgba[:, :, 0]
        g = rgba[:, :, 1]
        b = rgba[:, :, 2]
        # Replace magenta spill on dark outlines with warm dark ink
        purple_tint = edge & (r > g + 25) & (b > g + 25)
        rgba[purple_tint, 0] = np.minimum(r[purple_tint], g[purple_tint] + 10)
        rgba[purple_tint, 2] = np.minimum(b[purple_tint], g[purple_tint] + 8)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgba[:, :, :3], 0, 255).astype(np.uint8)
    out[:, :, 3] = alpha
    return Image.fromarray(out, mode="RGBA")


def clean_cell_noise(cell_rgba: np.ndarray, min_pixels: int = 25) -> np.ndarray:
    """Remove tiny disconnected dust/artifact specks in a cell."""
    h, w, _ = cell_rgba.shape
    mask = cell_rgba[:, :, 3] > 0
    labels = np.zeros((h, w), dtype=np.int32)
    cur = 0
    sizes: list[int] = [0]

    for y in range(h):
        for x in range(w):
            if mask[y, x] and labels[y, x] == 0:
                cur += 1
                q = deque([(y, x)])
                labels[y, x] = cur
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and labels[ny, nx] == 0:
                            labels[ny, nx] = cur
                            q.append((ny, nx))
                sizes.append(cnt)

    cleaned = cell_rgba.copy()
    for lbl in range(1, cur + 1):
        if sizes[lbl] < min_pixels:
            cleaned[labels == lbl, 3] = 0
    return cleaned


def extract_cell_sprites(
    arr: np.ndarray,
    cols: int,
    rows: int,
    min_pixels: int = 30,
) -> list[Image.Image | None]:
    """Segment sprites by connected components assigned to their grid cell.

    This prevents outstretched limbs or weapons (like Kazi's lunge knife) that
    slightly cross a uniform cell divider from being sliced into the next cell.
    """
    h, w, _ = arr.shape
    mask = arr[:, :, 3] > 0
    labels = np.zeros((h, w), dtype=np.int32)
    cur = 0
    comp_pixels: dict[int, tuple[int, int, int, int, int, float, float]] = {}

    for y in range(h):
        for x in range(w):
            if mask[y, x] and labels[y, x] == 0:
                cur += 1
                q = deque([(y, x)])
                labels[y, x] = cur
                cnt = 0
                min_x = max_x = x
                min_y = max_y = y
                sum_x = 0.0
                sum_y = 0.0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    sum_x += cx
                    sum_y += cy
                    if cx < min_x:
                        min_x = cx
                    if cx > max_x:
                        max_x = cx
                    if cy < min_y:
                        min_y = cy
                    if cy > max_y:
                        max_y = cy
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and labels[ny, nx] == 0:
                            labels[ny, nx] = cur
                            q.append((ny, nx))
                if cnt >= min_pixels:
                    comp_pixels[cur] = (
                        cnt,
                        min_x,
                        min_y,
                        max_x,
                        max_y,
                        sum_x / cnt,
                        sum_y / cnt,
                    )

    cell_w = w / cols
    cell_h = h / rows
    cell_comps: list[list[int]] = [[] for _ in range(rows * cols)]

    for lbl, (_cnt, _x0, _y0, _x1, _y1, cx, cy) in comp_pixels.items():
        c = min(cols - 1, max(0, int(cx / cell_w)))
        r = min(rows - 1, max(0, int(cy / cell_h)))
        cell_comps[r * cols + c].append(lbl)

    crops: list[Image.Image | None] = []
    for idx in range(rows * cols):
        lbls = cell_comps[idx]
        if not lbls:
            crops.append(None)
            continue
        bx0 = min(comp_pixels[l][1] for l in lbls)
        by0 = min(comp_pixels[l][2] for l in lbls)
        bx1 = max(comp_pixels[l][3] for l in lbls) + 1
        by1 = max(comp_pixels[l][4] for l in lbls) + 1

        sub_labels = labels[by0:by1, bx0:bx1]
        keep = np.isin(sub_labels, lbls)
        crop_arr = np.zeros((by1 - by0, bx1 - bx0, 4), dtype=np.uint8)
        crop_arr[keep] = arr[by0:by1, bx0:bx1][keep]
        crops.append(Image.fromarray(crop_arr, mode="RGBA"))

    return crops


def normalize_sheet(
    input_path: Path,
    output_path: Path,
    cols: int = 4,
    rows: int = 4,
    frame_w: int = 64,
    frame_h: int = 64,
    target_char_h: int = 48,
    max_colors: int = 48,
) -> None:
    raw = Image.open(input_path)
    keyed = remove_chroma_background(raw)
    arr = np.array(keyed)

    crops = extract_cell_sprites(arr, cols=cols, rows=rows)
    heights = [c.height for c in crops if c is not None]
    widths = [c.width for c in crops if c is not None]

    if not heights:
        raise RuntimeError("No foreground sprites detected after chroma key removal.")

    # Use median height of idle/run frames (first 8 frames) as canonical standing height
    ref_heights = heights[: min(8, len(heights))]
    canon_h = float(np.median(ref_heights))
    scale = target_char_h / canon_h

    # Ensure widest frame fits inside frame_w - 4 px padding
    max_scaled_w = max(widths) * scale
    if max_scaled_w > frame_w - 4:
        scale *= (frame_w - 4) / max_scaled_w
    max_scaled_h = max(heights) * scale
    if max_scaled_h > frame_h - 4:
        scale *= (frame_h - 4) / max_scaled_h

    sheet = Image.new("RGBA", (cols * frame_w, rows * frame_h), (0, 0, 0, 0))

    for idx, crop in enumerate(crops):
        if crop is None:
            continue
        r = idx // cols
        c = idx % cols
        nw = max(1, int(round(crop.width * scale)))
        nh = max(1, int(round(crop.height * scale)))

        # Crisp downscale: resize RGB with BOX/BILINEAR then harden alpha so pixel edges stay sharp
        resized = crop.resize((nw, nh), Image.Resampling.BOX)
        rarr = np.array(resized)
        # Hard binary alpha for true pixel-art crispness
        rarr[:, :, 3] = np.where(rarr[:, :, 3] >= 128, 255, 0)
        resized = Image.fromarray(rarr, mode="RGBA")

        # Anchor at bottom-center (y = frame_h - 2, x = frame_w // 2)
        dx = c * frame_w + (frame_w - nw) // 2
        dy = r * frame_h + (frame_h - 2 - nh)
        sheet.paste(resized, (dx, dy), resized)

    # Quantize opaque RGB pixels to a shared crisp pixel-art palette (<= max_colors)
    sarr = np.array(sheet)
    opaque = sarr[:, :, 3] > 0
    rgb_img = Image.fromarray(sarr[:, :, :3], mode="RGB")
    quantized = rgb_img.quantize(colors=max_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    qrgb = np.array(quantized.convert("RGB"))

    final_arr = np.zeros_like(sarr)
    final_arr[opaque, :3] = qrgb[opaque]
    final_arr[opaque, 3] = 255

    output_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(final_arr, mode="RGBA").save(output_path, optimize=True)
    print(f"Saved normalized {cols}x{rows} sheet ({cols * frame_w}x{rows * frame_h}) to {output_path}")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("input", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--cols", type=int, default=4)
    p.add_argument("--rows", type=int, default=4)
    p.add_argument("--frame-w", type=int, default=64)
    p.add_argument("--frame-h", type=int, default=64)
    p.add_argument("--target-h", type=int, default=48)
    p.add_argument("--max-colors", type=int, default=48)
    args = p.parse_args()
    normalize_sheet(
        args.input,
        args.output,
        cols=args.cols,
        rows=args.rows,
        frame_w=args.frame_w,
        frame_h=args.frame_h,
        target_char_h=args.target_h,
        max_colors=args.max_colors,
    )


if __name__ == "__main__":
    main()
