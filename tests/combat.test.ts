import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyEnemyDamage,
  computeAimAngle,
  computeArcVelocity,
  computeKeyboardAimAngle,
  computePelletAngles,
  computeShotVelocity,
  ENEMY_ARCHETYPES,
  WEAPONS,
  type EnemyState,
} from '../src/rules/combat.ts';
import {
  createRiverSpec,
  getCycledPalette,
  renderIndexedToRgba,
} from '../src/systems/paletteCycler.ts';

test('palette cycler rotates river color ranges and preserves transparency', () => {
  const spec = createRiverSpec();
  const pal0 = getCycledPalette(spec.palette, spec.ranges, 0);
  const pal1 = getCycledPalette(spec.palette, spec.ranges, 1);

  assert.deepEqual(pal1[1], pal0[4]);
  assert.deepEqual(pal1[2], pal0[1]);
  assert.deepEqual(pal1[3], pal0[2]);
  assert.deepEqual(pal1[4], pal0[3]);

  const pal4 = getCycledPalette(spec.palette, spec.ranges, 4);
  assert.deepEqual(pal4, pal0);

  const rgba = renderIndexedToRgba(spec, 1);
  assert.equal(rgba.length, spec.width * spec.height * 4);
  let hasTransparent = false;
  let hasOpaque = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] === 0) hasTransparent = true;
    if (rgba[i] === 255) hasOpaque = true;
  }
  assert.equal(hasTransparent, true);
  assert.equal(hasOpaque, true);
});

test('Hyena Grunt takes damage, triggers hit flash, and is defeated at 0 HP', () => {
  const enemy: EnemyState = {
    id: 1,
    kind: 'hyena',
    hp: ENEMY_ARCHETYPES.hyena.maxHp,
    maxHp: ENEMY_ARCHETYPES.hyena.maxHp,
    facing: -1,
    patrolMinX: 100,
    patrolMaxX: 300,
    fireCooldown: 1,
    telegraphTimer: 0,
    lungeTimer: 0,
    hitFlashTimer: 0,
    alive: true,
  };

  const r1 = applyEnemyDamage(enemy, WEAPONS.smg.damage, 1);
  assert.equal(r1.blocked, false);
  assert.equal(r1.hpRemaining, 2);
  assert.equal(r1.defeated, false);
  assert.ok(enemy.hitFlashTimer > 0);

  applyEnemyDamage(enemy, 1, 1);
  const r3 = applyEnemyDamage(enemy, 1, 1);
  assert.equal(r3.hpRemaining, 0);
  assert.equal(r3.defeated, true);
  assert.equal(enemy.alive, false);
});

test('Rhino Juggernaut frontal riot shield deflects front shots but takes damage from behind', () => {
  const rhino: EnemyState = {
    id: 5,
    kind: 'rhino',
    hp: ENEMY_ARCHETYPES.rhino.maxHp,
    maxHp: ENEMY_ARCHETYPES.rhino.maxHp,
    facing: -1, // Facing left toward Kazi
    patrolMinX: 1700,
    patrolMaxX: 2050,
    fireCooldown: 2,
    telegraphTimer: 0,
    lungeTimer: 0,
    hitFlashTimer: 0,
    alive: true,
  };

  // Bullet flying right (+1) hits Rhino's left-facing shield -> BLOCKED!
  const front = applyEnemyDamage(rhino, 1, 1);
  assert.equal(front.blocked, true);
  assert.equal(front.hpRemaining, 8);

  // Kazi dashes behind Rhino and shoots left (-1) into Rhino's back -> HITS!
  const back = applyEnemyDamage(rhino, 1, -1);
  assert.equal(back.blocked, false);
  assert.equal(back.hpRemaining, 7);
});

test('shotgun computes symmetric pellet spread angles', () => {
  const angles = computePelletAngles(WEAPONS.shotgun.pellets, WEAPONS.shotgun.spreadDeg);
  assert.deepEqual(angles, [-7, 0, 7]);
});

test('360-degree mouse aiming and 8-way keyboard aiming produce accurate shot vectors', () => {
  // Aiming straight up (-90 deg)
  const upAngle = computeAimAngle(100, 200, 100, 50);
  const upVel = computeShotVelocity(upAngle, 0, 600);
  assert.ok(Math.abs(upVel.vx) < 1e-6);
  assert.ok(Math.abs(upVel.vy + 600) < 1e-6);

  // Keyboard diagonal up-right
  const diagAngle = computeKeyboardAimAngle(1, 1, -1);
  const diagVel = computeShotVelocity(diagAngle, 0, 600);
  assert.ok(diagVel.vx > 400);
  assert.ok(diagVel.vy < -400);
});

test('computeArcVelocity launches grenades and mortars onto the target in flightTime', () => {
  const g = 900;
  const t = 0.8;
  const { vx, vy } = computeArcVelocity(100, 400, 340, 400, t, g);
  const landX = 100 + vx * t;
  const landY = 400 + vy * t + 0.5 * g * t * t;
  assert.ok(Math.abs(landX - 340) < 1e-6);
  assert.ok(Math.abs(landY - 400) < 1e-6);
  assert.ok(vy < -300, 'arc projectile should launch upward');
});
