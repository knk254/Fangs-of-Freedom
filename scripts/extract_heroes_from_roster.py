"""Extract and animate Jalia, Tembo, and Zola cleanly from docs/reference/characters.jpeg.

Produces 4x4 (16-frame) RGBA sprite sheets without any horizontal waist-slicing
seams or neighbor artifacts:
- Row 0 (0..3): Idle breathing & subtle stance bob
- Row 1 (4..7): Energetic run cycle (lean, stride bounce, squash & stretch)
- Row 2 (8..11): Jump takeoff, rise, apex/glide, fall
- Row 3 (12..15): Signature ability frames (Zola spinning armored roll ball!) & climb poses.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import cv2
import numpy as np
from PIL import Image


HERO_REGIONS: dict[str, dict] = {
    "mosi": {
        "box": (0.215, 0.440, 0.405, 0.745),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 62,
        "style": "biped",
    },
    "jalia": {
        "box": (0.372, 0.285, 0.578, 0.745),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 76,
        "style": "bird",
    },
    "tembo": {
        "box": (0.572, 0.235, 0.798, 0.745),
        "frame_w": 112,
        "frame_h": 112,
        "target_h": 94,
        "style": "heavy",
    },
    "zola": {
        "box": (0.785, 0.445, 0.985, 0.745),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 64,
        "style": "roller",
    },
}


def segment_hero(img_bgr: np.ndarray, box_frac: tuple[float, float, float, float]) -> Image.Image:
    h, w, _ = img_bgr.shape
    x0 = int(round(box_frac[0] * w))
    y0 = int(round(box_frac[1] * h))
    x1 = int(round(box_frac[2] * w))
    y1 = int(round(box_frac[3] * h))

    pad = 14
    cx0, cy0 = max(0, x0 - pad), max(0, y0 - pad)
    cx1, cy1 = min(w, x1 + pad), min(h, y1 + pad)
    crop_bgr = img_bgr[cy0:cy1, cx0:cx1].copy()
    ch, cw, _ = crop_bgr.shape

    mask = np.full((ch, cw), cv2.GC_PR_BGD, dtype=np.uint8)
    rx0, ry0, rx1, ry1 = x0 - cx0, y0 - cy0, x1 - cx0, y1 - cy0
    mask[: max(2, ry0), :] = cv2.GC_BGD
    mask[min(ch - 2, ry1) :, :] = cv2.GC_BGD
    mask[:, : max(2, rx0)] = cv2.GC_BGD
    mask[:, min(cw - 2, rx1) :] = cv2.GC_BGD

    mask[ry0:ry1, rx0:rx1] = cv2.GC_PR_FGD
    core_x0 = rx0 + int((rx1 - rx0) * 0.30)
    core_x1 = rx0 + int((rx1 - rx0) * 0.70)
    core_y0 = ry0 + int((ry1 - ry0) * 0.28)
    core_y1 = ry0 + int((ry1 - ry0) * 0.72)
    mask[core_y0:core_y1, core_x0:core_x1] = cv2.GC_FGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(crop_bgr, mask, None, bgd_model, fgd_model, 8, cv2.GC_INIT_WITH_MASK)

    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # Keep ONLY the single largest connected component (prevents neighbor maces or floating background chunks!)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    if num_labels > 1:
        largest_lbl = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        fg = np.where(labels == largest_lbl, 255, 0).astype(np.uint8)

    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    crop_rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
    rgba = np.dstack([crop_rgb, fg])

    ys, xs = np.where(fg > 0)
    bx0, bx1 = int(xs.min()), int(xs.max()) + 1
    by0, by1 = int(ys.min()), int(ys.max()) + 1
    return Image.fromarray(rgba[by0:by1, bx0:bx1], mode="RGBA")


def render_pose(
    base: Image.Image,
    frame_w: int,
    frame_h: int,
    style: str,
    idx: int,
) -> Image.Image:
    canvas = Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))
    w, h = base.size

    # Special pose: Zola's Armored Roll spinning ball on frames 12 & 13
    if style == "roller" and idx in (12, 13):
        ball_sz = min(frame_w - 22, 54)
        ball = base.resize((ball_sz, ball_sz), Image.Resampling.NEAREST)
        ball = ball.rotate(-45 if idx == 12 else -135, resample=Image.Resampling.NEAREST, expand=False)
        barr = np.array(ball)
        yy, xx = np.ogrid[:ball_sz, :ball_sz]
        rad = ball_sz * 0.46
        dist2 = (xx - ball_sz / 2) ** 2 + (yy - ball_sz / 2) ** 2
        barr[dist2 > rad ** 2, 3] = 0
        ring = (dist2 <= rad ** 2) & (dist2 >= (rad - 2.2) ** 2)
        barr[ring] = [27, 20, 16, 255]
        bimg = Image.fromarray(barr, mode="RGBA")
        canvas.paste(bimg, ((frame_w - ball_sz) // 2, frame_h - 4 - ball_sz), bimg)
        return canvas

    # Cohesive whole-body animation (dx, dy, scale_x, scale_y, angle_deg) — zero seam gaps!
    glide_angle = -14 if style == "bird" else -4
    poses: list[tuple[int, int, float, float, float]] = [
        # Row 0: Idle (0..3)
        (0, 0, 1.00, 1.00, 0),
        (0, -1, 0.99, 1.02, -1),
        (0, 0, 1.01, 0.99, 1),
        (0, 1, 1.02, 0.98, 0),
        # Row 1: Run cycle (4..7)
        (2, -3, 0.98, 1.03, -6),
        (1, 0, 1.03, 0.96, -3),
        (3, -4, 0.97, 1.04, -8),
        (1, 1, 1.04, 0.95, -2),
        # Row 2: Jump takeoff, rise, apex/glide, fall (8..11)
        (0, 2, 1.05, 0.93, -3),
        (2, -5, 0.95, 1.06, -9),
        (3, -4, 1.02, 0.98, glide_angle),
        (1, -2, 0.97, 1.04, 7),
        # Row 3: Ability 12-13, Ladder/Wall climb 14-15
        (5, 0, 1.05, 0.95, -12),
        (7, -1, 1.06, 0.94, -14),
        (0, -2, 0.98, 1.02, 4),
        (0, -5, 0.98, 1.02, -4),
    ]

    dx, dy, sx, sy, angle = poses[idx]
    nw = max(1, int(round(w * sx)))
    nh = max(1, int(round(h * sy)))
    posed = base.resize((nw, nh), Image.Resampling.NEAREST)
    if angle != 0:
        posed = posed.rotate(angle, resample=Image.Resampling.NEAREST, expand=True)

    px = (frame_w - posed.width) // 2 + dx
    py = frame_h - 2 - posed.height + dy
    canvas.paste(posed, (px, py), posed)
    return canvas


def build_4x4_sheet(
    cutout: Image.Image,
    frame_w: int,
    frame_h: int,
    target_h: int,
    style: str,
    max_colors: int = 60,
) -> Image.Image:
    scale = target_h / cutout.height
    if cutout.width * scale > frame_w - 14:
        scale = (frame_w - 14) / cutout.width
    nw = max(1, int(round(cutout.width * scale)))
    nh = max(1, int(round(cutout.height * scale)))

    base = cutout.resize((nw, nh), Image.Resampling.BOX)
    barr = np.array(base)
    barr[:, :, 3] = np.where(barr[:, :, 3] >= 128, 255, 0)
    base = Image.fromarray(barr, mode="RGBA")

    sheet = Image.new("RGBA", (frame_w * 4, frame_h * 4), (0, 0, 0, 0))
    for idx in range(16):
        r, c = divmod(idx, 4)
        fr = render_pose(base, frame_w, frame_h, style, idx)
        sheet.paste(fr, (c * frame_w, r * frame_h), fr)

    sarr = np.array(sheet)
    opaque = sarr[:, :, 3] > 0
    qrgb = np.array(
        Image.fromarray(sarr[:, :, :3], mode="RGB")
        .quantize(colors=max_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        .convert("RGB")
    )
    final_arr = np.zeros_like(sarr)
    final_arr[opaque, :3] = qrgb[opaque]
    final_arr[opaque, 3] = 255
    return Image.fromarray(final_arr, mode="RGBA")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--only", nargs="*", default=list(HERO_REGIONS.keys()))
    args = p.parse_args()

    proj = Path(__file__).resolve().parent.parent
    src = proj / "docs" / "reference" / "characters.jpeg"
    out_dir = proj / "public" / "assets" / "sprites"
    out_dir.mkdir(parents=True, exist_ok=True)

    img_bgr = cv2.imread(str(src))
    if img_bgr is None:
        raise FileNotFoundError(f"Could not read {src}")

    for name in args.only:
        cfg = HERO_REGIONS[name]
        cutout = segment_hero(img_bgr, cfg["box"])
        sheet = build_4x4_sheet(
            cutout,
            frame_w=cfg["frame_w"],
            frame_h=cfg["frame_h"],
            target_h=cfg["target_h"],
            style=cfg["style"],
        )
        out_path = out_dir / f"{name}-sheet.png"
        sheet.save(out_path, optimize=True)
        print(f"Saved 4x4 hero sheet {out_path} ({sheet.width}x{sheet.height})")


if __name__ == "__main__":
    main()
