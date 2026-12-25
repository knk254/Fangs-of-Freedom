import Phaser from 'phaser';

export type SfxId =
  | 'gun_smg'
  | 'gun_shotgun'
  | 'jump'
  | 'dash'
  | 'ladder_grab'
  | 'blood_hit'
  | 'gore_kill'
  | 'explosion'
  | 'shield_clang'
  | 'token_pickup'
  | 'hero_switch'
  | 'trunk_blast'
  | 'river_splash';

const SFX_VARIANTS: Record<SfxId, readonly string[]> = {
  gun_smg: ['gun_smg_01', 'gun_smg_02'],
  gun_shotgun: ['gun_shotgun_01', 'gun_shotgun_02'],
  jump: ['jump_01', 'jump_02'],
  dash: ['dash_01', 'dash_02'],
  ladder_grab: ['ladder_grab_01', 'ladder_grab_02'],
  blood_hit: ['blood_hit_01', 'blood_hit_02'],
  gore_kill: ['gore_kill_01', 'gore_kill_02'],
  explosion: ['explosion_01', 'explosion_02'],
  shield_clang: ['shield_clang_01', 'shield_clang_02'],
  token_pickup: ['token_pickup_01'],
  hero_switch: ['hero_switch_01'],
  trunk_blast: ['trunk_blast_01'],
  river_splash: ['river_splash_01'],
};

export function preloadAllSfx(scene: Phaser.Scene): void {
  for (const keys of Object.values(SFX_VARIANTS)) {
    for (const k of keys) {
      scene.load.audio(k, `assets/sfx/sfx/${k}.wav`);
    }
  }
}

export class SfxManager {
  private scene: Phaser.Scene;
  private muted = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public play(id: SfxId, volume = 0.72, detuneRange = 35, detuneOffset = 0): void {
    if (this.muted) return;
    const keys = SFX_VARIANTS[id];
    const key = keys[Math.floor(Math.random() * keys.length)];
    if (!this.scene.cache.audio.exists(key)) return;
    const detune =
      detuneOffset + (detuneRange > 0 ? Phaser.Math.Between(-detuneRange, detuneRange) : 0);
    this.scene.sound.play(key, { volume, detune });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.scene.sound.mute = this.muted;
    return this.muted;
  }

  public destroy(): void {
    // No persistent looping ambience to tear down
  }
}
