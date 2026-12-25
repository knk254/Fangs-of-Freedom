import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceHeroMelee,
  advanceMeleeCombo,
  applyCarcassImpulse,
  applyEnemyDamage,
  computeAimAngle,
  computeArcVelocity,
  computeKeyboardAimAngle,
  computePelletAngles,
  computeShotVelocity,
  createSliceAndDiceState,
  ENEMY_ARCHETYPES,
  ENEMY_QUIPS,
  getHeroMeleeProfile,
  HERO_MELEE_PROFILES,
  pickEnemyAttack,
  pickEnemyQuip,
  resolveEnemyFacing,
  SLICE_AND_DICE_CONFIG,
  stepCarcassBody,
  stepSliceAndDice,
  triggerHeroChain,
  triggerSliceAndDice,
  WEAPONS,
  type CarcassBody,
  type EnemyAttackId,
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

test('Slice & Dice flurry emits 4 rapid strikes ending with a shield-piercing finisher', () => {
  const st = createSliceAndDiceState();
  const s0 = triggerSliceAndDice(st, 1);
  assert.ok(s0);
  assert.equal(s0.strikeIndex, 0);
  assert.equal(s0.isFinisher, false);
  assert.equal(st.active, true);

  // Cooldown/active prevents re-triggering mid-flurry
  assert.equal(triggerSliceAndDice(st, 1), null);

  const strikes = [s0];
  let finished = false;
  for (let i = 0; i < 60 && !finished; i++) {
    const res = stepSliceAndDice(st, 1 / 60);
    if (res.strike) strikes.push(res.strike);
    if (res.finished) finished = true;
  }

  assert.equal(finished, true);
  assert.equal(st.active, false);
  assert.equal(strikes.length, SLICE_AND_DICE_CONFIG.strikeCount);
  assert.equal(strikes[3].isFinisher, true);
  assert.equal(strikes[3].piercesShield, true);
  assert.equal(strikes[3].damage, SLICE_AND_DICE_CONFIG.finisherDamage);

  // Still on cooldown immediately after finishing
  assert.equal(triggerSliceAndDice(st, 1), null);
  stepSliceAndDice(st, SLICE_AND_DICE_CONFIG.cooldown + 0.05);
  assert.ok(triggerSliceAndDice(st, -1));
});

test('3-hit melee combo chains chop -> chop -> Slice & Dice flurry and resets after window', () => {
  const st = createSliceAndDiceState();
  const h1 = advanceMeleeCombo(st, 1);
  assert.deepEqual(h1, { kind: 'chop', comboStep: 1 });

  // Wait past combo window -> resets to 0
  stepSliceAndDice(st, SLICE_AND_DICE_CONFIG.comboWindow + 0.1);
  assert.equal(st.comboStep, 0);

  // Rapid 3-hit chain
  assert.deepEqual(advanceMeleeCombo(st, 1), { kind: 'chop', comboStep: 1 });
  assert.deepEqual(advanceMeleeCombo(st, 1), { kind: 'chop', comboStep: 2 });
  const h3 = advanceMeleeCombo(st, 1);
  assert.equal(h3?.kind, 'slice_and_dice');
  assert.equal(st.active, true);
});

test('every squad hero has a unique weapon class, basic, combo, and chain finisher', () => {
  const ids = ['kazi', 'mosi', 'jalia', 'tembo', 'zola'] as const;
  const weaponClasses = new Set<string>();
  const chainNames = new Set<string>();

  for (const id of ids) {
    const profile = getHeroMeleeProfile(id);
    weaponClasses.add(profile.weaponClass);
    chainNames.add(profile.chainName);

    // Basic -> Combo -> Chain progression
    const st = createSliceAndDiceState(id);
    const b = advanceHeroMelee(st, id, 1);
    assert.equal(b?.kind, 'basic');
    const c = advanceHeroMelee(st, id, 1);
    assert.equal(c?.kind, 'combo');
    const ch = advanceHeroMelee(st, id, 1);
    assert.equal(ch?.kind, 'chain');
    assert.equal(st.active, true);

    // Step through entire hero chain and verify exact strike count & shield-piercing finisher
    const strikes = [ch.strike];
    let finished = false;
    for (let i = 0; i < 120 && !finished; i++) {
      const step = stepSliceAndDice(st, 1 / 60);
      if (step.strike) strikes.push(step.strike);
      if (step.finished) finished = true;
    }
    assert.equal(finished, true);
    assert.equal(strikes.length, HERO_MELEE_PROFILES[id].chain.strikes.length);
    assert.equal(strikes[strikes.length - 1].isFinisher, true);
    assert.equal(strikes[strikes.length - 1].piercesShield, true);
  }

  assert.equal(weaponClasses.size, 5);
  assert.equal(chainNames.size, 5);

  // Distinct class identities: Jalia spear out-reaches Kazi blades, Tembo hammer hits hardest, Zola deflects bullets
  assert.ok(HERO_MELEE_PROFILES.jalia.basic.reachX > HERO_MELEE_PROFILES.kazi.basic.reachX);
  assert.ok(HERO_MELEE_PROFILES.tembo.chain.strikes[1].damage >= 4);
  assert.equal(HERO_MELEE_PROFILES.zola.chain.deflectsProjectiles, true);
  assert.ok((HERO_MELEE_PROFILES.mosi.chain.strikes[2].aoeRadius ?? 0) > 100);
  assert.ok(triggerHeroChain(createSliceAndDiceState('zola'), 'zola', -1));
});

