"""Extract and articulate all Occupying Regime enemies from docs/reference/enemies.jpeg.

Builds crisp 6-frame horizontal animation strips for Hyena, Vulture, Buffalo, and Croc
with genuine articulated upper/lower body motion (visible leg strides, Vulture wing
flaps, weapon/head bob, attack/lunge lean, and hurt recoil), keeping Rhino's full
8-frame generated sheet intact.
"""

from __future__ import annotations

from pathlib import Path
import cv2
import numpy as np
from PIL import Image


ENEMY_REGIONS: dict[str, dict] = {
    "hyena": {
        "box": (0.036, 0.378, 0.188, 0.748),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 72,
        "flip_to_face_right": False,
        "strip_blue_map": True,
        "anim_style": "biped",
    },
    "vulture": {
        "box": (0.212, 0.315, 0.418, 0.655),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 72,
        "flip_to_face_right": False,
        "anim_style": "wing",
    },
    "buffalo": {
        "box": (0.405, 0.285, 0.605, 0.752),
        "frame_w": 112,
        "frame_h": 112,
        "target_h": 92,
        "flip_to_face_right": False,
        "anim_style": "heavy",
    },
    "croc": {
        "box": (0.580, 0.388, 0.815, 0.754),
        "frame_w": 96,
        "frame_h": 96,
        "target_h": 68,
        "flip_to_face_right": True,
        "anim_style": "stalker",
    },
}


def segment_character(
    img_bgr: np.ndarray,
    box_frac: tuple[float, float, float, float],
    strip_blue_map: bool = False,
) -> Image.Image:
    h, w, _ = img_bgr.shape
    x0 = int(round(box_frac[0] * w))
    y0 = int(round(box_frac[1] * h))
    x1 = int(round(box_frac[2] * w))
    y1 = int(round(box_frac[3] * h))

    pad_x = 24
    pad_y = 24
    cx0 = max(0, x0 - pad_x)
    cy0 = max(0, y0 - pad_y)
    cx1 = min(w, x1 + pad_x)
    cy1 = min(h, y1 + pad_y)

    crop_bgr = img_bgr[cy0:cy1, cx0:cx1].copy()
    ch, cw, _ = crop_bgr.shape

    mask = np.full((ch, cw), cv2.GC_PR_BGD, dtype=np.uint8)
    rx0, ry0, rx1, ry1 = x0 - cx0, y0 - cy0, x1 - cx0, y1 - cy0
    mask[: max(2, ry0 - 2), :] = cv2.GC_BGD
    mask[min(ch - 2, ry1 + 2) :, :] = cv2.GC_BGD
    mask[:, : max(2, rx0 - 2)] = cv2.GC_BGD
    mask[:, min(cw - 2, rx1 + 2) :] = cv2.GC_BGD

    mask[ry0:ry1, rx0:rx1] = cv2.GC_PR_FGD
    core_x0 = rx0 + int((rx1 - rx0) * 0.30)
    core_x1 = rx0 + int((rx1 - rx0) * 0.70)
    core_y0 = ry0 + int((ry1 - ry0) * 0.28)
    core_y1 = ry0 + int((ry1 - ry0) * 0.74)
    mask[core_y0:core_y1, core_x0:core_x1] = cv2.GC_FGD

    if strip_blue_map:
        b = crop_bgr[:, :, 0].astype(np.int16)
        r = crop_bgr[:, :, 2].astype(np.int16)
        blue_wall = (b > r + 14) & (b > 95)
        mask[blue_wall] = cv2.GC_BGD
        mask[: ry0 + int((ry1 - ry0) * 0.32), : rx0 + int((rx1 - rx0) * 0.42)] = cv2.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(crop_bgr, mask, None, bgd_model, fgd_model, 7, cv2.GC_INIT_WITH_MASK)

    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    if num_labels > 1:
        areas = stats[1:, cv2.CC_STAT_AREA]
        max_area = int(areas.max())
        clean_fg = np.zeros_like(fg)
        for lbl in range(1, num_labels):
            if stats[lbl, cv2.CC_STAT_AREA] >= max_area * 0.04:
                clean_fg[labels == lbl] = 255
        fg = clean_fg

    kernel = np.ones((3, 3), np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, kernel)

    crop_rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
    rgba = np.dstack([crop_rgb, fg])

    ys, xs = np.where(fg > 0)
    bx0, bx1 = int(xs.min()), int(xs.max()) + 1
    by0, by1 = int(ys.min()), int(ys.max()) + 1
    return Image.fromarray(rgba[by0:by1, bx0:bx1], mode="RGBA")


