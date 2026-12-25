import type { CharacterId } from '../characters/roster.ts';

export type WeaponId = 'smg' | 'shotgun';

export type EnemyKind = 'hyena' | 'vulture' | 'buffalo' | 'croc' | 'rhino';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  fireCooldown: number;
  pellets: number;
  spreadDeg: number;
  bulletSpeed: number;
  damage: number;
  knockbackX: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  smg: {
    id: 'smg',
    name: 'SAVANNAH SMG',
    fireCooldown: 0.13,
    pellets: 1,
    spreadDeg: 3,
    bulletSpeed: 640,
    damage: 1,
    knockbackX: 90,
  },
  shotgun: {
    id: 'shotgun',
    name: 'BREACHER SCATTER',
    fireCooldown: 0.42,
    pellets: 3,
    spreadDeg: 14,
    bulletSpeed: 560,
    damage: 1,
    knockbackX: 165,
  },
};

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  role: string;
  maxHp: number;
  patrolSpeed: number;
  sightRange: number;
  fireCooldown: number;
  telegraphTime: number;
  frontalShield: boolean;
  flying: boolean;
  frameWidth: number;
  frameHeight: number;
  spriteKey: string;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  hyena: {
    kind: 'hyena',
    name: 'HYENA GRUNT',
    role: 'Infantry',
    maxHp: 3,
    patrolSpeed: 72,
    sightRange: 380,
    fireCooldown: 1.7,
    telegraphTime: 0.3,
    frontalShield: false,
    flying: false,
    frameWidth: 96,
    frameHeight: 96,
    spriteKey: 'enemy-hyena-sheet',
  },
  vulture: {
    kind: 'vulture',
    name: 'VULTURE SNIPER',
    role: 'Aerial Skirmisher',
    maxHp: 3,
    patrolSpeed: 84,
    sightRange: 480,
    fireCooldown: 2.2,
    telegraphTime: 0.55,
    frontalShield: false,
    flying: true,
    frameWidth: 96,
    frameHeight: 96,
    spriteKey: 'enemy-vulture-sheet',
  },
  buffalo: {
    kind: 'buffalo',
    name: 'BUFFALO ENFORCER',
    role: 'Heavy Gunner',
    maxHp: 6,
    patrolSpeed: 48,
    sightRange: 420,
    fireCooldown: 2.0,
    telegraphTime: 0.4,
    frontalShield: false,
    flying: false,
    frameWidth: 112,
    frameHeight: 112,
    spriteKey: 'enemy-buffalo-sheet',
  },
  croc: {
    kind: 'croc',
    name: 'CROC INFILTRATOR',
    role: 'Ambush Specialist',
    maxHp: 4,
    patrolSpeed: 90,
    sightRange: 320,
    fireCooldown: 1.5,
    telegraphTime: 0.28,
    frontalShield: false,
    flying: false,
    frameWidth: 96,
    frameHeight: 96,
    spriteKey: 'enemy-croc-sheet',
  },
  rhino: {
    kind: 'rhino',
    name: 'RHINO JUGGERNAUT',
    role: 'Elite Siege Breaker',
    maxHp: 8,
    patrolSpeed: 42,
    sightRange: 430,
    fireCooldown: 2.3,
    telegraphTime: 0.45,
    frontalShield: true,
    flying: false,
    frameWidth: 112,
    frameHeight: 112,
    spriteKey: 'enemy-rhino-sheet',
  },
};

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  facing: -1 | 1;
  patrolMinX: number;
  patrolMaxX: number;
  fireCooldown: number;
  telegraphTimer: number;
  lungeTimer: number;
  hitFlashTimer: number;
  alive: boolean;
}

export interface DamageResult {
  hpRemaining: number;
  defeated: boolean;
  blocked: boolean;
}

/**
 * Applies damage from a projectile travelling in `bulletDir` (+1 right, -1 left).
 * Enemies with a frontal riot shield (Rhino Juggernaut) deflect shots coming into
 * their front face (`bulletDir === -enemy.facing`), rewarding flanking/Velocity Dash.
 */
export function applyEnemyDamage(
  enemy: EnemyState,
  damage: number,
  bulletDir: -1 | 1 = 1,
  ignoreShield = false,
): DamageResult {
  if (!enemy.alive) {
    return { hpRemaining: 0, defeated: false, blocked: false };
  }

  const arch = ENEMY_ARCHETYPES[enemy.kind];
  if (!ignoreShield && arch.frontalShield && bulletDir === -enemy.facing) {
    return { hpRemaining: enemy.hp, defeated: false, blocked: true };
  }

  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = 0.14;
  if (enemy.hp <= 0) {
    enemy.alive = false;
    return { hpRemaining: 0, defeated: true, blocked: false };
  }
  return { hpRemaining: enemy.hp, defeated: false, blocked: false };
}

