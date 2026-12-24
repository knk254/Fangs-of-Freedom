import Phaser from 'phaser';

/**
 * Hand-crafted pixel-art environment generator for Stage 1-1: Scorched Borderlands.
 * Generates 4 distinct parallax layers, organic cliff/timber/bridge tiles, acacia
 * landmarks, Regime watchtowers, barbed-wire fences, and interactive props cleanly
 * from scratch — zero cropped or copy-pasted raster strips.
 */

export function generateScorchedEnvironmentTextures(scene: Phaser.Scene): void {
  generateSkyLayer(scene);
  generateMesaLayer(scene);
  generateMidgroundOutpostLayer(scene);
  generateTerrainAndArchitectureTiles(scene);
  generateLandmarkProps(scene);
}

/** Layer 0: Dithered golden-hour sunset sky, banded savannah sun, and backlit pixel clouds (960x540). */
function generateSkyLayer(scene: Phaser.Scene): void {
  if (scene.textures.exists('bg-sky')) return;
  const g = scene.add.graphics();

  // Hand-stepped warm twilight-to-amber pixel sky bands
  const bands: Array<[number, number, number]> = [
    [0, 56, 0x3b2c4a],
    [56, 52, 0x563954],
    [108, 56, 0x7d4952],
    [164, 58, 0xb05e47],
    [222, 62, 0xd98444],
    [284, 72, 0xedb058],
    [356, 86, 0xf7cf7c],
    [442, 98, 0xc78946],
  ];
  for (const [y, h, color] of bands) {
    g.fillStyle(color, 1);
    g.fillRect(0, y, 960, h);
    // Crisp 4px pixel dither seam between bands
    if (y > 0) {
      g.fillStyle(color, 1);
      for (let x = 0; x < 960; x += 8) {
        g.fillRect(x, y - 4, 4, 4);
      }
    }
  }

  // Huge glowing savannah sunset sun (concentric pixel rings)
  const sunX = 470;
  const sunY = 330;
  g.fillStyle(0xffe7a8, 0.28);
  g.fillCircle(sunX, sunY, 128);
  g.fillStyle(0xfff0be, 0.48);
  g.fillCircle(sunX, sunY, 88);
  g.fillStyle(0xfff8dc, 0.92);
  g.fillCircle(sunX, sunY, 56);

  // Layered pixel cumulus clouds with dark violet tops & warm sunlit undersides
  const clouds: Array<[number, number, number, number]> = [
    [90, 96, 170, 22],
    [320, 74, 210, 26],
    [640, 88, 190, 24],
    [820, 146, 150, 18],
    [180, 168, 160, 18],
    [560, 158, 180, 20],
  ];
  for (const [cx, cy, cw, ch] of clouds) {
    g.fillStyle(0x633b4f, 0.85);
    g.fillRect(cx, cy, cw, ch);
    g.fillRect(cx + 18, cy - 10, cw - 36, 12);
    g.fillRect(cx + 44, cy - 18, cw - 88, 10);
    // Warm sunlit underbelly
    g.fillStyle(0xe89b56, 0.9);
    g.fillRect(cx + 6, cy + ch - 6, cw - 12, 6);
    g.fillStyle(0xf8cf7d, 0.85);
    g.fillRect(cx + 20, cy + ch - 3, cw - 40, 3);
  }

  g.generateTexture('bg-sky', 960, 540);
  g.destroy();
}

/** Layer 1: Distant African table-mountain mesas & hazy ridge silhouettes (960x260, tileable). */
function generateMesaLayer(scene: Phaser.Scene): void {
  if (scene.textures.exists('bg-mesas')) return;
  const g = scene.add.graphics();

  // Far hazy plum ridge
  g.fillStyle(0x6c4350, 0.88);
  g.beginPath();
  g.moveTo(0, 260);
  const farPts: Array<[number, number]> = [
    [0, 120],
    [90, 88],
    [210, 88],
    [260, 122],
    [380, 106],
    [450, 76],
    [540, 76],
    [600, 118],
    [720, 94],
    [840, 94],
    [900, 124],
    [960, 120],
  ];
  for (const [px, py] of farPts) g.lineTo(px, py);
  g.lineTo(960, 260);
  g.closePath();
  g.fillPath();

  // Warm rim highlight along mesa tops
  g.fillStyle(0xb06b5c, 0.7);
  g.fillRect(92, 88, 116, 4);
  g.fillRect(452, 76, 86, 4);
  g.fillRect(722, 94, 116, 4);

  // Nearer dusty ochre foothills
  g.fillStyle(0x7c4a3e, 0.92);
  g.beginPath();
  g.moveTo(0, 260);
  const nearPts: Array<[number, number]> = [
    [0, 168],
    [140, 148],
    [290, 164],
    [470, 142],
    [650, 166],
    [810, 146],
    [960, 168],
  ];
  for (const [px, py] of nearPts) g.lineTo(px, py);
  g.lineTo(960, 260);
  g.closePath();
  g.fillPath();

  g.generateTexture('bg-mesas', 960, 260);
  g.destroy();
}

