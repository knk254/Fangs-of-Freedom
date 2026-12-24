import Phaser from 'phaser';
import { ROSTER } from '../characters/roster.ts';
import {
  createCampfireSpec,
  createRiverSpec,
  createWaterfallSpec,
  renderIndexedToRgba,
  type PaletteSpriteSpec,
} from '../systems/paletteCycler.ts';
import { generateScorchedEnvironmentTextures } from '../systems/scorchedEnvironment.ts';
import { preloadSavannahFlora } from '../systems/savannahFlora.ts';
import { preloadAllSfx } from '../systems/sfxManager.ts';
import { generateWarzoneTextures } from '../systems/warzoneTextures.ts';
import { generateBackgroundWarTextures } from '../systems/backgroundWar.ts';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    for (const hero of ROSTER) {
      this.load.spritesheet(hero.spriteKey, `assets/sprites/${hero.spriteKey}.png`, {
        frameWidth: hero.frameWidth,
        frameHeight: hero.frameHeight,
      });
    }
    this.load.spritesheet('enemy-hyena-sheet', 'assets/sprites/enemy-hyena-sheet.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-vulture-sheet', 'assets/sprites/enemy-vulture-sheet.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-buffalo-sheet', 'assets/sprites/enemy-buffalo-sheet.png', {
      frameWidth: 112,
      frameHeight: 112,
    });
    this.load.spritesheet('enemy-croc-sheet', 'assets/sprites/enemy-croc-sheet.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-rhino-sheet', 'assets/sprites/enemy-rhino-sheet.png', {
      frameWidth: 112,
      frameHeight: 112,
    });
    preloadAllSfx(this);
    preloadSavannahFlora(this);
  }

  create(): void {
    this.createKaziAnimations();
    this.createEnemyAnimations();
    this.createTestbedTextures();
    this.createCombatTextures();
    this.createPaletteCycledTextures();
    generateScorchedEnvironmentTextures(this);
    generateWarzoneTextures(this);
    generateBackgroundWarTextures(this);
    this.scene.start('title');
  }

  private createEnemyAnimations(): void {
    const sixFrameEnemies = ['vulture', 'buffalo', 'croc'] as const;
    for (const name of sixFrameEnemies) {
      const key = `enemy-${name}-sheet`;
      if (!this.anims.exists(`enemy-${name}-walk`)) {
        this.anims.create({
          key: `enemy-${name}-walk`,
          frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
          frameRate: name === 'vulture' ? 9 : 8,
          repeat: -1,
        });
        this.anims.create({
          key: `enemy-${name}-attack`,
          frames: [{ key, frame: 4 }],
          frameRate: 6,
          repeat: -1,
        });
        this.anims.create({
          key: `enemy-${name}-hurt`,
          frames: [{ key, frame: 5 }],
          frameRate: 6,
          repeat: 0,
        });
      }
    }

    // Hyena Grunt has a full 8-frame 4x2 hand-drawn animation sheet!
    if (!this.anims.exists('enemy-hyena-walk')) {
      this.anims.create({
        key: 'enemy-hyena-walk',
        frames: this.anims.generateFrameNumbers('enemy-hyena-sheet', { start: 0, end: 3 }),
        frameRate: 9,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-hyena-attack',
        frames: this.anims.generateFrameNumbers('enemy-hyena-sheet', { start: 5, end: 6 }),
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-hyena-hurt',
        frames: [{ key: 'enemy-hyena-sheet', frame: 7 }],
        frameRate: 8,
        repeat: 0,
      });
    }

    // Rhino Juggernaut has a full 8-frame 4x2 animation sheet!
    if (!this.anims.exists('enemy-rhino-walk')) {
      this.anims.create({
        key: 'enemy-rhino-walk',
        frames: this.anims.generateFrameNumbers('enemy-rhino-sheet', { start: 0, end: 3 }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-rhino-attack',
        frames: this.anims.generateFrameNumbers('enemy-rhino-sheet', { start: 4, end: 6 }),
        frameRate: 7,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-rhino-hurt',
        frames: [{ key: 'enemy-rhino-sheet', frame: 7 }],
        frameRate: 6,
        repeat: 0,
      });
    }
  }

  private createKaziAnimations(): void {
    for (const hero of ROSTER) {
      const id = hero.id;
      const key = hero.spriteKey;
      if (this.anims.exists(`${id}-idle`)) continue;

      this.anims.create({
        key: `${id}-idle`,
        frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
        frameRate: 7,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-run`,
        frames: this.anims.generateFrameNumbers(key, { start: 4, end: 7 }),
        frameRate: id === 'tembo' ? 9 : 13,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-jump-rise`,
        frames: this.anims.generateFrameNumbers(key, { start: 8, end: 9 }),
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: `${id}-jump-apex`,
        frames: [{ key, frame: 10 }],
        frameRate: 8,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-fall`,
        frames: [{ key, frame: 11 }],
        frameRate: 8,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-dash`,
        frames: this.anims.generateFrameNumbers(key, { start: 12, end: 13 }),
        frameRate: 16,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-wall-slide`,
        frames: [{ key, frame: 14 }],
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-wall-climb`,
        frames: this.anims.generateFrameNumbers(key, { start: 14, end: 15 }),
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-ladder-idle`,
        frames: [{ key, frame: 14 }],
        frameRate: 4,
        repeat: -1,
      });
      this.anims.create({
        key: `${id}-ladder-climb`,
        frames: this.anims.generateFrameNumbers(key, { start: 14, end: 15 }),
        frameRate: 10,
        repeat: -1,
      });
    }
  }

  private createTestbedTextures(): void {
    if (!this.textures.exists('tile-dirt')) {
      // Scorched Borderlands red-earth cliff tile with golden savannah grass top (matches background.jpeg)
      const g = this.add.graphics();
      g.fillStyle(0x5e3422, 1);
      g.fillRect(0, 0, 32, 32);
      // Warm clay rock facets
      g.fillStyle(0x7c462c, 1);
      g.fillRect(2, 9, 12, 9);
      g.fillRect(16, 11, 14, 10);
      g.fillRect(4, 21, 16, 9);
      g.fillStyle(0x3b1f15, 1);
      g.fillRect(14, 10, 2, 12);
      g.fillRect(20, 22, 10, 8);
      g.fillRect(2, 18, 10, 3);
      // Golden dry savannah grass lip along top
      g.fillStyle(0x9c7b38, 1);
      g.fillRect(0, 0, 32, 8);
      g.fillStyle(0xd9b862, 1);
      g.fillRect(0, 0, 32, 4);
      // Jagged grass tufts overhanging the rock edge
      g.fillStyle(0xf0d27a, 1);
      for (const gx of [2, 8, 15, 22, 28]) {
        g.fillRect(gx, 0, 3, 6);
        g.fillRect(gx + 1, 6, 2, 3);
      }
      g.lineStyle(1, 0x24130c, 0.75);
      g.strokeRect(0.5, 0.5, 31, 31);
      g.generateTexture('tile-dirt', 32, 32);
      g.destroy();
    }

    if (!this.textures.exists('tile-wall')) {
      const g = this.add.graphics();
      g.fillStyle(0x2d363e, 1);
      g.fillRect(0, 0, 32, 32);
      g.fillStyle(0x4e5c68, 1);
      g.fillRect(3, 3, 26, 8);
      g.fillRect(3, 18, 26, 8);
      g.fillStyle(0xf2be54, 1);
      g.fillRect(4, 13, 24, 2);
      g.fillRect(4, 28, 24, 2);
      g.lineStyle(2, 0x14181c, 1);
      g.strokeRect(1, 1, 30, 30);
      g.generateTexture('tile-wall', 32, 32);
      g.destroy();
    }

    if (!this.textures.exists('tile-crate')) {
      const g = this.add.graphics();
      g.fillStyle(0x7a512a, 1);
      g.fillRect(0, 0, 32, 32);
      g.fillStyle(0xb98548, 1);
      g.fillRect(2, 2, 28, 5);
      g.lineStyle(2, 0x26170b, 1);
      g.strokeRect(1, 1, 30, 30);
      g.lineBetween(4, 4, 28, 28);
      g.lineBetween(28, 4, 4, 28);
      g.fillStyle(0xe8a846, 1);
      g.fillRect(4, 4, 3, 3);
      g.fillRect(25, 4, 3, 3);
      g.fillRect(4, 25, 3, 3);
      g.fillRect(25, 25, 3, 3);
      g.generateTexture('tile-crate', 32, 32);
      g.destroy();
    }

    if (!this.textures.exists('tile-ladder')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(2, 0, 7, 32);
      g.fillRect(23, 0, 7, 32);
      g.fillStyle(0x8899a6, 1);
      g.fillRect(4, 0, 3, 32);
      g.fillRect(25, 0, 3, 32);
      for (const ry of [6, 22]) {
        g.fillStyle(0x14110e, 1);
        g.fillRect(7, ry - 1, 18, 6);
        g.fillStyle(0xf6c95e, 1);
        g.fillRect(7, ry, 18, 4);
        g.fillStyle(0xfff1b8, 1);
        g.fillRect(7, ry, 18, 1);
      }
      g.generateTexture('tile-ladder', 32, 32);
      g.destroy();
    }

    if (!this.textures.exists('tracer')) {
      const g = this.add.graphics();
      g.fillStyle(0x1b1410, 1);
      g.fillRect(0, 0, 14, 6);
      g.fillStyle(0xe85d35, 1);
      g.fillRect(1, 1, 12, 4);
      g.fillStyle(0xfff4c2, 1);
      g.fillRect(2, 2, 8, 2);
      g.generateTexture('tracer', 14, 6);
      g.destroy();
    }

    if (!this.textures.exists('dust')) {
      const g = this.add.graphics();
      g.fillStyle(0xf2d6a7, 1);
      g.fillRect(0, 0, 6, 6);
      g.generateTexture('dust', 6, 6);
      g.destroy();
    }
  }

  private createCombatTextures(): void {
    // Tactical SMG (28x14)
    if (!this.textures.exists('gun-smg')) {
      const g = this.add.graphics();
      g.fillStyle(0x14181c, 1);
      g.fillRect(0, 2, 26, 8);
      g.fillRect(6, 9, 5, 5);
      g.fillRect(14, 9, 4, 5);
      g.fillStyle(0x475563, 1);
      g.fillRect(2, 3, 18, 5);
      g.fillStyle(0x8899a6, 1);
      g.fillRect(3, 3, 16, 2);
      g.fillRect(20, 4, 6, 3); // Barrel
      g.fillStyle(0x6b7c42, 1);
      g.fillRect(7, 5, 7, 3); // Olive tactical rail
      g.generateTexture('gun-smg', 28, 14);
      g.destroy();
    }

    // Breacher Shotgun (32x14)
    if (!this.textures.exists('gun-shotgun')) {
      const g = this.add.graphics();
      g.fillStyle(0x14181c, 1);
      g.fillRect(0, 3, 30, 8);
      g.fillRect(2, 9, 7, 5);
      g.fillStyle(0x7c4a26, 1);
      g.fillRect(2, 5, 9, 6); // Wood stock
      g.fillStyle(0x3a454f, 1);
      g.fillRect(11, 4, 18, 4); // Heavy barrel
      g.fillStyle(0xc7d3db, 1);
      g.fillRect(12, 4, 16, 2);
      g.fillStyle(0xd98746, 1);
      g.fillRect(16, 8, 8, 3); // Pump forend
      g.generateTexture('gun-shotgun', 32, 14);
      g.destroy();
    }

    // Player high-velocity round (12x5)
    if (!this.textures.exists('player-bullet')) {
      const g = this.add.graphics();
      g.fillStyle(0x1b1410, 1);
      g.fillRect(0, 0, 12, 5);
      g.fillStyle(0xf6c95e, 1);
      g.fillRect(1, 1, 10, 3);
      g.fillStyle(0xffffff, 1);
      g.fillRect(4, 2, 6, 1);
      g.generateTexture('player-bullet', 12, 5);
      g.destroy();
    }

    // Muzzle flash (16x16)
    if (!this.textures.exists('muzzle-flash')) {
      const g = this.add.graphics();
      g.fillStyle(0xf6a838, 1);
      g.fillRect(0, 5, 16, 6);
      g.fillRect(4, 1, 6, 14);
      g.fillStyle(0xfff7cc, 1);
      g.fillRect(2, 6, 11, 4);
      g.fillRect(5, 3, 4, 10);
      g.generateTexture('muzzle-flash', 16, 16);
      g.destroy();
    }

    // Brass shell casing (4x3)
    if (!this.textures.exists('shell-casing')) {
      const g = this.add.graphics();
      g.fillStyle(0xf2be54, 1);
      g.fillRect(0, 0, 4, 3);
      g.fillStyle(0xfff1b8, 1);
      g.fillRect(0, 0, 3, 1);
      g.generateTexture('shell-casing', 4, 3);
      g.destroy();
    }

    // Tactical crosshair reticle (20x20)
    if (!this.textures.exists('crosshair')) {
      const g = this.add.graphics();
      g.lineStyle(2, 0x14110e, 0.9);
      g.strokeCircle(10, 10, 7);
      g.lineStyle(1, 0xfff1b8, 1);
      g.strokeCircle(10, 10, 6);
      g.fillStyle(0xff4d4d, 1);
      g.fillRect(9, 9, 2, 2);
      // Outer ticks
      g.fillStyle(0xfff1b8, 1);
      g.fillRect(9, 0, 2, 4);
      g.fillRect(9, 16, 2, 4);
      g.fillRect(0, 9, 4, 2);
      g.fillRect(16, 9, 4, 2);
      g.generateTexture('crosshair', 20, 20);
      g.destroy();
    }

    // Scorched Borderlands props: Red Fuel Barrel (24x32), Sandbags (44x22), Outpost Lantern (24x44)
    if (!this.textures.exists('prop-barrel')) {
      const g = this.add.graphics();
      g.fillStyle(0x1b1210, 1);
      g.fillRect(2, 0, 20, 32);
      g.fillStyle(0xa82820, 1);
      g.fillRect(4, 2, 16, 28);
      g.fillStyle(0xd93c2e, 1);
      g.fillRect(6, 3, 6, 26);
      g.fillStyle(0x2b1d1a, 1);
      g.fillRect(3, 9, 18, 3);
      g.fillRect(3, 21, 18, 3);
      g.fillStyle(0xf2be54, 1);
      g.fillRect(9, 14, 6, 4);
      g.generateTexture('prop-barrel', 24, 32);
      g.destroy();
    }

    if (!this.textures.exists('prop-sandbags')) {
      const g = this.add.graphics();
      const bags = [
        [2, 10, 18, 10],
        [22, 10, 18, 10],
        [10, 2, 20, 10],
      ];
      for (const [bx, by, bw, bh] of bags) {
        g.fillStyle(0x261a12, 1);
        g.fillRoundedRect(bx, by, bw, bh, 4);
        g.fillStyle(0xa88a5e, 1);
        g.fillRoundedRect(bx + 2, by + 2, bw - 4, bh - 4, 3);
        g.fillStyle(0xcfb182, 1);
        g.fillRect(bx + 4, by + 2, bw - 8, 2);
      }
      g.generateTexture('prop-sandbags', 44, 22);
      g.destroy();
    }

    if (!this.textures.exists('prop-lantern')) {
      const g = this.add.graphics();
      g.fillStyle(0x261810, 1);
      g.fillRect(4, 0, 5, 44);
      g.fillRect(4, 4, 16, 4);
      g.fillStyle(0x5e3c24, 1);
      g.fillRect(5, 1, 3, 42);
      // Glowing green outpost lantern
      g.fillStyle(0x1b3324, 1);
      g.fillRect(14, 8, 8, 12);
      g.fillStyle(0x4be38a, 1);
      g.fillRect(15, 10, 6, 8);
      g.fillStyle(0xd9ffe8, 1);
      g.fillRect(17, 12, 2, 4);
      g.generateTexture('prop-lantern', 24, 44);
      g.destroy();
    }

    // Gore gib pixel chunk (8x8)
    if (!this.textures.exists('gore-gib')) {
      const g = this.add.graphics();
      g.fillStyle(0x3a0709, 1);
      g.fillRect(0, 0, 8, 8);
      g.fillStyle(0x9e1218, 1);
      g.fillRect(1, 1, 6, 6);
      g.fillStyle(0xd92626, 1);
      g.fillRect(2, 1, 4, 3);
      g.fillStyle(0xf0d8c8, 1);
      g.fillRect(5, 4, 2, 2); // Bone pixel highlight
      g.generateTexture('gore-gib', 8, 8);
      g.destroy();
    }

    // Blood droplet (4x4)
    if (!this.textures.exists('gore-drop')) {
      const g = this.add.graphics();
      g.fillStyle(0x7a0b10, 1);
      g.fillRect(0, 0, 4, 4);
      g.fillStyle(0xd91e26, 1);
      g.fillRect(1, 0, 2, 3);
      g.generateTexture('gore-drop', 4, 4);
      g.destroy();
    }

    // Crisp pixel Knife Slash Crescent Arc (44x48)
    if (!this.textures.exists('knife-slash')) {
      const g = this.add.graphics();
      g.lineStyle(6, 0xd91e26, 0.75);
      g.beginPath();
      g.arc(6, 24, 30, -1.05, 1.05, false);
      g.strokePath();
      g.lineStyle(4, 0xffffff, 0.96);
      g.beginPath();
      g.arc(9, 24, 29, -0.95, 0.95, false);
      g.strokePath();
      g.generateTexture('knife-slash', 44, 48);
      g.destroy();
    }

    // Pixel Hyena Skull (16x14)
    if (!this.textures.exists('gore-skull')) {
      const g = this.add.graphics();
      g.fillStyle(0x211412, 1);
      g.fillRect(1, 1, 13, 11);
      g.fillStyle(0xe8dec8, 1);
      g.fillRect(2, 2, 11, 7);
      g.fillRect(6, 9, 8, 3); // Snout/jaw
      g.fillStyle(0x211412, 1);
      g.fillRect(4, 4, 3, 3); // Eye socket
      g.fillRect(10, 5, 2, 2); // Nasal cavity
      g.fillStyle(0xb5161e, 1);
      g.fillRect(2, 8, 4, 3); // Blood stain
      g.generateTexture('gore-skull', 16, 14);
      g.destroy();
    }

    // Pixel Bloody Skeleton Ribcage (22x18)
    if (!this.textures.exists('gore-ribcage')) {
      const g = this.add.graphics();
      g.fillStyle(0x3a0709, 1);
      g.fillRect(1, 1, 20, 16);
      g.fillStyle(0x9e1218, 1);
      g.fillRect(3, 3, 16, 12);
      // White spine & curved ribs
      g.fillStyle(0xede4d3, 1);
      g.fillRect(9, 2, 4, 14);
      for (const ry of [3, 7, 11]) {
        g.fillRect(3, ry, 16, 2);
      }
      g.fillStyle(0xd91e26, 1);
      g.fillRect(5, 5, 5, 3);
      g.fillRect(12, 9, 5, 3);
      g.generateTexture('gore-ribcage', 22, 18);
      g.destroy();
    }

    // Pixel Bloody Bone (14x6)
    if (!this.textures.exists('gore-bone')) {
      const g = this.add.graphics();
      g.fillStyle(0x211412, 1);
      g.fillRect(0, 0, 14, 6);
      g.fillStyle(0xede4d3, 1);
      g.fillRect(1, 1, 3, 4);
      g.fillRect(10, 1, 3, 4);
      g.fillRect(3, 2, 8, 2);
      g.fillStyle(0xc91a22, 1);
      g.fillRect(10, 2, 3, 2);
      g.generateTexture('gore-bone', 14, 6);
      g.destroy();
    }

    // Pixel Coiled Guts / Intestines (18x12)
    if (!this.textures.exists('gore-guts')) {
      const g = this.add.graphics();
      g.fillStyle(0x450910, 1);
      g.fillRect(1, 2, 16, 9);
      g.fillStyle(0xc7364d, 1);
      g.fillRect(2, 3, 5, 4);
      g.fillRect(6, 5, 6, 4);
      g.fillRect(11, 2, 5, 5);
      g.fillStyle(0xf07a8a, 1);
      g.fillRect(3, 3, 3, 2);
      g.fillRect(7, 6, 4, 2);
      g.fillRect(12, 3, 3, 2);
      g.generateTexture('gore-guts', 18, 12);
      g.destroy();
    }

    // Pixel Severed Body / Meat Chunk (16x12)
    if (!this.textures.exists('gore-meat')) {
      const g = this.add.graphics();
      g.fillStyle(0x2e0608, 1);
      g.fillRoundedRect(0, 1, 16, 10, 3);
      g.fillStyle(0x8f1117, 1);
      g.fillRoundedRect(1, 2, 14, 8, 2);
      g.fillStyle(0xd92626, 1);
      g.fillRect(3, 3, 9, 4);
      g.fillStyle(0xc29859, 1);
      g.fillRect(2, 2, 5, 3); // Torn hyena fur/khaki scrap
      g.fillStyle(0xede4d3, 1);
      g.fillRect(12, 4, 3, 3); // Exposed bone cross-section
      g.generateTexture('gore-meat', 16, 12);
      g.destroy();
    }

    // Hyena Frag Grenade (10x12)
    if (!this.textures.exists('proj-grenade')) {
      const g = this.add.graphics();
      g.fillStyle(0x141814, 1);
      g.fillRoundedRect(1, 2, 8, 10, 3);
      g.fillStyle(0x4c6b36, 1);
      g.fillRect(2, 4, 6, 6);
      g.fillStyle(0xe85d35, 1);
      g.fillRect(3, 1, 4, 2); // Blinking fuse cap
      g.generateTexture('proj-grenade', 10, 12);
      g.destroy();
    }

    // Rhino Mortar Shell (12x16)
    if (!this.textures.exists('proj-mortar')) {
      const g = this.add.graphics();
      g.fillStyle(0x141418, 1);
      g.fillRoundedRect(2, 1, 8, 14, 3);
      g.fillStyle(0x6e7b85, 1);
      g.fillRect(4, 3, 4, 9);
      g.fillStyle(0xff5238, 1);
      g.fillRect(4, 2, 4, 3); // Red warhead tip
      g.generateTexture('proj-mortar', 12, 16);
      g.destroy();
    }

    // Croc Poison Gas Canister (10x12)
    if (!this.textures.exists('proj-poison')) {
      const g = this.add.graphics();
      g.fillStyle(0x121e14, 1);
      g.fillRoundedRect(1, 1, 8, 10, 2);
      g.fillStyle(0x4be35d, 1);
      g.fillRect(3, 3, 4, 6);
      g.fillStyle(0xd4ff9c, 1);
      g.fillRect(4, 3, 2, 3);
      g.generateTexture('proj-poison', 10, 12);
      g.destroy();
    }

    // Vulture Aerial Flare (8x10)
    if (!this.textures.exists('proj-flare')) {
      const g = this.add.graphics();
      g.fillStyle(0xff3b3b, 1);
      g.fillRect(1, 1, 6, 8);
      g.fillStyle(0xfff4c2, 1);
      g.fillRect(2, 2, 4, 4);
      g.generateTexture('proj-flare', 8, 10);
      g.destroy();
    }

    // Hostile Mercenary Patrol Trooper (44x58, dark gunmetal + crimson visor)
    if (!this.textures.exists('enemy-trooper')) {
      const g = this.add.graphics();
      // Outline & silhouette
      g.fillStyle(0x141114, 1);
      g.fillRect(12, 2, 20, 16); // Helmet
      g.fillRect(10, 18, 24, 22); // Armored torso
      g.fillRect(11, 40, 9, 17); // Left leg
      g.fillRect(24, 40, 9, 17); // Right leg
      // Helmet fill + crimson visor
      g.fillStyle(0x3a424d, 1);
      g.fillRect(14, 4, 16, 12);
      g.fillStyle(0xe83b3b, 1);
      g.fillRect(21, 8, 10, 4); // Glowing visor facing right
      g.fillStyle(0xffa6a6, 1);
      g.fillRect(23, 9, 6, 2);
      // Chest armor + crimson shoulder stripe
      g.fillStyle(0x2b313a, 1);
      g.fillRect(12, 20, 20, 18);
      g.fillStyle(0x525e6b, 1);
      g.fillRect(14, 21, 16, 7);
      g.fillStyle(0xc9322c, 1);
      g.fillRect(12, 20, 4, 10);
      // Rifle held forward
      g.fillStyle(0x141114, 1);
      g.fillRect(22, 26, 20, 6);
      g.fillStyle(0x7c8a96, 1);
      g.fillRect(24, 27, 16, 3);
      // Boots
      g.fillStyle(0x454f59, 1);
      g.fillRect(13, 42, 6, 13);
      g.fillRect(25, 42, 6, 13);
      g.generateTexture('enemy-trooper', 44, 58);
      g.destroy();
    }

    // Hostile Hover Recon Drone (40x32)
    if (!this.textures.exists('enemy-drone')) {
      const g = this.add.graphics();
      g.fillStyle(0x141114, 1);
      g.fillRect(4, 8, 32, 16);
      g.fillRect(12, 3, 16, 6);
      g.fillRect(14, 24, 12, 6);
      // Hull
      g.fillStyle(0x3c4552, 1);
      g.fillRect(6, 10, 28, 12);
      g.fillStyle(0x637282, 1);
      g.fillRect(8, 10, 24, 4);
      // Crimson optic scanner
      g.fillStyle(0xe83b3b, 1);
      g.fillRect(15, 13, 10, 6);
      g.fillStyle(0xffd4d4, 1);
      g.fillRect(18, 15, 4, 2);
      // Thruster glow
      g.fillStyle(0xf6a838, 1);
      g.fillRect(16, 25, 8, 3);
      g.generateTexture('enemy-drone', 40, 32);
      g.destroy();
    }
  }

  private registerCycledCanvas(key: string, spec: PaletteSpriteSpec): void {
    if (this.textures.exists(key)) return;
    const canvasTex = this.textures.createCanvas(key, spec.width, spec.height);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    const imgData = ctx.createImageData(spec.width, spec.height);
    renderIndexedToRgba(spec, 0, imgData.data);
    ctx.putImageData(imgData, 0, 0);
    canvasTex.refresh();
  }

  private createPaletteCycledTextures(): void {
    this.registerCycledCanvas('env-river', createRiverSpec());
    this.registerCycledCanvas('env-waterfall', createWaterfallSpec());
    this.registerCycledCanvas('env-campfire', createCampfireSpec());
  }
}
