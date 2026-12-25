import Phaser from 'phaser';
import type { CharacterId } from '../characters/roster.ts';

export type MusicThemeMode = 'menu' | 'wartime_main' | CharacterId;

interface HeroThemeSpec {
  bpm: number;
  bassLine: readonly (number | null)[];
  kalimbaLine: readonly (number | null)[];
  leadLine: readonly (number | null)[];
  hornRoot: number;
  snareSteps: readonly number[];
  anvilSteps?: readonly number[];
  leadWave: OscillatorType;
}

// Serious African Savannah wartime themes in minor / Phrygian modes
const THEME_SPECS: Record<MusicThemeMode, HeroThemeSpec> = {
  // Solemn, brooding wartime prologue & title theme (D Natural Minor, 92 BPM)
  menu: {
    bpm: 92,
    bassLine: [
      73.42, null, null, null, null, null, 73.42, null,
      87.31, null, null, null, 65.41, null, null, null,
    ],
    kalimbaLine: [
      293.66, null, null, 349.23, null, null, 440.0, null,
      329.63, null, null, 293.66, null, 261.63, null, null,
    ],
    leadLine: [
      null, null, null, null, 440.0, null, 466.16, null,
      440.0, null, 349.23, null, 329.63, null, 293.66, null,
    ],
    hornRoot: 73.42, // Deep D2 war horn
    snareSteps: [4, 12],
    leadWave: 'triangle',
  },

  // Serious main battlefield wartime theme (D Minor / Phrygian tension, 118 BPM)
  wartime_main: {
    bpm: 118,
    bassLine: [
      73.42, null, 73.42, null, null, null, 73.42, null,
      82.41, null, 77.78, null, 73.42, null, 65.41, null,
    ],
    kalimbaLine: [
      293.66, null, 349.23, 440.0, null, 466.16, 440.0, null,
      349.23, null, 329.63, 293.66, 261.63, null, 293.66, null,
    ],
    leadLine: [
      440.0, null, null, 466.16, null, 440.0, 349.23, null,
      329.63, null, 349.23, null, 293.66, null, null, null,
    ],
    hornRoot: 73.42,
    snareSteps: [4, 10, 12, 15],
    leadWave: 'sawtooth',
  },

  // KAZI (Recon Scout): Urgent 134 BPM stealth-blitz D-Minor wartime drive
  kazi: {
    bpm: 134,
    bassLine: [
      73.42, null, 73.42, 73.42, null, 87.31, null, 73.42,
      73.42, null, 82.41, null, 65.41, null, 73.42, null,
    ],
    kalimbaLine: [
      587.33, 440.0, 523.25, 587.33, 466.16, 440.0, 349.23, 440.0,
      587.33, 440.0, 659.25, 587.33, 523.25, 440.0, 349.23, 440.0,
    ],
    leadLine: [
      587.33, null, 659.25, null, 698.46, null, 587.33, null,
      523.25, null, 466.16, null, 440.0, null, 587.33, null,
    ],
    hornRoot: 73.42,
    snareSteps: [2, 4, 6, 10, 12, 14, 15],
    leadWave: 'square',
  },

  // MOSI (Sapper): Gritty 124 BPM C-Phrygian demolition stomp & metallic clanks
  mosi: {
    bpm: 124,
    bassLine: [
      65.41, null, 69.3, null, 65.41, null, null, 69.3,
      65.41, null, 77.78, null, 69.3, null, 65.41, null,
    ],
    kalimbaLine: [
      261.63, null, 277.18, null, 311.13, null, 277.18, 261.63,
      261.63, null, 392.0, null, 277.18, null, 261.63, null,
    ],
    leadLine: [
      392.0, null, 415.3, null, 392.0, null, 311.13, null,
      277.18, null, 261.63, null, 277.18, 261.63, null, null,
    ],
    hornRoot: 65.41,
    snareSteps: [4, 8, 12, 14],
    anvilSteps: [0, 6, 12],
    leadWave: 'sawtooth',
  },

  // JALIA (Skirmisher): Soaring tragic-heroic 128 BPM E-Minor aerial war-theme
  jalia: {
    bpm: 128,
    bassLine: [
      82.41, null, null, 82.41, null, null, 98.0, null,
      73.42, null, null, 73.42, null, 65.41, null, null,
    ],
    kalimbaLine: [
      329.63, null, 493.88, 587.33, 659.25, null, 587.33, 493.88,
      440.0, null, 493.88, 587.33, 493.88, null, 392.0, null,
    ],
    leadLine: [
      659.25, null, null, 783.99, null, 739.99, null, 659.25,
      587.33, null, 659.25, null, 493.88, null, 659.25, null,
    ],
    hornRoot: 82.41,
    snareSteps: [3, 6, 11, 14],
    leadWave: 'triangle',
  },

  // TEMBO (Heavy Breacher): Colossal 102 BPM C-Minor heavy siege war-march
  tembo: {
    bpm: 102,
    bassLine: [
      65.41, null, 65.41, null, 65.41, null, null, null,
      58.27, null, 58.27, null, 61.74, null, 65.41, null,
    ],
    kalimbaLine: [
      196.0, null, null, 196.0, 233.08, null, 196.0, null,
      155.56, null, null, 174.61, 196.0, null, 130.81, null,
    ],
    leadLine: [
      261.63, null, null, null, 311.13, null, 293.66, null,
      261.63, null, 233.08, null, 196.0, null, null, null,
    ],
    hornRoot: 65.41,
    snareSteps: [4, 12],
    anvilSteps: [0, 4, 8, 12],
    leadWave: 'sawtooth',
  },

  // ZOLA (Shock Trooper): Relentless 132 BPM F#-Minor armored vanguard assault
  zola: {
    bpm: 132,
    bassLine: [
      92.5, null, 92.5, null, 110.0, null, 92.5, null,
      82.41, null, 82.41, null, 92.5, 92.5, 110.0, null,
    ],
    kalimbaLine: [
      369.99, 440.0, null, 554.37, 493.88, null, 440.0, 369.99,
      329.63, 369.99, null, 440.0, 493.88, null, 554.37, null,
    ],
    leadLine: [
      554.37, null, 493.88, null, 440.0, null, 493.88, 554.37,
      659.25, null, 554.37, null, 493.88, null, 440.0, null,
    ],
    hornRoot: 92.5,
    snareSteps: [2, 4, 8, 10, 12, 15],
    anvilSteps: [0, 4, 8, 12, 14],
    leadWave: 'square',
  },
};