test('pickEnemyAttack varies attacks by range and never repeats the same attack back-to-back', () => {
  const seenClose = new Set<EnemyAttackId>();
  let last: EnemyAttackId | undefined;
  for (let i = 0; i < 6; i++) {
    const next = pickEnemyAttack('hyena', 100, 0, i, last);
    if (last) assert.notEqual(next, last);
    seenClose.add(next);
    last = next;
  }
  assert.ok(seenClose.size >= 3, `expected >= 3 close-range hyena attacks, got ${seenClose.size}`);
  assert.ok(seenClose.has('lunge_bite'));
  assert.ok(seenClose.has('leap_slam'));

  const seenFar = new Set<EnemyAttackId>();
  last = undefined;
  for (let i = 0; i < 6; i++) {
    const next = pickEnemyAttack('hyena', 320, 0, i, last);
    if (last) assert.notEqual(next, last);
    seenFar.add(next);
    last = next;
  }
  assert.ok(seenFar.has('frag_grenade'));
  assert.ok(seenFar.has('flame_arc'));
  assert.ok(seenFar.has('spread_burst'));

  // Close-range specialty attacks & quips exist for every enemy archetype
  assert.equal(pickEnemyAttack('croc', 100, 0, 0), 'tail_whip');
  assert.equal(pickEnemyAttack('buffalo', 100, 0, 0), 'gore_bash');
  assert.equal(pickEnemyAttack('rhino', 100, 0, 0), 'hammer_smash');
  assert.equal(pickEnemyAttack('vulture', 150, 40, 0), 'dive_talon');

  for (const kind of ['hyena', 'croc', 'vulture', 'buffalo', 'rhino'] as const) {
    assert.ok(ENEMY_QUIPS[kind].spot.length >= 2);
    assert.ok(pickEnemyQuip(kind, 'spot', 0).length > 0);
    assert.ok(pickEnemyQuip(kind, 'attack', 1).length > 0);
    assert.ok(pickEnemyQuip(kind, 'death', 2).length > 0);
  }
});

test('resolveEnemyFacing prevents rapid spinning when player overlaps enemy', () => {
  // Within 44px deadzone -> never flips even if dx switches sign
  assert.deepEqual(resolveEnemyFacing(1, -12, true, 0), { facing: 1, turned: false });
  assert.deepEqual(resolveEnemyFacing(-1, 18, true, 0), { facing: -1, turned: false });

  // Outside deadzone while on turnCooldown -> stays put
  assert.deepEqual(resolveEnemyFacing(1, -120, true, 0.2), { facing: 1, turned: false });

  // Outside deadzone and cooldown elapsed -> turns cleanly once
  assert.deepEqual(resolveEnemyFacing(1, -120, true, 0), { facing: -1, turned: true });
});

test('carcass physics bounces on floor, settles to rest, and wakes on impulse', () => {
  const piece: CarcassBody = {
    x: 400,
    y: 420,
    vx: 140,
    vy: -220,
    angle: 0,
    angVel: 280,
    restitution: 0.45,
    friction: 0.55,
    groundY: 472,
    bounces: 0,
    resting: false,
  };

  let bounced = false;
  for (let i = 0; i < 240 && !piece.resting; i++) {
    const res = stepCarcassBody(piece, 1 / 60, 2880);
    if (res.bounced) bounced = true;
  }

  assert.equal(bounced, true, 'carcass should bounce at least once on impact');
  assert.equal(piece.resting, true, 'carcass should settle to rest via friction');
  assert.equal(piece.y, 472);
  assert.ok(piece.x > 400);

  // Kicking / blasting wakes the carcass back up
  applyCarcassImpulse(piece, -180, -260);
  assert.equal(piece.resting, false);
  assert.ok(piece.vy < -200);
});
