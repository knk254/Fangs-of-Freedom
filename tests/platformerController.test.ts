import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterProfile } from '../src/characters/roster.ts';
import {
  createControllerState,
  stepPlatformerController,
  type BodyContacts,
  type ControllerInput,
} from '../src/rules/platformerController.ts';

const kazi = getCharacterProfile('kazi').movement;
const DT = 1 / 60;

const idleInput: ControllerInput = {
  moveX: 0,
  moveY: 0,
  jumpPressed: false,
  jumpHeld: false,
  jumpReleased: false,
  dashPressed: false,
};

const onFloor: BodyContacts = {
  onFloor: true,
  onCeiling: false,
  wallLeft: false,
  wallRight: false,
  overlappingLadderId: null,
};

const inAir: BodyContacts = {
  onFloor: false,
  onCeiling: false,
  wallLeft: false,
  wallRight: false,
  overlappingLadderId: null,
};

test('Kazi coyote time allows jump within 6 ticks of leaving ledge and rejects after', () => {
  const s = createControllerState();
  stepPlatformerController(s, idleInput, onFloor, kazi, DT);

  for (let i = 0; i < 5; i++) {
    stepPlatformerController(s, idleInput, inAir, kazi, DT);
  }
  const ev = stepPlatformerController(
    s,
    { ...idleInput, jumpPressed: true, jumpHeld: true },
    inAir,
    kazi,
    DT,
  );
  assert.equal(ev.jumped, true);
  assert.ok(s.vy < -400);

  const s2 = createControllerState();
  stepPlatformerController(s2, idleInput, onFloor, kazi, DT);
  for (let i = 0; i < 8; i++) {
    stepPlatformerController(s2, idleInput, inAir, kazi, DT);
  }
  const ev2 = stepPlatformerController(
    s2,
    { ...idleInput, jumpPressed: true, jumpHeld: true },
    inAir,
    kazi,
    DT,
  );
  assert.equal(ev2.jumped, false);
});

test('Kazi jump buffer fires on landing and respects early release', () => {
  const s = createControllerState();
  stepPlatformerController(s, { ...idleInput, jumpPressed: true, jumpHeld: true }, inAir, kazi, DT);
  stepPlatformerController(s, { ...idleInput, jumpReleased: true }, inAir, kazi, DT);

  const ev = stepPlatformerController(s, idleInput, onFloor, kazi, DT);
  assert.equal(ev.jumped, true);
  assert.ok(s.vy > -kazi.jumpSpeed * 0.7, `expected cut jump, got vy=${s.vy}`);
});

test('Kazi Velocity Dash grants burst speed, zero gravity, and dodge invulnerability', () => {
  const s = createControllerState();
  const ev = stepPlatformerController(
    s,
    { ...idleInput, moveX: 1, dashPressed: true },
    onFloor,
    kazi,
    DT,
  );
  assert.equal(ev.dashed, true);
  assert.equal(s.anim, 'dash');
  assert.equal(s.vx, kazi.dashSpeed);
  assert.equal(s.vy, 0);
  assert.ok(s.dodgeInvulnTimer > 0.2);
});

test('Kazi can wall-climb and wall-jump off a vertical wall', () => {
  const s = createControllerState();
  const onRightWall: BodyContacts = { ...inAir, wallRight: true };

  stepPlatformerController(s, { ...idleInput, moveX: 1, moveY: -1 }, onRightWall, kazi, DT);
  assert.equal(s.anim, 'wall_climb');
  assert.equal(s.vy, -kazi.wallClimbSpeed);

  const ev = stepPlatformerController(
    s,
    { ...idleInput, moveX: 1, jumpPressed: true, jumpHeld: true },
    onRightWall,
    kazi,
    DT,
  );
  assert.equal(ev.wallJumped, true);
  assert.equal(s.facing, -1);
  assert.ok(s.vx < -250);
  assert.ok(s.vy < -400);
});

