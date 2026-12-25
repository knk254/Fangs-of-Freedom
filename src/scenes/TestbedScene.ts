import Phaser from 'phaser';
import { getCharacterProfile, type CharacterId, type CharacterProfile } from '../characters/roster.ts';
import {
  advanceHeroMelee,
  applyCarcassImpulse,
  applyEnemyDamage,
  computeAimAngle,
  computeArcVelocity,
  computeKeyboardAimAngle,
  computePelletAngles,
  computeShotVelocity,
  createSliceAndDiceState,
  ENEMY_ARCHETYPES,
  getHeroMeleeProfile,
  pickEnemyAttack,
  pickEnemyQuip,
  resolveEnemyFacing,
  stepCarcassBody,
  stepSliceAndDice,
  triggerHeroChain,
  WEAPONS,
  type CarcassBody,
  type EnemyAttackId,
  type EnemyKind,
  type EnemyState,
  type MeleeMoveSpec,
  type SliceAndDiceState,
  type SliceStrikeEvent,
  type WeaponId,
  type WeaponMotion,
} from '../rules/combat.ts';
import {
  createConduitPuzzle,
  resetConduitPuzzle,
  solveConduitBFS,
  toggleTotem,
  undoConduitMove,
  type ConduitPuzzleState,
} from '../rules/puzzle.ts';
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
import { SavannahMusicEngine } from '../systems/savannahMusic.ts';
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
  pendingAttack: EnemyAttackId | null;
  lastAttack?: EnemyAttackId;
  leapSlamActive: boolean;
  wasAirborne: boolean;
  spottedPlayer: boolean;
  animLockTimer: number;
  stepDustTimer: number;
  diveTimer: number;
  turnCooldown: number;
}

interface CorpseFly {
  sprite: Phaser.GameObjects.Sprite;
  anchorX: number;
  anchorY: number;
  phase: number;
  freqX: number;
  freqY: number;
  radX: number;
  radY: number;
  scatterY: number;
}

interface CarcassActor {
  sprite: Phaser.GameObjects.Image;
  body: CarcassBody;
  bloodTrailTimer: number;
}

interface TotemVisual {
  index: number;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  hintRing: Phaser.GameObjects.Arc;
}

interface InGameCutsceneStep {
  speaker: string;
  color: string;
  line: string;
  focusX?: number;
  onStart?: () => void;
}

interface FirePatch {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  tickTimer: number;
  graphic: Phaser.GameObjects.Ellipse;
  core: Phaser.GameObjects.Ellipse;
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
  private bladeSprite!: Phaser.GameObjects.Image;
  private glideWind!: Phaser.GameObjects.Image;
  private glideFeatherTimer = 0;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private ladders: LadderZone[] = [];
  private enemies: EnemyActor[] = [];
  private bgWar!: BackgroundWarSystem;
  private gasClouds: GasCloud[] = [];
  private firePatches: FirePatch[] = [];
  private barrels: Phaser.Physics.Arcade.Image[] = [];
  private tokens: Phaser.Physics.Arcade.Image[] = [];
  private gorePieces: CarcassActor[] = [];
  private corpseFlies: CorpseFly[] = [];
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
  private music!: SavannahMusicEngine;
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
  private sliceState!: SliceAndDiceState;
  private slicePoseTimer = 0;
  private rightMouseWasDown = false;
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
  private keyV!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyQ!: Phaser.Input.Keyboard.Key;
  private keyG!: Phaser.Input.Keyboard.Key;
  private keyP!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyH!: Phaser.Input.Keyboard.Key;
  private keyM!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyU!: Phaser.Input.Keyboard.Key;
  private keyBackspace!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private key1!: Phaser.Input.Keyboard.Key;