export function computePelletAngles(pellets: number, spreadDeg: number): number[] {
  if (pellets <= 1) return [0];
  const angles: number[] = [];
  for (let i = 0; i < pellets; i++) {
    const t = i / (pellets - 1) - 0.5;
    angles.push(t * spreadDeg);
  }
  return angles;
}

/**
 * Computes the world-space aim angle (in radians) from gun origin to target point.
 */
export function computeAimAngle(
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
): number {
  return Math.atan2(targetY - originY, targetX - originX);
}

/**
 * Computes an 8-way keyboard aim angle (in radians) when mouse aim is inactive.
 */
export function computeKeyboardAimAngle(facing: -1 | 1, moveX: -1 | 0 | 1, moveY: -1 | 0 | 1): number {
  const dx = moveX !== 0 ? moveX : moveY !== 0 ? 0 : facing;
  const dy = moveY;
  return Math.atan2(dy, dx);
}

/**
 * Computes projectile velocity vector given base aim angle, pellet spread offset (deg), and speed.
 */
export function computeShotVelocity(
  aimAngleRad: number,
  spreadOffsetDeg: number,
  speed: number,
): { vx: number; vy: number } {
  const rad = aimAngleRad + (spreadOffsetDeg * Math.PI) / 180;
  return {
    vx: Math.cos(rad) * speed,
    vy: Math.sin(rad) * speed,
  };
}

/**
 * Computes initial (vx, vy) for a parabolic projectile (grenade, mortar shell, poison canister)
 * to arc from (originX, originY) toward (targetX, targetY) in `flightTime` seconds under gravity `g`.
 */
export function computeArcVelocity(
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
  flightTime: number,
  gravity: number,
): { vx: number; vy: number } {
  const t = Math.max(0.25, flightTime);
  const vx = (targetX - originX) / t;
  const vy = (targetY - originY - 0.5 * gravity * t * t) / t;
  return { vx, vy };
}

export interface SliceAndDiceConfig {
  strikeCount: number;
  strikeInterval: number;
  cooldown: number;
  comboWindow: number;
  lungeSpeedX: number;
  reachX: number;
  reachY: number;
  normalDamage: number;
  finisherDamage: number;
}

export const SLICE_AND_DICE_CONFIG: SliceAndDiceConfig = {
  strikeCount: 4,
  strikeInterval: 0.085,
  cooldown: 1.05,
  comboWindow: 0.55,
  lungeSpeedX: 210,
  reachX: 112,
  reachY: 84,
  normalDamage: 1,
  finisherDamage: 2,
};

export interface SliceAndDiceState {
  active: boolean;
  heroId: CharacterId;
  facing: -1 | 1;
  strikesDone: number;
  nextStrikeTimer: number;
  cooldownTimer: number;
  comboStep: 0 | 1 | 2;
  comboResetTimer: number;
}

export interface SliceStrikeEvent {
  heroId: CharacterId;
  strikeIndex: number;
  isFinisher: boolean;
  damage: number;
  piercesShield: boolean;
  facing: -1 | 1;
  move: MeleeMoveSpec;
}

export type WeaponMotion = 'slash_down' | 'slash_up' | 'thrust' | 'slam' | 'spin' | 'x_cross';

export interface MeleeMoveSpec {
  label: string;
  damage: number;
  reachX: number;
  reachY: number;
  knockbackX: number;
  piercesShield: boolean;
  cooldown: number;
  motion: WeaponMotion;
  vfxAnim: string;
  vfxSheet: string;
  vfxFrame: number;
  vfxScale: number;
  detuneOffset: number;
  aoeRadius?: number;
  launchY?: number;
}

export interface HeroMeleeProfile {
  heroId: CharacterId;
  weaponClass: string;
  weaponTexture: string;
  chainName: string;
  accentHex: string;
  sparkColor: number;
  basic: MeleeMoveSpec;
  combo: MeleeMoveSpec;
  chain: {
    cooldown: number;
    strikeInterval: number;
    lungeSpeedX: number;
    deflectsProjectiles: boolean;
    strikes: readonly MeleeMoveSpec[];
  };
}