/** Layer 2: Midground occupied savannah plains — acacias, guard towers, camo tents, barbed-wire fence (960x260, tileable). */
function generateMidgroundOutpostLayer(scene: Phaser.Scene): void {
  if (scene.textures.exists('bg-midground')) return;
  const g = scene.add.graphics();

  // Rolling golden-ochre savannah grass plain
  g.fillStyle(0x9e6d3b, 1);
  g.fillRect(0, 128, 960, 132);
  g.fillStyle(0xb88648, 1);
  g.fillRect(0, 128, 960, 26);
  // Subtle dry grass horizontal streaks
  g.fillStyle(0x82552b, 0.7);
  for (let y = 148; y < 248; y += 14) {
    for (let x = (y * 7) % 48; x < 960; x += 58) {
      g.fillRect(x, y, 26, 3);
    }
  }

  // Distant chain-link barbed-wire perimeter fence along horizon
  g.lineStyle(1, 0x3b2a22, 0.65);
  for (let x = 0; x < 960; x += 28) {
    g.lineBetween(x, 102, x, 132);
  }
  g.lineBetween(0, 108, 960, 108);
  g.lineBetween(0, 118, 960, 118);

  // Distant Regime Guard Towers (2 silhouettes per 960px tile)
  for (const tx of [145, 760]) {
    g.fillStyle(0x472f24, 0.92);
    // Stilts & cross-braces
    g.fillRect(tx, 74, 4, 62);
    g.fillRect(tx + 28, 74, 4, 62);
    g.lineStyle(2, 0x472f24, 0.9);
    g.lineBetween(tx + 2, 86, tx + 30, 126);
    g.lineBetween(tx + 30, 86, tx + 2, 126);
    // Cabin & sloped roof
    g.fillRect(tx - 4, 54, 40, 22);
    g.fillStyle(0x2e1e18, 0.95);
    g.fillRect(tx - 8, 48, 48, 7);
    // Warm watch-window glow
    g.fillStyle(0xf6cf7c, 0.7);
    g.fillRect(tx + 4, 60, 24, 7);
  }

  // Distant Camo Outpost Tents
  for (const tx of [210, 620]) {
    g.fillStyle(0x4c5734, 0.95);
    g.fillTriangle(tx, 132, tx + 28, 98, tx + 56, 132);
    g.fillStyle(0x3a4426, 0.95);
    g.fillRect(tx + 28, 102, 28, 30);
    g.fillStyle(0x262d19, 0.95);
    g.fillRect(tx + 18, 112, 12, 20); // Tent entrance
  }

  g.generateTexture('bg-midground', 960, 260);
  g.destroy();
}

