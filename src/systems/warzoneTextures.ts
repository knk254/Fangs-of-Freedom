import Phaser from 'phaser';

/**
 * Generates destructible civil-war battlefield structures (intact, damaged, and
 * smoldering rubble states) plus artillery shells, smoke puffs, and debris chunks.
 */
export function generateWarzoneTextures(scene: Phaser.Scene): void {
  generateBunkerTextures(scene);
  generateTowerTextures(scene);
  generateTentTextures(scene);
  generateBarricadeTextures(scene);
  generateArtilleryTextures(scene);
}

function generateBunkerTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('struct-bunker-intact')) return;

  // Intact Sandbag & Concrete Pillbox Bunker (112x68)
  const g1 = scene.add.graphics();
  g1.fillStyle(0x1f1916, 1);
  g1.fillRect(6, 12, 100, 56);
  g1.fillStyle(0x5b6166, 1);
  g1.fillRect(10, 16, 92, 48);
  g1.fillStyle(0x7c848a, 1);
  g1.fillRect(10, 16, 92, 10);
  // Firing slit
  g1.fillStyle(0x120d0c, 1);
  g1.fillRect(24, 28, 64, 10);
  // Sandbag base
  g1.fillStyle(0xa88a5e, 1);
  g1.fillRoundedRect(2, 50, 32, 16, 4);
  g1.fillRoundedRect(38, 50, 36, 16, 4);
  g1.fillRoundedRect(76, 50, 32, 16, 4);
  g1.generateTexture('struct-bunker-intact', 112, 68);
  g1.destroy();

  // Damaged Bunker (cracked concrete + scorch marks)
  const g2 = scene.add.graphics();
  g2.fillStyle(0x1f1916, 1);
  g2.fillRect(6, 16, 100, 52);
  g2.fillStyle(0x4a4e52, 1);
  g2.fillRect(10, 20, 92, 44);
  g2.fillStyle(0x120d0c, 1);
  g2.fillRect(24, 28, 64, 12);
  // Cracks & blast scorch
  g2.lineStyle(3, 0x171210, 1);
  g2.lineBetween(28, 16, 42, 42);
  g2.lineBetween(72, 20, 62, 52);
  g2.fillStyle(0x261a16, 0.85);
  g2.fillCircle(56, 36, 14);
  g2.fillStyle(0x8c7048, 1);
  g2.fillRoundedRect(4, 52, 30, 14, 4);
  g2.fillRoundedRect(76, 52, 30, 14, 4);
  g2.generateTexture('struct-bunker-damaged', 112, 68);
  g2.destroy();

  // Destroyed Bunker Rubble
  const g3 = scene.add.graphics();
  g3.fillStyle(0x241d1a, 1);
  g3.fillRect(8, 48, 96, 20);
  g3.fillStyle(0x4a4e52, 1);
  g3.fillRect(14, 42, 26, 18);
  g3.fillRect(46, 46, 34, 16);
  g3.fillRect(78, 38, 20, 22);
  g3.fillStyle(0xe85d35, 0.9);
  g3.fillRect(36, 56, 12, 4);
  g3.fillRect(68, 54, 10, 4);
  g3.generateTexture('struct-bunker-destroyed', 112, 68);
  g3.destroy();
}

function generateTowerTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('struct-tower-intact')) return;

  // Intact Wooden Watchtower (84x136)
  const g1 = scene.add.graphics();
  g1.fillStyle(0x24140c, 1);
  g1.fillRect(14, 52, 8, 84);
  g1.fillRect(62, 52, 8, 84);
  g1.fillStyle(0x6e4424, 1);
  g1.fillRect(16, 54, 4, 80);
  g1.fillRect(64, 54, 4, 80);
  g1.lineStyle(4, 0x452815, 1);
  g1.lineBetween(18, 60, 66, 118);
  g1.lineBetween(66, 60, 18, 118);
  g1.fillStyle(0x8a582e, 1);
  g1.fillRect(6, 44, 72, 12);
  g1.fillStyle(0x5e3a1f, 1);
  g1.fillRect(12, 16, 60, 28);
  g1.fillStyle(0x3a454f, 1);
  g1.fillRect(2, 6, 80, 10);
  g1.generateTexture('struct-tower-intact', 84, 136);
  g1.destroy();

  // Damaged Watchtower (missing roof corner & splintered beams)
  const g2 = scene.add.graphics();
  g2.fillStyle(0x24140c, 1);
  g2.fillRect(14, 56, 8, 80);
  g2.fillRect(62, 56, 8, 80);
  g2.fillStyle(0x5e3a1f, 1);
  g2.fillRect(16, 58, 4, 76);
  g2.fillRect(64, 58, 4, 76);
  g2.lineStyle(4, 0x3b2212, 1);
  g2.lineBetween(18, 66, 66, 122);
  g2.fillStyle(0x754924, 1);
  g2.fillRect(8, 48, 66, 10);
  g2.fillStyle(0x472a16, 1);
  g2.fillRect(14, 24, 44, 24);
  g2.fillStyle(0x2b333b, 1);
  g2.fillRect(6, 16, 48, 9);
  g2.generateTexture('struct-tower-damaged', 84, 136);
  g2.destroy();

  // Destroyed Watchtower Stump & Debris
  const g3 = scene.add.graphics();
  g3.fillStyle(0x24140c, 1);
  g3.fillRect(14, 102, 10, 34);
  g3.fillRect(60, 110, 10, 26);
  g3.fillStyle(0x5e3a1f, 1);
  g3.fillRect(22, 120, 40, 14);
  g3.fillStyle(0xe85d35, 0.9);
  g3.fillRect(32, 126, 18, 5);
  g3.generateTexture('struct-tower-destroyed', 84, 136);
  g3.destroy();
}

function generateTentTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('struct-tent-intact')) return;

  // Intact Military Camo Command Tent (96x60)
  const g1 = scene.add.graphics();
  g1.fillStyle(0x1f2614, 1);
  g1.fillTriangle(4, 60, 48, 8, 92, 60);
  g1.fillStyle(0x4f5e34, 1);
  g1.fillTriangle(8, 58, 48, 12, 88, 58);
  g1.fillStyle(0x3a4724, 1);
  g1.fillRect(36, 30, 24, 28);
  g1.fillStyle(0x1a1e12, 1);
  g1.fillRect(41, 34, 14, 24);
  g1.generateTexture('struct-tent-intact', 96, 60);
  g1.destroy();

  // Damaged Tent (torn canvas & scorched)
  const g2 = scene.add.graphics();
  g2.fillStyle(0x3b4726, 1);
  g2.fillTriangle(8, 58, 44, 18, 84, 58);
  g2.fillStyle(0x1f2416, 1);
  g2.fillRect(22, 26, 18, 16);
  g2.fillRect(42, 34, 14, 24);
  g2.generateTexture('struct-tent-damaged', 96, 60);
  g2.destroy();

  // Destroyed Smoldering Tent Frame
  const g3 = scene.add.graphics();
  g3.fillStyle(0x2b2016, 1);
  g3.fillRect(10, 48, 76, 12);
  g3.lineStyle(3, 0x4a3b28, 1);
  g3.lineBetween(16, 56, 44, 34);
  g3.lineBetween(80, 56, 54, 38);
  g3.fillStyle(0xff6e2e, 0.9);
  g3.fillRect(38, 50, 16, 6);
  g3.generateTexture('struct-tent-destroyed', 96, 60);
  g3.destroy();
}

function generateBarricadeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('struct-barricade-intact')) return;

  const g1 = scene.add.graphics();
  g1.fillStyle(0x24140c, 1);
  g1.fillRect(4, 10, 56, 32);
  g1.fillStyle(0x7c4e28, 1);
  g1.fillRect(6, 12, 52, 8);
  g1.fillRect(6, 24, 52, 8);
  g1.fillStyle(0x523117, 1);
  g1.fillRect(12, 4, 8, 38);
  g1.fillRect(44, 4, 8, 38);
  g1.generateTexture('struct-barricade-intact', 64, 42);
  g1.destroy();

  const g2 = scene.add.graphics();
  g2.fillStyle(0x523117, 1);
  g2.fillRect(8, 22, 48, 8);
  g2.fillRect(14, 12, 8, 30);
  g2.fillRect(42, 18, 8, 24);
  g2.generateTexture('struct-barricade-damaged', 64, 42);
  g2.destroy();

  const g3 = scene.add.graphics();
  g3.fillStyle(0x3b2212, 1);
  g3.fillRect(8, 34, 48, 8);
  g3.fillStyle(0xe85d35, 0.85);
  g3.fillRect(24, 35, 10, 4);
  g3.generateTexture('struct-barricade-destroyed', 64, 42);
  g3.destroy();
}

function generateArtilleryTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('artillery-shell')) {
    const g = scene.add.graphics();
    g.fillStyle(0x141114, 1);
    g.fillRect(2, 0, 10, 18);
    g.fillStyle(0x637282, 1);
    g.fillRect(4, 2, 6, 10);
    g.fillStyle(0xff4d4d, 1);
    g.fillRect(4, 12, 6, 4);
    g.generateTexture('artillery-shell', 14, 18);
    g.destroy();
  }

  if (!scene.textures.exists('war-smoke')) {
    const g = scene.add.graphics();
    g.fillStyle(0x3b2f2d, 0.78);
    g.fillCircle(12, 12, 11);
    g.fillStyle(0x594945, 0.65);
    g.fillCircle(10, 10, 7);
    g.generateTexture('war-smoke', 24, 24);
    g.destroy();
  }

  if (!scene.textures.exists('war-debris')) {
    const g = scene.add.graphics();
    g.fillStyle(0x47281a, 1);
    g.fillRect(0, 0, 7, 7);
    g.fillStyle(0x8a582e, 1);
    g.fillRect(1, 1, 4, 4);
    g.generateTexture('war-debris', 7, 7);
    g.destroy();
  }
}
