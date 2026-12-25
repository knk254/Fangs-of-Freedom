import type { CharacterProfile } from '../characters/roster.ts';

export type AnimState =
  | 'idle'
  | 'run'
  | 'jump_rise'
  | 'jump_apex'
  | 'fall'
  | 'glide'
  | 'dash'
  | 'wall_slide'
  | 'wall_climb'
  | 'ladder_idle'
  | 'ladder_climb';

export interface ControllerInput {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1; // -1 = Up/W, +1 = Down/S
  jumpPressed: boolean;
  jumpHeld: boolean;
  jumpReleased: boolean;
  dashPressed: boolean;
}

export interface BodyContacts {
  onFloor: boolean;
  onCeiling: boolean;
  wallLeft: boolean;
  wallRight: boolean;
  /** ID of the ladder currently overlapped by the player, or null if none. */
  overlappingLadderId: number | null;
}

export interface ControllerState {
  vx: number;
  vy: number;
  facing: -1 | 1;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldownTimer: number;
  dodgeInvulnTimer: number;
  wallLockTimer: number;
  airDashAvailable: boolean;
  airJumpsLeft: number;
  isGliding: boolean;
  wasOnFloor: boolean;
  onLadderId: number | null;
  lastLadderId: number | null;
  sameLadderCooldown: number;
  /** True while airborne directly from a ladder jump so the next ladder catches smoothly. */
  inLadderJump: boolean;
  ladderChainCount: number;
  anim: AnimState;
}

export interface StepEvents {
  jumped: boolean;
  wallJumped: boolean;
  ladderJumped: boolean;
  ladderGrabbed: boolean;
  ladderChainCount: number;
  dashed: boolean;
  landed: boolean;
}