/** Organic red-earth cliff tiles, deep rock fill, timber walkways, suspension bridge, and ladders. */
function generateTerrainAndArchitectureTiles(scene: Phaser.Scene): void {
  // 32x32 Top Grass-Tuft Red-Earth Cliff Edge
  if (!scene.textures.exists('tile-cliff-top')) {
    const g = scene.add.graphics();
    g.fillStyle(0x5c301e, 1);
    g.fillRect(0, 0, 32, 32);
    // Carved rock facets
    g.fillStyle(0x804529, 1);
    g.fillRect(2, 10, 12, 10);
    g.fillRect(16, 12, 14, 11);
    g.fillRect(5, 22, 15, 8);
    g.fillStyle(0x381b11, 1);
    g.fillRect(14, 10, 2, 14);
    g.fillRect(21, 23, 9, 7);
    g.fillRect(0, 20, 6, 3);
    // Golden savannah grass top lip
    g.fillStyle(0x8f6f2e, 1);
    g.fillRect(0, 0, 32, 9);
    g.fillStyle(0xd9b85b, 1);
    g.fillRect(0, 0, 32, 5);
    g.fillStyle(0xf5dc88, 1);
    for (const gx of [1, 7, 13, 20, 27]) {
      g.fillRect(gx, 0, 3, 6);
      g.fillRect(gx + 1, 6, 2, 4);
    }
    g.generateTexture('tile-cliff-top', 32, 32);
    g.destroy();
  }

  // 32x32 Deep Red-Earth Cliff Body (underneath top lip — no repeated grass!)
  if (!scene.textures.exists('tile-cliff-body')) {
    const g = scene.add.graphics();
    g.fillStyle(0x4a2517, 1);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x6b3822, 1);
    g.fillRect(2, 3, 13, 11);
    g.fillRect(17, 6, 13, 12);
    g.fillRect(4, 17, 15, 11);
    g.fillStyle(0x2e150c, 1);
    g.fillRect(15, 3, 2, 26);
    g.fillRect(2, 15, 28, 2);
    g.fillRect(20, 20, 10, 9);
    g.generateTexture('tile-cliff-body', 32, 32);
    g.destroy();
  }

  // 32x16 Timber Outpost Scaffold Plank (thin platform walkway)
  if (!scene.textures.exists('tile-timber')) {
    const g = scene.add.graphics();
    g.fillStyle(0x21130b, 1);
    g.fillRect(0, 0, 32, 14);
    g.fillStyle(0x85552c, 1);
    g.fillRect(1, 2, 30, 10);
    g.fillStyle(0xb87e44, 1);
    g.fillRect(1, 2, 30, 4);
    g.fillStyle(0x4a2c15, 1);
    g.fillRect(15, 2, 2, 10);
    // Nail heads
    g.fillStyle(0x1b1410, 1);
    g.fillRect(4, 5, 2, 2);
    g.fillRect(26, 5, 2, 2);
    g.generateTexture('tile-timber', 32, 16);
    g.destroy();
  }

  // 32x32 Weathered Wooden Outpost Ladder (rope-lashed rails + bright warm rungs)
  if (!scene.textures.exists('tile-wood-ladder')) {
    const g = scene.add.graphics();
    // Side rails
    g.fillStyle(0x1f120a, 1);
    g.fillRect(3, 0, 7, 32);
    g.fillRect(22, 0, 7, 32);
    g.fillStyle(0x7c4c24, 1);
    g.fillRect(5, 0, 3, 32);
    g.fillRect(24, 0, 3, 32);
    // Bright readable rungs + rope lashings
    for (const ry of [6, 22]) {
      g.fillStyle(0x1f120a, 1);
      g.fillRect(8, ry - 1, 16, 6);
      g.fillStyle(0xe0a952, 1);
      g.fillRect(8, ry, 16, 4);
      g.fillStyle(0xfae09e, 1);
      g.fillRect(8, ry, 16, 1);
      // Rope lashing knots
      g.fillStyle(0xc4a46b, 1);
      g.fillRect(4, ry, 4, 4);
      g.fillRect(24, ry, 4, 4);
    }
    g.generateTexture('tile-wood-ladder', 32, 32);
    g.destroy();
  }
}