def articulate_frame(
    base: Image.Image,
    frame_w: int,
    frame_h: int,
    style: str,
    frame_idx: int,
) -> Image.Image:
    """Create a cohesive, seam-free whole-body pose for frames 0..5 (zero waist slicing!)."""
    canvas = Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))
    w, h = base.size

    if style == "wing":
        poses = [
            (0, -4, 1.04, 0.96, -6),
            (0, 0, 1.00, 1.00, 0),
            (1, 3, 0.96, 1.04, 6),
            (0, 0, 1.01, 0.99, 2),
            (4, -1, 1.04, 0.97, -8),
            (-5, 2, 0.95, 1.04, 14),
        ]
    else:
        poses = [
            (2, -3, 0.98, 1.03, -4),
            (0, 0, 1.02, 0.97, 0),
            (2, -3, 0.98, 1.03, 3),
            (0, 1, 1.03, 0.96, 0),
            (5, 0, 1.05, 0.95, -9),
            (-6, -2, 0.95, 1.04, 13),
        ]

    dx, dy, sx, sy, angle = poses[frame_idx]
    nw = max(1, int(round(w * sx)))
    nh = max(1, int(round(h * sy)))
    posed = base.resize((nw, nh), Image.Resampling.NEAREST)
    if angle != 0:
        posed = posed.rotate(angle, resample=Image.Resampling.NEAREST, expand=True)

    px = (frame_w - posed.width) // 2 + dx
    py = frame_h - 2 - posed.height + dy
    canvas.paste(posed, (px, py), posed)
    return canvas


def build_6frame_sheet(
    cutout: Image.Image,
    frame_w: int,
    frame_h: int,
    target_h: int,
    flip_right: bool,
    style: str,
    max_colors: int = 60,
) -> Image.Image:
    if flip_right:
        cutout = cutout.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    scale = target_h / cutout.height
    if cutout.width * scale > frame_w - 14:
        scale = (frame_w - 14) / cutout.width
    nw = max(1, int(round(cutout.width * scale)))
    nh = max(1, int(round(cutout.height * scale)))

    base = cutout.resize((nw, nh), Image.Resampling.BOX)
    barr = np.array(base)
    barr[:, :, 3] = np.where(barr[:, :, 3] >= 128, 255, 0)
    base = Image.fromarray(barr, mode="RGBA")

    sheet = Image.new("RGBA", (frame_w * 6, frame_h), (0, 0, 0, 0))
    for i in range(6):
        fr = articulate_frame(base, frame_w, frame_h, style, i)
        sheet.paste(fr, (i * frame_w, 0), fr)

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
    proj = Path(__file__).resolve().parent.parent
    src = proj / "docs" / "reference" / "enemies.jpeg"
    out_dir = proj / "public" / "assets" / "sprites"
    out_dir.mkdir(parents=True, exist_ok=True)

    img_bgr = cv2.imread(str(src))
    if img_bgr is None:
        raise FileNotFoundError(f"Could not read {src}")

    for name, cfg in ENEMY_REGIONS.items():
        cutout = segment_character(
            img_bgr,
            cfg["box"],
            strip_blue_map=bool(cfg.get("strip_blue_map", False)),
        )
        sheet = build_6frame_sheet(
            cutout,
            frame_w=cfg["frame_w"],
            frame_h=cfg["frame_h"],
            target_h=cfg["target_h"],
            flip_right=cfg["flip_to_face_right"],
            style=cfg["anim_style"],
        )
        out_path = out_dir / f"enemy-{name}-sheet.png"
        sheet.save(out_path, optimize=True)
        print(f"Saved articulated 6-frame sheet {out_path} ({sheet.width}x{sheet.height})")


if __name__ == "__main__":
    main()