export const HERO_MELEE_PROFILES: Record<CharacterId, HeroMeleeProfile> = {
  kazi: {
    heroId: 'kazi',
    weaponClass: 'TWIN COMBAT BLADES',
    weaponTexture: 'weapon-kazi',
    chainName: 'SLICE & DICE',
    accentHex: '#ff5947',
    sparkColor: 0xfff4c2,
    basic: {
      label: 'SLICE!',
      damage: 1,
      reachX: 96,
      reachY: 78,
      knockbackX: 145,
      piercesShield: false,
      cooldown: 0.19,
      motion: 'slash_down',
      vfxAnim: 'slice-arc-down',
      vfxSheet: 'slice-dice-sheet',
      vfxFrame: 0,
      vfxScale: 1.05,
      detuneOffset: -40,
    },
    combo: {
      label: 'DICE!',
      damage: 1,
      reachX: 100,
      reachY: 80,
      knockbackX: 165,
      piercesShield: false,
      cooldown: 0.21,
      motion: 'slash_up',
      vfxAnim: 'slice-arc-up',
      vfxSheet: 'slice-dice-sheet',
      vfxFrame: 1,
      vfxScale: 1.1,
      detuneOffset: 120,
    },
    chain: {
      cooldown: 1.05,
      strikeInterval: 0.085,
      lungeSpeedX: 215,
      deflectsProjectiles: false,
      strikes: [
        {
          label: 'SLICE!',
          damage: 1,
          reachX: 112,
          reachY: 84,
          knockbackX: 145,
          piercesShield: false,
          cooldown: 0.085,
          motion: 'slash_down',
          vfxAnim: 'slice-arc-down',
          vfxSheet: 'slice-dice-sheet',
          vfxFrame: 0,
          vfxScale: 1.15,
          detuneOffset: -40,
        },
        {
          label: 'DICE!',
          damage: 1,
          reachX: 112,
          reachY: 84,
          knockbackX: 155,
          piercesShield: false,
          cooldown: 0.085,
          motion: 'slash_up',
          vfxAnim: 'slice-arc-up',
          vfxSheet: 'slice-dice-sheet',
          vfxFrame: 1,
          vfxScale: 1.18,
          detuneOffset: 120,
        },
        {
          label: 'CROSS-CUT!',
          damage: 1,
          reachX: 116,
          reachY: 86,
          knockbackX: 170,
          piercesShield: false,
          cooldown: 0.085,
          motion: 'x_cross',
          vfxAnim: 'slice-arc-cross',
          vfxSheet: 'slice-dice-sheet',
          vfxFrame: 3,
          vfxScale: 1.3,
          detuneOffset: 260,
        },
        {
          label: 'DICED!',
          damage: 2,
          reachX: 124,
          reachY: 90,
          knockbackX: 280,
          piercesShield: true,
          cooldown: 0.14,
          motion: 'slash_down',
          vfxAnim: 'slice-arc-finisher',
          vfxSheet: 'slice-dice-sheet',
          vfxFrame: 4,
          vfxScale: 1.55,
          detuneOffset: -140,
        },
      ],
    },
  },
  mosi: {
    heroId: 'mosi',
    weaponClass: 'TRENCH PICKAXE',
    weaponTexture: 'weapon-mosi',
    chainName: 'DEMO BREAKER',
    accentHex: '#ff8a3d',
    sparkColor: 0xffb347,
    basic: {
      label: 'CRACK!',
      damage: 1,
      reachX: 92,
      reachY: 78,
      knockbackX: 170,
      piercesShield: false,
      cooldown: 0.24,
      motion: 'slash_down',
      vfxAnim: 'mosi-arc-swing',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 0,
      vfxScale: 1.1,
      detuneOffset: -120,
    },
    combo: {
      label: 'SHATTER!',
      damage: 2,
      reachX: 98,
      reachY: 82,
      knockbackX: 220,
      piercesShield: true,
      cooldown: 0.27,
      motion: 'slash_up',
      vfxAnim: 'mosi-arc-hook',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 1,
      vfxScale: 1.2,
      detuneOffset: -40,
    },
    chain: {
      cooldown: 1.25,
      strikeInterval: 0.115,
      lungeSpeedX: 145,
      deflectsProjectiles: false,
      strikes: [
        {
          label: 'CRACK!',
          damage: 1,
          reachX: 102,
          reachY: 82,
          knockbackX: 150,
          piercesShield: false,
          cooldown: 0.115,
          motion: 'slash_down',
          vfxAnim: 'mosi-arc-swing',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 0,
          vfxScale: 1.18,
          detuneOffset: -100,
        },
        {
          label: 'RIP!',
          damage: 1,
          reachX: 106,
          reachY: 84,
          knockbackX: 185,
          piercesShield: true,
          cooldown: 0.115,
          motion: 'slash_up',
          vfxAnim: 'mosi-arc-hook',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 1,
          vfxScale: 1.26,
          detuneOffset: 40,
        },
        {
          label: 'BLAST SLAM!',
          damage: 3,
          reachX: 132,
          reachY: 96,
          knockbackX: 310,
          piercesShield: true,
          cooldown: 0.18,
          motion: 'slam',
          vfxAnim: 'mosi-arc-blast',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 2,
          vfxScale: 1.65,
          detuneOffset: -220,
          aoeRadius: 135,
          launchY: -190,
        },
      ],
    },
  },
  jalia: {
    heroId: 'jalia',
    weaponClass: 'GALE WAR-SPEAR',
    weaponTexture: 'weapon-jalia',
    chainName: 'TALON TEMPEST',
    accentHex: '#f6d58e',
    sparkColor: 0xfff3d1,
    basic: {
      label: 'JAB!',
      damage: 1,
      reachX: 134,
      reachY: 74,
      knockbackX: 155,
      piercesShield: false,
      cooldown: 0.21,
      motion: 'thrust',
      vfxAnim: 'jalia-arc-thrust',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 3,
      vfxScale: 1.22,
      detuneOffset: 90,
    },
    combo: {
      label: 'GALE SWEEP!',
      damage: 1,
      reachX: 130,
      reachY: 88,
      knockbackX: 215,
      piercesShield: false,
      cooldown: 0.23,
      motion: 'slash_up',
      vfxAnim: 'jalia-arc-sweep',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 4,
      vfxScale: 1.28,
      detuneOffset: 180,
      launchY: -120,
    },
    chain: {
      cooldown: 1.15,
      strikeInterval: 0.082,
      lungeSpeedX: 235,
      deflectsProjectiles: false,
      strikes: [
        {
          label: 'JAB!',
          damage: 1,
          reachX: 138,
          reachY: 78,
          knockbackX: 140,
          piercesShield: false,
          cooldown: 0.082,
          motion: 'thrust',
          vfxAnim: 'jalia-arc-thrust',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 3,
          vfxScale: 1.25,
          detuneOffset: 60,
        },
        {
          label: 'PIERCE!',
          damage: 1,
          reachX: 142,
          reachY: 80,
          knockbackX: 155,
          piercesShield: false,
          cooldown: 0.082,
          motion: 'thrust',
          vfxAnim: 'jalia-arc-thrust',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 3,
          vfxScale: 1.32,
          detuneOffset: 170,
        },
        {
          label: 'GALE SWEEP!',
          damage: 1,
          reachX: 138,
          reachY: 92,
          knockbackX: 190,
          piercesShield: false,
          cooldown: 0.082,
          motion: 'slash_up',
          vfxAnim: 'jalia-arc-sweep',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 4,
          vfxScale: 1.38,
          detuneOffset: 280,
        },
        {
          label: 'TEMPEST!',
          damage: 2,
          reachX: 152,
          reachY: 102,
          knockbackX: 310,
          piercesShield: true,
          cooldown: 0.15,
          motion: 'spin',
          vfxAnim: 'jalia-arc-cyclone',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 5,
          vfxScale: 1.62,
          detuneOffset: 340,
          launchY: -200,
        },
      ],
    },
  },
  tembo: {
    heroId: 'tembo',
    weaponClass: 'SIEGE WARHAMMER',
    weaponTexture: 'weapon-tembo',
    chainName: 'EARTHSHAKER',
    accentHex: '#a7c97e',
    sparkColor: 0xd9e89c,
    basic: {
      label: 'SMASH!',
      damage: 2,
      reachX: 118,
      reachY: 92,
      knockbackX: 260,
      piercesShield: false,
      cooldown: 0.34,
      motion: 'slash_down',
      vfxAnim: 'tembo-arc-smash',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 6,
      vfxScale: 1.38,
      detuneOffset: -260,
    },
    combo: {
      label: 'CRUSH!',
      damage: 2,
      reachX: 122,
      reachY: 96,
      knockbackX: 295,
      piercesShield: true,
      cooldown: 0.38,
      motion: 'slam',
      vfxAnim: 'tembo-arc-slam',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 7,
      vfxScale: 1.5,
      detuneOffset: -320,
      launchY: -150,
    },
    chain: {
      cooldown: 1.4,
      strikeInterval: 0.19,
      lungeSpeedX: 125,
      deflectsProjectiles: false,
      strikes: [
        {
          label: 'HEAVE!',
          damage: 2,
          reachX: 124,
          reachY: 96,
          knockbackX: 230,
          piercesShield: true,
          cooldown: 0.19,
          motion: 'slash_up',
          vfxAnim: 'tembo-arc-smash',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 6,
          vfxScale: 1.45,
          detuneOffset: -220,
          launchY: -160,
        },
        {
          label: 'EARTHSHAKER!',
          damage: 4,
          reachX: 158,
          reachY: 112,
          knockbackX: 360,
          piercesShield: true,
          cooldown: 0.24,
          motion: 'slam',
          vfxAnim: 'tembo-arc-quake',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 8,
          vfxScale: 1.85,
          detuneOffset: -380,
          aoeRadius: 165,
          launchY: -260,
        },
      ],
    },
  },
  zola: {
    heroId: 'zola',
    weaponClass: 'SPIKED TONFAS',
    weaponTexture: 'weapon-zola',
    chainName: 'IRON CYCLONE',
    accentHex: '#d4a85a',
    sparkColor: 0xe4edf2,
    basic: {
      label: 'JAB!',
      damage: 1,
      reachX: 88,
      reachY: 76,
      knockbackX: 135,
      piercesShield: false,
      cooldown: 0.17,
      motion: 'thrust',
      vfxAnim: 'zola-arc-punch',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 9,
      vfxScale: 1.04,
      detuneOffset: 40,
    },
    combo: {
      label: 'CROSS!',
      damage: 1,
      reachX: 94,
      reachY: 80,
      knockbackX: 175,
      piercesShield: false,
      cooldown: 0.19,
      motion: 'spin',
      vfxAnim: 'zola-arc-spin',
      vfxSheet: 'hero-vfx-sheet',
      vfxFrame: 10,
      vfxScale: 1.15,
      detuneOffset: 140,
    },
    chain: {
      cooldown: 1.1,
      strikeInterval: 0.068,
      lungeSpeedX: 255,
      deflectsProjectiles: true,
      strikes: [
        {
          label: 'JAB!',
          damage: 1,
          reachX: 96,
          reachY: 80,
          knockbackX: 115,
          piercesShield: false,
          cooldown: 0.068,
          motion: 'thrust',
          vfxAnim: 'zola-arc-punch',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 9,
          vfxScale: 1.08,
          detuneOffset: 20,
        },
        {
          label: 'HOOK!',
          damage: 1,
          reachX: 100,
          reachY: 82,
          knockbackX: 125,
          piercesShield: false,
          cooldown: 0.068,
          motion: 'slash_up',
          vfxAnim: 'zola-arc-spin',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 10,
          vfxScale: 1.14,
          detuneOffset: 110,
        },
        {
          label: 'SPIN!',
          damage: 1,
          reachX: 108,
          reachY: 86,
          knockbackX: 145,
          piercesShield: false,
          cooldown: 0.068,
          motion: 'spin',
          vfxAnim: 'zola-arc-spin',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 10,
          vfxScale: 1.24,
          detuneOffset: 200,
        },
        {
          label: 'SHRED!',
          damage: 1,
          reachX: 112,
          reachY: 88,
          knockbackX: 165,
          piercesShield: false,
          cooldown: 0.068,
          motion: 'x_cross',
          vfxAnim: 'zola-arc-cyclone',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 11,
          vfxScale: 1.32,
          detuneOffset: 290,
        },
        {
          label: 'CYCLONE!',
          damage: 2,
          reachX: 126,
          reachY: 96,
          knockbackX: 300,
          piercesShield: true,
          cooldown: 0.14,
          motion: 'spin',
          vfxAnim: 'zola-arc-cyclone',
          vfxSheet: 'hero-vfx-sheet',
          vfxFrame: 11,
          vfxScale: 1.6,
          detuneOffset: 380,
        },
      ],
    },
  },
};