export function createControllerState(): ControllerState {
  return {
    vx: 0,
    vy: 0,
    facing: 1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dodgeInvulnTimer: 0,
    wallLockTimer: 0,
    airDashAvailable: true,
    airJumpsLeft: 0,
    isGliding: false,
    wasOnFloor: false,
    onLadderId: null,
    lastLadderId: null,
    sameLadderCooldown: 0,
    inLadderJump: false,
    ladderChainCount: 0,
    anim: 'idle',
  };
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

export function stepPlatformerController(
  state: ControllerState,
  input: ControllerInput,
  contacts: BodyContacts,
  cfg: CharacterProfile['movement'],
  dt: number,
): StepEvents {
  const events: StepEvents = {
    jumped: false,
    wallJumped: false,
    ladderJumped: false,
    ladderGrabbed: false,
    ladderChainCount: 0,
    dashed: false,
    landed: false,
  };

  // Detect landing
  if (contacts.onFloor && !state.wasOnFloor && state.onLadderId === null) {
    events.landed = true;
  }
  state.wasOnFloor = contacts.onFloor;

  // Tick down timers
  state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  state.dashCooldownTimer = Math.max(0, state.dashCooldownTimer - dt);
  state.dodgeInvulnTimer = Math.max(0, state.dodgeInvulnTimer - dt);
  state.wallLockTimer = Math.max(0, state.wallLockTimer - dt);
  state.sameLadderCooldown = Math.max(0, state.sameLadderCooldown - dt);

  // Refresh ground state when standing on floor
  if (contacts.onFloor && state.vy >= 0 && state.onLadderId === null) {
    state.coyoteTimer = cfg.coyoteTime;
    state.airDashAvailable = true;
    state.airJumpsLeft = cfg.maxAirJumps;
    state.isGliding = false;
    state.inLadderJump = false;
    state.ladderChainCount = 0;
  }

  // Head-bonk kills upward speed
  if (contacts.onCeiling && state.vy < 0) {
    state.vy = 0;
  }

  // Buffer jump press
  if (input.jumpPressed) {
    state.jumpBufferTimer = cfg.jumpBuffer;
  }

  // Facing update when not steering-locked or dashing
  if (state.dashTimer <= 0 && state.wallLockTimer <= 0 && input.moveX !== 0) {
    state.facing = input.moveX;
  }

  // --- LADDER GRAB & CHAIN-CATCH CHECK ---
  const overlapId = contacts.overlappingLadderId;
  if (state.onLadderId !== null && overlapId !== state.onLadderId) {
    // Climbed off top/bottom of ladder
    state.onLadderId = null;
  }

  if (state.onLadderId === null && overlapId !== null) {
    const blockedBySameLadder =
      overlapId === state.lastLadderId && state.sameLadderCooldown > 0;
    const isDifferentLadder = state.lastLadderId !== null && overlapId !== state.lastLadderId;
    const wantsManualGrab = input.moveY !== 0;
    // Automatic chain-catch: when airborne from a ladder jump (or mid-air dash after a ladder),
    // touching any DIFFERENT ladder immediately latches onto it so ladder-to-ladder chains feel effortless!
    const wantsChainCatch = !contacts.onFloor && state.inLadderJump && isDifferentLadder;

    if (!blockedBySameLadder && (wantsManualGrab || wantsChainCatch)) {
      state.onLadderId = overlapId;
      state.dashTimer = 0;
      state.wallLockTimer = 0;
      state.airDashAvailable = true;
      state.airJumpsLeft = cfg.maxAirJumps;
      state.isGliding = false;
      state.vx = 0;
      state.vy = 0;
      if (state.inLadderJump && isDifferentLadder) {
        state.ladderChainCount += 1;
      } else {
        state.ladderChainCount = 1;
      }
      state.inLadderJump = false;
      state.lastLadderId = overlapId;
      events.ladderGrabbed = true;
      events.ladderChainCount = state.ladderChainCount;
    }
  }

  // --- ON-LADDER STATE ---
  if (state.onLadderId !== null) {
    // Jump off ladder into a ladder-to-ladder chain!
    if (state.jumpBufferTimer > 0) {
      const jumpDir = input.moveX !== 0 ? input.moveX : 0;
      state.lastLadderId = state.onLadderId;
      state.onLadderId = null;
      state.sameLadderCooldown = cfg.sameLadderCooldown;
      state.inLadderJump = true;
      state.jumpBufferTimer = 0;
      state.coyoteTimer = 0;
      state.vx = jumpDir * cfg.ladderJumpX;
      state.vy = -cfg.ladderJumpY;
      if (jumpDir !== 0) state.facing = jumpDir;
      events.ladderJumped = true;
      state.anim = 'jump_rise';
      return events;
    }

    // Velocity Dash directly off a ladder to bridge wide ladder gaps!
    if (input.dashPressed && state.dashCooldownTimer <= 0) {
      const dashDir: -1 | 1 = input.moveX !== 0 ? input.moveX : state.facing;
      state.lastLadderId = state.onLadderId;
      state.onLadderId = null;
      state.sameLadderCooldown = cfg.sameLadderCooldown;
      state.inLadderJump = true;
      state.facing = dashDir;
      state.dashTimer = cfg.dashDuration;
      state.dashCooldownTimer = cfg.dashCooldown;
      state.dodgeInvulnTimer = cfg.dodgeInvulnDuration;
      state.airDashAvailable = false;
      state.vx = dashDir * cfg.dashSpeed;
      state.vy = 0;
      events.dashed = true;
      state.anim = 'dash';
      return events;
    }

    // Climb up / down on the ladder; stepping down onto floor exits ladder cleanly
    if (input.moveY > 0 && contacts.onFloor) {
      state.onLadderId = null;
      state.inLadderJump = false;
      state.ladderChainCount = 0;
    } else {
      state.vx = 0;
      state.vy = input.moveY * cfg.ladderClimbSpeed;
      state.anim = input.moveY !== 0 ? 'ladder_climb' : 'ladder_idle';
      return events;
    }
  }

  // --- VELOCITY DASH ---
  const canDash =
    input.dashPressed &&
    state.dashTimer <= 0 &&
    state.dashCooldownTimer <= 0 &&
    (contacts.onFloor || state.airDashAvailable);

  if (canDash) {
    const dashDir: -1 | 1 = input.moveX !== 0 ? input.moveX : state.facing;
    state.facing = dashDir;
    state.dashTimer = cfg.dashDuration;
    state.dashCooldownTimer = cfg.dashCooldown;
    state.dodgeInvulnTimer = cfg.dodgeInvulnDuration;
    if (!contacts.onFloor) state.airDashAvailable = false;
    state.vx = dashDir * cfg.dashSpeed;
    state.vy = 0;
    events.dashed = true;
  }

  if (state.dashTimer > 0) {
    state.dashTimer = Math.max(0, state.dashTimer - dt);
    state.vx = state.facing * cfg.dashSpeed;
    state.vy = 0;
    state.anim = 'dash';
    return events;
  }

  // --- HORIZONTAL MOVEMENT ---
  const willGlide = cfg.glideFallSpeed > 0 && !contacts.onFloor && input.jumpHeld && state.vy > 0;
  if (state.wallLockTimer <= 0) {
    if (willGlide) {
      // Soaring thermal boost while gliding: faster horizontal cruise & gentle momentum carry
      if (input.moveX !== 0) {
        const glideSpeed = cfg.runSpeed * 1.24;
        state.vx = approach(state.vx, input.moveX * glideSpeed, cfg.groundAccel * 0.9 * dt);
      } else {
        // Low drag in glide so Jalia sails smoothly across gaps
        state.vx = approach(state.vx, 0, cfg.groundDecel * 0.22 * dt);
      }
    } else {
      const targetVx = input.moveX * cfg.runSpeed;
      const baseAccel = input.moveX !== 0 ? cfg.groundAccel : cfg.groundDecel;
      const accel = contacts.onFloor ? baseAccel : baseAccel * cfg.airControl;
      state.vx = approach(state.vx, targetVx, accel * dt);
    }
  }

  // Detect wall contact for Kazi's wall-climb / wall-slide
  const wallDir: -1 | 0 | 1 =
    !contacts.onFloor && contacts.wallRight
      ? 1
      : !contacts.onFloor && contacts.wallLeft
        ? -1
        : 0;
  const pressingIntoWall = wallDir !== 0 && input.moveX === wallDir;

  // --- JUMP RESOLUTION (ground/coyote first, then wall-jump, then air double-jump) ---
  if (state.jumpBufferTimer > 0) {
    if (state.coyoteTimer > 0) {
      state.vy = -cfg.jumpSpeed;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
      if (!input.jumpHeld) {
        state.vy *= cfg.jumpCutMult;
      }
      events.jumped = true;
    } else if (wallDir !== 0 && cfg.wallClimbSpeed > 0) {
      state.facing = (-wallDir) as -1 | 1;
      state.vx = state.facing * cfg.wallJumpX;
      state.vy = -cfg.wallJumpY;
      state.wallLockTimer = cfg.wallJumpLock;
      state.jumpBufferTimer = 0;
      events.wallJumped = true;
    } else if (!contacts.onFloor && state.airJumpsLeft > 0) {
      // Jalia's buoyant multi-wing-flap climb! (Reaches high aerial enemies like the Vulture!)
      state.airJumpsLeft -= 1;
      state.vy = -cfg.jumpSpeed * 0.88;
      state.jumpBufferTimer = 0;
      state.isGliding = false;
      events.jumped = true;
    }
  }

  // Variable jump height cut on release
  if (input.jumpReleased && state.vy < 0) {
    state.vy *= cfg.jumpCutMult;
  }

  // Wall-climb & wall-slide
  let onWallClimb = false;
  let onWallSlide = false;
  if (wallDir !== 0 && cfg.wallClimbSpeed > 0 && state.wallLockTimer <= 0) {
    if (input.moveY < 0 && (pressingIntoWall || state.vy >= -20)) {
      state.vy = -cfg.wallClimbSpeed;
      state.facing = wallDir;
      onWallClimb = true;
    } else if (pressingIntoWall && state.vy > 0) {
      state.vy = Math.min(state.vy + cfg.riseGravity * 0.4 * dt, cfg.wallSlideSpeed);
      state.facing = wallDir;
      onWallSlide = true;
    }
  }

  // Gravity with apex hang, faster fall, and Jalia's buoyant Talon Flutter-Glide!
  state.isGliding = false;
  if (!onWallClimb && !onWallSlide) {
    let g = state.vy < 0 ? cfg.riseGravity : cfg.fallGravity;
    if (input.jumpHeld && Math.abs(state.vy) < cfg.apexHangThreshold) {
      g *= cfg.apexHangMult;
    }
    let maxFall = cfg.maxFallSpeed;
    if (cfg.glideFallSpeed > 0 && !contacts.onFloor && input.jumpHeld && state.vy > 0) {
      maxFall = cfg.glideFallSpeed;
      g *= 0.28;
      state.isGliding = true;
    }
    state.vy = Math.min(state.vy + g * dt, maxFall);
  }

  // Animation state
  if (onWallClimb) {
    state.anim = 'wall_climb';
  } else if (onWallSlide) {
    state.anim = 'wall_slide';
  } else if (state.isGliding) {
    state.anim = 'glide';
  } else if (!contacts.onFloor) {
    if (state.vy < -cfg.apexHangThreshold) {
      state.anim = 'jump_rise';
    } else if (Math.abs(state.vy) <= cfg.apexHangThreshold) {
      state.anim = 'jump_apex';
    } else {
      state.anim = 'fall';
    }
  } else if (Math.abs(state.vx) > 20) {
    state.anim = 'run';
  } else {
    state.anim = 'idle';
  }

  return events;
}
