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
): DamageResult {
  if (!enemy.alive) {
    return { hpRemaining: 0, defeated: false, blocked: false };
  }

  const arch = ENEMY_ARCHETYPES[enemy.kind];
  if (arch.frontalShield && bulletDir === -enemy.facing) {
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

