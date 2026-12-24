export type CharacterId = 'kazi' | 'mosi' | 'jalia' | 'tembo' | 'zola';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  role: string;
  species: string;
  abilityName: string;
  abilitySummary: string;
  accentColor: string;
  ready: boolean;
  spriteKey: string;
  frameWidth: number;
  frameHeight: number;
  hitbox: {
    width: number;
    height: number;
    offsetX: number;
    offsetY: number;
  };
  movement: {
    runSpeed: number;
    groundAccel: number;
    groundDecel: number;
    airControl: number;
    jumpSpeed: number;
    riseGravity: number;
    fallGravity: number;
    maxFallSpeed: number;
    apexHangThreshold: number;
    apexHangMult: number;
    coyoteTime: number;
    jumpBuffer: number;
    jumpCutMult: number;
    dashSpeed: number;
    dashDuration: number;
    dashCooldown: number;
    dodgeInvulnDuration: number;
    wallSlideSpeed: number;
    wallClimbSpeed: number;
    wallJumpX: number;
    wallJumpY: number;
    wallJumpLock: number;
    ladderClimbSpeed: number;
    ladderJumpX: number;
    ladderJumpY: number;
    sameLadderCooldown: number;
    maxAirJumps: number;
    glideFallSpeed: number;
  };
}