export function getHeroMeleeProfile(heroId: CharacterId): HeroMeleeProfile {
  return HERO_MELEE_PROFILES[heroId];
}

export function createSliceAndDiceState(heroId: CharacterId = 'kazi'): SliceAndDiceState {
  return {
    active: false,
    heroId,
    facing: 1,
    strikesDone: 0,
    nextStrikeTimer: 0,
    cooldownTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
  };
}

function makeStrikeEvent(
  heroId: CharacterId,
  strikeIndex: number,
  facing: -1 | 1,
): SliceStrikeEvent {
  const profile = HERO_MELEE_PROFILES[heroId];
  const strikes = profile.chain.strikes;
  const clampedIdx = Math.min(strikeIndex, strikes.length - 1);
  const move = strikes[clampedIdx];
  const isFinisher = clampedIdx >= strikes.length - 1;
  return {
    heroId,
    strikeIndex: clampedIdx,
    isFinisher,
    damage: move.damage,
    piercesShield: move.piercesShield,
    facing,
    move,
  };
}

/**
 * Directly triggers the active hero's unique Chain Attack if ready.
 */
export function triggerHeroChain(
  state: SliceAndDiceState,
  heroId: CharacterId,
  facing: -1 | 1,
  ignoreCooldown = false,
): SliceStrikeEvent | null {
  if (state.active) return null;
  if (!ignoreCooldown && state.cooldownTimer > 0) return null;

  const profile = HERO_MELEE_PROFILES[heroId];
  state.active = true;
  state.heroId = heroId;
  state.facing = facing;
  state.strikesDone = 1;
  state.nextStrikeTimer = profile.chain.strikeInterval;
  state.cooldownTimer = profile.chain.cooldown;
  state.comboStep = 0;
  state.comboResetTimer = 0;
  return makeStrikeEvent(heroId, 0, facing);
}