  // Stage 1 Conduit Puzzle & In-Game Cutscene state
  private puzzle!: ConduitPuzzleState;
  private totems: TotemVisual[] = [];
  private conduitGraphics!: Phaser.GameObjects.Graphics;
  private blastGate!: Phaser.Physics.Arcade.Image;
  private blastGateCollider?: Phaser.Physics.Arcade.Collider;
  private puzzleIntroPlayed = false;
  private puzzleBanner!: Phaser.GameObjects.Text;
  private interactPrompt!: Phaser.GameObjects.Text;
  private cutsceneActive = false;
  private cutsceneSteps: InGameCutsceneStep[] = [];
  private cutsceneIndex = 0;
  private cutsceneBox!: Phaser.GameObjects.Container;
  private cutsceneSpeaker!: Phaser.GameObjects.Text;
  private cutsceneBody!: Phaser.GameObjects.Text;
  private stageClearedBanner!: Phaser.GameObjects.Container;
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
    this.firePatches = [];
    this.barrels = [];
    this.tokens = [];
    this.gorePieces = [];
    this.corpseFlies = [];
    this.birds = [];
    this.cycledTextures = [];
    this.gunEnabled = Boolean(this.registry.get('optGuns') ?? false);
    this.weaponId = 'smg';
    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.sliceState = createSliceAndDiceState(this.profile.id);
    this.slicePoseTimer = 0;
    this.glideFeatherTimer = 0;
    this.rightMouseWasDown = false;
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
    this.puzzle = createConduitPuzzle();
    this.totems = [];
    this.puzzleIntroPlayed = false;
    this.cutsceneActive = false;
    this.cutsceneSteps = [];
    this.cutsceneIndex = 0;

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
    this.music = new SavannahMusicEngine(this);
    const soundEnabled = Boolean(this.registry.get('optSound') ?? true);
    this.music.setMuted(!soundEnabled);
    this.music.start();
    const onPauseChanged = (_p: unknown, val: boolean) => this.music.setPaused(Boolean(val));
    this.registry.events.on('changedata-paused', onPauseChanged);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-paused', onPauseChanged);
      this.sfx.destroy();
      this.music.destroy();
    });
    this.input.mouse?.disableContextMenu();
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

    this.bladeSprite = this.add
      .image(this.player.x + 16, this.player.y - 34, getHeroMeleeProfile(this.profile.id).weaponTexture)
      .setOrigin(0.18, 0.5)
      .setDepth(15)
      .setVisible(false);

    this.glideWind = this.add
      .image(this.player.x, this.player.y - 14, 'glide-wind')
      .setDepth(9)
      .setAlpha(0.75)
      .setVisible(false);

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
      const zolaDeflecting =
        this.profile.id === 'zola' &&
        (this.ctrl.dashTimer > 0 ||
          (this.sliceState.active && getHeroMeleeProfile('zola').chain.deflectsProjectiles));
      if (zolaDeflecting) {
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
    this.buildConduitPuzzleArea();
    this.buildInGameCutsceneUI();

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
    this.keyV = kb.addKey(Phaser.Input.Keyboard.KeyCodes.V);
    this.keyC = kb.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyQ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);
    this.keyP = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    this.keyR = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyH = kb.addKey(Phaser.Input.Keyboard.KeyCodes.H);
    this.keyM = kb.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyU = kb.addKey(Phaser.Input.Keyboard.KeyCodes.U);
    this.keyBackspace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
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
      // Full Scorched Borderlands enemy squad across Level 1!
      { kind: 'hyena', x: 460, y: FLOOR_Y, minX: 250, maxX: 680 },
      { kind: 'croc', x: 920, y: FLOOR_Y, minX: 720, maxX: 1140 },
      { kind: 'vulture', x: 1320, y: FLOOR_Y - 215, minX: 1080, maxX: 1580 },
      { kind: 'buffalo', x: 1700, y: FLOOR_Y, minX: 1460, maxX: 1960 },
      { kind: 'rhino', x: 2260, y: FLOOR_Y, minX: 2020, maxX: 2580 },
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
        fireCooldown: cfg.kind === 'hyena' ? 0.65 : arch.fireCooldown * 0.7 + idx * 0.25,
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
        pendingAttack: null,
        leapSlamActive: false,
        wasAirborne: false,
        spottedPlayer: false,
        animLockTimer: 0,
        stepDustTimer: 0.25,
        diveTimer: 0,
        turnCooldown: 0,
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
            this.spawnEnemyQuip(
              actor.sprite.x,
              actor.sprite.y - 106,
              pickEnemyQuip(actor.state.kind, 'death', this.killCount),
              '#ffe484',
            );
            actor.sprite.disableBody(true, true);
            actor.hpBg.setVisible(false);
            actor.hpFill.setVisible(false);
            actor.nameText.setVisible(false);
            actor.alertText.setVisible(false);
          }
          return;
        }
        const dangerousContact =
          actor.chargeTimer > 0 || actor.state.lungeTimer > 0 || actor.diveTimer > 0;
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
          this.spawnEnemyQuip(
            actor.sprite.x,
            actor.sprite.y - 106,
            pickEnemyQuip(actor.state.kind, 'death', this.killCount),
            '#ffe484',
          );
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

    // 2. Persistent Skeletons, Skull, Severed Body Parts, Bones & Coiled Guts with real 2D bounce/roll/friction physics!
    const safeGroundY = FLOOR_Y;
    const persistentParts: Array<{
      key: string;
      scale: number;
      count: number;
      restitution: number;
      friction: number;
    }> = [
      { key: 'gore-skull', scale: 1.35, count: 1, restitution: 0.48, friction: 0.42 },
      { key: 'gore-ribcage', scale: 1.45, count: 1, restitution: 0.34, friction: 0.62 },
      { key: 'gore-bone', scale: 1.25, count: 4, restitution: 0.5, friction: 0.38 },
      { key: 'gore-guts', scale: 1.3, count: 3, restitution: 0.18, friction: 0.82 },
      { key: 'gore-meat', scale: 1.3, count: 4, restitution: 0.32, friction: 0.64 },
      { key: 'gore-gib', scale: 1.2, count: 8, restitution: 0.42, friction: 0.52 },
    ];

    for (const part of persistentParts) {
      for (let i = 0; i < part.count; i++) {
        const startX = x + Phaser.Math.Between(-14, 14);
        const startY = y + Phaser.Math.Between(-16, 10);
        const sprite = this.add
          .image(startX, startY, part.key)
          .setScale(part.scale * Phaser.Math.FloatBetween(0.88, 1.15))
          .setAngle(Phaser.Math.Between(0, 360))
          .setDepth(15);

        const vx = exitDir * Phaser.Math.Between(90, 295) + Phaser.Math.Between(-140, 140);
        const vy = -Phaser.Math.Between(210, 440);
        const body: CarcassBody = {
          x: startX,
          y: startY,
          vx,
          vy,
          angle: sprite.angle,
          angVel: Phaser.Math.Between(-560, 560),
          restitution: part.restitution,
          friction: part.friction,
          groundY: safeGroundY - Phaser.Math.Between(3, 8),
          bounces: 0,
          resting: false,
        };
        this.gorePieces.push({ sprite, body, bloodTrailTimer: 0.05 });
      }
    }

    // 3. Wide persistent crimson blood pool on the ground beneath the kill
    this.goreDecals.fillStyle(0x5e070b, 0.95);
    this.goreDecals.fillRect(x - 46, safeGroundY - 5, 92, 6);
    this.goreDecals.fillStyle(0xa8121a, 0.95);
    this.goreDecals.fillRect(x - 34, safeGroundY - 6, 68, 4);
    this.goreDecals.fillStyle(0xd92626, 0.92);
    this.goreDecals.fillRect(x - 18, safeGroundY - 7, 36, 3);

    // 4. Spawn buzzing savannah flies orbiting the fresh blood pool & bones!
    this.spawnCorpseFlies(x, safeGroundY, Phaser.Math.Between(6, 8));
  }

  private stepCarcasses(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const pvx = this.ctrl.vx;

    for (const piece of this.gorePieces) {
      if (!piece.sprite.active) continue;
      const b = piece.body;

      // Running, dashing, or rolling past fallen carcasses kicks them physically!
      if (
        Math.abs(pvx) > 125 &&
        Math.abs(px - b.x) < 26 &&
        Math.abs(py - b.y) < 30 &&
        Math.abs(b.vx) < Math.abs(pvx) * 0.65
      ) {
        const kickDir = Math.sign(pvx);
        applyCarcassImpulse(
          b,
          kickDir * Phaser.Math.Between(110, 210),
          -Phaser.Math.Between(85, 165),
          kickDir * Phaser.Math.Between(220, 420),
        );
      }

      const res = stepCarcassBody(b, dt, WORLD_WIDTH);
      piece.sprite.setPosition(b.x, b.y);
      piece.sprite.setAngle(b.angle);

      if (res.bounced) {
        const smearW = Math.min(26, Math.max(10, Math.round(res.impactSpeed * 0.06)));
        this.goreDecals.fillStyle(0x7a0b10, 0.88);
        this.goreDecals.fillRect(b.x - smearW / 2, FLOOR_Y - 4, smearW, 4);
        if (res.impactSpeed > 150) {
          this.spawnBloodSpray(b.x, b.y - 4, b.vx >= 0 ? 1 : -1, 3);
        }
      }

      // Drips trailing blood droplets while tumbling fast through the air
      if (!b.resting && Math.hypot(b.vx, b.vy) > 220) {
        piece.bloodTrailTimer -= dt;
        if (piece.bloodTrailTimer <= 0) {
          piece.bloodTrailTimer = 0.065;
          const drop = this.add.image(b.x, b.y, 'gore-drop').setDepth(9);
          this.tweens.add({
            targets: drop,
            y: FLOOR_Y - 2,
            alpha: 0,
            duration: 240,
            onComplete: () => drop.destroy(),
          });
        }
      }
    }
  }

  private spawnCorpseFlies(x: number, groundY: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const anchorX = x + Phaser.Math.Between(-36, 36);
      const anchorY = groundY - Phaser.Math.Between(8, 28);
      const sprite = this.add
        .sprite(anchorX, anchorY, 'gore-fly-sheet', 0)
        .setDepth(15)
        .setAlpha(0);
      sprite.play('gore-fly-buzz');
      this.tweens.add({
        targets: sprite,
        alpha: 0.92,
        delay: Phaser.Math.Between(220, 680),
        duration: 280,
      });
      this.corpseFlies.push({
        sprite,
        anchorX,
        anchorY,
        phase: Math.random() * Math.PI * 2,
        freqX: Phaser.Math.FloatBetween(3.2, 6.2),
        freqY: Phaser.Math.FloatBetween(4.5, 8.2),
        radX: Phaser.Math.FloatBetween(12, 30),
        radY: Phaser.Math.FloatBetween(6, 16),
        scatterY: 0,
      });
    }
  }

  private stepCorpseFlies(dt: number): void {
    for (const fly of this.corpseFlies) {
      if (!fly.sprite.active) continue;
      fly.phase += dt;
      if (fly.scatterY > 0) {
        fly.scatterY = Math.max(0, fly.scatterY - dt * 55);
      }
      const prevX = fly.sprite.x;
      const nx = fly.anchorX + Math.sin(fly.phase * fly.freqX) * fly.radX;
      const ny =
        fly.anchorY -
        fly.scatterY +
        Math.cos(fly.phase * fly.freqY) * fly.radY +
        Math.sin(fly.phase * 13) * 1.5;
      fly.sprite.setPosition(nx, ny);
      fly.sprite.setFlipX(nx < prevX);
    }
  }

  private spawnEnemyQuip(x: number, y: number, line: string, color = '#fff4c2'): void {
    const t = this.add
      .text(x, y, `"${line}"`, {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        backgroundColor: '#16100ccc',
        padding: { x: 5, y: 2 },
        stroke: '#0d0907',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.tweens.add({
      targets: t,
      y: y - 22,
      alpha: 0,
      delay: 780,
      duration: 420,
      onComplete: () => t.destroy(),
    });
  }

  private spawnSliceHitmark(x: number, y: number, isFinisher: boolean): void {
    const mark = this.add
      .sprite(x, y, 'slice-hitmark-sheet', 0)
      .setDepth(18)
      .setScale(isFinisher ? 1.45 : 1.0)
      .setAngle(Phaser.Math.Between(-22, 22));
    mark.play('slice-hitmark-anim');
    mark.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => mark.destroy());
  }

  private animateHeroWeapon(
    motion: WeaponMotion,
    dir: -1 | 1,
    duration: number,
    isFinisher: boolean,
  ): void {
    const meleeProfile = getHeroMeleeProfile(this.profile.id);
    this.tweens.killTweensOf(this.bladeSprite);
    const baseOffsetX = dir * (this.profile.id === 'tembo' ? 22 : 14);
    const baseOffsetY = this.profile.id === 'tembo' ? -46 : -34;
    const baseScale = isFinisher ? 1.28 : 1.1;

    this.bladeSprite
      .setTexture(meleeProfile.weaponTexture)
      .setVisible(true)
      .setFlipX(dir === -1)
      .setOrigin(dir === -1 ? 0.82 : 0.18, 0.5)
      .setPosition(this.player.x + baseOffsetX, this.player.y + baseOffsetY)
      .setScale(baseScale);

    if (motion === 'thrust') {
      const thrustDist = isFinisher ? 44 : 32;
      this.bladeSprite.setAngle(dir === 1 ? -4 : 4);
      const state = { ext: 0 };
      this.tweens.add({
        targets: state,
        ext: thrustDist,
        duration: Math.round(duration * 0.55),
        yoyo: true,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          if (this.bladeSprite.visible) {
            this.bladeSprite.setPosition(
              this.player.x + baseOffsetX + dir * state.ext,
              this.player.y + baseOffsetY,
            );
          }
        },
        onComplete: () => {
          if (!this.sliceState.active) this.bladeSprite.setVisible(false);
        },
      });
      return;
    }

    let startDeg = -75;
    let endDeg = 70;
    if (motion === 'slash_up') {
      startDeg = 75;
      endDeg = -80;
    } else if (motion === 'slam') {
      startDeg = -115;
      endDeg = 95;
    } else if (motion === 'spin') {
      startDeg = -45;
      endDeg = 315;
    } else if (motion === 'x_cross') {
      startDeg = -95;
      endDeg = 95;
    }

    this.bladeSprite.setAngle(dir === 1 ? startDeg : -startDeg);
    this.tweens.add({
      targets: this.bladeSprite,
      angle: dir === 1 ? endDeg : -endDeg,
      duration,
      ease: motion === 'slam' ? 'Quart.easeIn' : 'Cubic.easeOut',
      onUpdate: () => {
        if (this.bladeSprite.visible) {
          this.bladeSprite.setPosition(this.player.x + baseOffsetX, this.player.y + baseOffsetY);
        }
      },
      onComplete: () => {
        if (!this.sliceState.active) this.bladeSprite.setVisible(false);
      },
    });
  }

  private performKnifeChop(): void {
    const dir = this.ctrl.facing;
    const heroId = this.profile.id;
    const meleeProfile = getHeroMeleeProfile(heroId);
    const comboRes = advanceHeroMelee(this.sliceState, heroId, dir);
    if (!comboRes) return;

    if (comboRes.kind === 'chain') {
      this.meleeCooldown = 0.28;
      this.gunSprite.setVisible(false);
      this.spawnCallout(
        this.player.x,
        this.player.y - 94,
        `${meleeProfile.chainName}!`,
        meleeProfile.accentHex,
      );
      this.executeSliceStrike(comboRes.strike);
      return;
    }

    const move = comboRes.move;
    this.meleeCooldown = move.cooldown;
    this.executeHeroMeleeMove(move, dir, false);
  }

  private executeSliceStrike(strike: SliceStrikeEvent): void {
    this.spawnAfterimage();
    this.executeHeroMeleeMove(strike.move, strike.facing, strike.isFinisher);
  }

  private executeHeroMeleeMove(move: MeleeMoveSpec, dir: -1 | 1, isFinisher: boolean): void {
    const meleeProfile = getHeroMeleeProfile(this.profile.id);
    this.slicePoseTimer = Math.max(0.15, move.cooldown * 0.8);
    this.sfx.play('dash', isFinisher ? 0.86 : 0.68, 25, move.detuneOffset);

    // Hero lunge pose + weapon-weighted squash-and-stretch punch
    this.player.play(`${this.profile.id}-dash`, true);
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    // Crisp aerial hover-stall during mid-air combat so Jalia & squad can dogfight Vultures cleanly!
    if (!playerBody.blocked.down) {
      const hoverLift = this.profile.id === 'jalia' ? -135 : -75;
      this.ctrl.vy = Math.min(this.ctrl.vy, hoverLift);
    }
    this.tweens.killTweensOf(this.player);
    this.player.setScale(isFinisher ? 1.2 : 1.12, isFinisher ? 0.86 : 0.92);
    this.tweens.add({
      targets: this.player,
      scaleX: 1,
      scaleY: 1,
      duration: 115,
      ease: 'Back.easeOut',
    });

    // Unique weapon animation for this hero's weapon class
    const animDur = isFinisher ? 150 : Math.max(90, Math.round(move.cooldown * 580));
    this.animateHeroWeapon(move.motion, dir, animDur, isFinisher);

    // Unique multi-frame weapon VFX animation
    const offsetX = move.motion === 'thrust' ? 54 : isFinisher ? 50 : 38;
    const offsetY = this.profile.id === 'tembo' ? -44 : -36;
    const slashX = this.player.x + dir * offsetX;
    const slashY = this.player.y + offsetY;
    const slash = this.add
      .sprite(slashX, slashY, move.vfxSheet, move.vfxFrame)
      .setDepth(17)
      .setFlipX(dir === -1)
      .setScale(move.vfxScale);
    slash.play(move.vfxAnim);
    this.tweens.add({
      targets: slash,
      x: slashX + dir * (move.motion === 'thrust' ? 38 : isFinisher ? 30 : 18),
      scaleX: move.vfxScale * 1.16,
      scaleY: move.vfxScale * 1.08,
      alpha: 0,
      duration: isFinisher ? 200 : 130,
      ease: 'Quad.easeOut',
      onComplete: () => slash.destroy(),
    });

    if (isFinisher) {
      this.cameras.main.shake(move.aoeRadius ? 150 : 95, move.aoeRadius ? 0.01 : 0.006);
      this.spawnSparks(slashX + dir * 16, slashY, meleeProfile.sparkColor, 12);
    }

    // Special AoE blast / seismic shockwave for Mosi's Demo Breaker & Tembo's Earthshaker
    if (move.aoeRadius && move.aoeRadius > 0) {
      const blastX = this.player.x + dir * 56;
      const blastY = this.player.y - 14;
      if (this.profile.id === 'mosi') {
        this.triggerExplosion(blastX, blastY, move.aoeRadius * 0.78);
      } else {
        this.sfx.play('explosion', 0.85, 40, -180);
        this.spawnDust(blastX, this.player.y - 4, 14);
        const quake = this.add
          .ellipse(blastX, this.player.y - 8, move.aoeRadius * 1.4, 38, 0xa7c97e, 0.58)
          .setStrokeStyle(3, 0xfff4c2)
          .setDepth(15);
        this.tweens.add({
          targets: quake,
          scaleX: 1.45,
          scaleY: 0.7,
          alpha: 0,
          duration: 240,
          ease: 'Quad.easeOut',
          onComplete: () => quake.destroy(),
        });
      }
    }

    this.applyMeleeSlashHits(
      dir,
      move.reachX,
      move.reachY,
      move.damage,
      move.knockbackX,
      move.piercesShield,
      isFinisher,
      move.label,
      move.launchY,
      meleeProfile.chainName,
    );
  }

  private applyMeleeSlashHits(
    dir: -1 | 1,
    reachX: number,
    reachY: number,
    damage: number,
    knockbackX: number,
    piercesShield: boolean,
    isFinisher: boolean,
    hitLabel: string,
    launchY?: number,
    chainName = 'SLICE & DICE',
  ): void {
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const isAirborne = !playerBody.blocked.down;
    const effectiveReachY = isAirborne ? reachY + 30 : reachY;

    // Check melee hit against enemies in front of hero
    for (const actor of this.enemies) {
      if (!actor.state.alive) continue;
      const dx = actor.sprite.x - this.player.x;
      const dy = Math.abs(actor.sprite.y - this.player.y);
      const inFront = Math.sign(dx) === dir || Math.abs(dx) < 38;
      if (inFront && Math.abs(dx) <= reachX && dy <= effectiveReachY) {
        const arch = ENEMY_ARCHETYPES[actor.state.kind];
        const res = applyEnemyDamage(actor.state, damage, dir, piercesShield);

        // Aerial dogfight boost: Jalia refreshes a wing-flap & gets a buoyant lift on mid-air hits!
        if (isAirborne && this.profile.id === 'jalia') {
          this.ctrl.airJumpsLeft = Math.min(
            this.profile.movement.maxAirJumps,
            this.ctrl.airJumpsLeft + 1,
          );
          this.ctrl.vy = Math.min(this.ctrl.vy, -195);
        }

        if (res.blocked) {
          this.sfx.play('shield_clang', 0.75);
          this.spawnSparks(actor.sprite.x - dir * 14, actor.sprite.y - 36, 0xc7d3db, 8);
          this.spawnCallout(actor.sprite.x, actor.sprite.y - 80, 'SHIELD!', '#c7d3db');
          continue;
        }

        this.sfx.play('blood_hit', isFinisher ? 0.92 : 0.78, 35, isFinisher ? -60 : 80);
        this.spawnSliceHitmark(actor.sprite.x, actor.sprite.y - 36, isFinisher);
        this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, dir, isFinisher ? 22 : 14);
        actor.sprite.setVelocityX(dir * knockbackX);
        if (launchY && !arch.flying) {
          actor.sprite.setVelocityY(launchY);
        }
        actor.sprite.play(`enemy-${actor.state.kind}-hurt`, true);
        this.cameras.main.shake(isFinisher ? 110 : 55, isFinisher ? 0.008 : 0.004);

        if (res.defeated) {
          this.killCount += 1;
          this.registry.set('kills', this.killCount);
          if (this.hitStopTimer <= 0) {
            this.hitStopTimer = isFinisher ? 0.08 : 0.055;
          }
          this.sfx.play('gore_kill', 0.95);
          this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, dir);
          this.spawnEnemyQuip(
            actor.sprite.x,
            actor.sprite.y - 106,
            pickEnemyQuip(actor.state.kind, 'death', this.killCount),
            '#ffb3a7',
          );
          this.spawnCallout(
            actor.sprite.x,
            actor.sprite.y - 84,
            `${arch.name} ${chainName}D!`,
            '#ff3b3b',
          );
          this.cameras.main.shake(160, 0.01);
          actor.sprite.disableBody(true, true);
          actor.hpBg.setVisible(false);
          actor.hpFill.setVisible(false);
          actor.nameText.setVisible(false);
          actor.alertText.setVisible(false);
        } else {
          this.spawnCallout(
            actor.sprite.x,
            actor.sprite.y - 80,
            hitLabel,
            isFinisher ? '#fff4c2' : '#ff6b6b',
          );
        }
      }
    }

    // Slice fuel barrels to detonate them!
    for (const barrel of this.barrels) {
      if (!barrel.active) continue;
      const dx = barrel.x - this.player.x;
      const dy = Math.abs(barrel.y - (this.player.y - 24));
      const inFront = Math.sign(dx) === dir || Math.abs(dx) < 28;
      if (inFront && Math.abs(dx) <= reachX && dy <= reachY) {
        this.detonateFuelBarrel(barrel);
      }
    }

    // Strike Savannah Conduit Totems with melee to flip their linked circuit!
    if (!this.puzzle.solved) {
      for (const totem of this.totems) {
        const dx = totem.x - this.player.x;
        const dy = Math.abs(totem.y - 28 - (this.player.y - 30));
        const inFront = Math.sign(dx) === dir || Math.abs(dx) < 34;
        if (inFront && Math.abs(dx) <= reachX && dy <= 88) {
          this.activateConduitTotem(totem.index);
          break;
        }
      }
    }

    // Also let hero chop fallen skeleton/guts/body pieces with real physical launch impulses!
    for (const piece of this.gorePieces) {
      if (!piece.sprite.active) continue;
      const b = piece.body;
      const dx = b.x - this.player.x;
      if (Math.abs(dx) <= reachX && Math.abs(b.y - (this.player.y - 12)) <= 68) {
        this.sfx.play('blood_hit', 0.45, 80);
        this.spawnBloodSpray(b.x, b.y - 6, dir, 5);
        // Scatter any buzzing flies near the chopped gore!
        for (const fly of this.corpseFlies) {
          if (Math.abs(fly.anchorX - b.x) <= 85) {
            fly.scatterY = Phaser.Math.Between(36, 68);
          }
        }
        applyCarcassImpulse(
          b,
          dir * Phaser.Math.Between(190, 340),
          -Phaser.Math.Between(210, 360),
          dir * Phaser.Math.Between(380, 680),
        );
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
      if (actor.animLockTimer > 0) {
        actor.animLockTimer = Math.max(0, actor.animLockTimer - dt);
      }
      if (actor.diveTimer > 0) {
        actor.diveTimer = Math.max(0, actor.diveTimer - dt);
      }
      if (actor.turnCooldown > 0) {
        actor.turnCooldown = Math.max(0, actor.turnCooldown - dt);
      }

      const dxToPlayer = this.player.x - sp.x;
      const dyToPlayer = this.player.y - 36 - (sp.y - 40);
      const dist = Math.hypot(dxToPlayer, dyToPlayer);
      const seesPlayer = dist < arch.sightRange && Math.abs(dyToPlayer) < 240;

      // Patrol bounds apply only while idle/patrolling (once engaged, enemies pursue freely across the battlefield!)
      if (!seesPlayer) {
        if (sp.x <= st.patrolMinX && st.facing !== 1 && actor.turnCooldown <= 0) {
          st.facing = 1;
          actor.turnCooldown = 0.22;
        }
        if (sp.x >= st.patrolMaxX && st.facing !== -1 && actor.turnCooldown <= 0) {
          st.facing = -1;
          actor.turnCooldown = 0.22;
        }
      } else {
        if (sp.x <= 48 && st.facing !== 1) st.facing = 1;
        if (sp.x >= WORLD_WIDTH - 48 && st.facing !== -1) st.facing = -1;
      }

      // Crisp SPOTTED! reaction + enemy quip the first time an enemy locks onto the player
      if (seesPlayer && !actor.spottedPlayer) {
        actor.spottedPlayer = true;
        if (Math.abs(dxToPlayer) > 24) {
          st.facing = dxToPlayer >= 0 ? 1 : -1;
          actor.turnCooldown = 0.3;
        }
        actor.animLockTimer = 0.26;
        sp.play(`enemy-${st.kind}-spot`, true);
        sp.setScale(0.92, 1.14);
        this.spawnEnemyQuip(
          sp.x,
          sp.y - (arch.frameHeight > 96 ? 124 : 104),
          pickEnemyQuip(st.kind, 'spot', st.id + actor.attackCounter),
          '#fff4c2',
        );
      } else if (!seesPlayer && dist > arch.sightRange * 1.25) {
        actor.spottedPlayer = false;
      }

      // Turn toward player ONLY with deadzone & turn cooldown (prevents rapid spinning on overlap!)
      const canTurnNow =
        seesPlayer &&
        actor.chargeTimer <= 0 &&
        actor.diveTimer <= 0 &&
        st.lungeTimer <= 0 &&
        !actor.leapSlamActive &&
        actor.animLockTimer <= 0 &&
        !(arch.frontalShield && st.fireCooldown > 0.6);
      const turnRes = resolveEnemyFacing(st.facing, dxToPlayer, canTurnNow, actor.turnCooldown, 44);
      if (turnRes.turned) {
        st.facing = turnRes.facing;
        actor.turnCooldown = 0.32;
      }

      sp.setFlipX(st.facing === -1);
      actor.bobPhase += dt * (arch.flying ? 5.2 : 8.4);

      // Croc Infiltrator stealth camouflage while stalking (uncloaks on lunge/attack/hit)
      if (st.kind === 'croc') {
        const cloaked = st.telegraphTimer <= 0 && st.lungeTimer <= 0 && st.hitFlashTimer <= 0;
        sp.setAlpha(Phaser.Math.Linear(sp.alpha, cloaked ? 0.52 : 1.0, Math.min(1, dt * 10)));
      }

      // Target secondary-motion pose (smoothly lerped below for fluid squash/stretch & lean!)
      let targetAngle = 0;
      let targetScaleX = 1;
      let targetScaleY = 1;

      // Movement & kinetic stride/swoop/telegraph staging
      if (arch.flying) {
        if (actor.diveTimer > 0) {
          // Vulture high-speed Talon Dive swoop toward player!
          const diveSpeed = 330;
          body.setVelocityX(st.facing * diveSpeed);
          actor.baseY += (FLOOR_Y - 64 - actor.baseY) * Math.min(1, dt * 6.5);
          sp.y = actor.baseY;
          targetAngle = st.facing * 20;
          targetScaleX = 1.14;
          targetScaleY = 0.9;
          actor.dustTimer -= dt;
          if (actor.dustTimer <= 0) {
            actor.dustTimer = 0.055;
            this.spawnEnemyAfterimage(sp, 0xf6c95e);
          }
          if (actor.diveTimer <= 0.04) {
            actor.targetY = Phaser.Math.Between(FLOOR_Y - 265, FLOOR_Y - 175);
          }
        } else {
          actor.baseY += (actor.targetY - actor.baseY) * Math.min(1, dt * 2.4);
          const vx = st.telegraphTimer > 0 ? 0 : st.facing * arch.patrolSpeed;
          body.setVelocityX(vx);
          sp.y = actor.baseY + Math.sin(actor.bobPhase) * 14;
          targetAngle =
            st.telegraphTimer > 0
              ? -st.facing * 4
              : st.facing * (vx !== 0 ? 5 : 0) + Math.cos(actor.bobPhase) * 3.5;
        }
      } else if (actor.chargeTimer > 0) {
        const chargeSpeed = st.kind === 'buffalo' ? 305 : 275;
        body.setVelocityX(st.facing * chargeSpeed);
        targetAngle = st.facing * 10;
        targetScaleX = 1.08;
        targetScaleY = 0.94;
        actor.dustTimer -= dt;
        if (actor.dustTimer <= 0) {
          actor.dustTimer = 0.06;
          this.spawnDust(sp.x - st.facing * 16, sp.y - 4, 3);
          this.spawnEnemyAfterimage(sp, 0xff8a3d);
        }
        // Stop charge cleanly at world edges
        if ((st.facing === -1 && sp.x <= 52) || (st.facing === 1 && sp.x >= WORLD_WIDTH - 52)) {
          actor.chargeTimer = 0;
        }
      } else if (actor.leapSlamActive) {
        if (!body.blocked.down) {
          actor.wasAirborne = true;
          targetAngle = st.facing * (body.velocity.y < 0 ? -12 : 16);
          targetScaleX = body.velocity.y < 0 ? 0.9 : 1.08;
          targetScaleY = body.velocity.y < 0 ? 1.14 : 0.92;
          actor.dustTimer -= dt;
          if (actor.dustTimer <= 0) {
            actor.dustTimer = 0.055;
            this.spawnEnemyAfterimage(sp, 0xff5238);
          }
        } else if (actor.wasAirborne) {
          actor.leapSlamActive = false;
          actor.wasAirborne = false;
          actor.animLockTimer = 0.22;
          body.setVelocityX(0);
          sp.setScale(1.24, 0.78);
          this.triggerEnemyGroundSlam(sp.x, sp.y, st.kind === 'hyena' ? 88 : 112);
        }
      } else if (st.lungeTimer > 0) {
        body.setVelocityX(st.facing * 315);
        targetAngle = st.facing * 14;
        targetScaleX = 1.14;
        targetScaleY = 0.9;
        actor.dustTimer -= dt;
        if (actor.dustTimer <= 0) {
          actor.dustTimer = 0.05;
          this.spawnEnemyAfterimage(sp, 0xff4747);
        }
      } else if (st.hitFlashTimer > 0) {
        targetAngle = -st.facing * 12;
        targetScaleX = 0.9;
        targetScaleY = 1.12;
      } else if (st.telegraphTimer > 0) {
        // Distinct anticipation pose per incoming attack!
        body.setVelocityX(0);
        const atk = actor.pendingAttack;
        if (atk === 'frag_grenade' || atk === 'flame_arc' || atk === 'gas_trap' || atk === 'mortar_barrage') {
          // Wind-back arm & torso before throwing!
          targetAngle = -st.facing * 11;
          targetScaleX = 0.94;
          targetScaleY = 1.07;
        } else if (atk === 'lunge_bite' || atk === 'leap_slam' || atk === 'horn_charge' || atk === 'shield_rampage') {
          // Low crouch coil before pouncing or charging!
          targetAngle = st.facing * 7;
          targetScaleX = 1.14;
          targetScaleY = 0.86;
        } else {
          // Braced aiming stance before gunfire
          targetAngle = -st.facing * 4;
          targetScaleX = 1.03;
          targetScaleY = 0.97;
        }
      } else {
        // Hold ground cleanly at close combat range instead of overlapping or moonwalking in place
        const overlappingPlayer = !arch.flying && Math.abs(dxToPlayer) < 48 && Math.abs(dyToPlayer) < 76;
        const moveVx =
          actor.animLockTimer > 0 || overlappingPlayer ? 0 : st.facing * arch.patrolSpeed;
        body.setVelocityX(moveVx);
        if (Math.abs(moveVx) > 5) {
          // Smooth stride sway & subtle grounded squash-stretch bounce
          const stride = Math.sin(actor.bobPhase);
          targetAngle = stride * 2.6;
          targetScaleX = 1 + Math.abs(stride) * 0.03;
          targetScaleY = 1 - Math.abs(stride) * 0.03;
          actor.stepDustTimer -= dt;
          if (actor.stepDustTimer <= 0 && body.blocked.down) {
            actor.stepDustTimer = 0.34;
            this.spawnDust(sp.x - st.facing * 8, sp.y - 2, 1);
          }
        }
      }

      // Smoothly interpolate angle & squash/stretch every frame (zero jarring snaps!)
      const lerpK = Math.min(1, dt * 16);
      sp.setAngle(Phaser.Math.Linear(sp.angle, targetAngle, lerpK));
      sp.setScale(
        Phaser.Math.Linear(sp.scaleX, targetScaleX, lerpK),
        Phaser.Math.Linear(sp.scaleY, targetScaleY, lerpK),
      );

      // Telegraph & varied archetype attack selection
      if (st.telegraphTimer > 0) {
        st.telegraphTimer -= dt;
        actor.alertText.setVisible(true);
        actor.alertText.setScale(1 + Math.sin(this.time.now * 0.03) * 0.16);
        const atk = actor.pendingAttack;
        const telegraphAnim =
          atk === 'frag_grenade' || atk === 'flame_arc' || atk === 'gas_trap' || atk === 'mortar_barrage'
            ? `enemy-${st.kind}-spot`
            : `enemy-${st.kind}-spot`;
        if (sp.anims.currentAnim?.key !== telegraphAnim) {
          sp.play(telegraphAnim, true);
        }
        if (st.kind === 'vulture' && atk === 'sniper_shot') {
          this.laserGraphics.lineStyle(2, 0xff3b3b, 0.78);
          this.laserGraphics.lineBetween(sp.x, sp.y - 42, this.player.x, this.player.y - 36);
        }
        if (st.telegraphTimer <= 0) {
          actor.alertText.setVisible(false);
          actor.attackCounter += 1;
          const chosen =
            actor.pendingAttack ??
            pickEnemyAttack(st.kind, dist, dyToPlayer, actor.attackCounter, actor.lastAttack);
          actor.lastAttack = chosen;
          actor.pendingAttack = null;
          this.executeEnemyAttack(actor, chosen, dxToPlayer, dyToPlayer);
          st.fireCooldown = st.kind === 'hyena' ? 1.25 : arch.fireCooldown;
        }
      } else {
        st.fireCooldown = Math.max(0, st.fireCooldown - dt);
        if (seesPlayer && st.fireCooldown <= 0 && actor.chargeTimer <= 0 && !actor.leapSlamActive) {
          actor.pendingAttack = pickEnemyAttack(
            st.kind,
            dist,
            dyToPlayer,
            actor.attackCounter,
            actor.lastAttack,
          );
          const isHeavy =
            actor.pendingAttack === 'lunge_bite' ||
            actor.pendingAttack === 'leap_slam' ||
            actor.pendingAttack === 'horn_charge' ||
            actor.pendingAttack === 'shield_rampage';
          actor.alertText.setText(isHeavy ? '!!' : '!');
          actor.alertText.setColor(
            actor.pendingAttack === 'flame_arc'
              ? '#ff8a3d'
              : actor.pendingAttack === 'frag_grenade' || actor.pendingAttack === 'mortar_barrage'
                ? '#f6c95e'
                : '#ff4d4d',
          );
          // Brief barrel/fuse glint spark at telegraph start so players read the move immediately
          const glintColor =
            actor.pendingAttack === 'flame_arc'
              ? 0xff8a3d
              : actor.pendingAttack === 'frag_grenade'
                ? 0xf6c95e
                : 0xff5238;
          this.spawnSparks(sp.x + st.facing * 20, sp.y - 44, glintColor, 4);
          st.telegraphTimer = arch.telegraphTime;
        } else if (
          st.hitFlashTimer <= 0 &&
          actor.animLockTimer <= 0 &&
          st.lungeTimer <= 0 &&
          actor.chargeTimer <= 0 &&
          actor.diveTimer <= 0 &&
          !actor.leapSlamActive
        ) {
          const isMoving = arch.flying || Math.abs(body.velocity.x) > 8;
          const desiredAnim = isMoving ? `enemy-${st.kind}-walk` : `enemy-${st.kind}-spot`;
          if (sp.anims.currentAnim?.key !== desiredAnim || (isMoving && !sp.anims.isPlaying)) {
            sp.play(desiredAnim, true);
          }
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
    this.stepFirePatches(dt);
    this.stepCorpseFlies(dt);
    this.stepCarcasses(dt);
  }

  private executeEnemyAttack(
    actor: EnemyActor,
    attack: EnemyAttackId,
    dx: number,
    dy: number,
  ): void {
    const st = actor.state;
    const sp = actor.sprite;
    const body = sp.body as Phaser.Physics.Arcade.Body;
    const arch = ENEMY_ARCHETYPES[st.kind];

    // Bark a punchy combat quip every 2nd attack!
    if (actor.attackCounter % 2 === 1) {
      this.spawnEnemyQuip(
        sp.x,
        sp.y - (arch.frameHeight > 96 ? 128 : 108),
        pickEnemyQuip(st.kind, 'attack', actor.attackCounter + st.id),
        '#f6d58e',
      );
    }

    switch (attack) {
      case 'tail_whip': {
        actor.animLockTimer = 0.36;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(1.22, 0.86);
        sp.setAngle(st.facing * 18);
        this.sfx.play('dash', 0.72, 40, -180);
        this.spawnCallout(sp.x, sp.y - 88, 'TAIL WHIP!', '#4be35d');
        const whip = this.add
          .image(sp.x + st.facing * 32, sp.y - 32, 'enemy-claw-slash')
          .setDepth(16)
          .setTint(0x4be35d)
          .setFlipX(st.facing === -1)
          .setScale(1.35);
        this.tweens.add({
          targets: whip,
          x: whip.x + st.facing * 26,
          alpha: 0,
          scale: 1.6,
          duration: 210,
          onComplete: () => whip.destroy(),
        });
        this.applyEnemyCloseHit(sp.x, sp.y - 32, st.facing, 118, 76, 260, 'WHIPPED!');
        break;
      }

      case 'gore_bash': {
        st.lungeTimer = 0.32;
        actor.animLockTimer = 0.36;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(1.2, 0.88);
        this.sfx.play('dash', 0.78, 30, -240);
        this.spawnDust(sp.x - st.facing * 14, sp.y - 4, 8);
        this.spawnCallout(
          sp.x,
          sp.y - 104,
          st.kind === 'rhino' ? 'SHIELD BASH!' : 'GORE BASH!',
          '#ff6e2e',
        );
        this.cameras.main.shake(80, 0.005);
        this.applyEnemyCloseHit(sp.x, sp.y - 42, st.facing, 116, 86, 320, 'BASHED!');
        break;
      }

      case 'hammer_smash': {
        actor.animLockTimer = 0.44;
        sp.play(`enemy-${st.kind}-throw`, true);
        sp.setScale(1.25, 0.8);
        this.spawnCallout(sp.x, sp.y - 114, 'HAMMER SMASH!', '#ff5238');
        this.triggerEnemyGroundSlam(sp.x + st.facing * 42, sp.y, 128);
        break;
      }

      case 'dive_talon': {
        actor.diveTimer = 0.56;
        actor.animLockTimer = 0.56;
        sp.play(`enemy-${st.kind}-lunge`, true);
        this.sfx.play('dash', 0.72, 40, 140);
        this.spawnCallout(sp.x, sp.y - 84, 'TALON DIVE!', '#f6d58e');
        const slash = this.add
          .image(sp.x + st.facing * 24, sp.y - 24, 'enemy-claw-slash')
          .setDepth(16)
          .setFlipX(st.facing === -1)
          .setScale(1.25);
        this.tweens.add({
          targets: slash,
          x: slash.x + st.facing * 64,
          y: slash.y + 42,
          alpha: 0,
          duration: 260,
          onComplete: () => slash.destroy(),
        });
        break;
      }

      case 'lunge_bite': {
        st.lungeTimer = 0.34;
        actor.animLockTimer = 0.38;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(1.18, 0.88);
        if (body.blocked.down) body.setVelocityY(-185);
        this.sfx.play('dash', 0.65, 50, -120);
        this.spawnDust(sp.x - st.facing * 12, sp.y - 4, 5);
        this.spawnCallout(
          sp.x,
          sp.y - 88,
          st.kind === 'croc' ? 'AMBUSH!' : 'SAVAGE LUNGE!',
          st.kind === 'croc' ? '#4be35d' : '#ff5238',
        );
        // Crimson claw slash arc right in front of the lunging enemy
        const claw = this.add
          .image(sp.x + st.facing * 26, sp.y - 36, 'enemy-claw-slash')
          .setDepth(15)
          .setFlipX(st.facing === -1)
          .setScale(1.1);
        this.tweens.add({
          targets: claw,
          x: claw.x + st.facing * 42,
          alpha: 0,
          scale: 1.35,
          duration: 210,
          ease: 'Quad.easeOut',
          onComplete: () => claw.destroy(),
        });
        break;
      }

      case 'leap_slam': {
        actor.leapSlamActive = true;
        actor.wasAirborne = false;
        actor.animLockTimer = 0.55;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(0.86, 1.2);
        this.spawnDust(sp.x, sp.y - 4, 6);
        const jumpVx = Phaser.Math.Clamp(dx * 1.45, -290, 290);
        body.setVelocity(jumpVx, -445);
        this.sfx.play('jump', 0.65, 40, -160);
        this.spawnCallout(sp.x, sp.y - 94, 'LEAP SLAM!', '#ff6e2e');
        break;
      }

      case 'spread_burst': {
        actor.animLockTimer = 0.3;
        this.playEnemyShootEffects(actor, sp.x + st.facing * 24, sp.y - 42);
        this.spawnCallout(sp.x, sp.y - 88, 'SPREAD SHOT!', '#f6c95e');
        this.fireEnemySpread(sp.x + st.facing * 22, sp.y - 42, dx, dy, 3, 28, 300);
        break;
      }

      case 'rapid_burst': {
        const shots = st.kind === 'buffalo' ? 4 : 3;
        actor.animLockTimer = shots * 0.11 + 0.16;
        this.spawnCallout(sp.x, sp.y - 88, 'BURST FIRE!', '#ff8a6b');
        this.fireEnemyAimedBurst(
          actor,
          sp.x + st.facing * 22,
          sp.y - 42,
          dx,
          dy,
          shots,
          st.kind === 'buffalo' ? 320 : 300,
        );
        break;
      }

      case 'frag_grenade': {
        actor.animLockTimer = 0.34;
        sp.play(`enemy-${st.kind}-throw`, true);
        sp.setAngle(st.facing * 12);
        sp.setScale(1.12, 0.92);
        this.launchArcProjectile(
          sp.x + st.facing * 16,
          sp.y - 44,
          this.player.x,
          this.player.y - 12,
          'grenade',
        );
        this.spawnCallout(sp.x, sp.y - 88, 'FRAG OUT!', '#f6d58e');
        break;
      }

      case 'flame_arc': {
        actor.animLockTimer = 0.34;
        sp.play(`enemy-${st.kind}-throw`, true);
        sp.setAngle(st.facing * 12);
        sp.setScale(1.12, 0.92);
        this.spawnSparks(sp.x + st.facing * 16, sp.y - 48, 0xffa62b, 5);
        this.launchArcProjectile(
          sp.x + st.facing * 16,
          sp.y - 46,
          this.player.x,
          this.player.y - 8,
          'firebomb',
        );
        this.spawnCallout(sp.x, sp.y - 90, 'FIREBOMB!', '#ff8a3d');
        break;
      }

      case 'sniper_shot': {
        actor.animLockTimer = 0.28;
        this.playEnemyShootEffects(actor, sp.x + st.facing * 20, sp.y - 42);
        this.fireEnemyShot(sp.x + st.facing * 20, sp.y - 42, dx, dy, 'vulture');
        actor.targetY = Phaser.Math.Between(FLOOR_Y - 265, FLOOR_Y - 175);
        break;
      }

      case 'aerial_flare': {
        actor.animLockTimer = 0.28;
        sp.play(`enemy-${st.kind}-throw`, true);
        this.dropAerialFlare(sp.x, sp.y - 16);
        actor.targetY = Phaser.Math.Between(FLOOR_Y - 265, FLOOR_Y - 175);
        this.spawnCallout(sp.x, sp.y - 82, 'FLARE DROP!', '#ff5238');
        break;
      }

      case 'horn_charge': {
        actor.chargeTimer = 0.72;
        actor.animLockTimer = 0.72;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(1.14, 0.9);
        this.spawnCallout(sp.x, sp.y - 104, 'HORN CHARGE!', '#e85d35');
        this.cameras.main.shake(60, 0.003);
        break;
      }

      case 'gas_trap': {
        actor.animLockTimer = 0.34;
        sp.play(`enemy-${st.kind}-throw`, true);
        sp.setAngle(st.facing * 12);
        this.launchArcProjectile(
          sp.x + st.facing * 16,
          sp.y - 40,
          this.player.x,
          this.player.y - 8,
          'poison',
        );
        this.spawnCallout(sp.x, sp.y - 88, 'GAS TRAP!', '#4be35d');
        break;
      }

      case 'mortar_barrage': {
        actor.animLockTimer = 0.55;
        sp.play(`enemy-${st.kind}-throw`, true);
        sp.setScale(1.08, 0.92);
        this.spawnCallout(sp.x, sp.y - 110, 'MORTAR BARRAGE!', '#ff5238');
        this.launchArcProjectile(
          sp.x - st.facing * 12,
          sp.y - 88,
          this.player.x - 36,
          this.player.y,
          'mortar',
        );
        this.time.delayedCall(260, () => {
          if (actor.state.alive) {
            sp.play(`enemy-${st.kind}-throw`, true);
            this.launchArcProjectile(
              sp.x - st.facing * 12,
              sp.y - 88,
              this.player.x + 48,
              this.player.y,
              'mortar',
            );
          }
        });
        break;
      }

      case 'shield_rampage': {
        actor.chargeTimer = 0.85;
        actor.animLockTimer = 0.85;
        sp.play(`enemy-${st.kind}-lunge`, true);
        sp.setScale(1.14, 0.9);
        this.spawnCallout(sp.x, sp.y - 110, 'RAMPAGE!', '#ff5238');
        this.cameras.main.shake(80, 0.004);
        break;
      }
    }
  }

  private applyEnemyCloseHit(
    originX: number,
    originY: number,
    dir: -1 | 1,
    reachX: number,
    reachY: number,
    knockbackX: number,
    hitText: string,
  ): void {
    const dx = this.player.x - originX;
    const dy = Math.abs(this.player.y - 32 - originY);
    const inFront = Math.sign(dx) === dir || Math.abs(dx) < 34;
    if (!inFront || Math.abs(dx) > reachX || dy > reachY) return;

    if (this.ctrl.dodgeInvulnTimer > 0) {
      this.dodgeCount += 1;
      this.registry.set('dodges', this.dodgeCount);
      this.spawnCallout(this.player.x, this.player.y - 82, 'DODGED!', '#f6d58e');
    } else if (this.hitFlashTimer <= 0) {
      this.hitFlashTimer = 0.3;
      this.ctrl.vx = dir * knockbackX;
      this.sfx.play('blood_hit', 0.72);
      this.cameras.main.shake(95, 0.006);
      this.spawnCallout(this.player.x, this.player.y - 82, hitText, '#ff4d4d');
    }
  }

  private playEnemyShootEffects(actor: EnemyActor, muzzleX: number, muzzleY: number): void {
    const st = actor.state;
    const sp = actor.sprite;
    sp.play(`enemy-${st.kind}-shoot`, true);
    // Crisp recoil kickback that smoothly eases back in stepEnemies
    sp.setScale(0.92, 1.08);
    sp.setAngle(-st.facing * 8);

    // Muzzle flash sprite
    const flash = this.add
      .image(muzzleX + st.facing * 6, muzzleY, 'muzzle-flash')
      .setDepth(16)
      .setFlipX(st.facing === -1)
      .setScale(0.95);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.3,
      duration: 85,
      onComplete: () => flash.destroy(),
    });

    // Ejecting spinning brass shell casing
    const shell = this.add.image(muzzleX - st.facing * 6, muzzleY - 4, 'shell-casing').setDepth(15);
    this.tweens.add({
      targets: shell,
      x: shell.x - st.facing * Phaser.Math.Between(16, 30),
      y: shell.y - Phaser.Math.Between(14, 24),
      angle: Phaser.Math.Between(-240, 240),
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => shell.destroy(),
    });
  }

  private spawnEnemyAfterimage(sp: Phaser.Physics.Arcade.Sprite, tint: number): void {
    const ghost = this.add
      .sprite(sp.x, sp.y, sp.texture.key, sp.frame.name)
      .setOrigin(0.5, 1)
      .setFlipX(sp.flipX)
      .setAngle(sp.angle)
      .setScale(sp.scaleX, sp.scaleY)
      .setTint(tint)
      .setAlpha(0.42)
      .setDepth(sp.depth - 1);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 150,
      onComplete: () => ghost.destroy(),
    });
  }

  private triggerEnemyGroundSlam(x: number, y: number, radius: number): void {
    this.sfx.play('explosion', 0.72, 40, -140);
    this.spawnDust(x, y - 4, 10);
    this.cameras.main.shake(95, 0.006);
    const wave = this.add
      .ellipse(x, y - 6, radius * 1.4, 30, 0xe85d35, 0.52)
      .setStrokeStyle(3, 0xfff4c2)
      .setDepth(15);
    this.tweens.add({
      targets: wave,
      scaleX: 1.45,
      scaleY: 0.6,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => wave.destroy(),
    });

    const dist = Phaser.Math.Distance.Between(x, y - 10, this.player.x, this.player.y - 24);
    if (dist <= radius) {
      if (this.ctrl.dodgeInvulnTimer > 0) {
        this.dodgeCount += 1;
        this.registry.set('dodges', this.dodgeCount);
        this.spawnCallout(this.player.x, this.player.y - 80, 'SLAM DODGE!', '#f6d58e');
      } else if (this.hitFlashTimer <= 0) {
        this.hitFlashTimer = 0.28;
        this.sfx.play('blood_hit', 0.7);
        this.spawnCallout(this.player.x, this.player.y - 80, 'SLAMMED!', '#ff4d4d');
      }
    }
  }

  private fireEnemySpread(
    x: number,
    y: number,
    dx: number,
    dy: number,
    pellets: number,
    spreadDeg: number,
    speed: number,
  ): void {
    this.sfx.play('gun_shotgun', 0.55, 50, -80);
    const baseAngle = Math.atan2(dy, dx);
    const offsets = computePelletAngles(pellets, spreadDeg);
    for (const deg of offsets) {
      const b = this.enemyBullets.get(x, y) as Phaser.Physics.Arcade.Image | null;
      if (!b) continue;
      b.enableBody(true, x, y, true, true);
      b.setDepth(11);
      const body = b.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      const { vx, vy } = computeShotVelocity(baseAngle, deg, speed);
      b.setVelocity(vx, vy);
      b.setFlipX(vx < 0);
    }
  }

  private fireEnemyAimedBurst(
    actor: EnemyActor,
    x: number,
    y: number,
    dx: number,
    dy: number,
    count: number,
    speed: number,
  ): void {
    const baseAngle = Math.atan2(dy, dx);
    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * 105, () => {
        if (!actor.state.alive) return;
        const b = this.enemyBullets.get(x, y) as Phaser.Physics.Arcade.Image | null;
        if (!b) return;
        this.playEnemyShootEffects(actor, x, y);
        this.sfx.play('gun_smg', 0.45, 50, -120);
        b.enableBody(true, x, y, true, true);
        b.setDepth(11);
        const body = b.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false);
        const { vx, vy } = computeShotVelocity(baseAngle, Phaser.Math.Between(-3, 3), speed);
        b.setVelocity(vx, vy);
        b.setFlipX(vx < 0);
      });
    }
  }

  private spawnFirePatch(x: number, y: number): void {
    const graphic = this.add.ellipse(x, y - 6, 76, 18, 0xe85d35, 0.72).setDepth(13);
    const core = this.add.ellipse(x, y - 8, 46, 11, 0xfff4c2, 0.82).setDepth(14);
    this.sfx.play('explosion', 0.6, 50, 120);
    this.spawnSparks(x, y - 10, 0xffa62b, 10);
    this.firePatches.push({
      x,
      y: y - 6,
      radius: 42,
      ttl: 3.2,
      tickTimer: 0,
      graphic,
      core,
    });
  }

  private stepFirePatches(dt: number): void {
    for (let i = this.firePatches.length - 1; i >= 0; i--) {
      const f = this.firePatches[i];
      f.ttl -= dt;
      f.tickTimer = Math.max(0, f.tickTimer - dt);
      const pulse = 0.85 + Math.sin(this.time.now * 0.025 + i) * 0.15;
      f.graphic.setScale(pulse, 0.9 + (1 - pulse)).setAlpha(Math.min(0.75, f.ttl * 0.35));
      f.core.setScale(pulse * 0.95, 1.15 - pulse * 0.2).setAlpha(Math.min(0.85, f.ttl * 0.4));

      const dist = Phaser.Math.Distance.Between(f.x, f.y, this.player.x, this.player.y - 12);
      if (dist <= f.radius && f.tickTimer <= 0 && this.ctrl.dodgeInvulnTimer <= 0) {
        f.tickTimer = 0.5;
        this.hitFlashTimer = 0.16;
        this.spawnCallout(this.player.x, this.player.y - 80, 'BURNING!', '#ff8a3d');
      }

      if (f.ttl <= 0) {
        f.graphic.destroy();
        f.core.destroy();
        this.firePatches.splice(i, 1);
      }
    }
  }

  private launchArcProjectile(
    originX: number,
    originY: number,
    targetX: number,
    targetY: number,
    kind: 'grenade' | 'mortar' | 'poison' | 'firebomb',
  ): void {
    const tex =
      kind === 'grenade'
        ? 'proj-grenade'
        : kind === 'mortar'
          ? 'proj-mortar'
          : kind === 'firebomb'
            ? 'proj-firebomb'
            : 'proj-poison';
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
      } else if (kind === 'firebomb') {
        this.spawnFirePatch(ex, ey);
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

    // Blast nearby dead carcasses radially outward with physical spin!
    for (const piece of this.gorePieces) {
      if (!piece.sprite.active) continue;
      const b = piece.body;
      const d = Phaser.Math.Distance.Between(x, y, b.x, b.y);
      if (d <= radius * 1.65) {
        const pushDir = b.x >= x ? 1 : -1;
        const strength = Math.max(0.35, 1 - d / (radius * 1.65));
        applyCarcassImpulse(
          b,
          pushDir * (220 + 240 * strength),
          -(260 + 240 * strength),
          pushDir * Phaser.Math.Between(360, 720),
        );
      }
    }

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
      this.music.setPaused(nextPaused);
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

    // Active in-game cinematic cutscene: pause ALL physics & combat so puzzle can be explained calmly!
    if (this.cutsceneActive) {
      if (
        Phaser.Input.Keyboard.JustDown(this.keySpace) ||
        Phaser.Input.Keyboard.JustDown(this.keyEnter)
      ) {
        this.advanceInGameCutscene();
      }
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
      this.music.setMuted(muted);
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

    // Gun aiming & firing (when gunEnabled), OR Kazi's Combat Knife Chop melee combo + Slice & Dice flurry!
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    this.slicePoseTimer = Math.max(0, this.slicePoseTimer - dt);
    this.gunRecoilX = Math.max(0, this.gunRecoilX - dt * 42);
    this.aimGraphics.clear();

    // Direct Hero Chain Attack trigger (V, C, or Right-Click): works in both Melee and Gun modes!
    const rightMouseDown = this.input.activePointer.rightButtonDown();
    const rightMouseJustPressed = rightMouseDown && !this.rightMouseWasDown;
    this.rightMouseWasDown = rightMouseDown;
    const wantsSliceAndDice =
      Phaser.Input.Keyboard.JustDown(this.keyV) ||
      Phaser.Input.Keyboard.JustDown(this.keyC) ||
      rightMouseJustPressed;
    if (wantsSliceAndDice) {
      const meleeProfile = getHeroMeleeProfile(this.profile.id);
      const strike = triggerHeroChain(this.sliceState, this.profile.id, this.ctrl.facing);
      if (strike) {
        this.gunSprite.setVisible(false);
        this.spawnCallout(
          this.player.x,
          this.player.y - 94,
          `${meleeProfile.chainName}!`,
          meleeProfile.accentHex,
        );
        this.executeSliceStrike(strike);
      }
    }

    // Step active Hero Chain strikes
    const sliceStep = stepSliceAndDice(this.sliceState, dt);
    if (sliceStep.strike) {
      this.executeSliceStrike(sliceStep.strike);
    }
    if (sliceStep.finished) {
      this.bladeSprite.setVisible(false);
      this.player.setScale(1, 1);
      this.gunSprite.setVisible(this.gunEnabled);
    }
    if (this.sliceState.active) {
      const chainCfg = getHeroMeleeProfile(this.sliceState.heroId).chain;
      body.setVelocityX(this.sliceState.facing * chainCfg.lungeSpeedX);
      this.player.setFlipX(this.sliceState.facing === -1);
    }

    // Jalia's buoyant Talon Flutter-Glide wind stream, wing-bank tilt & crest feathers!
    if (this.ctrl.isGliding && this.profile.id === 'jalia') {
      this.glideWind
        .setVisible(true)
        .setPosition(this.player.x, this.player.y - 12 + Math.sin(this.time.now * 0.018) * 3)
        .setScale(1 + Math.sin(this.time.now * 0.024) * 0.12, 1)
        .setAlpha(0.68);
      this.player.setAngle(Phaser.Math.Clamp(this.ctrl.vx * 0.03, -12, 12));
      this.glideFeatherTimer -= dt;
      if (this.glideFeatherTimer <= 0) {
        this.glideFeatherTimer = 0.085;
        const f = this.add
          .image(
            this.player.x - this.ctrl.facing * Phaser.Math.Between(6, 18),
            this.player.y - Phaser.Math.Between(24, 48),
            'jalia-feather',
          )
          .setDepth(9)
          .setAngle(Phaser.Math.Between(-35, 35));
        this.tweens.add({
          targets: f,
          x: f.x - this.ctrl.facing * Phaser.Math.Between(18, 42),
          y: f.y + Phaser.Math.Between(12, 28),
          angle: f.angle + Phaser.Math.Between(-90, 90),
          alpha: 0,
          duration: 460,
          ease: 'Sine.easeOut',
          onComplete: () => f.destroy(),
        });
      }
    } else {
      if (this.glideWind.visible) this.glideWind.setVisible(false);
      if (this.player.angle !== 0) this.player.setAngle(0);
    }

    if (this.gunEnabled && !this.sliceState.active) {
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
    } else if (!this.sliceState.active) {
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
      this.sfx.play('jump', 0.55, 35, this.profile.id === 'jalia' && !body.blocked.down ? 160 : 0);
      if (this.profile.id === 'jalia' && !body.blocked.down) {
        // Golden wing-flap updraft burst when Jalia climbs higher in mid-air!
        const flapRing = this.add
          .ellipse(this.player.x, this.player.y - 8, 52, 16, 0xfff3d1, 0.55)
          .setDepth(9);
        this.tweens.add({
          targets: flapRing,
          scaleX: 1.5,
          alpha: 0,
          duration: 180,
          onComplete: () => flapRing.destroy(),
        });
        for (let i = 0; i < 3; i++) {
          const f = this.add
            .image(this.player.x + Phaser.Math.Between(-16, 16), this.player.y - 18, 'jalia-feather')
            .setDepth(9);
          this.tweens.add({
            targets: f,
            x: f.x + Phaser.Math.Between(-28, 28),
            y: f.y + Phaser.Math.Between(14, 34),
            angle: Phaser.Math.Between(-120, 120),
            alpha: 0,
            duration: 360,
            onComplete: () => f.destroy(),
          });
        }
      } else {
        this.spawnDust(this.player.x, this.player.y - 4, 4);
      }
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
    this.stepConduitPuzzle();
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
    this.sliceState = createSliceAndDiceState(id);
    this.slicePoseTimer = 0;
    this.bladeSprite.setTexture(getHeroMeleeProfile(id).weaponTexture).setVisible(false);
    this.glideWind.setVisible(false);
    this.player.setScale(1, 1).setAngle(0);
    this.gunSprite.setVisible(this.gunEnabled);

    this.registry.set('character', this.profile);
    this.sfx.play('hero_switch', 0.6, 0);
    this.spawnSparks(this.player.x, this.player.y - 34, 0xf6d58e, 10);
    this.spawnCallout(this.player.x, this.player.y - 84, `${this.profile.name}!`, this.profile.accentColor);
    this.syncAnimation();
  }

  private triggerHeroSignatureAbility(): void {
    const id = this.profile.id;
    const dir = this.ctrl.facing;

    // Trigger this hero's unique serious wartime musical leitmotif on Shift / signature press!
    this.music.triggerHeroTheme(id);

    if (id === 'mosi') {
      // Mosi Sapper: Plant an upgraded Heavy Satchel Demo Bomb with countdown & blast-zone ring!
      this.animateHeroWeapon('slam', dir, 170, false);
      const cx = this.player.x + dir * 16;
      const cy = this.player.y - 10;
      const blastRadius = 152;

      const c4 = this.add.rectangle(cx, cy, 18, 12, 0x4c6b36, 1).setStrokeStyle(2, 0xff3b3b).setDepth(12);
      const led = this.add.circle(cx, cy - 2, 3, 0xff3b3b, 1).setDepth(13);
      const zoneRing = this.add
        .circle(cx, cy, blastRadius * 0.6, 0xff5947, 0.08)
        .setStrokeStyle(2, 0xff8a3d, 0.65)
        .setDepth(11);
      const timerLbl = this.add
        .text(cx, cy - 22, '3', {
          fontFamily: 'ui-monospace, Consolas, monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fff4c2',
          stroke: '#14110e',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(16);

      this.tweens.add({ targets: [c4, led], scale: 1.2, duration: 110, yoyo: true, repeat: 8 });
      this.tweens.add({ targets: zoneRing, scale: 1.12, alpha: 0.22, duration: 240, yoyo: true, repeat: 3 });
      this.spawnCallout(cx, cy - 42, 'SATCHEL BOMB!', '#ff8a3d');

      this.time.delayedCall(340, () => {
        if (timerLbl.active) {
          timerLbl.setText('2').setColor('#ffb347');
          this.sfx.play('hero_switch', 0.35, 0, 120);
        }
      });
      this.time.delayedCall(680, () => {
        if (timerLbl.active) {
          timerLbl.setText('1').setColor('#ff4d4d');
          this.sfx.play('hero_switch', 0.45, 0, 260);
        }
      });

      this.time.delayedCall(1040, () => {
        c4.destroy();
        led.destroy();
        zoneRing.destroy();
        timerLbl.destroy();
        this.triggerExplosion(cx, cy, blastRadius);
        this.spawnDust(cx, FLOOR_Y - 4, 14);
        for (const actor of this.enemies) {
          if (!actor.state.alive) continue;
          if (Phaser.Math.Distance.Between(cx, cy, actor.sprite.x, actor.sprite.y - 34) <= blastRadius + 18) {
            const bDir: -1 | 1 = actor.sprite.x >= cx ? 1 : -1;
            const res = applyEnemyDamage(actor.state, 5, actor.state.facing, true);
            actor.sprite.setVelocity(bDir * 310, -220);
            this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, bDir, 16);
            if (res.defeated) {
              this.killCount += 1;
              this.registry.set('kills', this.killCount);
              this.hitStopTimer = 0.06;
              this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, bDir);
              this.spawnEnemyQuip(
                actor.sprite.x,
                actor.sprite.y - 106,
                pickEnemyQuip(actor.state.kind, 'death', this.killCount),
                '#ffe484',
              );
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
      // Tembo Heavy Breacher: Colossal Siege Warhammer SMASH + Pressurized Trunk Blast shockwave!
      this.sfx.play('trunk_blast', 0.85, 0);
      this.animateHeroWeapon('slam', dir, 220, true);
      const bx = this.player.x + dir * 72;
      const by = this.player.y - 42;
      const blast = this.add.ellipse(bx, by, 138, 58, 0x9ce8f5, 0.55).setDepth(15);
      this.tweens.add({ targets: blast, scaleX: 1.5, alpha: 0, duration: 240, onComplete: () => blast.destroy() });
      const quakeVfx = this.add
        .sprite(bx, this.player.y - 34, 'hero-vfx-sheet', 8)
        .setDepth(16)
        .setFlipX(dir === -1)
        .setScale(1.75);
      quakeVfx.play('tembo-arc-quake');
      this.tweens.add({ targets: quakeVfx, alpha: 0, scale: 2.1, duration: 280, onComplete: () => quakeVfx.destroy() });
      this.spawnDust(bx, this.player.y - 4, 14);
      this.spawnCallout(this.player.x, this.player.y - 98, 'BREACHER SMASH!', '#a7c97e');
      this.cameras.main.shake(145, 0.009);

      // Douse any toxic gas clouds or firebomb patches in range!
      for (let i = this.gasClouds.length - 1; i >= 0; i--) {
        if (Phaser.Math.Distance.Between(bx, by, this.gasClouds[i].x, this.gasClouds[i].y) <= 155) {
          this.gasClouds[i].graphic.destroy();
          this.gasClouds.splice(i, 1);
        }
      }
      for (let i = this.firePatches.length - 1; i >= 0; i--) {
        if (Phaser.Math.Distance.Between(bx, by, this.firePatches[i].x, this.firePatches[i].y) <= 165) {
          this.firePatches[i].graphic.destroy();
          this.firePatches[i].core.destroy();
          this.firePatches.splice(i, 1);
        }
      }
      // Smash enemies in front (bypasses Rhino shield & launches them!)
      for (const actor of this.enemies) {
        if (!actor.state.alive) continue;
        if (Phaser.Math.Distance.Between(bx, by, actor.sprite.x, actor.sprite.y - 36) <= 135) {
          const res = applyEnemyDamage(actor.state, 4, actor.state.facing, true);
          actor.sprite.setVelocity(dir * 340, -210);
          this.spawnBloodSpray(actor.sprite.x, actor.sprite.y - 36, dir, 14);
          if (res.defeated) {
            this.killCount += 1;
            this.registry.set('kills', this.killCount);
            this.hitStopTimer = 0.06;
            this.spawnGoreExplosion(actor.sprite.x, actor.sprite.y - 36, actor.sprite.y, dir);
            this.spawnEnemyQuip(
              actor.sprite.x,
              actor.sprite.y - 106,
              pickEnemyQuip(actor.state.kind, 'death', this.killCount),
              '#ffe484',
            );
            actor.sprite.disableBody(true, true);
            actor.hpBg.setVisible(false);
            actor.hpFill.setVisible(false);
            actor.nameText.setVisible(false);
            actor.alertText.setVisible(false);
          }
        }
      }
    } else if (id === 'jalia') {
      const holdingUp = this.keyW.isDown || this.cursors.up.isDown;
      if (holdingUp) {
        // Updraft Wing-Ascent: rocket straight up to dogfight flying Vultures!
        this.ctrl.dashTimer = 0.08;
        this.ctrl.vy = -510;
        this.ctrl.airJumpsLeft = Math.min(
          this.profile.movement.maxAirJumps,
          this.ctrl.airJumpsLeft + 1,
        );
        this.sfx.play('dash', 0.72, 30, 220);
        this.spawnSparks(this.player.x, this.player.y - 18, 0xfff3d1, 10);
        this.spawnCallout(this.player.x, this.player.y - 86, 'UPDRAFT ASCENT!', '#f6d58e');
      } else {
        this.sfx.play('dash', 0.65, 30, 90);
        this.spawnCallout(this.player.x, this.player.y - 82, 'TALON SWOOP!', '#d9c6a3');
      }
    } else if (id === 'zola') {
      this.sfx.play('dash', 0.72);
      this.spawnCallout(this.player.x, this.player.y - 78, 'ARMORED ROLL!', '#f6d58e');
    } else {
      this.sfx.play('dash', 0.65);
    }
  }

  private syncAnimation(): void {
    const id = this.profile.id;
    if (this.sliceState.active || this.slicePoseTimer > 0) {
      const attackKey = `${id}-dash`;
      if (this.player.anims.currentAnim?.key !== attackKey) {
        this.player.play(attackKey, true);
      }
      return;
    }
    const map: Record<ControllerState['anim'], string> = {
      idle: `${id}-idle`,
      run: `${id}-run`,
      jump_rise: `${id}-jump-rise`,
      jump_apex: `${id}-jump-apex`,
      fall: `${id}-fall`,
      glide: `${id}-glide`,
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

  // --- STAGE 1-1 SAVANNAH CONDUIT PUZZLE & IN-GAME CUTSCENES ---

  private buildConduitPuzzleArea(): void {
    this.conduitGraphics = this.add.graphics().setDepth(6);

    // Locked Iron Horn Armored Blast Gate guarding the northern road
    this.blastGate = this.physics.add
      .staticImage(2798, FLOOR_Y - 74, 'blast-gate-locked')
      .setDepth(9);
    this.blastGate.refreshBody();
    this.blastGateCollider = this.physics.add.collider(this.player, this.blastGate);

    // 5 Ancient Savannah Totem Relays (SUN, ACACIA, LION, SPEAR, DRUM)
    const startX = 2360;
    const spacing = 86;
    this.totems = this.puzzle.specs.map((spec, idx) => {
      const tx = startX + idx * spacing;
      const ty = FLOOR_Y;
      const sprite = this.add
        .image(tx, ty, this.puzzle.lit[idx] ? 'totem-on' : 'totem-off')
        .setOrigin(0.5, 1)
        .setDepth(8);
      const label = this.add
        .text(tx, ty - 76, spec.symbol, {
          fontFamily: 'ui-monospace, Consolas, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: this.puzzle.lit[idx] ? '#fff4c2' : '#ff8a6b',
          stroke: '#14110e',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(9);
      const hintRing = this.add
        .circle(tx, ty - 34, 24, 0xf6c95e, 0)
        .setStrokeStyle(3, 0xfff4c2, 0.95)
        .setDepth(9)
        .setVisible(false);

      // Allow player bullets to flip totems from a distance too!
      const hitZone = this.physics.add.staticImage(tx, ty - 34, 'totem-off').setVisible(false);
      hitZone.refreshBody();
      this.physics.add.overlap(this.playerBullets, hitZone, (_zone, bulletObj) => {
        const b = bulletObj as Phaser.Physics.Arcade.Image;
        if (!b.active || this.puzzle.solved) return;
        b.disableBody(true, true);
        this.activateConduitTotem(idx);
      });

      return { index: idx, x: tx, y: ty, sprite, label, hintRing };
    });

    // Floating [E] FLIP prompt above nearest totem
    this.interactPrompt = this.add
      .text(0, 0, '[E] OR STRIKE', {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff4c2',
        backgroundColor: '#16100cd9',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(22)
      .setVisible(false);

    // Screen-fixed Conduit Puzzle HUD bar (visible when inside puzzle courtyard)
    this.puzzleBanner = this.add
      .text(480, 76, '', {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f6d58e',
        backgroundColor: '#16100ce0',
        padding: { x: 10, y: 5 },
        stroke: '#0d0907',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(35)
      .setVisible(false);

    this.refreshConduitVisuals();
  }

  private buildInGameCutsceneUI(): void {
    this.cutsceneBox = this.add.container(0, 0).setScrollFactor(0).setDepth(45).setVisible(false);
    const topBar = this.add.rectangle(480, 26, 960, 52, 0x0d0907, 0.96);
    const botBar = this.add.rectangle(480, 478, 960, 124, 0x0d0907, 0.96);
    const lineTop = this.add.rectangle(480, 52, 960, 2, 0xe8a846, 1);
    const lineBot = this.add.rectangle(480, 416, 960, 2, 0xe8a846, 1);
    this.cutsceneSpeaker = this.add.text(36, 426, '', {
      fontFamily: '"Press Start 2P", ui-monospace, Consolas, monospace',
      fontSize: '11px',
      color: '#f6d58e',
    });
    this.cutsceneBody = this.add.text(36, 448, '', {
      fontFamily: '"Press Start 2P", ui-monospace, Consolas, monospace',
      fontSize: '10px',
      color: '#f5ead6',
      wordWrap: { width: 888 },
      lineSpacing: 7,
    });
    const nextHint = this.add
      .text(928, 522, '[SPACE / CLICK] CONTINUE ▶', {
        fontFamily: '"Press Start 2P", ui-monospace, Consolas, monospace',
        fontSize: '8px',
        color: '#a7c97e',
      })
      .setOrigin(1, 0.5);

    this.cutsceneBox.add([
      topBar,
      botBar,
      lineTop,
      lineBot,
      this.cutsceneSpeaker,
      this.cutsceneBody,
      nextHint,
    ]);

    // Click anywhere during an in-game cutscene to advance
    this.input.on('pointerdown', () => {
      if (this.cutsceneActive) {
        this.advanceInGameCutscene();
      }
    });

    // Stage 1-1 Cleared Victory Overlay
    this.stageClearedBanner = this.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(48)
      .setVisible(false);
    const vBg = this.add
      .rectangle(480, 250, 520, 168, 0x16100c, 0.95)
      .setStrokeStyle(3, 0xe8a846);
    const vTitle = this.add
      .text(480, 202, 'STAGE 1-1 CLEARED!', {
        fontFamily: '"Press Start 2P", ui-monospace, Consolas, monospace',
        fontSize: '18px',
        color: '#f6d58e',
      })
      .setOrigin(0.5);
    const vSub = this.add
      .text(
        480,
        244,
        'IRON HORN BLAST GATE BREACHED!\nNEXT STAGE: TUNNEL NETWORK (MOSI DIGGING & BURROW)',
        {
          fontFamily: '"Press Start 2P", ui-monospace, Consolas, monospace',
          fontSize: '8px',
          color: '#a7c97e',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5);
    const vHint = this.add
      .text(480, 300, 'PRESS [R] TO PLAY AGAIN  |  [ESC] PAUSE / TITLE', {
        fontFamily: 'ui-monospace, Consolas, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f5ead6',
      })
      .setOrigin(0.5);
    this.stageClearedBanner.add([vBg, vTitle, vSub, vHint]);
  }

  private refreshConduitVisuals(): void {
    this.conduitGraphics.clear();
    for (let i = 0; i < this.totems.length; i++) {
      const t = this.totems[i];
      const isLit = this.puzzle.lit[i];
      t.sprite.setTexture(isLit ? 'totem-on' : 'totem-off');
      t.label.setColor(isLit ? '#fff4c2' : '#ff8a6b');
      t.hintRing.setVisible(false);

      // Draw glowing copper conduit line to next totem / blast gate
      const nextX = i + 1 < this.totems.length ? this.totems[i + 1].x : this.blastGate.x;
      const lineColor = isLit ? 0xf6c95e : 0x7a1a1a;
      this.conduitGraphics.lineStyle(4, 0x1b1210, 0.9);
      this.conduitGraphics.lineBetween(t.x, FLOOR_Y - 10, nextX, FLOOR_Y - 10);
      this.conduitGraphics.lineStyle(2, lineColor, isLit ? 0.95 : 0.7);
      this.conduitGraphics.lineBetween(t.x, FLOOR_Y - 10, nextX, FLOOR_Y - 10);
    }

    const litCount = this.puzzle.lit.filter(Boolean).length;
    this.puzzleBanner.setText(
      this.puzzle.solved
        ? `CONDUIT BREACHED! (${this.puzzle.moves} MOVES)`
        : `CONDUIT LOCK: ${litCount}/5 LIT  |  [E]/HIT TOTEM  |  [U] UNDO  |  [H] HINT  |  [BACKSPACE] RESET`,
    );
  }

  private activateConduitTotem(index: number): void {
    const res = toggleTotem(this.puzzle, index);
    if (!res.changed) return;

    this.sfx.play(res.solved ? 'token_pickup' : 'hero_switch', 0.75, 25, index * 40);
    for (const idx of res.toggled) {
      const t = this.totems[idx];
      this.spawnSparks(t.x, t.y - 38, this.puzzle.lit[idx] ? 0xfff4c2 : 0xff5238, 10);
      this.tweens.add({
        targets: t.sprite,
        scaleY: 1.15,
        duration: 90,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }
    this.refreshConduitVisuals();

    if (res.solved) {
      this.playGateBreachCutscene();
    }
  }

  private stepConduitPuzzle(): void {
    const inPuzzleZone = this.player.x >= 2240;
    this.puzzleBanner.setVisible(inPuzzleZone && !this.cutsceneActive);

    // Trigger Cutscene #1 (Puzzle Discovery) the first time the player reaches the courtyard
    if (!this.puzzleIntroPlayed && this.player.x >= 2280 && !this.puzzle.solved) {
      this.puzzleIntroPlayed = true;
      this.startInGameCutscene([
        {
          speaker: 'MOSI [SAPPER]',
          color: '#ff8a3d',
          line: '"HOLD UP! AN IRON HORN CONDUIT BLAST GATE! MY C4 CANNOT CRACK THAT SHIELD WHILE THE FIVE TOTEMS ARE LOCKED!"',
          focusX: this.blastGate.x - 120,
        },
        {
          speaker: 'KAZI [RECON SCOUT]',
          color: '#e8a846',
          line: '"LOOK AT THE COPPER WIRES: EACH TOTEM FLIPS ITSELF AND ITS NEIGHBORS. PRESS [E] OR STRIKE THE TOTEMS TO LIGHT ALL 5 GOLDEN!"',
          focusX: this.totems[2].x,
          onStart: () => {
            // Visually pulse the center totem & its two linked neighbors while paused to demonstrate coupling!
            for (const idx of [1, 2, 3]) {
              const t = this.totems[idx];
              t.hintRing.setVisible(true);
              this.tweens.add({
                targets: t.hintRing,
                scale: 1.32,
                alpha: 0.4,
                duration: 380,
                yoyo: true,
                repeat: 3,
              });
            }
          },
        },
        {
          speaker: 'JALIA [SKIRMISHER]',
          color: '#d9c6a3',
          line: '"IF THE CIRCUIT TANGLES, HIT [U] TO UNDO, [BACKSPACE] TO RESET, OR [H] FOR MOSI\'S CONDUIT HINT. BREACH THAT GATE!"',
          focusX: this.player.x,
          onStart: () => {
            this.refreshConduitVisuals();
          },
        },
      ]);
      return;
    }

    if (this.puzzle.solved) {
      this.interactPrompt.setVisible(false);
      return;
    }

    // Nearest totem prompt & [E] interact
    let nearest: TotemVisual | null = null;
    let bestDist = 64;
    for (const t of this.totems) {
      const d = Math.abs(this.player.x - t.x);
      if (d < bestDist && Math.abs(this.player.y - t.y) < 70) {
        bestDist = d;
        nearest = t;
      }
    }

    if (nearest) {
      this.interactPrompt.setPosition(nearest.x, nearest.y - 98).setVisible(true);
      if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
        this.activateConduitTotem(nearest.index);
        return;
      }
    } else {
      this.interactPrompt.setVisible(false);
    }

    // Undo [U], Reset [Backspace], and Solver-Powered Hint [H] inside the puzzle courtyard
    if (inPuzzleZone) {
      if (Phaser.Input.Keyboard.JustDown(this.keyU)) {
        if (undoConduitMove(this.puzzle)) {
          this.sfx.play('hero_switch', 0.5, 0, -120);
          this.refreshConduitVisuals();
          this.spawnCallout(this.player.x, this.player.y - 84, 'UNDO!', '#a4e0de');
        }
      } else if (Phaser.Input.Keyboard.JustDown(this.keyBackspace)) {
        resetConduitPuzzle(this.puzzle);
        this.sfx.play('hero_switch', 0.5, 0, -220);
        this.refreshConduitVisuals();
        this.spawnCallout(this.player.x, this.player.y - 84, 'CONDUIT RESET', '#ff8a6b');
      } else if (Phaser.Input.Keyboard.JustDown(this.keyH)) {
        const path = solveConduitBFS(this.puzzle.lit, this.puzzle.specs);
        if (path && path.length > 0) {
          const targetIdx = path[0];
          const targetTotem = this.totems[targetIdx];
          this.refreshConduitVisuals();
          targetTotem.hintRing.setVisible(true);
          this.tweens.killTweensOf(targetTotem.hintRing);
          this.tweens.add({
            targets: targetTotem.hintRing,
            scale: 1.35,
            alpha: 0.35,
            duration: 380,
            yoyo: true,
            repeat: 4,
          });
          this.sfx.play('token_pickup', 0.55, 0);
          this.spawnEnemyQuip(
            this.player.x,
            this.player.y - 94,
            `MOSI: TRY THE ${this.puzzle.specs[targetIdx].symbol} TOTEM!`,
            '#fff4c2',
          );
        }
      }
    }
  }

  private playGateBreachCutscene(): void {
    this.startInGameCutscene([
      {
        speaker: 'MOSI [SAPPER]',
        color: '#ff8a3d',
        line: '"ALL FIVE TOTEMS SURGING! SHIELD\'S DROPPING: STAND BACK, SQUAD! FIRE IN THE HOLE!!"',
        focusX: this.blastGate.x - 100,
        onStart: () => {
          // Surge golden energy bolts from every totem into the Blast Gate!
          for (const t of this.totems) {
            const bolt = this.add.circle(t.x, t.y - 36, 7, 0xfff4c2, 0.95).setDepth(20);
            this.tweens.add({
              targets: bolt,
              x: this.blastGate.x,
              y: this.blastGate.y,
              duration: 420,
              ease: 'Cubic.easeIn',
              onComplete: () => bolt.destroy(),
            });
          }
          this.time.delayedCall(430, () => {
            this.triggerExplosion(this.blastGate.x, this.blastGate.y - 10, 128);
            this.triggerExplosion(this.blastGate.x - 16, this.blastGate.y + 28, 96);
            this.blastGate.setTexture('blast-gate-open');
            if (this.blastGateCollider) {
              this.blastGateCollider.destroy();
              this.blastGateCollider = undefined;
            }
          });
        },
      },
      {
        speaker: 'TEMBO [HEAVY BREACHER]',
        color: '#a7c97e',
        line: '"HA! THAT GATE CRACKED LIKE DRY CLAY! EVEN KASONGOO\'S IRON HORN CANNOT STOP THE FIVE!"',
        focusX: this.blastGate.x - 80,
      },
      {
        speaker: 'KAZI [RECON SCOUT]',
        color: '#f6d58e',
        line: '"STAGE 1-1 CLEARED! THE ROAD NORTH TO THE IRON HORN CITADEL IS OURS: FOR THE SAVANNAH!"',
        focusX: this.player.x,
        onStart: () => {
          this.sfx.play('token_pickup', 0.85, 0);
          this.stageClearedBanner.setVisible(true);
        },
      },
    ]);
  }

  private startInGameCutscene(steps: InGameCutsceneStep[]): void {
    if (steps.length === 0) return;
    this.cutsceneActive = true;
    this.cutsceneSteps = steps;
    this.cutsceneIndex = 0;
    this.cutsceneBox.setVisible(true);
    this.puzzleBanner.setVisible(false);
    this.interactPrompt.setVisible(false);
    // Pause all physics & combat and duck music while the cutscene explains the puzzle!
    this.physics.world.pause();
    this.music.setPaused(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.cameras.main.stopFollow();
    this.showCurrentCutsceneStep();
  }

  private showCurrentCutsceneStep(): void {
    const step = this.cutsceneSteps[this.cutsceneIndex];
    this.cutsceneSpeaker.setText(step.speaker).setColor(step.color);
    this.cutsceneBody.setText(step.line);
    if (step.focusX !== undefined) {
      this.cameras.main.pan(step.focusX, WORLD_HEIGHT / 2, 420, 'Sine.easeInOut');
    }
    step.onStart?.();
  }

  private advanceInGameCutscene(): void {
    this.sfx.play('hero_switch', 0.4, 0);
    this.cutsceneIndex += 1;
    if (this.cutsceneIndex < this.cutsceneSteps.length) {
      this.showCurrentCutsceneStep();
    } else {
      this.cutsceneActive = false;
      this.cutsceneBox.setVisible(false);
      this.refreshConduitVisuals();
      this.physics.world.resume();
      this.music.setPaused(false);
      this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    }
  }
}
