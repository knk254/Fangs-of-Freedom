/**
 * Authentic retro indexed-color palette cycling.
 *
 * Textures are authored as 2D grids of palette indices (0 = transparent).
 * On each cycle tick, specified index ranges rotate their RGB entries in place,
 * simulating flowing rivers, waterfalls, and flickering fire without swapping frames.
 */

export type RgbColor = readonly [number, number, number];

export interface CycleRange {
  /** Inclusive start index in the palette array. */
  start: number;
  /** Inclusive end index in the palette array. */
  end: number;
  /** Direction of color flow: +1 shifts colors forward, -1 shifts backward. */
  direction?: 1 | -1;
}

export interface PaletteSpriteSpec {
  width: number;
  height: number;
  /** Flat array of length width * height containing palette indices (0 = transparent). */
  indices: Uint8Array;
  /** Base palette table; index 0 is unused (transparent). */
  palette: readonly RgbColor[];
  /** Index ranges that rotate on each cycle step. */
  ranges: readonly CycleRange[];
}

/**
 * Pure helper: returns the rotated palette for a given integer `step`.
 */
export function getCycledPalette(
  basePalette: readonly RgbColor[],
  ranges: readonly CycleRange[],
  step: number,
): RgbColor[] {
  const out = basePalette.slice();
  for (const range of ranges) {
    const len = range.end - range.start + 1;
    if (len <= 1) continue;
    const dir = range.direction ?? 1;
    const shift = (((step * dir) % len) + len) % len;
    for (let i = 0; i < len; i++) {
      const srcIdx = range.start + ((i - shift + len) % len);
      out[range.start + i] = basePalette[srcIdx];
    }
  }
  return out;
}

/**
 * Renders an indexed sprite into an RGBA Uint8ClampedArray using the rotated palette.
 */
export function renderIndexedToRgba(
  spec: PaletteSpriteSpec,
  step: number,
  target?: Uint8ClampedArray,
): Uint8ClampedArray {
  const rgba = target ?? new Uint8ClampedArray(spec.width * spec.height * 4);
  const pal = getCycledPalette(spec.palette, spec.ranges, step);
  const { indices } = spec;

  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    const off = i * 4;
    if (idx === 0) {
      rgba[off] = 0;
      rgba[off + 1] = 0;
      rgba[off + 2] = 0;
      rgba[off + 3] = 0;
    } else {
      const c = pal[idx];
      rgba[off] = c[0];
      rgba[off + 1] = c[1];
      rgba[off + 2] = c[2];
      rgba[off + 3] = 255;
    }
  }
  return rgba;
}

/**
 * Builds a 64x32 tileable Savannah River indexed texture.
 * Indices 1..4 cycle horizontally to simulate flowing water + sparkling current ripples.
 * Indices 5..8 cycle on the top surface to simulate moving white-water crests.
 */
export function createRiverSpec(): PaletteSpriteSpec {
  const width = 64;
  const height = 32;
  const indices = new Uint8Array(width * height);

  // Palette:
  // 0: transparent
  // 1..4: surface crest foam ramp (cycles!)
  // 5..8: mid-current water bands (cycles!)
  // 9..12: deep riverbed current streaks (cycles!)
  const palette: RgbColor[] = [
    [0, 0, 0],
    // Surface crest ramp (1..4)
    [245, 244, 220],
    [164, 224, 222],
    [82, 174, 186],
    [130, 206, 212],
    // Mid-water current ramp (5..8)
    [42, 124, 148],
    [58, 148, 168],
    [82, 174, 186],
    [48, 134, 156],
    // Deep water ramp (9..12)
    [24, 72, 96],
    [32, 92, 118],
    [40, 108, 132],
    [28, 82, 106],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const wave = Math.round(Math.sin((x / width) * Math.PI * 4) * 1.4);
      const wy = y + wave;
      let idx = 0;
      if (wy < 2) {
        idx = 0; // Transparent wave trough above surface
      } else if (wy < 6) {
        // Flowing foam crest
        const phase = Math.floor((x + y * 3) / 4) % 4;
        idx = 1 + phase;
      } else if (wy < 18) {
        // Mid-current diagonal streaks
        const phase = Math.floor((x + (y % 4) * 5) / 6) % 4;
        idx = 5 + phase;
      } else {
        // Deep river current
        const phase = Math.floor((x + (y % 3) * 7) / 8) % 4;
        idx = 9 + phase;
      }
      indices[y * width + x] = idx;
    }
  }

  return {
    width,
    height,
    indices,
    palette,
    ranges: [
      { start: 1, end: 4, direction: 1 },
      { start: 5, end: 8, direction: 1 },
      { start: 9, end: 12, direction: 1 },
    ],
  };
}

/**
 * Builds a 32x64 tileable Waterfall indexed texture with downward-flowing palette cycling.
 */
export function createWaterfallSpec(): PaletteSpriteSpec {
  const width = 32;
  const height = 64;
  const indices = new Uint8Array(width * height);

  const palette: RgbColor[] = [
    [0, 0, 0],
    // Vertical falling stream ramp (1..4)
    [235, 245, 235],
    [152, 218, 224],
    [76, 166, 184],
    [46, 124, 148],
    // Edge mist ramp (5..8)
    [210, 232, 228],
    [120, 192, 204],
    [60, 142, 164],
    [94, 174, 190],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < 2 || x > width - 3) {
        indices[y * width + x] = 0;
        continue;
      }
      const isEdge = x < 6 || x > width - 7;
      const colOffset = (x * 5) % 16;
      const phase = Math.floor((y + colOffset) / 4) % 4;
      indices[y * width + x] = isEdge ? 5 + phase : 1 + phase;
    }
  }

  return {
    width,
    height,
    indices,
    palette,
    ranges: [
      { start: 1, end: 4, direction: 1 },
      { start: 5, end: 8, direction: 1 },
    ],
  };
}

/**
 * Builds a 24x28 flickering Campfire indexed texture with upward-cycling flame colors.
 */
export function createCampfireSpec(): PaletteSpriteSpec {
  const width = 24;
  const height = 28;
  const indices = new Uint8Array(width * height);

  const palette: RgbColor[] = [
    [0, 0, 0],
    // Flame ramp (1..4) — cycles upward!
    [255, 246, 184],
    [248, 184, 62],
    [232, 93, 42],
    [168, 42, 28],
    // Static wooden logs (5..6)
    [92, 56, 34],
    [54, 32, 18],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Crossed logs at bottom
      if (y >= 21 && x >= 3 && x <= 20) {
        indices[y * width + x] = y >= 24 ? 6 : 5;
        continue;
      }
      // Teardrop flame silhouette
      const dx = (x - 11.5) / 8.5;
      const dy = (22 - y) / 18;
      if (dy > 0 && dy < 1.05) {
        const halfW = Math.sin(dy * Math.PI) * (1.0 - dy * 0.28);
        if (Math.abs(dx) <= halfW) {
          const band = Math.floor((y + Math.abs(x - 12)) / 3) % 4;
          indices[y * width + x] = 1 + band;
        }
      }
    }
  }

  return {
    width,
    height,
    indices,
    palette,
    ranges: [{ start: 1, end: 4, direction: -1 }],
  };
}