/**
 * Directly triggers Kazi's 4-hit Slice & Dice flurry (backwards-compatible wrapper).
 */
export function triggerSliceAndDice(
  state: SliceAndDiceState,
  facing: -1 | 1,
  _cfg: SliceAndDiceConfig = SLICE_AND_DICE_CONFIG,
  ignoreCooldown = false,
): SliceStrikeEvent | null {
  return triggerHeroChain(state, state.heroId, facing, ignoreCooldown);
}

/**
 * Chains 3 rapid melee inputs for any hero:
 *  - Hit 1: hero's unique Basic attack
 *  - Hit 2: hero's unique Combo attack
 *  - Hit 3: automatically launches the hero's unique Chain Attack!
 */
export function advanceHeroMelee(
  state: SliceAndDiceState,
  heroId: CharacterId,
  facing: -1 | 1,
  comboWindow: number = SLICE_AND_DICE_CONFIG.comboWindow,
):
  | { kind: 'basic' | 'combo'; comboStep: 1 | 2; move: MeleeMoveSpec }
  | { kind: 'chain'; strike: SliceStrikeEvent }
  | null {
  if (state.active) return null;

  if (state.heroId !== heroId) {
    state.heroId = heroId;
    state.comboStep = 0;
    state.comboResetTimer = 0;
  }

  if (state.comboStep >= 2) {
    const strike = triggerHeroChain(state, heroId, facing, true);
    if (!strike) return null;
    return { kind: 'chain', strike };
  }

  const profile = HERO_MELEE_PROFILES[heroId];
  state.comboStep = (state.comboStep + 1) as 1 | 2;
  state.comboResetTimer = comboWindow;
  if (state.comboStep === 1) {
    return { kind: 'basic', comboStep: 1, move: profile.basic };
  }
  return { kind: 'combo', comboStep: 2, move: profile.combo };
}

