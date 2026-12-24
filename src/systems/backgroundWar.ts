import Phaser from 'phaser';
import {
  createDestructibleStructure,
  damageStructure,
  type DestructibleStructureState,
  type StructureKind,
} from '../rules/warzone.ts';
import type { SfxManager } from './sfxManager.ts';

interface BgStructure {
  state: DestructibleStructureState;
  sprite: Phaser.GameObjects.Image;
  collapsing: boolean;
  smokeTimer: number;
  emberTimer: number;
}

interface BgSoldier {
  faction: 'rebel' | 'regime';
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  targetX: number;
  baseY: number;
  hp: number;
  alive: boolean;
  respawnTimer: number;
  fireTimer: number;
  moveTimer: number;
  stridePhase: number;
  crouching: boolean;
}

const MID_SCROLL = 0.52;
const MID_GROUND_Y = 422;

/**
 * Generates midground silhouette textures for the background civil war
 * (Rebel & Regime soldiers, timber planks, embers, shell contrails).
 */
export function generateBackgroundWarTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('bg-soldier-rebel')) {
    const g = scene.add.graphics();
    // Silhouette rebel soldier facing right (16x22)
    g.fillStyle(0x2b1d14, 1);
    g.fillRect(5, 1, 6, 5);   // Head
    g.fillStyle(0x5d6e3a, 1);
    g.fillRect(5, 1, 6, 2);   // Olive headband/cap
    g.fillStyle(0x7c542e, 1);
    g.fillRect(4, 6, 7, 8);   // Ochre/olive torso
    g.fillStyle(0x241812, 1);
    g.fillRect(4, 14, 3, 8);  // Back leg
    g.fillRect(8, 14, 3, 8);  // Front leg
    g.fillRect(8, 8, 8, 2);   // Rifle barrel pointing right
    g.generateTexture('bg-soldier-rebel', 16, 22);
    g.destroy();
  }

  if (!scene.textures.exists('bg-soldier-regime')) {
    const g = scene.add.graphics();
    // Silhouette regime trooper facing left (16x22)
    g.fillStyle(0x1c1e24, 1);
    g.fillRect(5, 1, 6, 5);   // Steel helmet
    g.fillStyle(0xc9322c, 1);
    g.fillRect(5, 3, 3, 2);   // Crimson visor facing left
    g.fillStyle(0x2f3540, 1);
    g.fillRect(5, 6, 7, 8);   // Dark armor torso
    g.fillStyle(0x181a20, 1);
    g.fillRect(5, 14, 3, 8);
    g.fillRect(9, 14, 3, 8);
    g.fillRect(0, 8, 8, 2);   // Rifle barrel pointing left
    g.generateTexture('bg-soldier-regime', 16, 22);
    g.destroy();
  }

  if (!scene.textures.exists('bg-plank')) {
    const g = scene.add.graphics();
    g.fillStyle(0x2b180e, 1);
    g.fillRect(0, 0, 12, 4);
    g.fillStyle(0x7a4c26, 1);
    g.fillRect(1, 1, 10, 2);
    g.generateTexture('bg-plank', 12, 4);
    g.destroy();
  }

  if (!scene.textures.exists('bg-ember')) {
    const g = scene.add.graphics();
    g.fillStyle(0xff8c2e, 1);
    g.fillRect(0, 0, 3, 3);
    g.fillStyle(0xfff1b8, 1);
    g.fillRect(1, 1, 1, 1);
    g.generateTexture('bg-ember', 3, 3);
    g.destroy();
  }
}

/**
 * Runs a continuous, realistic civil war strictly in the background/midground:
 * - Opposing Rebel & Regime squads sprinting between cover and trading tracer fire
 * - Arcing artillery shells with smoke contrails slamming into midground outposts
 * - Realistic multi-stage structural collapse (tilt/topple, flying planks, secondary blasts, smoke & embers)
 * Never damages or collides with the player characters in the foreground.
 */
export class BackgroundWarSystem {
  private scene: Phaser.Scene;
  private sfx: SfxManager;
  private structures: BgStructure[] = [];
  private soldiers: BgSoldier[] = [];
  private artilleryTimer = 1.6;
  private horizonFlashTimer = 0.7;