test('Kazi can jump from one ladder to the next in a fluid chain without re-sticking to the first', () => {
  const s = createControllerState();
  const onLadder1: BodyContacts = { ...inAir, overlappingLadderId: 1 };
  const onLadder2: BodyContacts = { ...inAir, overlappingLadderId: 2 };
  const onLadder3: BodyContacts = { ...inAir, overlappingLadderId: 3 };

  // Grab ladder 1 by pressing Up
  const grab1 = stepPlatformerController(s, { ...idleInput, moveY: -1 }, onLadder1, kazi, DT);
  assert.equal(grab1.ladderGrabbed, true);
  assert.equal(s.onLadderId, 1);
  assert.equal(s.ladderChainCount, 1);

  // Jump right off ladder 1
  const jump1 = stepPlatformerController(
    s,
    { ...idleInput, moveX: 1, jumpPressed: true, jumpHeld: true },
    onLadder1,
    kazi,
    DT,
  );
  assert.equal(jump1.ladderJumped, true);
  assert.equal(s.onLadderId, null);
  assert.equal(s.vx, kazi.ladderJumpX);
  assert.equal(s.vy, -kazi.ladderJumpY);

  // Still overlapping ladder 1 on the very next tick: must NOT re-stick!
  stepPlatformerController(s, { ...idleInput, moveX: 1, moveY: -1 }, onLadder1, kazi, DT);
  assert.equal(s.onLadderId, null);

  // Reach ladder 2 in mid-air: auto-catches and increments chain to 2!
  const grab2 = stepPlatformerController(s, { ...idleInput, moveX: 1 }, onLadder2, kazi, DT);
  assert.equal(grab2.ladderGrabbed, true);
  assert.equal(grab2.ladderChainCount, 2);
  assert.equal(s.onLadderId, 2);
  assert.equal(s.airDashAvailable, true);

  // Jump from ladder 2 to ladder 3: chain reaches 3!
  stepPlatformerController(
    s,
    { ...idleInput, moveX: 1, jumpPressed: true, jumpHeld: true },
    onLadder2,
    kazi,
    DT,
  );
  const grab3 = stepPlatformerController(s, { ...idleInput, moveX: 1 }, onLadder3, kazi, DT);
  assert.equal(grab3.ladderGrabbed, true);
  assert.equal(grab3.ladderChainCount, 3);
  assert.equal(s.onLadderId, 3);
});

test('Jalia can double-jump in mid-air and flutter-glide slowly while holding jump', () => {
  const jalia = getCharacterProfile('jalia').movement;
  const s = createControllerState();
  stepPlatformerController(s, idleInput, onFloor, jalia, DT);

  // First jump off ground
  const j1 = stepPlatformerController(
    s,
    { ...idleInput, jumpPressed: true, jumpHeld: true },
    onFloor,
    jalia,
    DT,
  );
  assert.equal(j1.jumped, true);

  // Mid-air double jump
  const j2 = stepPlatformerController(
    s,
    { ...idleInput, jumpPressed: true, jumpHeld: true },
    inAir,
    jalia,
    DT,
  );
  assert.equal(j2.jumped, true);

  // While falling and holding jump, Jalia's fall speed caps at buoyant glideFallSpeed with glide anim + horizontal boost
  s.vy = 200;
  stepPlatformerController(s, { ...idleInput, moveX: 1, jumpHeld: true }, inAir, jalia, DT);
  assert.equal(s.isGliding, true);
  assert.equal(s.anim, 'glide');
  assert.equal(s.vy, jalia.glideFallSpeed);
  assert.ok(jalia.glideFallSpeed <= 70, 'glide descent should be buoyant and slow');

  // Sustaining glide accelerates horizontally faster than normal runSpeed
  for (let i = 0; i < 20; i++) {
    stepPlatformerController(s, { ...idleInput, moveX: 1, jumpHeld: true }, inAir, jalia, DT);
  }
  assert.ok(s.vx > jalia.runSpeed, `expected glide boost > ${jalia.runSpeed}, got ${s.vx}`);

  // Jalia still has extra wing-flap climbs to reach high-flying Vultures
  assert.ok(jalia.maxAirJumps >= 3, 'Jalia should have >= 3 aerial wing-flaps');
  const flap2 = stepPlatformerController(
    s,
    { ...idleInput, jumpPressed: true, jumpHeld: true },
    inAir,
    jalia,
    DT,
  );
  assert.equal(flap2.jumped, true);
  assert.ok(s.vy < -450);
});
