import Phaser from 'phaser';
import { getCharacterProfile, type CharacterId, type CharacterProfile } from '../characters/roster.ts';
import {
  applyEnemyDamage,
  computeAimAngle,
  computeArcVelocity,
  computeKeyboardAimAngle,
  computePelletAngles,
  computeShotVelocity,
  ENEMY_ARCHETYPES,
  WEAPONS,
  type EnemyKind,
  type EnemyState,
  type WeaponId,
} from '../rules/combat.ts';
import {
  createControllerState,
  stepPlatformerController,
  type ControllerState,
} from '../rules/platformerController.ts';
import {
  createCampfireSpec,
  createRiverSpec,
  createWaterfallSpec,
  renderIndexedToRgba,
  type PaletteSpriteSpec,
} from '../systems/paletteCycler.ts';
import { BackgroundWarSystem } from '../systems/backgroundWar.ts';
import { spawnRandomizedSavannahFlora } from '../systems/savannahFlora.ts';
import { SfxManager } from '../systems/sfxManager.ts';

const WORLD_WIDTH = 2880;
const WORLD_HEIGHT = 540;
const FLOOR_Y = 476;

interface LadderZone {
  id: number;
  x: number;
  topY: number;
  bottomY: number;
  width: number;
  highlight: Phaser.GameObjects.Rectangle;
}

interface EnemyActor {
  state: EnemyState;
  sprite: Phaser.Physics.Arcade.Sprite;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  nameText: Phaser.GameObjects.Text;
  alertText: Phaser.GameObjects.Text;
  baseY: number;
  targetY: number;
  bobPhase: number;
  attackCounter: number;
  chargeTimer: number;
  dustTimer: number;
}

interface GasCloud {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  tickTimer: number;
  graphic: Phaser.GameObjects.Arc;
}

interface CycledTextureBinding {
  key: string;
  spec: PaletteSpriteSpec;
  imgData: ImageData;
}

export default class TestbedScene extends Phaser.Scene {
  private profile!: CharacterProfile;
  private ctrl!: ControllerState;
  public player!: Phaser.Physics.Arcade.Sprite;
  private gunSprite!: Phaser.GameObjects.Image;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private ladders: LadderZone[] = [];
  private enemies: EnemyActor[] = [];
  private bgWar!: BackgroundWarSystem;
  private gasClouds: GasCloud[] = [];
  private barrels: Phaser.Physics.Arcade.Image[] = [];
  private tokens: Phaser.Physics.Arcade.Image[] = [];
  private gorePieces: Phaser.GameObjects.Image[] = [];
  private bgMesas!: Phaser.GameObjects.TileSprite;
  private bgMidground!: Phaser.GameObjects.TileSprite;
  private birds: Phaser.GameObjects.Image[] = [];
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private laserGraphics!: Phaser.GameObjects.Graphics;
  private aimGraphics!: Phaser.GameObjects.Graphics;
  private crosshair!: Phaser.GameObjects.Image;
  private goreDecals!: Phaser.GameObjects.Graphics;
  private sfx!: SfxManager;
  private cycledTextures: CycledTextureBinding[] = [];

  // Aiming & hit-stop state
  private aimAngle = 0;
  private useMouseAim = false;
  private hitStopTimer = 0;

  // River bounds (beneath the 5-ladder Waterfall Gorge!)
  private riverMinX = 640;
  private riverMaxX = 1504;
  private riverSurfaceY = FLOOR_Y + 6;

  // Combat & weapon state
  private gunEnabled = false;
  private weaponId: WeaponId = 'smg';
  private fireCooldown = 0;
  private meleeCooldown = 0;
  private gunRecoilX = 0;
  private killCount = 0;
  private totalEnemies = 0;
  private tokenCount = 0;
  private totalTokens = 0;

  // Turret & palette cycle state
  private turretX = 2784;
  private turretY = 424;
  private turretTimer = 0;
  private afterimageTimer = 0;
  private dodgeCount = 0;
  private bestChain = 0;
  private hitFlashTimer = 0;
  private paletteStep = 0;
  private paletteTimer = 0;
  private paletteEnabled = true;