  constructor(scene: Phaser.Scene, sfx: SfxManager) {
    this.scene = scene;
    this.sfx = sfx;
    this.spawnMidgroundOutposts();
    this.spawnOpposingSquads();
  }

  private spawnMidgroundOutposts(): void {
    const specs: Array<{ kind: StructureKind; x: number; scale: number }> = [
      { kind: 'tent', x: 240, scale: 0.76 },
      { kind: 'tower', x: 470, scale: 0.72 },
      { kind: 'bunker', x: 760, scale: 0.74 },
      { kind: 'tent', x: 1020, scale: 0.76 },
      { kind: 'tower', x: 1290, scale: 0.72 },
      { kind: 'bunker', x: 1580, scale: 0.74 },
      { kind: 'tower', x: 1860, scale: 0.72 },
    ];

    specs.forEach((s, idx) => {
      const state = createDestructibleStructure(idx + 1, s.kind, s.x, MID_GROUND_Y);
      const sprite = this.scene.add
        .image(s.x, MID_GROUND_Y, `struct-${s.kind}-intact`)
        .setOrigin(0.5, 1)
        .setScale(s.scale)
        .setScrollFactor(MID_SCROLL, 0)
        .setDepth(2.6)
        .setTint(0xd9b394); // Subtle warm atmospheric distance tint

      this.structures.push({
        state,
        sprite,
        collapsing: false,
        smokeTimer: 0,
        emberTimer: 0,
      });
    });
  }

  private spawnOpposingSquads(): void {
    // Pair up Rebel (left) vs Regime (right) skirmish pockets across the midground front
    const battleZones = [340, 880, 1420, 1740];
    for (const centerX of battleZones) {
      // 2 Rebels on the left side of each skirmish
      for (let i = 0; i < 2; i++) {
        const sx = centerX - 110 - i * 48;
        this.addSoldier('rebel', sx, MID_GROUND_Y - 1);
      }
      // 2 Regime troopers on the right side of each skirmish
      for (let i = 0; i < 2; i++) {
        const sx = centerX + 110 + i * 48;
        this.addSoldier('regime', sx, MID_GROUND_Y - 1);
      }
    }
  }

  private addSoldier(faction: 'rebel' | 'regime', x: number, y: number): void {
    const tex = faction === 'rebel' ? 'bg-soldier-rebel' : 'bg-soldier-regime';
    const sprite = this.scene.add
      .image(x, y, tex)
      .setOrigin(0.5, 1)
      .setScale(1.05)
      .setScrollFactor(MID_SCROLL, 0)
      .setDepth(2.8)
      .setAlpha(0.92);

    this.soldiers.push({
      faction,
      sprite,
      baseX: x,
      targetX: x,
      baseY: y,
      hp: 2,
      alive: true,
      respawnTimer: 0,
      fireTimer: Phaser.Math.FloatBetween(0.4, 1.8),
      moveTimer: Phaser.Math.FloatBetween(0.8, 2.4),
      stridePhase: Math.random() * Math.PI * 2,
      crouching: false,
    });
  }

  public update(dt: number): void {
    this.stepHorizonFlashes(dt);
    this.stepBackgroundArtillery(dt);
    this.stepMidgroundStructures(dt);
    this.stepBackgroundFirefights(dt);
  }

