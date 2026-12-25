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
    this.load.spritesheet('enemy-hyena-sheet', 'assets/sprites/enemy-hyena-sheet.png?v=3', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-vulture-sheet', 'assets/sprites/enemy-vulture-sheet.png?v=3', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-buffalo-sheet', 'assets/sprites/enemy-buffalo-sheet.png?v=3', {
      frameWidth: 112,
      frameHeight: 112,
    });
    this.load.spritesheet('enemy-croc-sheet', 'assets/sprites/enemy-croc-sheet.png?v=3', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('enemy-rhino-sheet', 'assets/sprites/enemy-rhino-sheet.png?v=3', {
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
    this.createSliceAndDiceAssets();
    this.createPaletteCycledTextures();
    generateScorchedEnvironmentTextures(this);
    generateWarzoneTextures(this);
    generateBackgroundWarTextures(this);
    this.scene.start('title');
  }

  private createEnemyAnimations(): void {
    // Vulture Sniper: full 8-frame 4x2 sheet (0-3 wing-flap fly, 4 hover aim, 5 shoot+muzzle, 6 talon dive, 7 hurt)
    if (!this.anims.exists('enemy-vulture-walk')) {
      const key = 'enemy-vulture-sheet';
      this.anims.create({
        key: 'enemy-vulture-walk',
        frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
        frameRate: 9,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-vulture-spot',
        frames: [{ key, frame: 4 }],
        frameRate: 8,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-vulture-shoot',
        frames: [
          { key, frame: 5 },
          { key, frame: 4 },
        ],
        frameRate: 14,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-vulture-throw',
        frames: [
          { key, frame: 4 },
          { key, frame: 2 },
        ],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-vulture-lunge',
        frames: [{ key, frame: 6 }],
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-vulture-attack',
        frames: [
          { key, frame: 4 },
          { key, frame: 5 },
        ],
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-vulture-hurt',
        frames: [{ key, frame: 7 }],
        frameRate: 8,
        repeat: 0,
      });
    }

    // Buffalo Enforcer: full 8-frame 4x2 sheet (0-3 heavy stride, 4 braced aim, 5 shoot+muzzle, 6 horn charge, 7 hurt)
    if (!this.anims.exists('enemy-buffalo-walk')) {
      const key = 'enemy-buffalo-sheet';
      this.anims.create({
        key: 'enemy-buffalo-walk',
        frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
        frameRate: 8,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-buffalo-spot',
        frames: [{ key, frame: 4 }],
        frameRate: 8,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-buffalo-shoot',
        frames: [
          { key, frame: 5 },
          { key, frame: 4 },
        ],
        frameRate: 14,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-buffalo-throw',
        frames: [
          { key, frame: 4 },
          { key, frame: 6 },
        ],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-buffalo-lunge',
        frames: [
          { key, frame: 6 },
          { key, frame: 0 },
        ],
        frameRate: 11,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-buffalo-attack',
        frames: [
          { key, frame: 4 },
          { key, frame: 5 },
        ],
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-buffalo-hurt',
        frames: [{ key, frame: 7 }],
        frameRate: 8,
        repeat: 0,
      });
    }

    // Croc Infiltrator: full 8-frame 4x2 sheet (0-3 stalk walk, 4 ambush raise, 5 machete lunge, 6 gas toss/whip, 7 hurt)
    if (!this.anims.exists('enemy-croc-walk')) {
      const key = 'enemy-croc-sheet';
      this.anims.create({
        key: 'enemy-croc-walk',
        frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-croc-spot',
        frames: [{ key, frame: 4 }],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-croc-shoot',
        frames: [
          { key, frame: 6 },
          { key, frame: 4 },
        ],
        frameRate: 12,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-croc-throw',
        frames: [
          { key, frame: 4 },
          { key, frame: 6 },
        ],
        frameRate: 12,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-croc-lunge',
        frames: [
          { key, frame: 4 },
          { key, frame: 5 },
        ],
        frameRate: 14,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-croc-attack',
        frames: [
          { key, frame: 4 },
          { key, frame: 5 },
        ],
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-croc-hurt',
        frames: [{ key, frame: 7 }],
        frameRate: 8,
        repeat: 0,
      });
    }

    // Hyena Grunt has a full 8-frame 4x2 hand-drawn animation sheet:
    // 0-3 walk, 4 alert/ready, 5 aim, 6 shoot+muzzle, 7 recoil/leap/hurt
    if (!this.anims.exists('enemy-hyena-walk')) {
      this.anims.create({
        key: 'enemy-hyena-walk',
        frames: this.anims.generateFrameNumbers('enemy-hyena-sheet', { start: 0, end: 3 }),
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-hyena-spot',
        frames: [
          { key: 'enemy-hyena-sheet', frame: 4 },
          { key: 'enemy-hyena-sheet', frame: 5 },
        ],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-hyena-shoot',
        frames: [
          { key: 'enemy-hyena-sheet', frame: 6 },
          { key: 'enemy-hyena-sheet', frame: 5 },
        ],
        frameRate: 14,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-hyena-throw',
        frames: [
          { key: 'enemy-hyena-sheet', frame: 4 },
          { key: 'enemy-hyena-sheet', frame: 7 },
          { key: 'enemy-hyena-sheet', frame: 5 },
        ],
        frameRate: 13,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-hyena-lunge',
        frames: [
          { key: 'enemy-hyena-sheet', frame: 4 },
          { key: 'enemy-hyena-sheet', frame: 5 },
          { key: 'enemy-hyena-sheet', frame: 7 },
        ],
        frameRate: 14,
        repeat: 0,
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

    // Rhino Juggernaut has a full 8-frame 4x2 hand-drawn animation sheet:
    // 0-3 walk, 4 shield-brace, 5 charge lean, 6 hammer-raise, 7 hurt
    if (!this.anims.exists('enemy-rhino-walk')) {
      this.anims.create({
        key: 'enemy-rhino-walk',
        frames: this.anims.generateFrameNumbers('enemy-rhino-sheet', { start: 0, end: 3 }),
        frameRate: 7,
        repeat: -1,
      });
      this.anims.create({
        key: 'enemy-rhino-spot',
        frames: [{ key: 'enemy-rhino-sheet', frame: 4 }],
        frameRate: 6,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-rhino-shoot',
        frames: [
          { key: 'enemy-rhino-sheet', frame: 4 },
          { key: 'enemy-rhino-sheet', frame: 6 },
          { key: 'enemy-rhino-sheet', frame: 4 },
        ],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-rhino-throw',
        frames: [
          { key: 'enemy-rhino-sheet', frame: 4 },
          { key: 'enemy-rhino-sheet', frame: 6 },
        ],
        frameRate: 8,
        repeat: 0,
      });
      this.anims.create({
        key: 'enemy-rhino-lunge',
        frames: [
          { key: 'enemy-rhino-sheet', frame: 4 },
          { key: 'enemy-rhino-sheet', frame: 5 },
        ],
        frameRate: 10,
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
        key: `${id}-glide`,
        frames: [
          { key, frame: 10 },
          { key, frame: 9 },
        ],
        frameRate: 9,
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

    // 2-frame 8x6 Buzzing Savannah Fly spritesheet (wing-up / wing-down)
    if (!this.textures.exists('gore-fly-sheet')) {
      const fw = 8;
      const fh = 6;
      const canvasTex = this.textures.createCanvas('gore-fly-sheet', fw * 2, fh);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;
        // Frame 0: wings up
        ctx.fillStyle = '#d9e4ec';
        ctx.fillRect(1, 0, 2, 2);
        ctx.fillRect(5, 0, 2, 2);
        ctx.fillStyle = '#14110e';
        ctx.fillRect(2, 2, 4, 3);
        ctx.fillStyle = '#c9322c';
        ctx.fillRect(5, 2, 1, 1); // Tiny red eye
        // Frame 1: wings down/blur
        ctx.fillStyle = '#c7d3db';
        ctx.fillRect(0, 3, 2, 2);
        ctx.fillRect(6, 3, 2, 2);
        ctx.fillStyle = '#14110e';
        ctx.fillRect(2, 2, 4, 3);
        ctx.fillStyle = '#c9322c';
        ctx.fillRect(5, 2, 1, 1);
        canvasTex.add(0, 0, 0, 0, fw, fh);
        canvasTex.add(1, 0, fw, 0, fw, fh);
        canvasTex.refresh();
      }
    }
    if (!this.anims.exists('gore-fly-buzz')) {
      this.anims.create({
        key: 'gore-fly-buzz',
        frames: [
          { key: 'gore-fly-sheet', frame: 0 },
          { key: 'gore-fly-sheet', frame: 1 },
        ],
        frameRate: 24,
        repeat: -1,
      });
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

    // Ancient Savannah Conduit Totem: OFF (Crimson Locked, 34x68)
    if (!this.textures.exists('totem-off')) {
      const g = this.add.graphics();
      // Pedestal & carved stone pillar
      g.fillStyle(0x14110e, 1);
      g.fillRect(3, 56, 28, 12);
      g.fillRect(7, 8, 20, 50);
      g.fillRect(11, 2, 12, 8);
      g.fillStyle(0x524136, 1);
      g.fillRect(5, 58, 24, 8);
      g.fillRect(9, 10, 16, 48);
      g.fillStyle(0x756051, 1);
      g.fillRect(10, 12, 4, 44);
      // Carved savannah bands
      g.fillStyle(0x2b2019, 1);
      g.fillRect(9, 20, 16, 3);
      g.fillRect(9, 44, 16, 3);
      // Crimson locked crystal core
      g.fillStyle(0x8f1117, 1);
      g.fillRect(12, 26, 10, 14);
      g.fillStyle(0xff3b3b, 1);
      g.fillRect(14, 28, 6, 10);
      g.fillStyle(0xffa6a6, 1);
      g.fillRect(15, 29, 2, 4);
      g.generateTexture('totem-off', 34, 68);
      g.destroy();
    }

    // Ancient Savannah Conduit Totem: ON (Golden Power Surge, 34x68)
    if (!this.textures.exists('totem-on')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(3, 56, 28, 12);
      g.fillRect(7, 8, 20, 50);
      g.fillRect(11, 2, 12, 8);
      g.fillStyle(0x6e5434, 1);
      g.fillRect(5, 58, 24, 8);
      g.fillRect(9, 10, 16, 48);
      g.fillStyle(0xa88246, 1);
      g.fillRect(10, 12, 4, 44);
      // Illuminated golden savannah bands
      g.fillStyle(0xf6c95e, 1);
      g.fillRect(9, 20, 16, 3);
      g.fillRect(9, 44, 16, 3);
      // Blazing golden power core
      g.fillStyle(0xe8a846, 1);
      g.fillRect(11, 25, 12, 16);
      g.fillStyle(0xfff4c2, 1);
      g.fillRect(13, 27, 8, 12);
      g.fillStyle(0xffffff, 1);
      g.fillRect(15, 29, 4, 8);
      g.generateTexture('totem-on', 34, 68);
      g.destroy();
    }

    // Iron Horn Armored Blast Gate: LOCKED (56x148)
    if (!this.textures.exists('blast-gate-locked')) {
      const g = this.add.graphics();
      g.fillStyle(0x14161a, 1);
      g.fillRect(0, 0, 56, 148);
      g.fillStyle(0x2f3640, 1);
      g.fillRect(4, 4, 48, 140);
      g.fillStyle(0x4a5564, 1);
      g.fillRect(8, 8, 16, 132);
      g.fillRect(32, 8, 16, 132);
      // Hazard yellow/black chevron bars
      for (let y = 18; y < 130; y += 26) {
        g.fillStyle(0xe8a846, 1);
        g.fillRect(6, y, 44, 6);
        g.fillStyle(0x14161a, 1);
        g.fillRect(14, y, 8, 6);
        g.fillRect(32, y, 8, 6);
      }
      // Red energy lock core
      g.fillStyle(0x8f1117, 1);
      g.fillRect(18, 56, 20, 32);
      g.fillStyle(0xff3b3b, 1);
      g.fillRect(22, 60, 12, 24);
      g.fillStyle(0xffd4d4, 1);
      g.fillRect(26, 64, 4, 12);
      g.generateTexture('blast-gate-locked', 56, 148);
      g.destroy();
    }

    // Iron Horn Armored Blast Gate: BREACHED RUINS (56x148)
    if (!this.textures.exists('blast-gate-open')) {
      const g = this.add.graphics();
      // Left & right shattered frame pillars only: center wide open!
      g.fillStyle(0x14161a, 1);
      g.fillRect(0, 0, 12, 148);
      g.fillRect(44, 0, 12, 148);
      g.fillRect(0, 0, 56, 14);
      g.fillStyle(0x3a434f, 1);
      g.fillRect(2, 12, 8, 134);
      g.fillRect(46, 12, 8, 134);
      g.fillStyle(0xa7c97e, 1);
      g.fillRect(16, 4, 24, 6); // Green cleared beacon
      g.generateTexture('blast-gate-open', 56, 148);
      g.destroy();
    }

    // Incendiary Firebomb / Molotov (10x14)
    if (!this.textures.exists('proj-firebomb')) {
      const g = this.add.graphics();
      g.fillStyle(0x1b1210, 1);
      g.fillRoundedRect(1, 4, 8, 10, 3);
      g.fillStyle(0xd9481e, 1);
      g.fillRect(2, 6, 6, 6);
      g.fillStyle(0xffa62b, 1);
      g.fillRect(3, 2, 4, 4);
      g.fillStyle(0xfff4c2, 1);
      g.fillRect(4, 0, 2, 3);
      g.generateTexture('proj-firebomb', 10, 14);
      g.destroy();
    }

    // Enemy Savage Claw / Fang Slash Arc (48x48)
    if (!this.textures.exists('enemy-claw-slash')) {
      const g = this.add.graphics();
      g.lineStyle(5, 0x8f1117, 0.85);
      g.beginPath();
      g.arc(8, 24, 30, -0.95, 0.95, false);
      g.strokePath();
      g.lineStyle(3, 0xff5238, 0.95);
      g.beginPath();
      g.arc(12, 24, 28, -0.85, 0.85, false);
      g.strokePath();
      g.lineStyle(2, 0xfff4c2, 0.95);
      g.beginPath();
      g.arc(15, 24, 25, -0.7, 0.7, false);
      g.strokePath();
      g.generateTexture('enemy-claw-slash', 48, 48);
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

  private createSliceAndDiceAssets(): void {
    // 1. Unique Pixel-Art Weapons for all 5 Squad Heroes!
    // Kazi: Twin Combat Blade (28x12)
    if (!this.textures.exists('weapon-kazi')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(0, 4, 9, 5);
      g.fillRect(8, 2, 3, 9);
      g.fillRect(10, 2, 16, 7);
      g.fillRect(24, 3, 4, 4);
      g.fillStyle(0xa82820, 1);
      g.fillRect(1, 5, 7, 3);
      g.fillStyle(0xd93c2e, 1);
      g.fillRect(2, 5, 2, 3);
      g.fillRect(5, 5, 2, 3);
      g.fillStyle(0xe8a846, 1);
      g.fillRect(9, 3, 2, 7);
      g.fillStyle(0x7c8a96, 1);
      g.fillRect(11, 4, 13, 4);
      g.fillStyle(0xe4edf2, 1);
      g.fillRect(11, 3, 15, 2);
      g.fillStyle(0xffffff, 1);
      g.fillRect(14, 3, 12, 1);
      g.fillRect(25, 4, 2, 2);
      g.generateTexture('weapon-kazi', 28, 12);
      g.destroy();
    }

    // Mosi: Sapper Trench Pickaxe (34x22)
    if (!this.textures.exists('weapon-mosi')) {
      const g = this.add.graphics();
      // Dark outline
      g.fillStyle(0x14110e, 1);
      g.fillRect(0, 9, 25, 5); // Shaft
      g.fillRect(20, 1, 8, 20); // Pickaxe head
      g.fillRect(26, 2, 6, 4); // Top spike
      g.fillRect(26, 16, 6, 4); // Bottom spike
      // Wooden handle with hazard red/yellow sapper tape
      g.fillStyle(0x7c4a26, 1);
      g.fillRect(1, 10, 22, 3);
      g.fillStyle(0xe8a846, 1);
      g.fillRect(4, 10, 3, 3);
      g.fillRect(12, 10, 3, 3);
      g.fillStyle(0xc9322c, 1);
      g.fillRect(8, 10, 3, 3);
      // Forged iron pick head + hot orange demo edge
      g.fillStyle(0x475563, 1);
      g.fillRect(21, 3, 6, 16);
      g.fillStyle(0x9fb1bd, 1);
      g.fillRect(24, 3, 4, 4);
      g.fillRect(24, 15, 4, 4);
      g.fillStyle(0xff8a3d, 1);
      g.fillRect(27, 3, 4, 2);
      g.fillRect(27, 17, 4, 2);
      g.generateTexture('weapon-mosi', 34, 22);
      g.destroy();
    }

    // Jalia: Gale War-Spear (52x14)
    if (!this.textures.exists('weapon-jalia')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(0, 5, 36, 4); // Long spear shaft
      g.fillRect(34, 2, 14, 10); // Leaf spearhead
      g.fillRect(46, 4, 6, 6); // Tip
      // Ivory-wood shaft with gold bands
      g.fillStyle(0xc9b08a, 1);
      g.fillRect(1, 6, 34, 2);
      g.fillStyle(0xf6c95e, 1);
      g.fillRect(8, 5, 3, 4);
      g.fillRect(28, 5, 4, 4);
      // Crimson plume tassel under spearhead
      g.fillStyle(0xc9322c, 1);
      g.fillRect(29, 9, 6, 4);
      g.fillStyle(0xff6b52, 1);
      g.fillRect(31, 9, 3, 3);
      // Gleaming leaf spearhead
      g.fillStyle(0xd9e4ec, 1);
      g.fillRect(35, 3, 12, 8);
      g.fillStyle(0xffffff, 1);
      g.fillRect(36, 4, 14, 3);
      g.fillStyle(0xf6d58e, 1);
      g.fillRect(35, 6, 10, 2);
      g.generateTexture('weapon-jalia', 52, 14);
      g.destroy();
    }

    // Tembo: Siege Warhammer (46x28)
    if (!this.textures.exists('weapon-tembo')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(0, 11, 28, 6); // Heavy handle
      g.fillRect(24, 1, 21, 26); // Colossal iron block head
      // Reinforced steel shaft
      g.fillStyle(0x475563, 1);
      g.fillRect(1, 12, 24, 4);
      g.fillStyle(0x7d8e52, 1);
      g.fillRect(3, 12, 8, 4);
      // Heavy olive-iron warhammer block + hazard stripes
      g.fillStyle(0x3a454f, 1);
      g.fillRect(26, 3, 17, 22);
      g.fillStyle(0x6b7c42, 1);
      g.fillRect(28, 4, 13, 20);
      g.fillStyle(0x9fb1bd, 1);
      g.fillRect(40, 3, 3, 22); // Steel striking face
      g.fillStyle(0xf2be54, 1);
      g.fillRect(28, 7, 10, 3);
      g.fillRect(28, 18, 10, 3);
      g.generateTexture('weapon-tembo', 46, 28);
      g.destroy();
    }

    // Zola: Spiked Tonfa Gauntlet (26x18)
    if (!this.textures.exists('weapon-zola')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(1, 6, 24, 7); // Main tonfa body
      g.fillRect(6, 11, 5, 7); // Side grip
      g.fillRect(8, 1, 4, 6); // Spike 1
      g.fillRect(14, 0, 4, 7); // Spike 2
      g.fillRect(20, 2, 4, 5); // Spike 3
      // Armored bronze pangolin plating
      g.fillStyle(0x8c6734, 1);
      g.fillRect(2, 7, 22, 5);
      g.fillStyle(0xd4a85a, 1);
      g.fillRect(3, 7, 20, 2);
      g.fillStyle(0x4a3822, 1);
      g.fillRect(7, 12, 3, 5);
      // Razor steel spikes
      g.fillStyle(0xe4edf2, 1);
      g.fillRect(9, 2, 2, 5);
      g.fillRect(15, 1, 2, 6);
      g.fillRect(21, 3, 2, 4);
      g.generateTexture('weapon-zola', 26, 18);
      g.destroy();
    }

    // Jalia Glide VFX: Crest Feather (10x6) & Thermal Wind Stream (48x14)
    if (!this.textures.exists('jalia-feather')) {
      const g = this.add.graphics();
      g.fillStyle(0x14110e, 1);
      g.fillRect(0, 1, 10, 4);
      g.fillStyle(0xf5ead6, 1);
      g.fillRect(1, 2, 6, 2);
      g.fillStyle(0xf6c95e, 1);
      g.fillRect(5, 2, 2, 2);
      g.fillStyle(0xd93c2e, 1);
      g.fillRect(7, 2, 2, 2);
      g.generateTexture('jalia-feather', 10, 6);
      g.destroy();
    }

    if (!this.textures.exists('glide-wind')) {
      const g = this.add.graphics();
      g.fillStyle(0xfff3d1, 0.72);
      g.fillRect(4, 2, 40, 2);
      g.fillStyle(0xd9c6a3, 0.52);
      g.fillRect(0, 6, 48, 2);
      g.fillStyle(0xf6d58e, 0.45);
      g.fillRect(8, 10, 32, 2);
      g.generateTexture('glide-wind', 48, 14);
      g.destroy();
    }

    // 2. 6-frame 64x64 Slice & Dice Slash Arc spritesheet
    if (!this.textures.exists('slice-dice-sheet')) {
      const fw = 64;
      const fh = 64;
      const frameCount = 6;
      const canvasTex = this.textures.createCanvas('slice-dice-sheet', fw * frameCount, fh);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;

        const px = (fx: number, x: number, y: number, w: number, h: number, color: string) => {
          ctx.fillStyle = color;
          ctx.fillRect(fx + Math.round(x), Math.round(y), Math.round(w), Math.round(h));
        };

        // Helper: pixel-stepped quadratic curve for crisp retro slash arcs
        const drawSlashArc = (
          fx: number,
          x0: number,
          y0: number,
          cx: number,
          cy: number,
          x1: number,
          y1: number,
          maxThick: number,
          outerColor: string,
          midColor: string,
          coreColor: string,
        ) => {
          const steps = 36;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const inv = 1 - t;
            const x = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
            const y = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
            const taper = Math.sin(t * Math.PI);
            const rOuter = Math.max(1, Math.round(maxThick * taper));
            const rMid = Math.max(1, Math.round(maxThick * 0.65 * taper));
            const rCore = Math.max(1, Math.round(maxThick * 0.35 * taper));
            px(fx, x - rOuter, y - rOuter, rOuter * 2, rOuter * 2, outerColor);
            if (taper > 0.25) {
              px(fx, x - rMid, y - rMid, rMid * 2, rMid * 2, midColor);
            }
            if (taper > 0.45) {
              px(fx, x - rCore, y - rCore, rCore * 2, rCore * 2, coreColor);
            }
          }
        };

        // Frame 0: High-to-low diagonal down-slash
        drawSlashArc(0, 8, 6, 56, 18, 48, 58, 7, '#a8121a', '#ff5947', '#ffffff');
        px(0, 44, 14, 4, 2, '#fff4c2');
        px(0, 52, 26, 3, 3, '#ffffff');
        px(0, 38, 48, 3, 2, '#f6c95e');

        // Frame 1: Low-to-high reverse upward ripper slash
        const f1 = fw;
        drawSlashArc(f1, 10, 58, 58, 44, 46, 6, 7, '#a8121a', '#ff5947', '#ffffff');
        px(f1, 46, 44, 4, 2, '#fff4c2');
        px(f1, 52, 24, 3, 3, '#ffffff');
        px(f1, 36, 14, 3, 2, '#f6c95e');

        // Frame 2: Razor horizontal twin-blade cut
        const f2 = fw * 2;
        drawSlashArc(f2, 4, 26, 34, 20, 60, 28, 6, '#9e1218', '#f6a838', '#ffffff');
        drawSlashArc(f2, 6, 40, 36, 44, 58, 36, 5, '#a8121a', '#ff5947', '#fff4c2');
        px(f2, 50, 22, 6, 2, '#ffffff');
        px(f2, 48, 40, 6, 2, '#fff4c2');

        // Frame 3: Double X-Cross dual-blade flash (the "Dice"!)
        const f3 = fw * 3;
        drawSlashArc(f3, 8, 8, 34, 28, 56, 56, 6, '#8f1117', '#ff4747', '#ffffff');
        drawSlashArc(f3, 8, 56, 34, 36, 56, 8, 6, '#8f1117', '#f6c95e', '#ffffff');
        // Central steel clash star
        px(f3, 28, 28, 8, 8, '#ffffff');
        px(f3, 24, 31, 16, 2, '#fff4c2');
        px(f3, 31, 24, 2, 16, '#fff4c2');

        // Frame 4: Spinning dual-blade cyclone vortex
        const f4 = fw * 4;
        drawSlashArc(f4, 12, 12, 58, 8, 52, 52, 6, '#9e1218', '#ff5947', '#ffffff');
        drawSlashArc(f4, 52, 52, 6, 56, 12, 12, 5, '#8f1117', '#f6c95e', '#fff4c2');
        px(f4, 22, 6, 6, 2, '#ffffff');
        px(f4, 36, 56, 6, 2, '#ffffff');
        px(f4, 56, 28, 3, 6, '#f6c95e');
        px(f4, 6, 30, 3, 6, '#ff5947');

        // Frame 5: Massive Finisher Cleave wave
        const f5 = fw * 5;
        drawSlashArc(f5, 6, 4, 62, 32, 6, 60, 9, '#7a0b10', '#ff3b3b', '#ffffff');
        drawSlashArc(f5, 16, 10, 56, 32, 16, 54, 5, '#e8a846', '#fff4c2', '#ffffff');
        px(f5, 54, 16, 4, 4, '#ffffff');
        px(f5, 58, 30, 4, 4, '#fff4c2');
        px(f5, 52, 46, 4, 4, '#f6c95e');

        for (let i = 0; i < frameCount; i++) {
          canvasTex.add(i, 0, i * fw, 0, fw, fh);
        }
        canvasTex.refresh();
      }
    }

    // 3. 4-frame 48x48 animated X-cut hit mark spawned directly on sliced enemies
    if (!this.textures.exists('slice-hitmark-sheet')) {
      const fw = 48;
      const fh = 48;
      const canvasTex = this.textures.createCanvas('slice-hitmark-sheet', fw * 4, fh);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;

        const drawDiag = (
          fx: number,
          x0: number,
          y0: number,
          x1: number,
          y1: number,
          thick: number,
          color: string,
        ) => {
          const steps = 24;
          ctx.fillStyle = color;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = x0 + (x1 - x0) * t;
            const y = y0 + (y1 - y0) * t;
            const s = Math.max(1, Math.round(thick * Math.sin(t * Math.PI)));
            ctx.fillRect(fx + Math.round(x - s / 2), Math.round(y - s / 2), s, s);
          }
        };

        // Frame 0: sharp initial flash
        drawDiag(0, 12, 12, 36, 36, 6, '#ff3b3b');
        drawDiag(0, 14, 14, 34, 34, 3, '#ffffff');
        ctx.fillStyle = '#fff4c2';
        ctx.fillRect(21, 21, 6, 6);

        // Frame 1: full bright X cross-cut
        const f1 = fw;
        drawDiag(f1, 6, 6, 42, 42, 7, '#a8121a');
        drawDiag(f1, 42, 6, 6, 42, 7, '#a8121a');
        drawDiag(f1, 8, 8, 40, 40, 3, '#ffffff');
        drawDiag(f1, 40, 8, 8, 40, 3, '#fff4c2');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(f1 + 19, 19, 10, 10);

        // Frame 2: expanding crimson split + sparks
        const f2 = fw * 2;
        drawDiag(f2, 4, 4, 44, 44, 5, '#d91e26');
        drawDiag(f2, 44, 4, 4, 44, 5, '#d91e26');
        drawDiag(f2, 6, 6, 42, 42, 2, '#f6c95e');
        ctx.fillStyle = '#ff5947';
        ctx.fillRect(f2 + 2, 22, 4, 4);
        ctx.fillRect(f2 + 42, 22, 4, 4);
        ctx.fillRect(f2 + 22, 2, 4, 4);
        ctx.fillRect(f2 + 22, 42, 4, 4);

        // Frame 3: fading crimson slash echoes
        const f3 = fw * 3;
        drawDiag(f3, 2, 2, 46, 46, 3, '#7a0b10');
        drawDiag(f3, 46, 2, 2, 46, 3, '#7a0b10');

        for (let i = 0; i < 4; i++) {
          canvasTex.add(i, 0, i * fw, 0, fw, fh);
        }
        canvasTex.refresh();
      }
    }

    // Register Slice & Dice Phaser animations
    if (!this.anims.exists('slice-arc-down')) {
      this.anims.create({
        key: 'slice-arc-down',
        frames: [
          { key: 'slice-dice-sheet', frame: 0 },
          { key: 'slice-dice-sheet', frame: 2 },
        ],
        frameRate: 26,
        repeat: 0,
      });
      this.anims.create({
        key: 'slice-arc-up',
        frames: [
          { key: 'slice-dice-sheet', frame: 1 },
          { key: 'slice-dice-sheet', frame: 2 },
        ],
        frameRate: 26,
        repeat: 0,
      });
      this.anims.create({
        key: 'slice-arc-cross',
        frames: [
          { key: 'slice-dice-sheet', frame: 3 },
          { key: 'slice-dice-sheet', frame: 4 },
        ],
        frameRate: 28,
        repeat: 0,
      });
      this.anims.create({
        key: 'slice-arc-finisher',
        frames: [
          { key: 'slice-dice-sheet', frame: 4 },
          { key: 'slice-dice-sheet', frame: 5 },
        ],
        frameRate: 22,
        repeat: 0,
      });
      this.anims.create({
        key: 'slice-hitmark-anim',
        frames: this.anims.generateFrameNumbers('slice-hitmark-sheet', { start: 0, end: 3 }),
        frameRate: 26,
        repeat: 0,
      });
    }

    // 4. 12-frame 64x64 Hero Weapon-Class VFX Spritesheet (Mosi, Jalia, Tembo, Zola)
    if (!this.textures.exists('hero-vfx-sheet')) {
      const fw = 64;
      const fh = 64;
      const frames = 12;
      const canvasTex = this.textures.createCanvas('hero-vfx-sheet', fw * frames, fh);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;

        const px = (fx: number, x: number, y: number, w: number, h: number, color: string) => {
          ctx.fillStyle = color;
          ctx.fillRect(fx + Math.round(x), Math.round(y), Math.round(w), Math.round(h));
        };

        const arc = (
          fx: number,
          x0: number,
          y0: number,
          cx: number,
          cy: number,
          x1: number,
          y1: number,
          maxT: number,
          c1: string,
          c2: string,
          c3: string,
        ) => {
          for (let i = 0; i <= 32; i++) {
            const t = i / 32;
            const inv = 1 - t;
            const x = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
            const y = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
            const taper = Math.sin(t * Math.PI);
            const r1 = Math.max(1, Math.round(maxT * taper));
            const r2 = Math.max(1, Math.round(maxT * 0.6 * taper));
            const r3 = Math.max(1, Math.round(maxT * 0.3 * taper));
            px(fx, x - r1, y - r1, r1 * 2, r1 * 2, c1);
            if (taper > 0.25) px(fx, x - r2, y - r2, r2 * 2, r2 * 2, c2);
            if (taper > 0.5) px(fx, x - r3, y - r3, r3 * 2, r3 * 2, c3);
          }
        };

        // MOSI (0-2): Fiery Sapper Pickaxe & Demo Blast
        arc(0, 10, 6, 56, 20, 44, 58, 7, '#a82820', '#ff8a3d', '#fff4c2');
        px(0, 48, 16, 4, 4, '#fff4c2');
        px(0, 52, 34, 3, 3, '#ff6e2e');

        arc(fw * 1, 10, 58, 56, 42, 46, 6, 7, '#a82820', '#ffb347', '#ffffff');
        px(fw * 1, 46, 42, 4, 4, '#fff4c2');

        // Frame 2: Mosi Blast Slam shockwave burst
        const f2 = fw * 2;
        px(f2, 8, 12, 48, 40, '#c9322c');
        px(f2, 14, 16, 36, 32, '#ff8a3d');
        px(f2, 20, 22, 24, 20, '#fff4c2');
        px(f2, 26, 26, 12, 12, '#ffffff');
        px(f2, 4, 30, 8, 4, '#ffb347');
        px(f2, 52, 30, 8, 4, '#ffb347');
        px(f2, 30, 4, 4, 8, '#ff6e2e');
        px(f2, 30, 52, 4, 8, '#ff6e2e');

        // JALIA (3-5): Gale War-Spear Thrust, Sweep & Tempest Cyclone
        const f3 = fw * 3;
        px(f3, 2, 28, 56, 8, '#d9c6a3');
        px(f3, 6, 29, 52, 6, '#f6d58e');
        px(f3, 12, 31, 48, 2, '#ffffff');
        px(f3, 46, 22, 12, 3, '#fff3d1');
        px(f3, 46, 39, 12, 3, '#fff3d1');

        arc(fw * 4, 8, 56, 60, 32, 14, 6, 7, '#b39a70', '#f6d58e', '#ffffff');
        px(fw * 4, 44, 18, 8, 2, '#ffffff');
        px(fw * 4, 48, 32, 8, 2, '#fff3d1');

        const f5 = fw * 5;
        arc(f5, 10, 10, 60, 6, 54, 54, 6, '#b39a70', '#f6d58e', '#ffffff');
        arc(f5, 54, 54, 4, 58, 10, 10, 6, '#d9c6a3', '#fff3d1', '#ffffff');
        px(f5, 26, 26, 12, 12, '#ffffff');
        px(f5, 6, 28, 10, 3, '#f6d58e');
        px(f5, 48, 32, 10, 3, '#f6d58e');

        // TEMBO (6-8): Siege Warhammer Smash, Slam & Earthshaker Quake
        arc(fw * 6, 6, 8, 60, 26, 40, 58, 9, '#4c6b36', '#a7c97e', '#fff4c2');
        px(fw * 6, 46, 40, 6, 6, '#d9e89c');

        const f7 = fw * 7;
        px(f7, 22, 4, 20, 54, '#5e733b');
        px(f7, 26, 6, 12, 50, '#c8de8c');
        px(f7, 29, 8, 6, 46, '#ffffff');
        px(f7, 8, 48, 48, 10, '#e8a846');
        px(f7, 14, 50, 36, 6, '#fff4c2');

        const f8 = fw * 8;
        px(f8, 2, 38, 60, 18, '#5e733b');
        px(f8, 6, 42, 52, 12, '#a7c97e');
        px(f8, 12, 45, 40, 6, '#fff4c2');
        arc(f8, 4, 46, 32, 6, 60, 46, 7, '#7d8e52', '#f2be54', '#ffffff');

        // ZOLA (9-11): Spiked Tonfa Jab, Spin & Iron Cyclone
        const f9 = fw * 9;
        px(f9, 10, 24, 44, 16, '#8c6734');
        px(f9, 16, 27, 40, 10, '#d4a85a');
        px(f9, 24, 30, 34, 4, '#ffffff');
        px(f9, 48, 18, 6, 6, '#e4edf2');
        px(f9, 48, 40, 6, 6, '#e4edf2');

        arc(fw * 10, 12, 14, 58, 32, 12, 50, 6, '#8c6734', '#d4a85a', '#e4edf2');
        arc(fw * 10, 20, 18, 52, 32, 20, 46, 4, '#c7d3db', '#ffffff', '#ffffff');

        const f11 = fw * 11;
        arc(f11, 8, 14, 56, 4, 56, 50, 7, '#8c6734', '#d4a85a', '#ffffff');
        arc(f11, 56, 50, 8, 60, 8, 14, 7, '#6e7b85', '#e4edf2', '#ffffff');
        px(f11, 24, 24, 16, 16, '#fff4c2');
        px(f11, 28, 28, 8, 8, '#ffffff');

        for (let i = 0; i < frames; i++) {
          canvasTex.add(i, 0, i * fw, 0, fw, fh);
        }
        canvasTex.refresh();
      }
    }

    if (!this.anims.exists('mosi-arc-swing')) {
      const register = (key: string, frames: number[], frameRate = 24) => {
        this.anims.create({
          key,
          frames: frames.map((frame) => ({ key: 'hero-vfx-sheet', frame })),
          frameRate,
          repeat: 0,
        });
      };
      register('mosi-arc-swing', [0, 1], 24);
      register('mosi-arc-hook', [1, 0], 24);
      register('mosi-arc-blast', [0, 2], 20);
      register('jalia-arc-thrust', [3, 4], 28);
      register('jalia-arc-sweep', [4, 5], 26);
      register('jalia-arc-cyclone', [4, 5], 24);
      register('tembo-arc-smash', [6, 7], 18);
      register('tembo-arc-slam', [7, 8], 18);
      register('tembo-arc-quake', [7, 8], 16);
      register('zola-arc-punch', [9, 10], 28);
      register('zola-arc-spin', [10, 11], 28);
      register('zola-arc-cyclone', [10, 11], 26);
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