export const ROSTER: readonly CharacterProfile[] = [
  {
    id: 'kazi',
    name: 'KAZI',
    role: 'RECON SCOUT',
    species: 'Cheetah',
    abilityName: 'VELOCITY DASH',
    abilitySummary: 'Tactical sprint, wall-climb, dodge fire.',
    accentColor: '#e8a846',
    ready: true,
    spriteKey: 'kazi-sheet',
    frameWidth: 96,
    frameHeight: 96,
    hitbox: {
      width: 28,
      height: 58,
      offsetX: 34,
      offsetY: 36,
    },
    movement: {
      // Scaled for 32px tiles on a crisp 960x540 viewport (4.0 tiles jump @ 0.34s apex, 60 Hz)
      runSpeed: 310,
      groundAccel: 4400,
      groundDecel: 4000,
      airControl: 0.7,
      jumpSpeed: 590,
      riseGravity: 1750,
      fallGravity: 2950,
      maxFallSpeed: 680, // < 16 px/tick (half of 32px tile) to prevent tunnelling
      apexHangThreshold: 170,
      apexHangMult: 0.5,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      jumpCutMult: 0.5,
      dashSpeed: 640,
      dashDuration: 0.17,
      dashCooldown: 0.45,
      dodgeInvulnDuration: 0.25,
      wallSlideSpeed: 110,
      wallClimbSpeed: 175,
      wallJumpX: 360,
      wallJumpY: 560,
      wallJumpLock: 0.14,
      ladderClimbSpeed: 215,
      ladderJumpX: 330,
      ladderJumpY: 545,
      sameLadderCooldown: 0.2,
      maxAirJumps: 0,
      glideFallSpeed: 0,
    },
  },
  {
    id: 'mosi',
    name: 'MOSI',
    role: 'SAPPER',
    species: 'Meerkat',
    abilityName: 'EXPLOSIVE BURROW',
    abilitySummary: 'Tunnel through dirt, plant demo charges.',
    accentColor: '#c94a38',
    ready: true,
    spriteKey: 'mosi-sheet',
    frameWidth: 96,
    frameHeight: 96,
    hitbox: { width: 26, height: 48, offsetX: 35, offsetY: 46 },
    movement: {
      runSpeed: 270,
      groundAccel: 3800,
      groundDecel: 3600,
      airControl: 0.65,
      jumpSpeed: 540,
      riseGravity: 1750,
      fallGravity: 2800,
      maxFallSpeed: 680,
      apexHangThreshold: 150,
      apexHangMult: 0.5,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      jumpCutMult: 0.5,
      dashSpeed: 420,
      dashDuration: 0.18,
      dashCooldown: 0.55,
      dodgeInvulnDuration: 0.2,
      wallSlideSpeed: 150,
      wallClimbSpeed: 0,
      wallJumpX: 300,
      wallJumpY: 500,
      wallJumpLock: 0.15,
      ladderClimbSpeed: 200,
      ladderJumpX: 300,
      ladderJumpY: 510,
      sameLadderCooldown: 0.2,
      maxAirJumps: 0,
      glideFallSpeed: 0,
    },
  },
  {
    id: 'jalia',
    name: 'JALIA',
    role: 'SKIRMISHER',
    species: 'Secretary Bird',
    abilityName: 'TALON GLIDE',
    abilitySummary: 'High double-jump, flutter-glide, dive stomp.',
    accentColor: '#d9c6a3',
    ready: true,
    spriteKey: 'jalia-sheet',
    frameWidth: 96,
    frameHeight: 96,
    hitbox: { width: 28, height: 64, offsetX: 34, offsetY: 30 },
    movement: {
      runSpeed: 295,
      groundAccel: 3800,
      groundDecel: 3600,
      airControl: 0.88,
      jumpSpeed: 625,
      riseGravity: 1650,
      fallGravity: 2500,
      maxFallSpeed: 620,
      apexHangThreshold: 190,
      apexHangMult: 0.45,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      jumpCutMult: 0.5,
      dashSpeed: 490,
      dashDuration: 0.15,
      dashCooldown: 0.48,
      dodgeInvulnDuration: 0.18,
      wallSlideSpeed: 130,
      wallClimbSpeed: 0,
      wallJumpX: 330,
      wallJumpY: 540,
      wallJumpLock: 0.15,
      ladderClimbSpeed: 215,
      ladderJumpX: 330,
      ladderJumpY: 560,
      sameLadderCooldown: 0.2,
      maxAirJumps: 1,
      glideFallSpeed: 115,
    },
  },
  {
    id: 'tembo',
    name: 'TEMBO',
    role: 'HEAVY BREACHER',
    species: 'Elephant',
    abilityName: 'TRUNK BLAST',
    abilitySummary: 'Smash bunkers, douse hazards, heavy stomp.',
    accentColor: '#7d8e52',
    ready: true,
    spriteKey: 'tembo-sheet',
    frameWidth: 112,
    frameHeight: 112,
    hitbox: { width: 46, height: 76, offsetX: 33, offsetY: 34 },
    movement: {
      runSpeed: 225,
      groundAccel: 2600,
      groundDecel: 3000,
      airControl: 0.48,
      jumpSpeed: 525,
      riseGravity: 1900,
      fallGravity: 3200,
      maxFallSpeed: 680,
      apexHangThreshold: 120,
      apexHangMult: 0.65,
      coyoteTime: 0.08,
      jumpBuffer: 0.12,
      jumpCutMult: 0.55,
      dashSpeed: 380,
      dashDuration: 0.18,
      dashCooldown: 0.75,
      dodgeInvulnDuration: 0.18,
      wallSlideSpeed: 200,
      wallClimbSpeed: 0,
      wallJumpX: 250,
      wallJumpY: 460,
      wallJumpLock: 0.18,
      ladderClimbSpeed: 165,
      ladderJumpX: 265,
      ladderJumpY: 485,
      sameLadderCooldown: 0.22,
      maxAirJumps: 0,
      glideFallSpeed: 0,
    },
  },
  {
    id: 'zola',
    name: 'ZOLA',
    role: 'SHOCK TROOPER',
    species: 'Pangolin',
    abilityName: 'ARMORED ROLL',
    abilitySummary: 'Fast roll attack, bullet deflection, break lines.',
    accentColor: '#b38b4d',
    ready: true,
    spriteKey: 'zola-sheet',
    frameWidth: 96,
    frameHeight: 96,
    hitbox: { width: 34, height: 48, offsetX: 31, offsetY: 46 },
    movement: {
      runSpeed: 260,
      groundAccel: 3400,
      groundDecel: 3200,
      airControl: 0.58,
      jumpSpeed: 545,
      riseGravity: 1850,
      fallGravity: 3000,
      maxFallSpeed: 680,
      apexHangThreshold: 140,
      apexHangMult: 0.55,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      jumpCutMult: 0.5,
      dashSpeed: 580,
      dashDuration: 0.28,
      dashCooldown: 0.5,
      dodgeInvulnDuration: 0.34,
      wallSlideSpeed: 180,
      wallClimbSpeed: 0,
      wallJumpX: 290,
      wallJumpY: 480,
      wallJumpLock: 0.16,
      ladderClimbSpeed: 195,
      ladderJumpX: 295,
      ladderJumpY: 505,
      sameLadderCooldown: 0.2,
      maxAirJumps: 0,
      glideFallSpeed: 0,
    },
  },
];

export function getCharacterProfile(id: CharacterId): CharacterProfile {
  const found = ROSTER.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown character id: ${id}`);
  return found;
}