  private stepHorizonFlashes(dt: number): void {
    this.horizonFlashTimer -= dt;
    if (this.horizonFlashTimer > 0) return;
    this.horizonFlashTimer = Phaser.Math.FloatBetween(0.9, 2.0);

    const camX = this.scene.cameras.main.scrollX;
    const fx = camX * 0.32 + Phaser.Math.Between(60, 900);
    const fy = Phaser.Math.Between(330, 385);

    // Distant warm sky illumination flash
    const flash = this.scene.add
      .circle(fx, fy, Phaser.Math.Between(22, 42), 0xffb347, 0.45)
      .setScrollFactor(0.32, 0)
      .setDepth(1.8);
    this.scene.tweens.add({
      targets: flash,
      scale: 2.2,
      alpha: 0,
      duration: 240,
      onComplete: () => flash.destroy(),
    });

    // Distant anti-air / machine-gun tracer arc streaking across the sky
    if (Math.random() < 0.75) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const tracer = this.scene.add
        .rectangle(fx, fy, 18, 2, 0xffdf7a, 0.85)
        .setScrollFactor(0.32, 0)
        .setDepth(1.9)
        .setAngle(dir === 1 ? -28 : -152);
      this.scene.tweens.add({
        targets: tracer,
        x: fx + dir * Phaser.Math.Between(220, 380),
        y: fy - Phaser.Math.Between(140, 240),
        alpha: 0,
        duration: Phaser.Math.Between(320, 520),
        onComplete: () => tracer.destroy(),
      });
    }
  }

  private stepBackgroundArtillery(dt: number): void {
    this.artilleryTimer -= dt;
    if (this.artilleryTimer > 0) return;
    this.artilleryTimer = Phaser.Math.FloatBetween(2.2, 3.8);

    const camViewCenter = this.scene.cameras.main.scrollX * MID_SCROLL + 480;
    // Prefer an intact or damaged structure currently near the camera view
    const visibleTargets = this.structures.filter(
      (s) =>
        s.state.stage !== 'destroyed' &&
        !s.collapsing &&
        Math.abs(s.sprite.x - camViewCenter) < 520,
    );

    let targetX: number;
    let targetStruct: BgStructure | null = null;
    if (visibleTargets.length > 0 && Math.random() < 0.72) {
      targetStruct = visibleTargets[Math.floor(Math.random() * visibleTargets.length)];
      targetX = targetStruct.sprite.x + Phaser.Math.Between(-18, 18);
    } else {
      targetX = Math.max(120, Math.min(1920, camViewCenter + Phaser.Math.Between(-360, 360)));
    }

    this.launchBackgroundShell(targetX, targetStruct);
  }

  private launchBackgroundShell(targetX: number, targetStruct: BgStructure | null): void {
    const startX = targetX - Phaser.Math.Between(140, 220);
    const startY = -20;

    const shell = this.scene.add
      .image(startX, startY, 'artillery-shell')
      .setScale(0.65)
      .setScrollFactor(MID_SCROLL, 0)
      .setDepth(2.9)
      .setAngle(22);

    // Leave realistic thin smoke contrail puffs while shell arcs down
    const trailEvent = this.scene.time.addEvent({
      delay: 45,
      repeat: 16,
      callback: () => {
        if (!shell.active) return;
        const p = this.scene.add
          .circle(shell.x, shell.y, 3, 0xe8d5c0, 0.45)
          .setScrollFactor(MID_SCROLL, 0)
          .setDepth(2.7);
        this.scene.tweens.add({
          targets: p,
          scale: 2.2,
          alpha: 0,
          duration: 380,
          onComplete: () => p.destroy(),
        });
      },
    });

    this.scene.tweens.add({
      targets: shell,
      x: targetX,
      y: MID_GROUND_Y - 10,
      duration: 820,
      ease: 'Quad.easeIn',
      onComplete: () => {
        trailEvent.remove(false);
        shell.destroy();
        this.detonateBackgroundShell(targetX, MID_GROUND_Y - 12, targetStruct);
      },
    });
  }

  private detonateBackgroundShell(
    x: number,
    y: number,
    directTarget: BgStructure | null,
  ): void {
    // Muffled atmospheric boom (never overpowering foreground SFX)
    this.sfx.play('explosion', 0.24, 90);
    // Subtle distant rumble feel without jarringly shaking the player
    this.scene.cameras.main.shake(75, 0.0022);

    // 1. Bright core flash + expanding shockwave ring
    const core = this.scene.add
      .circle(x, y, 12, 0xfff5cc, 0.95)
      .setScrollFactor(MID_SCROLL, 0)
      .setDepth(3.0);
    this.scene.tweens.add({
      targets: core,
      scale: 3.4,
      alpha: 0,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => core.destroy(),
    });

    const fireBall = this.scene.add
      .circle(x, y - 6, 18, 0xff6e2e, 0.85)
      .setScrollFactor(MID_SCROLL, 0)
      .setDepth(2.95);
    this.scene.tweens.add({
      targets: fireBall,
      y: y - 34,
      scale: 2.6,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => fireBall.destroy(),
    });

    const ring = this.scene.add
      .circle(x, y, 8, 0xffd269, 0)
      .setStrokeStyle(2, 0xffe5a3, 0.7)
      .setScrollFactor(MID_SCROLL, 0)
      .setDepth(2.95);
    this.scene.tweens.add({
      targets: ring,
      scale: 6.5,
      alpha: 0,
      duration: 300,
      onComplete: () => ring.destroy(),
    });

    // 2. Flying timber planks, dirt clods, and glowing embers
    this.spawnMidgroundDebris(x, y, 10);
    this.spawnMidgroundSmoke(x, y - 14, 4, 1.15);

    // 3. Damage nearby midground structures with realistic collapse animation!
    for (const st of this.structures) {
      if (st.state.stage === 'destroyed' || st.collapsing) continue;
      if (st === directTarget || Math.abs(st.sprite.x - x) <= 75) {
        this.hitMidgroundStructure(st, 2);
      }
    }

    // 4. Nearby background soldiers duck/crouch or get knocked down by the blast
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      const d = Math.abs(s.sprite.x - x);
      if (d < 46) {
        this.downSoldier(s, s.sprite.x >= x ? 1 : -1);
      } else if (d < 110) {
        s.crouching = true;
        s.moveTimer = 0.9;
      }
    }
  }

  private hitMidgroundStructure(actor: BgStructure, dmg: number): void {
    const res = damageStructure(actor.state, dmg);
    const sp = actor.sprite;

    // Violent impact shudder
    this.scene.tweens.add({
      targets: sp,
      x: sp.x + Phaser.Math.Between(-4, 4),
      duration: 50,
      yoyo: true,
      repeat: 2,
    });

    if (res.justDamaged) {
      sp.setTexture(`struct-${actor.state.kind}-damaged`);
      this.spawnMidgroundDebris(sp.x, sp.y - 32, 7);
      this.spawnMidgroundSmoke(sp.x, sp.y - 36, 3, 0.95);
    } else if (res.justDestroyed) {
      // REALISTIC COLLAPSE ANIMATION: tilt, crack, topple, secondary cook-off blast -> smoldering ruins!
      actor.collapsing = true;
      const fallDir = Math.random() < 0.5 ? -1 : 1;
      const isTower = actor.state.kind === 'tower';

      this.spawnMidgroundDebris(sp.x, sp.y - 40, 14);
      this.scene.tweens.add({
        targets: sp,
        angle: isTower ? fallDir * 58 : fallDir * 14,
        scaleY: isTower ? sp.scaleY * 0.72 : sp.scaleY * 0.45,
        y: MID_GROUND_Y + (isTower ? 10 : 4),
        duration: isTower ? 540 : 340,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          actor.collapsing = false;
          sp.setAngle(0);
          sp.setScale(isTower ? 0.72 : 0.75);
          sp.setY(MID_GROUND_Y);
          sp.setTexture(`struct-${actor.state.kind}-destroyed`);

          // Secondary collapse dust & cook-off fire burst!
          this.sfx.play('explosion', 0.2, 110);
          this.spawnMidgroundSmoke(sp.x, MID_GROUND_Y - 14, 5, 1.3);
          this.spawnMidgroundDebris(sp.x, MID_GROUND_Y - 18, 9);
        },
      });
    }
  }

  private stepMidgroundStructures(dt: number): void {
    for (const actor of this.structures) {
      if (actor.state.stage === 'intact' || actor.collapsing) continue;

      actor.smokeTimer -= dt;
      if (actor.smokeTimer <= 0) {
        actor.smokeTimer = actor.state.stage === 'destroyed' ? 0.34 : 0.7;
        this.spawnMidgroundSmoke(actor.sprite.x, actor.sprite.y - 18, 1, 0.85);
      }

      if (actor.state.stage === 'destroyed') {
        actor.emberTimer -= dt;
        if (actor.emberTimer <= 0) {
          actor.emberTimer = 0.22;
          const e = this.scene.add
            .image(
              actor.sprite.x + Phaser.Math.Between(-22, 22),
              MID_GROUND_Y - Phaser.Math.Between(6, 16),
              'bg-ember',
            )
            .setScrollFactor(MID_SCROLL, 0)
            .setDepth(2.9);
          this.scene.tweens.add({
            targets: e,
            x: e.x + Phaser.Math.Between(-16, 20),
            y: e.y - Phaser.Math.Between(24, 56),
            alpha: 0,
            duration: Phaser.Math.Between(600, 1100),
            onComplete: () => e.destroy(),
          });
        }
      }
    }
  }

  private stepBackgroundFirefights(dt: number): void {
    for (const s of this.soldiers) {
      if (!s.alive) {
        s.respawnTimer -= dt;
        if (s.respawnTimer <= 0) {
          // Reinforcements jog in from the flank
          s.alive = true;
          s.hp = 2;
          s.crouching = false;
          const flankOffset = s.faction === 'rebel' ? -90 : 90;
          s.sprite
            .setPosition(s.baseX + flankOffset, s.baseY)
            .setAngle(0)
            .setAlpha(0.92)
            .setScale(1.05)
            .setVisible(true);
          s.targetX = s.baseX + Phaser.Math.Between(-26, 26);
        }
        continue;
      }

      // Reposition between cover spots
      s.moveTimer -= dt;
      if (s.moveTimer <= 0) {
        s.moveTimer = Phaser.Math.FloatBetween(1.4, 3.2);
        s.crouching = Math.random() < 0.45;
        if (!s.crouching) {
          s.targetX = s.baseX + Phaser.Math.Between(-42, 42);
        }
      }

      const dx = s.targetX - s.sprite.x;
      if (Math.abs(dx) > 3 && !s.crouching) {
        const step = Math.sign(dx) * 44 * dt;
        s.sprite.x += step;
        s.stridePhase += dt * 13;
        // Lively bobbing sprint stride
        s.sprite.y = s.baseY - Math.abs(Math.sin(s.stridePhase)) * 3;
        s.sprite.setScale(1.05, 1.05);
      } else {
        s.sprite.y = s.baseY;
        // Kneel/crouch silhouette when taking cover & firing
        s.sprite.setScale(1.08, s.crouching ? 0.78 : 1.05);
      }

      // Fire realistic tracer bursts at the opposing faction!
      s.fireTimer -= dt;
      if (s.fireTimer <= 0) {
        s.fireTimer = Phaser.Math.FloatBetween(0.7, 1.9);
        this.fireBackgroundBurst(s);
      }
    }
  }

  private fireBackgroundBurst(shooter: BgSoldier): void {
    const dir = shooter.faction === 'rebel' ? 1 : -1;
    const muzzleX = shooter.sprite.x + dir * 9;
    const muzzleY = shooter.sprite.y - (shooter.crouching ? 10 : 14);

    // Find an opposing soldier within skirmish range
    const opponents = this.soldiers.filter(
      (o) =>
        o.alive &&
        o.faction !== shooter.faction &&
        Math.sign(o.sprite.x - shooter.sprite.x) === dir &&
        Math.abs(o.sprite.x - shooter.sprite.x) < 340,
    );
    const target = opponents.length > 0
      ? opponents[Math.floor(Math.random() * opponents.length)]
      : null;

    // 2-round quick rifle burst
    for (let i = 0; i < 2; i++) {
      this.scene.time.delayedCall(i * 110, () => {
        if (!shooter.alive) return;

        // Crisp background muzzle flash
        const flash = this.scene.add
          .circle(muzzleX, muzzleY, 4, 0xfff1b8, 0.92)
          .setScrollFactor(MID_SCROLL, 0)
          .setDepth(2.9);
        this.scene.time.delayedCall(45, () => flash.destroy());

        // Muffled distant gunfire when near camera
        const camCenter = this.scene.cameras.main.scrollX * MID_SCROLL + 480;
        if (i === 0 && Math.abs(shooter.sprite.x - camCenter) < 460 && Math.random() < 0.35) {
          this.sfx.play('gun_smg', 0.11, 140);
        }

        const endX = target
          ? target.sprite.x + Phaser.Math.Between(-10, 10)
          : muzzleX + dir * Phaser.Math.Between(160, 260);
        const endY = target
          ? target.sprite.y - Phaser.Math.Between(6, 18)
          : muzzleY + Phaser.Math.Between(-18, 10);

        const tracerColor = shooter.faction === 'rebel' ? 0xffe484 : 0xff5a47;
        const tracer = this.scene.add
          .rectangle(muzzleX, muzzleY, 12, 2, tracerColor, 0.9)
          .setScrollFactor(MID_SCROLL, 0)
          .setDepth(2.9)
          .setRotation(Math.atan2(endY - muzzleY, endX - muzzleX));

        this.scene.tweens.add({
          targets: tracer,
          x: endX,
          y: endY,
          duration: Phaser.Math.Between(140, 220),
          onComplete: () => {
            tracer.destroy();
            // Tiny dust kick on miss or hit on opposing background soldier
            const spark = this.scene.add
              .circle(endX, endY, 2.5, 0xf2d6a7, 0.8)
              .setScrollFactor(MID_SCROLL, 0)
              .setDepth(2.9);
            this.scene.tweens.add({
              targets: spark,
              scale: 2.2,
              alpha: 0,
              duration: 150,
              onComplete: () => spark.destroy(),
            });

            if (target && target.alive && Math.random() < 0.28) {
              target.hp -= 1;
              if (target.hp <= 0) {
                this.downSoldier(target, dir);
              }
            }
          },
        });
      });
    }
  }

  private downSoldier(soldier: BgSoldier, knockDir: -1 | 1): void {
    if (!soldier.alive) return;
    soldier.alive = false;
    soldier.respawnTimer = Phaser.Math.FloatBetween(3.5, 6.0);

    // Realistic fall-back collapse animation in the midground
    this.scene.tweens.add({
      targets: soldier.sprite,
      x: soldier.sprite.x + knockDir * 10,
      angle: knockDir * 85,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeIn',
      onComplete: () => {
        soldier.sprite.setVisible(false);
      },
    });
  }

  private spawnMidgroundDebris(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const tex = i % 2 === 0 ? 'bg-plank' : 'war-debris';
      const piece = this.scene.add
        .image(x, y, tex)
        .setScale(Phaser.Math.FloatBetween(0.65, 1.0))
        .setScrollFactor(MID_SCROLL, 0)
        .setDepth(2.9);
      const dx = Phaser.Math.Between(-85, 85);
      const peakY = y - Phaser.Math.Between(35, 105);
      this.scene.tweens.add({
        targets: piece,
        x: x + dx * 0.55,
        y: peakY,
        angle: Phaser.Math.Between(-300, 300),
        duration: Phaser.Math.Between(180, 280),
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.scene.tweens.add({
            targets: piece,
            x: x + dx,
            y: MID_GROUND_Y - 2,
            angle: piece.angle + Phaser.Math.Between(-180, 180),
            alpha: 0,
            duration: Phaser.Math.Between(220, 340),
            ease: 'Bounce.easeOut',
            onComplete: () => piece.destroy(),
          });
        },
      });
    }
  }

  private spawnMidgroundSmoke(x: number, y: number, count: number, scale = 1): void {
    for (let i = 0; i < count; i++) {
      const puff = this.scene.add
        .image(x + Phaser.Math.Between(-14, 14), y, 'war-smoke')
        .setScrollFactor(MID_SCROLL, 0)
        .setDepth(2.5)
        .setScale(scale * Phaser.Math.FloatBetween(0.55, 0.95))
        .setAlpha(0.68);
      this.scene.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-16, 32),
        y: puff.y - Phaser.Math.Between(55, 125),
        scale: puff.scale * 2.1,
        alpha: 0,
        duration: Phaser.Math.Between(1100, 1900),
        ease: 'Sine.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }
}