/** Foreground landmarks: Giant Acacia Tree, Regime Watchtower, Barbed Wire, Spinning Gold Token, Drifting Bird. */
function generateLandmarkProps(scene: Phaser.Scene): void {
  // Giant Foreground Acacia Tree (220x230) supporting the mid-stage treehouse bridge!
  if (!scene.textures.exists('prop-big-acacia')) {
    const g = scene.add.graphics();
    // Gnarled trunk & roots
    g.fillStyle(0x26160e, 1);
    g.fillRect(94, 72, 32, 158);
    g.fillStyle(0x593722, 1);
    g.fillRect(98, 76, 22, 152);
    g.fillStyle(0x7a4e30, 1);
    g.fillRect(100, 80, 8, 144);
    // Spreading main boughs
    g.lineStyle(12, 0x3b2315, 1);
    g.lineBetween(110, 108, 48, 56);
    g.lineBetween(110, 104, 174, 52);
    g.lineStyle(6, 0x6b4328, 1);
    g.lineBetween(108, 106, 50, 56);
    g.lineBetween(110, 102, 172, 52);
    // Lush layered acacia pixel canopy
    g.fillStyle(0x263318, 1);
    g.fillEllipse(110, 48, 212, 54);
    g.fillStyle(0x415726, 1);
    g.fillEllipse(106, 40, 192, 42);
    g.fillStyle(0x698238, 1);
    g.fillEllipse(96, 32, 148, 26);
    g.fillStyle(0xa8b852, 0.9);
    g.fillRect(46, 20, 110, 6);
    g.generateTexture('prop-big-acacia', 220, 230);
    g.destroy();
  }

  // Foreground Regime Wooden Watchtower (116x210)
  if (!scene.textures.exists('prop-watchtower')) {
    const g = scene.add.graphics();
    // Heavy support beams
    g.fillStyle(0x24140c, 1);
    g.fillRect(14, 72, 10, 138);
    g.fillRect(92, 72, 10, 138);
    g.fillStyle(0x633c20, 1);
    g.fillRect(16, 74, 6, 134);
    g.fillRect(94, 74, 6, 134);
    // X-bracing
    g.lineStyle(6, 0x3b2212, 1);
    g.lineBetween(20, 84, 94, 152);
    g.lineBetween(94, 84, 20, 152);
    g.lineBetween(20, 146, 94, 204);
    g.lineBetween(94, 146, 20, 204);
    // Guard cabin platform & railing
    g.fillStyle(0x24140c, 1);
    g.fillRect(4, 64, 108, 14);
    g.fillStyle(0x8a582e, 1);
    g.fillRect(6, 66, 104, 10);
    g.fillStyle(0x5e3a1f, 1);
    g.fillRect(10, 40, 96, 26);
    // Cabin posts & sloped corrugated roof
    g.fillStyle(0x24140c, 1);
    g.fillRect(10, 12, 8, 54);
    g.fillRect(98, 12, 8, 54);
    g.fillStyle(0x4a2d18, 1);
    g.fillRect(0, 6, 116, 12);
    g.fillStyle(0x7c502c, 1);
    g.fillRect(2, 8, 112, 5);
    // Spotlight mounted on left rail
    g.fillStyle(0x3a454f, 1);
    g.fillRect(2, 34, 12, 10);
    g.fillStyle(0xfff7cc, 0.95);
    g.fillRect(0, 35, 4, 8);
    g.generateTexture('prop-watchtower', 116, 210);
    g.destroy();
  }

  // Barbed-Wire X-Barricade (42x24)
  if (!scene.textures.exists('prop-barbed-wire')) {
    const g = scene.add.graphics();
    g.lineStyle(4, 0x3b2314, 1);
    g.lineBetween(6, 22, 22, 4);
    g.lineBetween(22, 22, 6, 4);
    g.lineBetween(20, 22, 36, 4);
    g.lineBetween(36, 22, 20, 4);
    g.lineStyle(2, 0x8a99a6, 0.95);
    g.strokeCircle(14, 13, 9);
    g.strokeCircle(26, 13, 9);
    g.generateTexture('prop-barbed-wire', 42, 24);
    g.destroy();
  }

  // Collectible Golden Squad Token (18x18)
  if (!scene.textures.exists('prop-token')) {
    const g = scene.add.graphics();
    g.fillStyle(0x2e1a08, 1);
    g.fillCircle(9, 9, 8);
    g.fillStyle(0xe8a82e, 1);
    g.fillCircle(9, 9, 6);
    g.fillStyle(0xfff3b0, 1);
    g.fillRect(6, 4, 4, 3);
    g.fillRect(8, 6, 2, 6);
    g.generateTexture('prop-token', 18, 18);
    g.destroy();
  }

  // Distant Savannah Bird silhouette (14x8)
  if (!scene.textures.exists('prop-bird')) {
    const g = scene.add.graphics();
    g.fillStyle(0x3d2224, 0.85);
    g.fillRect(0, 2, 4, 2);
    g.fillRect(4, 4, 6, 2);
    g.fillRect(10, 2, 4, 2);
    g.generateTexture('prop-bird', 14, 8);
    g.destroy();
  }
}
