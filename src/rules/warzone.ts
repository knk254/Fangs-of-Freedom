export type StructureKind = 'bunker' | 'tower' | 'tent' | 'barricade';

export type StructureDamageStage = 'intact' | 'damaged' | 'destroyed';

export interface DestructibleStructureState {
  id: number;
  kind: StructureKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  stage: StructureDamageStage;
}

export interface StructureHitResult {
  hpRemaining: number;
  stage: StructureDamageStage;
  justDamaged: boolean;
  justDestroyed: boolean;
}

export function createDestructibleStructure(
  id: number,
  kind: StructureKind,
  x: number,
  y: number,
): DestructibleStructureState {
  const maxHpByKind: Record<StructureKind, number> = {
    bunker: 5,
    tower: 4,
    tent: 3,
    barricade: 2,
  };
  const maxHp = maxHpByKind[kind];
  return {
    id,
    kind,
    x,
    y,
    hp: maxHp,
    maxHp,
    stage: 'intact',
  };
}

/**
 * Applies damage to a battlefield structure and transitions its visual state:
 * intact -> damaged (<= 50% HP) -> destroyed (0 HP, rubble).
 */
export function damageStructure(
  structure: DestructibleStructureState,
  damage: number,
): StructureHitResult {
  if (structure.stage === 'destroyed' || damage <= 0) {
    return {
      hpRemaining: structure.hp,
      stage: structure.stage,
      justDamaged: false,
      justDestroyed: false,
    };
  }

  const prevStage = structure.stage;
  structure.hp = Math.max(0, structure.hp - damage);

  if (structure.hp === 0) {
    structure.stage = 'destroyed';
  } else if (structure.hp <= Math.ceil(structure.maxHp * 0.5)) {
    structure.stage = 'damaged';
  }

  return {
    hpRemaining: structure.hp,
    stage: structure.stage,
    justDamaged: prevStage === 'intact' && structure.stage === 'damaged',
    justDestroyed: structure.stage === 'destroyed',
  };
}

/**
 * Picks an incoming artillery strike X coordinate near the player (clamped to world bounds),
 * biased slightly ahead or around the player's current position so it feels intense yet dodgeable.
 */
export function pickArtilleryTargetX(
  playerX: number,
  worldWidth: number,
  randomUnit: number,
): number {
  const offset = (randomUnit - 0.5) * 440;
  return Math.max(80, Math.min(worldWidth - 80, Math.round(playerX + offset)));
}