/**
 * Chains 3 rapid melee inputs (backwards-compatible wrapper).
 */
export function advanceMeleeCombo(
  state: SliceAndDiceState,
  facing: -1 | 1,
  cfg: SliceAndDiceConfig = SLICE_AND_DICE_CONFIG,
):
  | { kind: 'chop'; comboStep: 1 | 2 }
  | { kind: 'slice_and_dice'; strike: SliceStrikeEvent }
  | null {
  const res = advanceHeroMelee(state, state.heroId, facing, cfg.comboWindow);
  if (!res) return null;
  if (res.kind === 'chain') {
    return { kind: 'slice_and_dice', strike: res.strike };
  }
  return { kind: 'chop', comboStep: res.comboStep };
}

/**
 * Advances active hero chain timers and emits subsequent strikes.
 */
export function stepSliceAndDice(
  state: SliceAndDiceState,
  dt: number,
  _cfg: SliceAndDiceConfig = SLICE_AND_DICE_CONFIG,
): { strike: SliceStrikeEvent | null; finished: boolean } {
  if (state.cooldownTimer > 0) {
    state.cooldownTimer = Math.max(0, state.cooldownTimer - dt);
  }
  if (!state.active && state.comboResetTimer > 0) {
    state.comboResetTimer = Math.max(0, state.comboResetTimer - dt);
    if (state.comboResetTimer === 0) {
      state.comboStep = 0;
    }
  }

  if (!state.active) {
    return { strike: null, finished: false };
  }

  const profile = HERO_MELEE_PROFILES[state.heroId];
  state.nextStrikeTimer -= dt;
  if (state.nextStrikeTimer > 0) {
    return { strike: null, finished: false };
  }

  if (state.strikesDone < profile.chain.strikes.length) {
    const idx = state.strikesDone;
    state.strikesDone += 1;
    state.nextStrikeTimer += profile.chain.strikeInterval;
    return { strike: makeStrikeEvent(state.heroId, idx, state.facing), finished: false };
  }

  state.active = false;
  state.strikesDone = 0;
  state.nextStrikeTimer = 0;
  return { strike: null, finished: true };
}