/**
 * Procedural Web Audio API Wartime African Savannah music engine.
 * Supports solemn prologue/menu music, serious battlefield wartime score,
 * and unique per-character wartime themes triggered on Shift (signature ability).
 */
export class SavannahMusicEngine {
  private scene: Phaser.Scene;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private step = 0;
  private running = false;
  private paused = false;
  private muted = false;
  private volume = 0.25;

  private baseMode: 'menu' | 'wartime_main' = 'wartime_main';
  private activeMode: MusicThemeMode = 'wartime_main';
  private heroThemeStepsLeft = 0;

  constructor(scene: Phaser.Scene, baseMode: 'menu' | 'wartime_main' = 'wartime_main') {
    this.scene = scene;
    this.baseMode = baseMode;
    this.activeMode = baseMode;
  }

  public start(): void {
    if (this.running) return;
    const soundMgr = this.scene.sound as Phaser.Sound.WebAudioSoundManager;
    const ctx = soundMgr?.context;
    if (!ctx) return;

    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(ctx.destination);
    this.noiseBuffer = this.createNoiseBuffer(ctx);
    this.running = true;
    this.step = 0;

    const launchLoop = () => {
      if (!this.running || this.timerId !== null) return;
      this.scheduleInterval();
    };

    if (!this.scene.sound.locked) {
      launchLoop();
    } else {
      this.scene.sound.once(Phaser.Sound.Events.UNLOCKED, launchLoop);
    }
  }

  /**
   * Switches immediately into the active hero's unique serious wartime leitmotif
   * for ~4 bars (64 steps) before seamlessly returning to the main wartime score.
   */
  public triggerHeroTheme(heroId: CharacterId): void {
    this.activeMode = heroId;
    this.heroThemeStepsLeft = 64;
    this.step = 0;
    if (this.running) {
      this.scheduleInterval();
      // Immediate dramatic wartime brass stinger on Shift press!
      if (this.ctx && this.masterGain && !this.muted && !this.paused && this.ctx.state === 'running') {
        const spec = THEME_SPECS[heroId];
        this.playWarHorn(this.ctx.currentTime + 0.01, spec.hornRoot * 2, 0.22, 0.75);
      }
    }
  }