  // Keys
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyQ!: Phaser.Input.Keyboard.Key;
  private keyG!: Phaser.Input.Keyboard.Key;
  private keyP!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyH!: Phaser.Input.Keyboard.Key;
  private keyM!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private key1!: Phaser.Input.Keyboard.Key;
  private key2!: Phaser.Input.Keyboard.Key;
  private key3!: Phaser.Input.Keyboard.Key;
  private key4!: Phaser.Input.Keyboard.Key;
  private key5!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('testbed');
  }

  init(): void {
    this.profile = getCharacterProfile('kazi');
    this.ctrl = createControllerState();
    this.ladders = [];
    this.enemies = [];
    this.gasClouds = [];
    this.barrels = [];
    this.tokens = [];
    this.gorePieces = [];
    this.birds = [];
    this.cycledTextures = [];
    this.gunEnabled = Boolean(this.registry.get('optGuns') ?? false);
    this.weaponId = 'smg';
    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.gunRecoilX = 0;
    this.killCount = 0;
    this.totalEnemies = 0;
    this.tokenCount = 0;
    this.totalTokens = 0;
    this.turretTimer = 1.2;
    this.afterimageTimer = 0;
    this.dodgeCount = 0;
    this.bestChain = 0;
    this.hitFlashTimer = 0;
    this.paletteStep = 0;
    this.paletteTimer = 0;
    this.paletteEnabled = Boolean(this.registry.get('optPalette') ?? true);
    this.aimAngle = 0;
    this.useMouseAim = false;
    this.hitStopTimer = 0;

    this.registry.set('character', this.profile);
    this.registry.set('anim', 'idle');
    this.registry.set('dashReady', 1);
    this.registry.set('dodges', 0);
    this.registry.set('chain', 0);
    this.registry.set('bestChain', 0);
    this.registry.set('gunEnabled', this.gunEnabled);
    this.registry.set('paused', false);
    this.registry.set('weapon', WEAPONS.smg.name);
    this.registry.set('kills', 0);
    this.registry.set('totalEnemies', 0);
    this.registry.set('tokens', 0);
    this.registry.set('totalTokens', 0);
    this.registry.set('paletteStep', 0);
    this.registry.set('paletteEnabled', true);
    this.registry.set('debugHitbox', false);
  }

  create(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.sfx = new SfxManager(this);
    this.sfx.startRiverAmbience();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.sfx.destroy());
    this.initPaletteBindings();
    this.drawSavannahBackdrop();

    this.platforms = this.physics.add.staticGroup();
    this.buildTrainingCourse();

    // Spawn Kazi + held tactical gun
    this.player = this.physics.add
      .sprite(110, FLOOR_Y - 56, this.profile.spriteKey, 0)
      .setDepth(10);
    this.player.setCollideWorldBounds(true);
    this.player.setOrigin(0.5, 1);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(this.profile.hitbox.width, this.profile.hitbox.height);
    body.setOffset(this.profile.hitbox.offsetX, this.profile.hitbox.offsetY);

    this.gunSprite = this.add
      .image(this.player.x + 12, this.player.y - 34, 'gun-smg')
      .setOrigin(0.25, 0.5)
      .setDepth(11)
      .setVisible(this.gunEnabled);

    this.aimGraphics = this.add.graphics().setDepth(12);
    this.goreDecals = this.add.graphics().setDepth(8);
    this.crosshair = this.add
      .image(this.player.x + 90, this.player.y - 34, 'crosshair')
      .setDepth(30)
      .setVisible(false);

    // Moving the mouse activates 360-degree mouse aiming (visible when guns are toggled on)
    this.input.on('pointermove', () => {
      this.useMouseAim = true;
      this.crosshair.setVisible(this.gunEnabled);
    });

    this.physics.add.collider(this.player, this.platforms);

    // Pooled player bullets & enemy bullets (per phaser-arcade-physics!)
    this.playerBullets = this.physics.add.group({ defaultKey: 'player-bullet', maxSize: 40 });
    this.enemyBullets = this.physics.add.group({ defaultKey: 'tracer', maxSize: 24 });

    this.physics.add.collider(this.playerBullets, this.platforms, (bullet) => {
      const b = bullet as Phaser.Physics.Arcade.Image;
      this.spawnSparks(b.x, b.y, 0xf6d58e, 4);
      b.disableBody(true, true);
    });
    this.physics.add.collider(this.enemyBullets, this.platforms, (bullet) => {
      const b = bullet as Phaser.Physics.Arcade.Image;
      this.spawnSparks(b.x, b.y, 0xe85d35, 3);
      b.disableBody(true, true);
    });

    // Enemy projectiles hitting active hero (Kazi Velocity Dash dodges, Zola Armored Roll DEFLECTS!)
    this.physics.add.overlap(this.player, this.enemyBullets, (_p, bulletObj) => {
      const b = bulletObj as Phaser.Physics.Arcade.Image;
      if (!b.active) return;
      if (this.profile.id === 'zola' && this.ctrl.dashTimer > 0) {
        // Zola Armored Roll deflects bullets with metallic sparks!
        b.disableBody(true, true);
        this.dodgeCount += 1;
        this.registry.set('dodges', this.dodgeCount);
        this.sfx.play('shield_clang', 0.8);
        this.spawnSparks(b.x, b.y, 0xc7d3db, 8);
        this.spawnCallout(this.player.x, this.player.y - 78, 'DEFLECT!', '#c7d3db');
      } else if (this.ctrl.dodgeInvulnTimer > 0) {
        b.disableBody(true, true);
        this.dodgeCount += 1;
        this.registry.set('dodges', this.dodgeCount);
        this.spawnCallout(this.player.x, this.player.y - 78, 'DODGE!', '#f6d58e');
      } else {
        b.disableBody(true, true);
        this.hitFlashTimer = 0.18;
        this.sfx.play('blood_hit', 0.65);
        this.cameras.main.shake(90, 0.005);
        this.spawnCallout(this.player.x, this.player.y - 78, 'HIT', '#e85d35');
      }
    });

    // Background civil war + one Hyena Grunt patrolling Level 1
    this.laserGraphics = this.add.graphics().setDepth(13);
    this.bgWar = new BackgroundWarSystem(this, this.sfx);
    this.spawnEnemies();

    // Camera follow
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.cameras.main.setDeadzone(110, 60);

    // Input setup
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyShift = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
    this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.keyK = kb.addKey(Phaser.Input.Keyboard.KeyCodes.K);
    this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
    this.keyF = kb.addKey(Phaser.Input.Keyboard.KeyCodes.F);
    this.keyQ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);
    this.keyP = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    this.keyR = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyH = kb.addKey(Phaser.Input.Keyboard.KeyCodes.H);
    this.keyM = kb.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.key1 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
    this.key2 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
    this.key3 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE);
    this.key4 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR);
    this.key5 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE);

    if (!this.scene.isActive('hud')) {
      this.scene.launch('hud');
    }
    this.scene.bringToTop('hud');

    this.player.play('kazi-idle');
  }

  private initPaletteBindings(): void {
    const specs: Array<[string, PaletteSpriteSpec]> = [
      ['env-river', createRiverSpec()],
      ['env-waterfall', createWaterfallSpec()],
      ['env-campfire', createCampfireSpec()],
    ];
    for (const [key, spec] of specs) {
      const tex = this.textures.get(key) as Phaser.Textures.CanvasTexture;
      const ctx = tex.getContext();
      const imgData = ctx.createImageData(spec.width, spec.height);
      renderIndexedToRgba(spec, 0, imgData.data);
      ctx.putImageData(imgData, 0, 0);
      tex.refresh();
      this.cycledTextures.push({ key, spec, imgData });
    }
  }

  private stepPaletteCycling(dt: number): void {
    if (!this.paletteEnabled) return;
    this.paletteTimer += dt;
    if (this.paletteTimer < 0.11) return; // Classic ~9 Hz retro palette cycle
    this.paletteTimer -= 0.11;
    this.paletteStep = (this.paletteStep + 1) % 4;
    this.registry.set('paletteStep', this.paletteStep);

    for (const binding of this.cycledTextures) {
      const tex = this.textures.get(binding.key) as Phaser.Textures.CanvasTexture;
      const ctx = tex.getContext();
      renderIndexedToRgba(binding.spec, this.paletteStep, binding.imgData.data);
      ctx.putImageData(binding.imgData, 0, 0);
      tex.refresh();
    }
  }

  private drawSavannahBackdrop(): void {
    // Layer 0: Hand-crafted dithered golden-hour sunset sky & banded sun
    this.add.image(0, 0, 'bg-sky').setOrigin(0, 0).setScrollFactor(0).setDepth(0);

    // Drifting distant savannah bird silhouettes
    for (let i = 0; i < 6; i++) {
      const bird = this.add
        .image(120 + i * 160, 82 + (i % 3) * 32, 'prop-bird')
        .setScrollFactor(0.06)
        .setDepth(0);
      this.birds.push(bird);
    }

    // Layer 1: Distant table-mountain mesas (smooth tiling parallax)
    this.bgMesas = this.add
      .tileSprite(0, 158, 960, 260, 'bg-mesas')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1);

    // Layer 2: Midground occupied savannah plains (guard towers, camo tents, wire fence)
    this.bgMidground = this.add
      .tileSprite(0, 250, 960, 260, 'bg-midground')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(2);

    // Randomized multi-layer authentic savannah trees (Umbrella Acacias, Tall Acacias, Baobabs, Scrub)
    spawnRandomizedSavannahFlora(this, WORLD_WIDTH);
  }

  private addCliffBlock(xStart: number, topY: number, cols: number, rows: number): void {
    for (let r = 0; r < rows; r++) {
      const key = r === 0 ? 'tile-cliff-top' : 'tile-cliff-body';
      for (let c = 0; c < cols; c++) {
        this.platforms
          .create(xStart + c * 32 + 16, topY + r * 32 + 16, key)
          .setDepth(4)
          .refreshBody();
      }
    }
  }

  private addTimberWalkway(xStart: number, y: number, cols: number, withStilts = true): void {
    if (withStilts) {
      const stilts = this.add.graphics().setDepth(3);
      stilts.fillStyle(0x3b2112, 1);
      stilts.fillRect(xStart + 8, y + 12, 6, FLOOR_Y - y);
      stilts.fillRect(xStart + cols * 32 - 14, y + 12, 6, FLOOR_Y - y);
    }
    for (let c = 0; c < cols; c++) {
      this.platforms
        .create(xStart + c * 32 + 16, y + 8, 'tile-timber')
        .setDepth(5)
        .refreshBody();
    }
  }

  private addTileRow(xStart: number, y: number, count: number, key: string): void {
    for (let i = 0; i < count; i++) {
      this.platforms
        .create(xStart + i * 32 + 16, y + 16, key)
        .setDepth(4)
        .refreshBody();
    }
  }

  private addTileCol(x: number, yStart: number, count: number, key: string): void {
    for (let i = 0; i < count; i++) {
      this.platforms
        .create(x + 16, yStart + i * 32 + 16, key)
        .setDepth(4)
        .refreshBody();
    }
  }

  private addLadder(id: number, x: number, topY: number, tileCount: number): void {
    const height = tileCount * 32;
    const centerX = x + 16;

    const highlight = this.add
      .rectangle(centerX, topY + height / 2, 36, height + 4, 0xf6d58e, 0)
      .setDepth(5);

    for (let i = 0; i < tileCount; i++) {
      this.add.image(centerX, topY + i * 32 + 16, 'tile-wood-ladder').setDepth(6);
    }

    this.ladders.push({
      id,
      x: centerX,
      topY,
      bottomY: topY + height,
      width: 34,
      highlight,
    });
  }

  private addZoneSign(x: number, y: number, title: string, hint: string): void {
    const bg = this.add
      .rectangle(x, y, 212, 36, 0x1b1410, 0.84)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0xe8a846)
      .setDepth(3);
    this.add
      .text(bg.x + 8, bg.y + 5, title, {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f6d58e',
      })
      .setDepth(3);
    this.add
      .text(bg.x + 8, bg.y + 20, hint, {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '9px',
        color: '#d9d0c1',
      })
      .setDepth(3);
  }

  private buildTrainingCourse(): void {
    // Clean solid ground floor across Level 1
    this.addCliffBlock(0, FLOOR_Y, 90, 2);
  }

  private spawnInteractiveProps(): void {
    // 1. Shootable Explosive Red Fuel Barrels!
    const barrelCoords: Array<[number, number]> = [
      [560, FLOOR_Y - 112],
      [1780, FLOOR_Y - 208],
      [2512, FLOOR_Y - 48],
      [2660, FLOOR_Y - 16],
    ];
    for (const [bx, by] of barrelCoords) {
      const barrel = this.physics.add.image(bx, by, 'prop-barrel').setDepth(8);
      const body = barrel.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      this.barrels.push(barrel);

      this.physics.add.overlap(this.playerBullets, barrel, (_bar, bulletObj) => {
        const b = bulletObj as Phaser.Physics.Arcade.Image;
        if (!b.active || !barrel.active) return;
        b.disableBody(true, true);
        this.detonateFuelBarrel(barrel);
      });
    }

    // 2. Collectible Golden Squad Tokens (rewarding exploration & ladder chains!)
    const tokenCoords: Array<[number, number]> = [
      [256, FLOOR_Y - 42],
      [740, FLOOR_Y - 220],
      [918, FLOOR_Y - 285],
      [1100, FLOOR_Y - 315],
      [1290, FLOOR_Y - 270],
      [1720, FLOOR_Y - 230],
      [2040, FLOOR_Y - 205],
      [2336, FLOOR_Y - 262],
    ];
    this.totalTokens = tokenCoords.length;
    this.registry.set('totalTokens', this.totalTokens);

    for (const [tx, ty] of tokenCoords) {
      const tok = this.physics.add.image(tx, ty, 'prop-token').setDepth(9);
      const body = tok.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      this.tweens.add({
        targets: tok,
        y: ty - 7,
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tokens.push(tok);

      this.physics.add.overlap(this.player, tok, () => {
        if (!tok.active) return;
        tok.disableBody(true, true);
        this.tokenCount += 1;
        this.registry.set('tokens', this.tokenCount);
        this.sfx.play('token_pickup', 0.72, 15);
        this.spawnSparks(tok.x, tok.y, 0xfff3b0, 8);
        this.spawnCallout(tok.x, tok.y - 18, '+TOKEN', '#fff3b0');
      });
    }
  }

  private detonateFuelBarrel(barrel: Phaser.Physics.Arcade.Image): void {
    const bx = barrel.x;
    const by = barrel.y;
    barrel.disableBody(true, true);
    this.triggerExplosion(bx, by, 108);
    this.spawnCallout(bx, by - 44, 'KABOOM!', '#ff6e2e');

    // Damage any enemy caught in the fuel barrel's blast radius!
    for (const actor of this.enemies) {
      if (!actor.state.alive) continue;
      const d = Phaser.Math.Distance.Between(bx, by, actor.sprite.x, actor.sprite.y - 34);
      if (d <= 125) {
        const bDir: -1 | 1 = actor.sprite.x >= bx ? 1 : -1;
        // Explosions bypass Rhino's frontal shield!
        const res = applyEnemyDamage(actor.state, 4, actor.state.facing);
        this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, bDir, 12);
        if (res.defeated) {
          this.killCount += 1;
          this.registry.set('kills', this.killCount);
          this.hitStopTimer = 0.05;
          this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, bDir);
          actor.sprite.disableBody(true, true);
          actor.hpBg.setVisible(false);
          actor.hpFill.setVisible(false);
          actor.nameText.setVisible(false);
          actor.alertText.setVisible(false);
        }
      }
    }
  }

  private spawnEnemies(): void {
    const configs: Array<{
      kind: EnemyKind;
      x: number;
      y: number;
      minX: number;
      maxX: number;
    }> = [
      // Single Hyena Grunt patrolling Level 1
      { kind: 'hyena', x: 460, y: FLOOR_Y, minX: 250, maxX: 680 },
    ];

    this.totalEnemies = configs.length;
    this.registry.set('totalEnemies', this.totalEnemies);

    configs.forEach((cfg, idx) => {
      const arch = ENEMY_ARCHETYPES[cfg.kind];
      const sprite = this.physics.add
        .sprite(cfg.x, cfg.y, arch.spriteKey, 0)
        .setOrigin(0.5, 1)
        .setDepth(9);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(!arch.flying);

      if (!arch.flying) {
        body.setGravityY(1400);
        const bw = arch.frameWidth > 96 ? 48 : 34;
        const bh = arch.frameHeight > 96 ? 78 : 62;
        body.setSize(bw, bh);
        body.setOffset((arch.frameWidth - bw) / 2, arch.frameHeight - bh - 2);
        this.physics.add.collider(sprite, this.platforms);
      } else {
        body.setSize(42, 48);
        body.setOffset(27, 26);
      }

      sprite.play(`enemy-${cfg.kind}-walk`);

      const state: EnemyState = {
        id: idx + 1,
        kind: cfg.kind,
        hp: arch.maxHp,
        maxHp: arch.maxHp,
        facing: -1,
        patrolMinX: cfg.minX,
        patrolMaxX: cfg.maxX,
        fireCooldown: arch.fireCooldown * 0.7 + idx * 0.25,
        telegraphTimer: 0,
        lungeTimer: 0,
        hitFlashTimer: 0,
        alive: true,
      };

      const barW = arch.maxHp >= 6 ? 52 : 38;
      const hpBg = this.add.rectangle(cfg.x, cfg.y - 80, barW + 2, 6, 0x16100c, 0.92).setDepth(12);
      const hpFill = this.add
        .rectangle(cfg.x - barW / 2, cfg.y - 80, barW, 4, 0xe83b3b, 1)
        .setOrigin(0, 0.5)
        .setDepth(13);
      const nameText = this.add
        .text(cfg.x, cfg.y - 92, arch.name, {
          fontFamily: 'ui-monospace, Consolas, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#f5ead6',
          stroke: '#141114',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(13);
      const alertText = this.add
        .text(cfg.x, cfg.y - 106, '!', {
          fontFamily: 'ui-monospace, Consolas, monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#ff4d4d',
          stroke: '#141114',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(14)
        .setVisible(false);

      const actor: EnemyActor = {
        state,
        sprite,
        hpBg,
        hpFill,
        nameText,
        alertText,
        baseY: cfg.y,
        targetY: cfg.y,
        bobPhase: idx * 1.4,
        attackCounter: 0,
        chargeTimer: 0,
        dustTimer: 0,
      };
      this.enemies.push(actor);

      // Contact interaction: Zola Armored Roll bowls through enemies; Croc/Buffalo/Rhino charge hurts player
      this.physics.add.overlap(this.player, sprite, () => {
        if (!actor.state.alive) return;
        if (this.profile.id === 'zola' && this.ctrl.dashTimer > 0 && actor.state.hitFlashTimer <= 0) {
          const bDir = this.ctrl.facing;
          const res = applyEnemyDamage(actor.state, 2, bDir);
          this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, bDir, 10);
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 82, 'ROLL SLAM!', '#f6d58e');
          this.cameras.main.shake(70, 0.005);
          if (res.defeated) {
            this.killCount += 1;
            this.registry.set('kills', this.killCount);
            this.hitStopTimer = 0.045;
            this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, bDir);
            actor.sprite.disableBody(true, true);
            actor.hpBg.setVisible(false);
            actor.hpFill.setVisible(false);
            actor.nameText.setVisible(false);
            actor.alertText.setVisible(false);
          }
          return;
        }
        const dangerousContact = actor.chargeTimer > 0 || actor.state.lungeTimer > 0;
        if (!dangerousContact) return;
        if (this.ctrl.dodgeInvulnTimer > 0) {
          this.dodgeCount += 1;
          this.registry.set('dodges', this.dodgeCount);
          this.spawnCallout(this.player.x, this.player.y - 82, 'DODGED CHARGE!', '#f6d58e');
        } else if (this.hitFlashTimer <= 0) {
          this.hitFlashTimer = 0.35;
          this.cameras.main.shake(110, 0.007);
          this.spawnCallout(this.player.x, this.player.y - 82, 'SMASHED!', '#ff4d4d');
        }
      });

      // Player bullets hit this enemy
      this.physics.add.overlap(this.playerBullets, sprite, (_enemySprite, bulletObj) => {
        const b = bulletObj as Phaser.Physics.Arcade.Image;
        if (!b.active || !actor.state.alive) return;
        const spec = WEAPONS[this.weaponId];
        const bDir: -1 | 1 = (b.body as Phaser.Physics.Arcade.Body).velocity.x >= 0 ? 1 : -1;
        b.disableBody(true, true);

        const res = applyEnemyDamage(actor.state, spec.damage, bDir);
        if (res.blocked) {
          // Rhino Juggernaut frontal riot shield deflected the shot!
          this.sfx.play('shield_clang', 0.8);
          this.spawnSparks(b.x, b.y, 0xc7d3db, 7);
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 96, 'SHIELD! FLANK!', '#c7d3db');
          return;
        }

        // Directional arcade pixel blood spray on every hit!
        this.sfx.play('blood_hit', 0.65);
        this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 38, bDir, 9);
        if (!arch.flying) {
          actor.sprite.setVelocityX(bDir * (arch.frontalShield ? spec.knockbackX * 0.4 : spec.knockbackX));
        }
        // Play hurt animation on every enemy!
        actor.sprite.play(`enemy-${cfg.kind}-hurt`, true);

        if (res.defeated) {
          this.killCount += 1;
          this.registry.set('kills', this.killCount);
          // 45ms arcade hit-stop + chunky pixel gib explosion + persistent blood pool!
          this.hitStopTimer = 0.045;
          this.sfx.play('gore_kill', 0.85);
          this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, bDir);
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 78, `${arch.name} OBLITERATED!`, '#ff4d4d');
          this.cameras.main.shake(130, 0.008);
          actor.sprite.disableBody(true, true);
          actor.hpBg.setVisible(false);
          actor.hpFill.setVisible(false);
          actor.nameText.setVisible(false);
          actor.alertText.setVisible(false);
        }
      });
    });
  }

  private fireWeapon(): void {
    const spec = WEAPONS[this.weaponId];
    this.fireCooldown = spec.fireCooldown;
    this.gunRecoilX = 6;
    this.sfx.play(this.weaponId === 'shotgun' ? 'gun_shotgun' : 'gun_smg', 0.68);

    const aimCos = Math.cos(this.aimAngle);
    const aimSin = Math.sin(this.aimAngle);
    if (this.useMouseAim) {
      this.ctrl.facing = aimCos >= 0 ? 1 : -1;
    }

    const originX = this.player.x + this.ctrl.facing * 8;
    const originY = this.player.y - 34;
    const muzzleX = originX + aimCos * 22;
    const muzzleY = originY + aimSin * 22;

    const angles = computePelletAngles(spec.pellets, spec.spreadDeg);
    for (const deg of angles) {
      const b = this.playerBullets.get(muzzleX, muzzleY) as Phaser.Physics.Arcade.Image | null;
      if (!b) break;
      b.enableBody(true, muzzleX, muzzleY, true, true);
      b.setDepth(12);
      const body = b.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      const vel = computeShotVelocity(this.aimAngle, deg, spec.bulletSpeed);
      b.setVelocity(vel.vx, vel.vy);
      b.setRotation(Math.atan2(vel.vy, vel.vx));
    }

    // Muzzle flash oriented along exact aim angle
    const flash = this.add
      .image(muzzleX + aimCos * 4, muzzleY + aimSin * 4, 'muzzle-flash')
      .setDepth(13)
      .setRotation(this.aimAngle);
    this.time.delayedCall(45, () => flash.destroy());

    // Ejecting brass shell casing
    const dir = this.ctrl.facing;
    const shell = this.add.image(originX, originY - 2, 'shell-casing').setDepth(12);
    this.tweens.add({
      targets: shell,
      x: shell.x - dir * Phaser.Math.Between(18, 34),
      y: shell.y - Phaser.Math.Between(10, 20),
      angle: Phaser.Math.Between(-240, 240),
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: shell,
          y: shell.y + 34,
          alpha: 0,
          duration: 240,
          ease: 'Quad.easeIn',
          onComplete: () => shell.destroy(),
        });
      },
    });
  }

  private spawnBloodSpray(x: number, y: number, exitDir: -1 | 1, count: number): void {
    for (let i = 0; i < count; i++) {
      const drop = this.add.image(x, y, 'gore-drop').setDepth(15);
      const tx = x + exitDir * Phaser.Math.Between(16, 62) + Phaser.Math.Between(-14, 14);
      const ty = y + Phaser.Math.Between(-24, 34);
      this.tweens.add({
        targets: drop,
        x: tx,
        y: ty,
        alpha: 0.15,
        duration: Phaser.Math.Between(180, 340),
        ease: 'Quad.easeOut',
        onComplete: () => {
          drop.destroy();
        },
      });
    }
    // Paint small persistent crimson spatter dots near impact
    this.goreDecals.fillStyle(0x8f0d14, 0.85);
    for (let i = 0; i < 4; i++) {
      this.goreDecals.fillRect(
        x + exitDir * Phaser.Math.Between(4, 28),
        y + Phaser.Math.Between(12, 34),
        Phaser.Math.Between(3, 6),
        Phaser.Math.Between(2, 4),
      );
    }
  }

  private spawnGoreExplosion(x: number, y: number, groundY: number, exitDir: -1 | 1): void {
    // 1. Massive arterial crimson blood fountain (42 droplets arcing & splattering everywhere!)
    for (let i = 0; i < 42; i++) {
      const drop = this.add
        .image(x + Phaser.Math.Between(-12, 12), y + Phaser.Math.Between(-16, 12), 'gore-drop')
        .setScale(Phaser.Math.FloatBetween(1.0, 2.2))
        .setDepth(16);
      const vx = exitDir * Phaser.Math.Between(18, 175) + Phaser.Math.Between(-110, 110);
      const peakY = y - Phaser.Math.Between(28, 125);
      const landY = Math.min(groundY - 1, y + Phaser.Math.Between(24, 62));

      this.tweens.add({
        targets: drop,
        x: x + vx * 0.5,
        y: peakY,
        duration: Phaser.Math.Between(140, 240),
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: drop,
            x: x + vx,
            y: landY,
            alpha: 0.75,
            duration: Phaser.Math.Between(180, 300),
            ease: 'Quad.easeIn',
            onComplete: () => {
              this.goreDecals.fillStyle(i % 2 === 0 ? 0x9e1218 : 0xd91e26, 0.92);
              this.goreDecals.fillRect(drop.x - 3, landY - 3, Phaser.Math.Between(5, 11), 4);
              drop.destroy();
            },
          });
        },
      });
    }

    // 2. Persistent Skeletons, Skull, Severed Body Parts, Bones & Coiled Guts strewn across the ground!
    const persistentParts: Array<{ key: string; scale: number; count: number }> = [
      { key: 'gore-skull', scale: 1.35, count: 1 },
      { key: 'gore-ribcage', scale: 1.45, count: 1 },
      { key: 'gore-bone', scale: 1.25, count: 4 },
      { key: 'gore-guts', scale: 1.3, count: 4 },
      { key: 'gore-meat', scale: 1.3, count: 4 },
      { key: 'gore-gib', scale: 1.2, count: 10 },
    ];

    for (const part of persistentParts) {
      for (let i = 0; i < part.count; i++) {
        const piece = this.add
          .image(x + Phaser.Math.Between(-10, 10), y + Phaser.Math.Between(-16, 8), part.key)
          .setScale(part.scale * Phaser.Math.FloatBetween(0.88, 1.18))
          .setDepth(15);
        this.gorePieces.push(piece);

        const dx = exitDir * Phaser.Math.Between(24, 150) + Phaser.Math.Between(-95, 95);
        const peakY = y - Phaser.Math.Between(36, 128);
        const landY = groundY - Phaser.Math.Between(3, 8);

        this.tweens.add({
          targets: piece,
          x: x + dx * 0.55,
          y: peakY,
          angle: Phaser.Math.Between(-360, 360),
          duration: Phaser.Math.Between(180, 290),
          ease: 'Quad.easeOut',
          onComplete: () => {
            this.tweens.add({
              targets: piece,
              x: x + dx,
              y: landY,
              angle: piece.angle + Phaser.Math.Between(-240, 240),
              duration: Phaser.Math.Between(200, 340),
              ease: 'Bounce.easeOut',
              onComplete: () => {
                // Paint a fresh blood stain underneath every landed skeleton/body/guts piece
                this.goreDecals.fillStyle(0x7a0b10, 0.9);
                this.goreDecals.fillRect(piece.x - 10, groundY - 4, 20, 4);
              },
            });
          },
        });
      }
    }

    // 3. Wide persistent crimson blood pool where the Hyena was chopped up
    this.goreDecals.fillStyle(0x5e070b, 0.95);
    this.goreDecals.fillRect(x - 46, groundY - 5, 92, 6);
    this.goreDecals.fillStyle(0xa8121a, 0.95);
    this.goreDecals.fillRect(x - 34, groundY - 6, 68, 4);
    this.goreDecals.fillStyle(0xd92626, 0.92);
    this.goreDecals.fillRect(x - 18, groundY - 7, 36, 3);
  }

  private performKnifeChop(): void {
    this.meleeCooldown = 0.24;
    const dir = this.ctrl.facing;
    this.sfx.play('dash', 0.65, 60);

    // Quick knife lunge animation + crisp crescent slash arc right in front of Kazi
    this.player.play(`${this.profile.id}-dash`, true);
    const slashX = this.player.x + dir * 32;
    const slashY = this.player.y - 34;
    const slash = this.add
      .image(slashX, slashY, 'knife-slash')
      .setDepth(16)
      .setFlipX(dir === -1)
      .setScale(0.85);
    this.tweens.add({
      targets: slash,
      x: slashX + dir * 18,
      scaleX: 1.35,
      scaleY: 1.15,
      alpha: 0,
      duration: 135,
      ease: 'Quad.easeOut',
      onComplete: () => slash.destroy(),
    });

    // Check melee chop hit against enemies in front of Kazi
    for (const actor of this.enemies) {
      if (!actor.state.alive) continue;
      const dx = actor.sprite.x - this.player.x;
      const dy = Math.abs(actor.sprite.y - this.player.y);
      const inFront = Math.sign(dx) === dir || Math.abs(dx) < 26;
      if (inFront && Math.abs(dx) <= 92 && dy <= 76) {
        const arch = ENEMY_ARCHETYPES[actor.state.kind];
        const res = applyEnemyDamage(actor.state, 1, dir);
        this.sfx.play('blood_hit', 0.8);
        this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, dir, 16);
        actor.sprite.setVelocityX(dir * 180);
        actor.sprite.play(`enemy-${actor.state.kind}-hurt`, true);
        this.cameras.main.shake(65, 0.005);

        if (res.defeated) {
          this.killCount += 1;
          this.registry.set('kills', this.killCount);
          this.hitStopTimer = 0.07;
          this.sfx.play('gore_kill', 0.95);
          this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, dir);
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 84, `${arch.name} CHOPPED UP!`, '#ff3b3b');
          this.cameras.main.shake(160, 0.01);
          actor.sprite.disableBody(true, true);
          actor.hpBg.setVisible(false);
          actor.hpFill.setVisible(false);
          actor.nameText.setVisible(false);
          actor.alertText.setVisible(false);
        } else {
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 80, 'SLASH!', '#ff6b6b');
        }
      }
    }

    // Also let Kazi chop fallen skeleton/guts/body pieces to kick them around with extra blood!
    for (const piece of this.gorePieces) {
      if (!piece.active) continue;
      const dx = piece.x - this.player.x;
      if (Math.abs(dx) <= 84 && Math.abs(piece.y - (this.player.y - 12)) <= 64) {
        this.sfx.play('blood_hit', 0.45, 80);
        this.spawnBloodSpray(piece.x, piece.y - 6, dir, 5);
        this.tweens.add({
          targets: piece,
          x: piece.x + dir * Phaser.Math.Between(35, 90),
          y: piece.y - Phaser.Math.Between(24, 58),
          angle: piece.angle + dir * Phaser.Math.Between(140, 320),
          duration: 180,
          ease: 'Quad.easeOut',
          onComplete: () => {
            this.tweens.add({
              targets: piece,
              y: FLOOR_Y - Phaser.Math.Between(3, 7),
              duration: 180,
              ease: 'Bounce.easeOut',
            });
          },
        });
      }
    }
  }

  private stepEnemies(dt: number): void {
    this.laserGraphics.clear();

    for (const actor of this.enemies) {
      const st = actor.state;
      if (!st.alive) continue;

      const arch = ENEMY_ARCHETYPES[st.kind];
      const sp = actor.sprite;
      const body = sp.body as Phaser.Physics.Arcade.Body;

      // Hit flash (Phaser 4 fill tint mode)
      if (st.hitFlashTimer > 0) {
        st.hitFlashTimer = Math.max(0, st.hitFlashTimer - dt);
        sp.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      } else {
        sp.clearTint();
      }

      if (st.lungeTimer > 0) {
        st.lungeTimer = Math.max(0, st.lungeTimer - dt);
      }
      if (actor.chargeTimer > 0) {
        actor.chargeTimer = Math.max(0, actor.chargeTimer - dt);
      }

      // Patrol bounds
      if (sp.x <= st.patrolMinX) st.facing = 1;
      if (sp.x >= st.patrolMaxX) st.facing = -1;

      const dxToPlayer = this.player.x - sp.x;
      const dyToPlayer = this.player.y - 36 - (sp.y - 40);
      const dist = Math.hypot(dxToPlayer, dyToPlayer);
      const seesPlayer = dist < arch.sightRange && Math.abs(dyToPlayer) < 240;

      // Rhino turns slowly when player dashes behind him so flanking pays off!
      if (seesPlayer && actor.chargeTimer <= 0 && !(arch.frontalShield && st.fireCooldown > 0.6)) {
        st.facing = dxToPlayer >= 0 ? 1 : -1;
      }

      sp.setFlipX(st.facing === -1);
      actor.bobPhase += dt * (arch.flying ? 5.2 : 7.5);

      // Croc Infiltrator stealth camouflage while stalking (uncloaks on lunge/attack/hit)
      if (st.kind === 'croc') {
        const cloaked = st.telegraphTimer <= 0 && st.lungeTimer <= 0 && st.hitFlashTimer <= 0;
        sp.setAlpha(cloaked ? 0.52 : 1.0);
      }

      // Movement & lively kinetic stride/swoop tilt
      if (arch.flying) {
        // Vulture smoothly glides toward its chosen aerial altitude vantage
        actor.baseY += (actor.targetY - actor.baseY) * Math.min(1, dt * 2.2);
        const vx = st.telegraphTimer > 0 ? 0 : st.facing * arch.patrolSpeed;
        body.setVelocityX(vx);
        sp.y = actor.baseY + Math.sin(actor.bobPhase) * 16;
        sp.setAngle(st.telegraphTimer > 0 ? 0 : st.facing * (vx !== 0 ? 5 : 0) + Math.cos(actor.bobPhase) * 4);
      } else if (actor.chargeTimer > 0) {
        // Buffalo Horn Charge or Rhino Shield-Bash Rampage!
        const chargeSpeed = st.kind === 'buffalo' ? 305 : 275;
        body.setVelocityX(st.facing * chargeSpeed);
        sp.setAngle(st.facing * 8);
        actor.dustTimer -= dt;
        if (actor.dustTimer <= 0) {
          actor.dustTimer = 0.065;
          this.spawnDust(sp.x - st.facing * 16, sp.y - 4, 3);
        }
        // Stop charge cleanly at patrol boundaries
        if ((st.facing === -1 && sp.x <= st.patrolMinX + 4) || (st.facing === 1 && sp.x >= st.patrolMaxX - 4)) {
          actor.chargeTimer = 0;
          sp.setAngle(0);
        }
      } else if (st.lungeTimer > 0) {
        // Croc Infiltrator stealth machete lunge!
        body.setVelocityX(st.facing * 290);
        sp.setAngle(st.facing * 12);
      } else if (st.hitFlashTimer <= 0) {
        // Hyena tactical backstep if Kazi crowds too closely
        if (st.kind === 'hyena' && seesPlayer && dist < 95 && st.telegraphTimer <= 0) {
          body.setVelocityX(-st.facing * 135);
          if (body.blocked.down) body.setVelocityY(-210);
        } else {
          const moveVx = st.telegraphTimer > 0 ? 0 : st.facing * arch.patrolSpeed;
          body.setVelocityX(moveVx);
          // Subtle lively marching sway
          sp.setAngle(moveVx !== 0 ? Math.sin(actor.bobPhase) * 3.5 : 0);
        }
      }

      // Telegraph & signature archetype mechanics
      if (st.telegraphTimer > 0) {
        st.telegraphTimer -= dt;
        actor.alertText.setVisible(true);
        if (sp.anims.currentAnim?.key !== `enemy-${st.kind}-attack`) {
          sp.play(`enemy-${st.kind}-attack`, true);
        }
        if (st.kind === 'vulture') {
          this.laserGraphics.lineStyle(2, 0xff3b3b, 0.78);
          this.laserGraphics.lineBetween(sp.x, sp.y - 42, this.player.x, this.player.y - 36);
        }
        if (st.telegraphTimer <= 0) {
          actor.alertText.setVisible(false);
          actor.attackCounter += 1;
          this.executeEnemySpecialOrShot(actor, dxToPlayer, dyToPlayer, dist);
          st.fireCooldown = arch.fireCooldown;
          sp.play(`enemy-${st.kind}-walk`, true);
        }
      } else {
        st.fireCooldown = Math.max(0, st.fireCooldown - dt);
        if (seesPlayer && st.fireCooldown <= 0 && actor.chargeTimer <= 0) {
          st.telegraphTimer = arch.telegraphTime;
        } else if (st.hitFlashTimer <= 0 && sp.anims.currentAnim?.key !== `enemy-${st.kind}-walk`) {
          sp.play(`enemy-${st.kind}-walk`, true);
        }
      }

      // Update overhead HP bar, name badge & alert marker
      const barY = sp.y - (arch.frameHeight > 96 ? 102 : 82);
      const barW = arch.maxHp >= 6 ? 52 : 38;
      actor.hpBg.setPosition(sp.x, barY);
      actor.hpFill.setPosition(sp.x - barW / 2, barY);
      actor.hpFill.width = Math.round(barW * (st.hp / st.maxHp));
      actor.nameText.setPosition(sp.x, barY - 11);
      actor.alertText.setPosition(sp.x, barY - 24);
    }

    this.stepGasClouds(dt);
  }

  private executeEnemySpecialOrShot(
    actor: EnemyActor,
    dx: number,
    dy: number,
    dist: number,
  ): void {
    const st = actor.state;
    const sp = actor.sprite;
    const alt = actor.attackCounter % 2 === 0;

    if (st.kind === 'hyena') {
      if (alt) {
        // Tosses a bouncing fragmentation grenade!
        this.launchArcProjectile(sp.x + st.facing * 16, sp.y - 44, this.player.x, this.player.y - 12, 'grenade');
        this.spawnCallout(sp.x, sp.y - 88, 'FRAG OUT!', '#f6d58e');
      } else {
        this.fireEnemyShot(sp.x + st.facing * 22, sp.y - 42, dx, dy, 'hyena');
      }
      return;
    }

    if (st.kind === 'vulture') {
      this.fireEnemyShot(sp.x + st.facing * 20, sp.y - 42, dx, dy, 'vulture');
      // Swoop to a new aerial altitude vantage + drop a burning flare every other shot
      actor.targetY = Phaser.Math.Between(FLOOR_Y - 360, FLOOR_Y - 245);
      if (alt) {
        this.dropAerialFlare(sp.x, sp.y - 16);
      }
      return;
    }

    if (st.kind === 'buffalo') {
      if (alt && Math.abs(dy) < 90) {
        // Unstoppable Horn Charge!
        actor.chargeTimer = 0.72;
        this.spawnCallout(sp.x, sp.y - 104, 'HORN CHARGE!', '#e85d35');
        this.cameras.main.shake(60, 0.003);
      } else {
        this.fireEnemyShot(sp.x + st.facing * 26, sp.y - 46, dx, dy, 'buffalo');
      }
      return;
    }

    if (st.kind === 'croc') {
      if (dist < 210) {
        // Sudden leaping machete ambush lunge!
        st.lungeTimer = 0.34;
        const body = sp.body as Phaser.Physics.Arcade.Body;
        if (body.blocked.down) body.setVelocityY(-240);
        this.spawnCallout(sp.x, sp.y - 88, 'AMBUSH!', '#4be35d');
      } else {
        // Throws green poison gas trap canister!
        this.launchArcProjectile(sp.x + st.facing * 16, sp.y - 40, this.player.x, this.player.y - 8, 'poison');
        this.spawnCallout(sp.x, sp.y - 88, 'GAS TRAP!', '#4be35d');
      }
      return;
    }

    if (st.kind === 'rhino') {
      if (alt) {
        // Shoulder Mortar Barrage (2 high-arcing shells!)
        this.spawnCallout(sp.x, sp.y - 110, 'MORTAR BARRAGE!', '#ff5238');
        this.launchArcProjectile(sp.x - st.facing * 12, sp.y - 88, this.player.x - 36, this.player.y, 'mortar');
        this.time.delayedCall(260, () => {
          if (actor.state.alive) {
            this.launchArcProjectile(sp.x - st.facing * 12, sp.y - 88, this.player.x + 48, this.player.y, 'mortar');
          }
        });
      } else {
        // Shield-Bash Charging Rampage!
        actor.chargeTimer = 0.85;
        this.spawnCallout(sp.x, sp.y - 110, 'RAMPAGE!', '#ff5238');
        this.cameras.main.shake(80, 0.004);
      }
    }
  }

  private launchArcProjectile(
    originX: number,
    originY: number,
    targetX: number,
    targetY: number,
    kind: 'grenade' | 'mortar' | 'poison',
  ): void {
    const tex = kind === 'grenade' ? 'proj-grenade' : kind === 'mortar' ? 'proj-mortar' : 'proj-poison';
    const gravity = kind === 'mortar' ? 920 : 860;
    const flightTime = kind === 'mortar' ? 1.05 : 0.72;
    const { vx, vy } = computeArcVelocity(originX, originY, targetX, targetY, flightTime, gravity);

    const proj = this.physics.add.image(originX, originY, tex).setDepth(14);
    const body = proj.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(true);
    body.setGravityY(gravity);
    body.setVelocity(vx, vy);
    body.setBounce(kind === 'grenade' ? 0.45 : 0);
    proj.setAngularVelocity(vx >= 0 ? 320 : -320);

    // Mortar ground impact marker
    let marker: Phaser.GameObjects.Text | null = null;
    if (kind === 'mortar') {
      marker = this.add
        .text(targetX, FLOOR_Y - 12, '▼', {
          fontFamily: 'ui-monospace, Consolas, monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ff4d4d',
        })
        .setOrigin(0.5)
        .setDepth(14);
    }

    let exploded = false;
    const detonate = () => {
      if (exploded) return;
      exploded = true;
      const ex = proj.x;
      const ey = proj.y;
      proj.destroy();
      if (marker) marker.destroy();

      if (kind === 'poison') {
        this.spawnGasCloud(ex, ey);
      } else {
        this.triggerExplosion(ex, ey, kind === 'mortar' ? 68 : 54);
      }
    };

    let bounces = 0;
    this.physics.add.collider(proj, this.platforms, () => {
      bounces += 1;
      if (kind !== 'grenade' || bounces >= 2) {
        detonate();
      }
    });

    this.time.delayedCall(kind === 'mortar' ? 1400 : 1250, detonate);
  }

  private triggerExplosion(x: number, y: number, radius: number): void {
    this.sfx.play('explosion', 0.85);
    const ring = this.add.circle(x, y, 10, 0xff6e2e, 0.85).setDepth(17);
    this.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.spawnSparks(x, y, 0xf6c95e, 14);
    this.spawnSparks(x, y, 0xe85d35, 10);
    this.cameras.main.shake(95, 0.006);

    const dist = Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y - 32);
    if (dist <= radius) {
      if (this.ctrl.dodgeInvulnTimer > 0) {
        this.dodgeCount += 1;
        this.registry.set('dodges', this.dodgeCount);
        this.spawnCallout(this.player.x, this.player.y - 80, 'BLAST DODGE!', '#f6d58e');
      } else {
        this.hitFlashTimer = 0.25;
        this.spawnCallout(this.player.x, this.player.y - 80, 'BLAST HIT!', '#ff4d4d');
      }
    }
  }

  private spawnGasCloud(x: number, y: number): void {
    const graphic = this.add.circle(x, y - 14, 38, 0x4be35d, 0.34).setDepth(13);
    graphic.setStrokeStyle(2, 0x9bff6e, 0.65);
    this.gasClouds.push({
      x,
      y: y - 14,
      radius: 40,
      ttl: 3.6,
      tickTimer: 0,
      graphic,
    });
  }

  private stepGasClouds(dt: number): void {
    for (let i = this.gasClouds.length - 1; i >= 0; i--) {
      const c = this.gasClouds[i];
      c.ttl -= dt;
      c.tickTimer = Math.max(0, c.tickTimer - dt);
      c.graphic.setAlpha(Math.min(0.36, c.ttl * 0.16));

      const dist = Phaser.Math.Distance.Between(c.x, c.y, this.player.x, this.player.y - 30);
      if (dist <= c.radius && c.tickTimer <= 0 && this.ctrl.dodgeInvulnTimer <= 0) {
        c.tickTimer = 0.55;
        this.hitFlashTimer = 0.14;
        this.spawnCallout(this.player.x, this.player.y - 80, 'TOXIC!', '#4be35d');
      }

      if (c.ttl <= 0) {
        c.graphic.destroy();
        this.gasClouds.splice(i, 1);
      }
    }
  }

  private dropAerialFlare(x: number, y: number): void {
    const flare = this.physics.add.image(x, y, 'proj-flare').setDepth(13);
    const body = flare.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(0, 125);
    this.physics.add.overlap(this.player, flare, () => {
      if (!flare.active) return;
      flare.destroy();
      if (this.ctrl.dodgeInvulnTimer <= 0) {
        this.hitFlashTimer = 0.18;
        this.spawnCallout(this.player.x, this.player.y - 78, 'FLARE BURN!', '#ff5238');
      }
    });
    this.time.delayedCall(2600, () => {
      if (flare.active) flare.destroy();
    });
  }

  private fireEnemyShot(
    x: number,
    y: number,
    dx: number,
    dy: number,
    kind: EnemyKind,
  ): void {
    const burstCount = kind === 'buffalo' ? 4 : kind === 'hyena' ? 2 : 1;
    const speed = kind === 'vulture' ? 430 : kind === 'buffalo' ? 310 : 275;

    for (let i = 0; i < burstCount; i++) {
      this.time.delayedCall(i * 110, () => {
        const b = this.enemyBullets.get(x, y) as Phaser.Physics.Arcade.Image | null;
        if (!b) return;
        b.enableBody(true, x, y, true, true);
        b.setDepth(11);
        const body = b.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false);
        if (kind === 'vulture') {
          const len = Math.max(1, Math.hypot(dx, dy));
          b.setVelocity((dx / len) * speed, (dy / len) * speed);
          b.setFlipX(dx < 0);
        } else {
          const dir = dx >= 0 ? 1 : -1;
          b.setVelocity(dir * speed, 0);
          b.setFlipX(dir === -1);
        }
      });
    }
  }

  private findOverlappingLadder(): LadderZone | null {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const px = body.center.x;
    const py = body.center.y;
    for (const ladder of this.ladders) {
      const withinX = Math.abs(px - ladder.x) <= ladder.width * 0.65;
      const withinY = py >= ladder.topY - 8 && py <= ladder.bottomY + 8;
      if (withinX && withinY) return ladder;
    }
    return null;
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 1 / 30);

    // Brief arcade hit-stop freeze frame on gory kills
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Scroll parallax mesas, midground savannah, and drifting birds smoothly
    const camX = this.cameras.main.scrollX;
    this.bgMesas.tilePositionX = camX * 0.14;
    this.bgMidground.tilePositionX = camX * 0.32;
    for (const bird of this.birds) {
      bird.x -= 12 * dt;
      if (bird.x < -30) bird.x = 990;
    }

    // Step retro color-table palette cycling!
    this.stepPaletteCycling(dt);

    // Pause menu toggle (Esc)
    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      const nextPaused = !Boolean(this.registry.get('paused'));
      this.registry.set('paused', nextPaused);
      if (nextPaused) {
        this.physics.world.pause();
      } else {
        this.physics.world.resume();
      }
      return;
    }

    if (Boolean(this.registry.get('paused'))) {
      return;
    }

    // Quick restart (respawns squad + enemies)
    if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.scene.restart();
      return;
    }

    // Hot-swap playable squad member (1=Kazi, 2=Mosi, 3=Jalia, 4=Tembo, 5=Zola)
    if (Phaser.Input.Keyboard.JustDown(this.key1)) this.switchCharacter('kazi');
    if (Phaser.Input.Keyboard.JustDown(this.key2)) this.switchCharacter('mosi');
    if (Phaser.Input.Keyboard.JustDown(this.key3)) this.switchCharacter('jalia');
    if (Phaser.Input.Keyboard.JustDown(this.key4)) this.switchCharacter('tembo');
    if (Phaser.Input.Keyboard.JustDown(this.key5)) this.switchCharacter('zola');

    // Mute toggle (M)
    if (Phaser.Input.Keyboard.JustDown(this.keyM)) {
      const muted = this.sfx.toggleMute();
      this.spawnCallout(this.player.x, this.player.y - 82, muted ? 'AUDIO MUTED' : 'AUDIO ON', '#a4e0de');
    }

    // Toggle palette cycling (P)
    if (Phaser.Input.Keyboard.JustDown(this.keyP)) {
      this.paletteEnabled = !this.paletteEnabled;
      this.registry.set('paletteEnabled', this.paletteEnabled);
    }

    // Toggle gun feature on/off (G)
    if (Phaser.Input.Keyboard.JustDown(this.keyG)) {
      this.gunEnabled = !this.gunEnabled;
      this.registry.set('gunEnabled', this.gunEnabled);
      this.gunSprite.setVisible(this.gunEnabled);
      this.crosshair.setVisible(this.gunEnabled && this.useMouseAim);
      if (!this.gunEnabled) {
        this.aimGraphics.clear();
      }
      this.sfx.play('hero_switch', 0.55, 25);
      this.spawnCallout(
        this.player.x,
        this.player.y - 80,
        this.gunEnabled ? 'GUNS ON' : 'GUNS OFF',
        this.gunEnabled ? '#f6d58e' : '#c7d3db',
      );
    }

    // Switch weapon (Q) when guns are enabled
    if (this.gunEnabled && Phaser.Input.Keyboard.JustDown(this.keyQ)) {
      this.weaponId = this.weaponId === 'smg' ? 'shotgun' : 'smg';
      this.gunSprite.setTexture(this.weaponId === 'smg' ? 'gun-smg' : 'gun-shotgun');
      this.registry.set('weapon', WEAPONS[this.weaponId].name);
      this.spawnCallout(this.player.x, this.player.y - 80, WEAPONS[this.weaponId].name, '#f6d58e');
    }

    // Hitbox debug toggle (H)
    if (Phaser.Input.Keyboard.JustDown(this.keyH)) {
      const next = !this.physics.world.drawDebug;
      this.physics.world.drawDebug = next;
      if (!next && this.physics.world.debugGraphic) {
        this.physics.world.debugGraphic.clear();
      }
      this.registry.set('debugHitbox', next);
    }

    const left = this.cursors.left.isDown || this.keyA.isDown;
    const right = this.cursors.right.isDown || this.keyD.isDown;
    const up = this.cursors.up.isDown || this.keyW.isDown;
    const down = this.cursors.down.isDown || this.keyS.isDown;

    const moveX = ((right ? 1 : 0) - (left ? 1 : 0)) as -1 | 0 | 1;
    const moveY = ((down ? 1 : 0) - (up ? 1 : 0)) as -1 | 0 | 1;

    const overlappingLadder = this.findOverlappingLadder();

    const spaceJustDown = Phaser.Input.Keyboard.JustDown(this.keySpace);
    const upJustDown =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keyW);
    const spaceJustUp = Phaser.Input.Keyboard.JustUp(this.keySpace);
    const upJustUp =
      Phaser.Input.Keyboard.JustUp(this.cursors.up) || Phaser.Input.Keyboard.JustUp(this.keyW);

    const nearLadder = this.ctrl.onLadderId !== null || overlappingLadder !== null;
    const jumpPressed = nearLadder ? spaceJustDown : spaceJustDown || upJustDown;
    const jumpHeld = nearLadder ? this.keySpace.isDown : this.keySpace.isDown || up;
    const jumpReleased = nearLadder ? spaceJustUp : spaceJustUp || upJustUp;

    const dashPressed =
      Phaser.Input.Keyboard.JustDown(this.keyShift) ||
      Phaser.Input.Keyboard.JustDown(this.keyX) ||
      Phaser.Input.Keyboard.JustDown(this.keyK);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const contacts = {
      onFloor: body.blocked.down,
      onCeiling: body.blocked.up,
      wallLeft: body.blocked.left,
      wallRight: body.blocked.right,
      overlappingLadderId: overlappingLadder ? overlappingLadder.id : null,
    };

    const events = stepPlatformerController(
      this.ctrl,
      { moveX, moveY, jumpPressed, jumpHeld, jumpReleased, dashPressed },
      contacts,
      this.profile.movement,
      dt,
    );

    // Center Kazi on active ladder
    for (const ladder of this.ladders) {
      const isCurrent = this.ctrl.onLadderId === ladder.id;
      ladder.highlight.setAlpha(isCurrent ? 0.22 : 0);
      if (isCurrent) {
        const diff = ladder.x - this.player.x;
        this.player.x += diff * Math.min(1, dt * 18);
      }
    }

    body.setVelocity(this.ctrl.vx, this.ctrl.vy);
    this.player.setFlipX(this.ctrl.facing === -1);

    // River splash rescue if Kazi falls into the Savannah River beneath the ladders
    if (
      this.player.x > this.riverMinX + 8 &&
      this.player.x < this.riverMaxX - 8 &&
      this.player.y > this.riverSurfaceY + 14 &&
      this.ctrl.onLadderId === null
    ) {
      this.sfx.play('river_splash', 0.75);
      this.spawnSparks(this.player.x, this.riverSurfaceY, 0xa4e0de, 12);
      this.spawnCallout(this.player.x, this.riverSurfaceY - 24, 'SPLASH!', '#a4e0de');
      this.player.setPosition(590, FLOOR_Y - 128);
      this.ctrl = createControllerState();
    }

    // Gun aiming & firing (when gunEnabled), OR Kazi's Combat Knife Chop melee slash (default!)
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    this.gunRecoilX = Math.max(0, this.gunRecoilX - dt * 42);
    this.aimGraphics.clear();

    if (this.gunEnabled) {
      const gunOriginX = this.player.x + this.ctrl.facing * 8;
      const gunOriginY = this.player.y - 34;

      if (this.useMouseAim) {
        const worldPt = this.input.activePointer.positionToCamera(
          this.cameras.main,
        ) as Phaser.Math.Vector2;
        this.aimAngle = computeAimAngle(gunOriginX, gunOriginY, worldPt.x, worldPt.y);
        this.crosshair.setPosition(worldPt.x, worldPt.y);
        // Subtle tactical laser sightline from gun to crosshair
        this.aimGraphics.lineStyle(1, 0xfff1b8, 0.28);
        this.aimGraphics.lineBetween(
          gunOriginX + Math.cos(this.aimAngle) * 18,
          gunOriginY + Math.sin(this.aimAngle) * 18,
          worldPt.x,
          worldPt.y,
        );
      } else {
        this.aimAngle = computeKeyboardAimAngle(this.ctrl.facing, moveX, moveY);
      }

      const wantsFire =
        this.keyJ.isDown || this.keyF.isDown || this.input.activePointer.leftButtonDown();
      if (wantsFire && this.fireCooldown <= 0) {
        this.fireWeapon();
      }

      // Rotate & position held gun along exact aim angle (flip vertically when aiming left so it never renders upside-down)
      const aimCos = Math.cos(this.aimAngle);
      const aimSin = Math.sin(this.aimAngle);
      const aimLeft = aimCos < 0;
      this.gunSprite.setPosition(
        gunOriginX - aimCos * this.gunRecoilX,
        gunOriginY - aimSin * this.gunRecoilX,
      );
      this.gunSprite.setOrigin(0.25, 0.5);
      this.gunSprite.setFlipX(false);
      this.gunSprite.setFlipY(aimLeft);
      this.gunSprite.setRotation(this.aimAngle);
    } else {
      const wantsChop =
        Phaser.Input.Keyboard.JustDown(this.keyJ) ||
        Phaser.Input.Keyboard.JustDown(this.keyF) ||
        this.input.activePointer.leftButtonDown();
      if (wantsChop && this.meleeCooldown <= 0) {
        this.performKnifeChop();
      }
    }

    // Juice, SFX & callouts
    if (events.jumped) {
      this.sfx.play('jump', 0.55);
      this.spawnDust(this.player.x, this.player.y - 4, 4);
    } else if (events.landed) {
      this.spawnDust(this.player.x, this.player.y - 4, 6);
    }
    if (events.wallJumped) {
      this.sfx.play('jump', 0.58);
      this.spawnDust(this.player.x - this.ctrl.facing * 12, this.player.y - 28, 5);
    }
    if (events.ladderJumped) {
      this.sfx.play('jump', 0.52);
      this.spawnDust(this.player.x, this.player.y - 24, 5);
    }
    if (events.ladderGrabbed) {
      this.sfx.play('ladder_grab', 0.55);
    }
    if (events.ladderGrabbed && events.ladderChainCount >= 2) {
      if (events.ladderChainCount > this.bestChain) {
        this.bestChain = events.ladderChainCount;
        this.registry.set('bestChain', this.bestChain);
      }
      this.spawnCallout(
        this.player.x,
        this.player.y - 80,
        `CHAIN x${events.ladderChainCount}!`,
        '#fff1b8',
      );
    }
    if (events.dashed) {
      this.cameras.main.shake(60, 0.003);
      this.spawnDust(this.player.x - this.ctrl.facing * 16, this.player.y - 12, 6);
      this.triggerHeroSignatureAbility();
    }

    // Tembo heavy landing quake
    if (events.landed && this.profile.id === 'tembo') {
      this.cameras.main.shake(80, 0.005);
      this.spawnDust(this.player.x, this.player.y - 4, 10);
    }

    if (this.ctrl.dashTimer > 0) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.032;
        this.spawnAfterimage();
      }
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.player.setTint(0xff6644);
    } else if (this.ctrl.dodgeInvulnTimer > 0) {
      this.player.setTint(0xfff0b3);
    } else {
      this.player.clearTint();
    }

    this.syncAnimation();
    this.stepEnemies(dt);
    this.bgWar.update(dt);
    this.recycleOffscreenBullets();

    // Sync HUD
    const dashReady =
      1 - Math.min(1, this.ctrl.dashCooldownTimer / this.profile.movement.dashCooldown);
    if (this.registry.get('anim') !== this.ctrl.anim) {
      this.registry.set('anim', this.ctrl.anim);
    }
    if (this.registry.get('chain') !== this.ctrl.ladderChainCount) {
      this.registry.set('chain', this.ctrl.ladderChainCount);
    }
    this.registry.set('dashReady', dashReady);
  }

  private recycleOffscreenBullets(): void {
    const camLeft = this.cameras.main.scrollX - 80;
    const camRight = this.cameras.main.scrollX + this.cameras.main.width + 80;

    for (const child of this.playerBullets.getChildren()) {
      const b = child as Phaser.Physics.Arcade.Image;
      if (b.active && (b.x < camLeft || b.x > camRight || b.y < -40 || b.y > WORLD_HEIGHT + 40)) {
        b.disableBody(true, true);
      }
    }
    for (const child of this.enemyBullets.getChildren()) {
      const b = child as Phaser.Physics.Arcade.Image;
      if (b.active && (b.x < -40 || b.x > WORLD_WIDTH + 40 || b.y < -40 || b.y > WORLD_HEIGHT + 40)) {
        b.disableBody(true, true);
      }
    }
  }

  private switchCharacter(id: CharacterId): void {
    if (this.profile.id === id) return;
    this.profile = getCharacterProfile(id);
    this.player.setTexture(this.profile.spriteKey, 0);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(this.profile.hitbox.width, this.profile.hitbox.height);
    body.setOffset(this.profile.hitbox.offsetX, this.profile.hitbox.offsetY);
    this.ctrl.airJumpsLeft = this.profile.movement.maxAirJumps;
    this.ctrl.dashTimer = 0;
    this.ctrl.dashCooldownTimer = 0;

    this.registry.set('character', this.profile);
    this.sfx.play('hero_switch', 0.6, 0);
    this.spawnSparks(this.player.x, this.player.y - 34, 0xf6d58e, 10);
    this.spawnCallout(this.player.x, this.player.y - 84, `${this.profile.name}!`, this.profile.accentColor);
    this.syncAnimation();
  }

  private triggerHeroSignatureAbility(): void {
    const id = this.profile.id;
    const dir = this.ctrl.facing;

    if (id === 'mosi') {
      // Mosi Sapper: Plant blinking C4 Demo Charge!
      const cx = this.player.x;
      const cy = this.player.y - 8;
      const c4 = this.add.rectangle(cx, cy, 14, 10, 0x4c6b36, 1).setStrokeStyle(2, 0xff3b3b).setDepth(12);
      this.tweens.add({ targets: c4, alpha: 0.35, duration: 120, yoyo: true, repeat: 8 });
      this.spawnCallout(cx, cy - 28, 'DEMO CHARGE!', '#ff6e2e');
      this.time.delayedCall(1050, () => {
        c4.destroy();
        this.triggerExplosion(cx, cy, 118);
        for (const actor of this.enemies) {
          if (!actor.state.alive) continue;
          if (Phaser.Math.Distance.Between(cx, cy, actor.sprite.x, actor.sprite.y - 34) <= 130) {
            const bDir: -1 | 1 = actor.sprite.x >= cx ? 1 : -1;
            const res = applyEnemyDamage(actor.state, 4, actor.state.facing);
            this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, bDir, 12);
            if (res.defeated) {
              this.killCount += 1;
              this.registry.set('kills', this.killCount);
              this.hitStopTimer = 0.05;
              this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, bDir);
              actor.sprite.disableBody(true, true);
              actor.hpBg.setVisible(false);
              actor.hpFill.setVisible(false);
              actor.nameText.setVisible(false);
              actor.alertText.setVisible(false);
            }
          }
        }
      });
    } else if (id === 'tembo') {
      // Tembo Heavy Breacher: Pressurized Trunk Blast shockwave (clears gas + smashes enemies!)
      this.sfx.play('trunk_blast', 0.85, 0);
      const bx = this.player.x + dir * 72;
      const by = this.player.y - 42;
      const blast = this.add.ellipse(bx, by, 130, 56, 0x9ce8f5, 0.55).setDepth(15);
      this.tweens.add({ targets: blast, scaleX: 1.5, alpha: 0, duration: 240, onComplete: () => blast.destroy() });
      this.spawnCallout(this.player.x, this.player.y - 96, 'TRUNK BLAST!', '#9ce8f5');
      this.cameras.main.shake(110, 0.007);

      // Douse any toxic gas clouds in range!
      for (let i = this.gasClouds.length - 1; i >= 0; i--) {
        if (Phaser.Math.Distance.Between(bx, by, this.gasClouds[i].x, this.gasClouds[i].y) <= 150) {
          this.gasClouds[i].graphic.destroy();
          this.gasClouds.splice(i, 1);
        }
      }
      // Smash enemies in front (bypasses Rhino shield!)
      for (const actor of this.enemies) {
        if (!actor.state.alive) continue;
        if (Phaser.Math.Distance.Between(bx, by, actor.sprite.x, actor.sprite.y - 36) <= 115) {
          const res = applyEnemyDamage(actor.state, 3, actor.state.facing);
          actor.sprite.setVelocityX(dir * 320);
          this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, dir, 12);
          if (res.defeated) {
            this.killCount += 1;
            this.registry.set('kills', this.killCount);
            this.hitStopTimer = 0.05;
            this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, dir);
            actor.sprite.disableBody(true, true);
            actor.hpBg.setVisible(false);
            actor.hpFill.setVisible(false);
            actor.nameText.setVisible(false);
            actor.alertText.setVisible(false);
          }
        }
      }
    } else if (id === 'jalia') {
      this.sfx.play('dash', 0.65);
      this.spawnCallout(this.player.x, this.player.y - 82, 'TALON SWOOP!', '#d9c6a3');
    } else if (id === 'zola') {
      this.sfx.play('dash', 0.72);
      this.spawnCallout(this.player.x, this.player.y - 78, 'ARMORED ROLL!', '#f6d58e');
    } else {
      this.sfx.play('dash', 0.65);
    }
  }

  private syncAnimation(): void {
    const id = this.profile.id;
    const map: Record<ControllerState['anim'], string> = {
      idle: `${id}-idle`,
      run: `${id}-run`,
      jump_rise: `${id}-jump-rise`,
      jump_apex: `${id}-jump-apex`,
      fall: `${id}-fall`,
      dash: `${id}-dash`,
      wall_slide: `${id}-wall-slide`,
      wall_climb: `${id}-wall-climb`,
      ladder_idle: `${id}-ladder-idle`,
      ladder_climb: `${id}-ladder-climb`,
    };
    const key = map[this.ctrl.anim];
    if (this.player.anims.currentAnim?.key !== key) {
      this.player.play(key, true);
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x + Phaser.Math.Between(-10, 10), y, 'dust').setDepth(12);
      this.tweens.add({
        targets: p,
        x: p.x + Phaser.Math.Between(-24, 24),
        y: p.y - Phaser.Math.Between(6, 22),
        alpha: 0,
        scale: 0.4,
        duration: Phaser.Math.Between(160, 260),
        onComplete: () => p.destroy(),
      });
    }
  }

  private spawnSparks(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const s = this.add.rectangle(x, y, 5, 5, color, 1).setDepth(15);
      this.tweens.add({
        targets: s,
        x: x + Phaser.Math.Between(-36, 36),
        y: y + Phaser.Math.Between(-34, 18),
        alpha: 0,
        scale: 0.3,
        duration: Phaser.Math.Between(160, 320),
        onComplete: () => s.destroy(),
      });
    }
  }

  private spawnAfterimage(): void {
    const ghost = this.add
      .sprite(this.player.x, this.player.y, this.profile.spriteKey, this.player.frame.name)
      .setOrigin(0.5, 1)
      .setFlipX(this.player.flipX)
      .setTint(0xf6d58e)
      .setAlpha(0.55)
      .setDepth(this.player.depth - 1);

    this.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 170,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnCallout(x: number, y: number, label: string, color: string): void {
    const t = this.add
      .text(x, y, label, {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#1b1410',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: t,
      y: y - 26,
      alpha: 0,
      duration: 580,
      onComplete: () => t.destroy(),
    });
  }

  private stepTurret(dt: number): void {
    this.turretTimer -= dt;
    if (this.turretTimer <= 0) {
      this.turretTimer = 1.6;
      const b = this.enemyBullets.get(
        this.turretX - 18,
        this.turretY,
      ) as Phaser.Physics.Arcade.Image | null;
      if (b) {
        b.enableBody(true, this.turretX - 18, this.turretY, true, true);
        b.setDepth(11);
        const body = b.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false);
        b.setVelocityX(-280);
      }
    }
  }
}
