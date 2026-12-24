import Phaser from 'phaser';
import { ROSTER } from '../characters/roster.ts';
import { SfxManager } from '../systems/sfxManager.ts';

const PIXEL_FONT = '"Press Start 2P", ui-monospace, Consolas, monospace';

interface CutsceneSlide {
  speaker: string;
  speakerColor: string;
  text: string;
  setup: () => void;
}

/**
 * 2D Pixelated Opening Cutscene for Fangs of Freedom.
 * 4 letterboxed animated scenes with typewriter captions, SFX, and camera motion.
 */
export default class CutsceneScene extends Phaser.Scene {
  private sfx!: SfxManager;
  private stageLayer!: Phaser.GameObjects.Container;
  private speakerText!: Phaser.GameObjects.Text;
  private captionText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;

  private slides: CutsceneSlide[] = [];
  private slideIndex = 0;
  private fullCaption = '';
  private charIndex = 0;
  private typeTimer = 0;
  private finishedTyping = false;
  private transitioning = false;

  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('cutscene');
  }

  init(): void {
    this.slideIndex = 0;
    this.fullCaption = '';
    this.charIndex = 0;
    this.typeTimer = 0;
    this.finishedTyping = false;
    this.transitioning = false;
  }

  create(): void {
    this.sfx = new SfxManager(this);
    this.cameras.main.fadeIn(350, 12, 8, 6);

    // Base sunset sky & stage container (between cinematic letterbox bars)
    this.add.image(0, 0, 'bg-sky').setOrigin(0, 0).setDepth(0);
    this.stageLayer = this.add.container(0, 0).setDepth(2);

    // Cinematic 16-bit letterbox bars (top + bottom caption box)
    this.add.rectangle(480, 32, 960, 64, 0x0d0907, 1).setDepth(20);
    this.add.rectangle(480, 476, 960, 128, 0x0d0907, 1).setDepth(20);
    this.add.rectangle(480, 64, 960, 2, 0x7d8e52, 1).setDepth(21);
    this.add.rectangle(480, 412, 960, 2, 0x7d8e52, 1).setDepth(21);

    this.add
      .text(24, 24, 'FANGS OF FREEDOM  //  PROLOGUE', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#a7c97e',
      })
      .setDepth(22);

    this.add
      .text(936, 24, '[ESC] SKIP', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#9c8f80',
      })
      .setOrigin(1, 0)
      .setDepth(22);

    this.speakerText = this.add
      .text(44, 428, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#f6d58e',
      })
      .setDepth(22);

    this.captionText = this.add
      .text(44, 452, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#f5ead6',
        wordWrap: { width: 872 },
        lineSpacing: 8,
      })
      .setDepth(22);

    this.promptText = this.add
      .text(926, 514, 'NEXT ▶', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#f6d58e',
      })
      .setOrigin(1, 0.5)
      .setDepth(22)
      .setVisible(false);

    this.slides = [
      {
        speaker: 'NARRATOR',
        speakerColor: '#ff8a6b',
        text: 'THE OCCUPYING REGIME SEIZED THE SAVANNAH BORDERLANDS. ARTILLERY SHELLED THE OUTPOSTS WHILE MERCENARIES MARCHED ACROSS THE PLAINS.',
        setup: () => this.buildSlideOccupation(),
      },
      {
        speaker: 'THE FANGS OF FREEDOM',
        speakerColor: '#f6d58e',
        text: 'FROM THE ASHES ROSE FIVE OUTCASTS — KAZI, MOSI, JALIA, TEMBO, AND ZOLA. SWORN TO BREAK THE REGIME LINE.',
        setup: () => this.buildSlideSquadRises(),
      },
      {
        speaker: 'KAZI [RECON SCOUT]',
        speakerColor: '#a7c97e',
        text: '"HOLD THE RIDGE. THEIR HYENA PATROLS ARE RIGHT AHEAD. MY BLADE IS READY — LET US TAKE BACK THE SAVANNAH!"',
        setup: () => this.buildSlideKaziPoint(),
      },
    ];

    const kb = this.input.keyboard!;
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.input.on('pointerdown', () => this.handleAdvance());
    this.playSlide(0);
  }

  private clearStage(): void {
    this.stageLayer.removeAll(true);
  }

  private buildSlideOccupation(): void {
    this.clearStage();
    // Crimson war haze + distant mesas + burning watchtower + marching Regime forces
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const tint = this.add.rectangle(480, 240, 960, 360, 0x6e1410, 0.25);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x3b1f15, 1);
    const treeL = this.add.image(140, 362, 'flora-acacia-sil-1').setOrigin(0.5, 1).setScale(0.75);
    const tower = this.add.image(760, 364, 'struct-tower-damaged').setOrigin(0.5, 1).setScale(1.1);
    const fire = this.add.image(760, 336, 'env-campfire').setScale(2.0);
    this.stageLayer.add([mesas, tint, ground, treeL, tower, fire]);

    // Marching Hyena Grunts + Rhino Juggernaut advancing right-to-left
    const h1 = this.add.sprite(560, 370, 'enemy-hyena-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.2);
    h1.play('enemy-hyena-walk');
    const h2 = this.add.sprite(660, 370, 'enemy-hyena-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.2);
    h2.play('enemy-hyena-walk');
    const rhino = this.add.sprite(840, 374, 'enemy-rhino-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.25);
    rhino.play('enemy-rhino-walk');
    this.stageLayer.add([h1, h2, rhino]);

    this.tweens.add({ targets: [h1, h2, rhino], x: '-=90', duration: 4800 });
    this.sfx.play('explosion', 0.35, 80);
    this.cameras.main.shake(140, 0.004);
  }

  private buildSlideSquadRises(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const acacia = this.add.image(480, 368, 'flora-acacia-wide-1').setOrigin(0.5, 1).setScale(0.95);
    const ground = this.add.rectangle(480, 388, 960, 58, 0x4b2819, 1);
    this.stageLayer.add([mesas, acacia, ground]);

    // Dramatic staggered entrance of all 5 heroes
    const lineup = [
      { id: 'kazi', x: 200 },
      { id: 'mosi', x: 340 },
      { id: 'jalia', x: 480 },
      { id: 'tembo', x: 630 },
      { id: 'zola', x: 775 },
    ];
    lineup.forEach((entry, idx) => {
      const prof = ROSTER.find((r) => r.id === entry.id)!;
      const sp = this.add
        .sprite(entry.x - 40, 376, prof.spriteKey, 0)
        .setOrigin(0.5, 1)
        .setScale(1.25)
        .setAlpha(0);
      sp.play(`${entry.id}-idle`);
      this.stageLayer.add(sp);
      this.tweens.add({
        targets: sp,
        x: entry.x,
        alpha: 1,
        delay: idx * 140,
        duration: 320,
        ease: 'Quad.easeOut',
      });
    });
    this.sfx.play('hero_switch', 0.5, 0);
  }

  private buildSlideKaziPoint(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const sil = this.add.image(760, 362, 'flora-acacia-sil-2').setOrigin(0.5, 1).setScale(0.75);
    const ground = this.add.rectangle(480, 388, 960, 58, 0x4b2819, 1);
    this.stageLayer.add([mesas, sil, ground]);

    // Dramatic close-up of Kazi lunging forward facing a Hyena Grunt
    const kazi = this.add.sprite(280, 382, 'kazi-sheet', 0).setOrigin(0.5, 1).setScale(1.85);
    kazi.play('kazi-dash');
    const slash = this.add.image(380, 316, 'knife-slash').setScale(1.4).setAlpha(0);
    const hyena = this.add
      .sprite(720, 380, 'enemy-hyena-sheet', 0)
      .setOrigin(0.5, 1)
      .setFlipX(true)
      .setScale(1.55);
    hyena.play('enemy-hyena-attack');
    this.stageLayer.add([kazi, slash, hyena]);

    this.tweens.add({ targets: kazi, x: 340, duration: 550, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: slash, alpha: 0.9, x: 410, delay: 320, duration: 160, yoyo: true });
    this.sfx.play('dash', 0.65, 30);
  }

  private playSlide(index: number): void {
    const slide = this.slides[index];
    this.slideIndex = index;
    this.speakerText.setText(slide.speaker).setColor(slide.speakerColor);
    this.fullCaption = slide.text;
    this.charIndex = 0;
    this.typeTimer = 0;
    this.finishedTyping = false;
    this.captionText.setText('');
    this.promptText.setVisible(false);
    slide.setup();
  }

  private handleAdvance(): void {
    if (this.transitioning) return;
    if (!this.finishedTyping) {
      this.charIndex = this.fullCaption.length;
      this.captionText.setText(this.fullCaption);
      this.finishedTyping = true;
      this.promptText.setVisible(true);
      return;
    }

    if (this.slideIndex + 1 < this.slides.length) {
      this.sfx.play('hero_switch', 0.4, 0);
      this.playSlide(this.slideIndex + 1);
    } else {
      this.launchGameplay();
    }
  }

  private launchGameplay(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.sfx.play('token_pickup', 0.6, 0);
    this.cameras.main.fadeOut(360, 12, 8, 6);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('testbed');
    });
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 1 / 30);

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.launchGameplay();
      return;
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keySpace) ||
      Phaser.Input.Keyboard.JustDown(this.keyEnter)
    ) {
      this.handleAdvance();
      return;
    }

    if (!this.finishedTyping) {
      this.typeTimer += dt;
      while (this.typeTimer >= 0.022 && this.charIndex < this.fullCaption.length) {
        this.typeTimer -= 0.022;
        this.charIndex += 1;
      }
      this.captionText.setText(this.fullCaption.slice(0, this.charIndex));
      if (this.charIndex >= this.fullCaption.length) {
        this.finishedTyping = true;
        this.promptText.setVisible(true);
      }
    }
  }
}