  public getActiveMode(): MusicThemeMode {
    return this.activeMode;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncGain();
  }

  public destroy(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.masterGain = null;
    }
    this.ctx = null;
  }

  private scheduleInterval(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    const bpm = THEME_SPECS[this.activeMode].bpm;
    const stepMs = Math.max(85, Math.round((60 / bpm / 4) * 1000));
    this.timerId = window.setInterval(() => this.tick(), stepMs);
  }

  private syncGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.paused ? this.volume * 0.2 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private tick(): void {
    if (!this.running || this.paused || this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;

    // Return seamlessly to main wartime score once the hero's leitmotif finishes
    if (this.heroThemeStepsLeft > 0) {
      this.heroThemeStepsLeft -= 1;
      if (this.heroThemeStepsLeft === 0 && this.activeMode !== this.baseMode) {
        this.activeMode = this.baseMode;
        this.scheduleInterval();
      }
    }

    const spec = THEME_SPECS[this.activeMode];
    const now = this.ctx.currentTime + 0.015;
    const s = this.step % 16;
    const bar = Math.floor(this.step / 16) % 4;
    this.step = (this.step + 1) % 64;

    const isMenu = this.activeMode === 'menu';

    // 1. Heavy War Dundun Bass Drum
    const bassFreq = spec.bassLine[s];
    if (bassFreq) {
      this.playWarDrum(now, bassFreq, s === 0 ? 0.56 : 0.4);
    }

    // 2. Martial Djembe / War Snare Rim-Slaps
    if (spec.snareSteps.includes(s)) {
      this.playWarSnare(now, isMenu ? 0.14 : 0.28);
    }

    // 3. Optional Metallic Anvil / Shield Clangs (Mosi, Tembo, Zola)
    if (spec.anvilSteps && spec.anvilSteps.includes(s)) {
      this.playAnvilClang(now, 0.14);
    }

    // 4. Driving Shekere / Tension Shaker
    if (!isMenu && (s % 2 === 0 || s === 15)) {
      this.playShaker(now, s % 4 === 2 ? 0.11 : 0.06);
    }

    // 5. Minor / Phrygian Kalimba Ostinato
    const kalimba = spec.kalimbaLine[s];
    if (kalimba) {
      this.playKalimba(now, kalimba, isMenu ? 0.16 : 0.19);
    }

    // 6. Serious Wartime Lead Motif (plays on bars 1 & 3 for hero themes, bars 2 & 4 for main)
    const playLeadBar = this.activeMode !== this.baseMode ? bar % 2 === 0 || bar === 3 : bar % 2 === 1;
    if (playLeadBar) {
      const lead = spec.leadLine[s];
      if (lead) {
        this.playWartimeLead(now, lead, spec.leadWave, isMenu ? 0.13 : 0.18);
      }
    }

    // 7. Brooding Low Savannah War-Horn Swell on bar 1 & 3 downbeats
    if (s === 0 && (bar === 0 || bar === 2)) {
      const hornPitch = bar === 2 ? spec.hornRoot * 1.05946 : spec.hornRoot; // Semitone Phrygian dread!
      this.playWarHorn(now, hornPitch, isMenu ? 0.15 : 0.18, 1.45);
    }
  }

  private playWarDrum(time: number, freq: number, amp: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.65, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(38, freq * 0.65), time + 0.18);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private playWarSnare(time: number, amp: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, time);
    filter.Q.setValueAtTime(1.8, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.09);
  }

  private playAnvilClang(time: number, amp: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(840, time);
    osc.frequency.exponentialRampToValueAtTime(510, time + 0.09);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  private playShaker(time: number, amp: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5400, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.045);
  }

  private playKalimba(time: number, freq: number, amp: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.98, time);

    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    overGain.gain.setValueAtTime(amp * 0.22, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + 0.26);
    overtone.stop(time + 0.065);
  }

  private playWartimeLead(
    time: number,
    freq: number,
    wave: OscillatorType,
    amp: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + 0.22);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private playWarHorn(time: number, freq: number, amp: number, dur = 1.45): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, time);
    filter.frequency.linearRampToValueAtTime(680, time + dur * 0.35);
    filter.frequency.linearRampToValueAtTime(280, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }
}