export type EnemyAttackId =
  | 'lunge_bite'
  | 'leap_slam'
  | 'tail_whip'
  | 'gore_bash'
  | 'hammer_smash'
  | 'dive_talon'
  | 'spread_burst'
  | 'rapid_burst'
  | 'frag_grenade'
  | 'flame_arc'
  | 'sniper_shot'
  | 'aerial_flare'
  | 'horn_charge'
  | 'gas_trap'
  | 'mortar_barrage'
  | 'shield_rampage';

export interface EnemyQuipBank {
  spot: readonly string[];
  attack: readonly string[];
  death: readonly string[];
}

export const ENEMY_QUIPS: Record<EnemyKind, EnemyQuipBank> = {
  hyena: {
    spot: ['HEH-HEH! FRESH MEAT!', 'LOOK WHO WANDERED IN!', 'GET THE REBELS!'],
    attack: ['CHEW ON THIS!', 'LAUGH THIS OFF!', "RIP 'EM APART!"],
    death: ['FOR KASONGOO!!', 'TELL KASONGOO... I TRIED!', 'KASONGOO WILL AVENGE ME!'],
  },
  croc: {
    spot: ['YOU NEVER SAW ME...', "SWAMP'S CLAIMIN' YOU!", 'TIME TO BITE...'],
    attack: ['SNAP! CRUNCH!', 'TAIL TO THE FACE!', 'BREATHE THIS IN!'],
    death: ['FOR KASONGOO!! BACK TO THE MUD...', 'MY SCALES... FOR KASONGOO!!', 'KASONGOO... REMEMBER ME!'],
  },
  vulture: {
    spot: ['EYES ON PREY!', 'CARRION INCOMING!', 'LOCKED ON TARGET!'],
    attack: ['DEATH FROM ABOVE!', 'PICK YOUR BONES!', 'SWOOPING IN!'],
    death: ['FOR KASONGOO!! GOING DOWN...!', 'CLIPPED MY WINGS... KASONGOO!!', 'FOR KASONGOO!!'],
  },
  buffalo: {
    spot: ['STAMPEDE TIME!', 'HOLD THE LINE!', "YOU AIN'T PASSIN'!"],
    attack: ['HORNS FIRST!', 'EAT LEAD, REBEL!', "TRAMPLE 'EM!"],
    death: ['FOR KASONGOO!! TIMBER...!', 'BROKEN HORN... FOR KASONGOO!!', 'KASONGOO... FORGIVE ME!'],
  },
  rhino: {
    spot: ['CRUSH THE UPRISING!', 'NONE BREAK MY SHIELD!', 'SIEGE MODE!'],
    attack: ['FLAT AS DUST!', 'FEEL THE HAMMER!', 'RAIN FIRE!'],
    death: ['FOR KASONGOO!! IMPOSSIBLE...!', 'MY ARMOR... FOR KASONGOO!!', 'THE WALL FALLS... KASONGOO!'],
  },
};

export function pickEnemyQuip(
  kind: EnemyKind,
  event: keyof EnemyQuipBank,
  seed: number,
): string {
  const list = ENEMY_QUIPS[kind][event];
  return list[Math.abs(seed) % list.length];
}

/**
 * Selects a varied, distance-aware enemy attack (including dedicated close-range moves for every archetype)
 * without repeating the same move consecutively.
 */
export function pickEnemyAttack(
  kind: EnemyKind,
  dist: number,
  dy: number,
  attackCounter: number,
  lastAttack?: EnemyAttackId,
): EnemyAttackId {
  let pool: readonly EnemyAttackId[];
  const close = dist < 155 && Math.abs(dy) < 110;

  if (kind === 'hyena') {
    if (close) {
      pool = ['lunge_bite', 'leap_slam', 'spread_burst', 'flame_arc'];
    } else if (dist < 260) {
      pool = ['spread_burst', 'leap_slam', 'frag_grenade', 'rapid_burst', 'flame_arc'];
    } else {
      pool = ['rapid_burst', 'frag_grenade', 'flame_arc', 'spread_burst'];
    }
  } else if (kind === 'vulture') {
    if (dist < 240) {
      pool = ['dive_talon', 'aerial_flare', 'spread_burst', 'sniper_shot'];
    } else {
      pool = ['sniper_shot', 'spread_burst', 'dive_talon', 'aerial_flare', 'flame_arc'];
    }
  } else if (kind === 'buffalo') {
    if (close) {
      pool = ['gore_bash', 'leap_slam', 'horn_charge', 'spread_burst'];
    } else if (Math.abs(dy) < 95) {
      pool = ['horn_charge', 'rapid_burst', 'spread_burst', 'leap_slam'];
    } else {
      pool = ['rapid_burst', 'spread_burst', 'frag_grenade'];
    }
  } else if (kind === 'croc') {
    if (close) {
      pool = ['tail_whip', 'lunge_bite', 'leap_slam', 'gas_trap'];
    } else if (dist < 230) {
      pool = ['lunge_bite', 'leap_slam', 'spread_burst', 'gas_trap'];
    } else {
      pool = ['gas_trap', 'spread_burst', 'lunge_bite'];
    }
  } else {
    // Rhino Juggernaut
    if (close) {
      pool = ['hammer_smash', 'gore_bash', 'shield_rampage', 'leap_slam'];
    } else {
      pool = ['shield_rampage', 'mortar_barrage', 'hammer_smash', 'spread_burst'];
    }
  }

  let picked = pool[Math.abs(attackCounter) % pool.length];
  if (lastAttack && picked === lastAttack && pool.length > 1) {
    picked = pool[(Math.abs(attackCounter) + 1) % pool.length];
  }
  return picked;
}

/**
 * Resolves enemy facing toward the player with a horizontal deadzone & turn cooldown
 * so enemies never rapidly spin left/right when overlapping the player.
 */
export function resolveEnemyFacing(
  currentFacing: -1 | 1,
  dxToPlayer: number,
  canTurn: boolean,
  turnCooldown: number,
  deadzonePx = 44,
): { facing: -1 | 1; turned: boolean } {
  if (!canTurn || turnCooldown > 0) {
    return { facing: currentFacing, turned: false };
  }
  if (Math.abs(dxToPlayer) <= deadzonePx) {
    return { facing: currentFacing, turned: false };
  }
  const desired: -1 | 1 = dxToPlayer > 0 ? 1 : -1;
  if (desired === currentFacing) {
    return { facing: currentFacing, turned: false };
  }
  return { facing: desired, turned: true };
}

export interface CarcassBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  restitution: number;
  friction: number;
  groundY: number;
  bounces: number;
  resting: boolean;
}

/**
 * Integrates 2D rigid-body-style carcass physics: gravity, floor bounce with restitution,
 * ground friction, spin damping, and world-wall rebounds.
 */
export function stepCarcassBody(
  body: CarcassBody,
  dt: number,
  worldWidth: number,
  gravity = 1380,
): { bounced: boolean; impactSpeed: number } {
  let bounced = false;
  let impactSpeed = 0;

  if (body.resting) {
    return { bounced, impactSpeed };
  }

  body.vy += gravity * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.angVel * dt;

  // World wall bounds
  if (body.x < 16) {
    body.x = 16;
    body.vx = Math.abs(body.vx) * 0.55;
    body.angVel = -body.angVel * 0.6;
  } else if (body.x > worldWidth - 16) {
    body.x = worldWidth - 16;
    body.vx = -Math.abs(body.vx) * 0.55;
    body.angVel = -body.angVel * 0.6;
  }

  // Ground collision with realistic bounce, friction, and angular roll coupling
  if (body.y >= body.groundY) {
    body.y = body.groundY;
    impactSpeed = Math.abs(body.vy);
    if (impactSpeed > 65) {
      bounced = true;
      body.bounces += 1;
      body.vy = -impactSpeed * body.restitution;
      body.vx *= 1 - body.friction * 0.45;
      body.angVel = body.vx * 1.45;
    } else {
      body.vy = 0;
      const drag = Math.max(0, 1 - body.friction * 9 * dt);
      body.vx *= drag;
      body.angVel = body.vx * 1.1;
      if (Math.abs(body.vx) < 8) {
        body.vx = 0;
        body.angVel = 0;
        body.resting = true;
      }
    }
  }

  return { bounced, impactSpeed };
}

/**
 * Applies an external kick, slash, or blast impulse to a carcass piece, waking it from rest.
 */
export function applyCarcassImpulse(
  body: CarcassBody,
  impulseX: number,
  impulseY: number,
  spinImpulse?: number,
): void {
  body.resting = false;
  body.vx += impulseX;
  body.vy = Math.min(body.vy + impulseY, impulseY);
  body.angVel += spinImpulse ?? impulseX * 1.8;
}

