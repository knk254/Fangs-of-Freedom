import Phaser from 'phaser';
import { ROSTER } from '../characters/roster.ts';
import { SavannahMusicEngine } from '../systems/savannahMusic.ts';
import { SfxManager } from '../systems/sfxManager.ts';

const PIXEL_FONT = '"Press Start 2P", ui-monospace, Consolas, monospace';

interface CutsceneSlide {
  chapter: string;
  speaker: string;
  speakerColor: string;
  text: string;
  setup: () => void;
}

/**
 * 2D Pixelated Opening Cutscene for Fangs of Freedom.
 * 7 letterboxed animated war-story scenes with typewriter captions, SFX,
 * solemn wartime savannah music, and full squad introductions.
 */
export default class CutsceneScene extends Phaser.Scene {
  private sfx!: SfxManager;
  private music!: SavannahMusicEngine;
  private stageLayer!: Phaser.GameObjects.Container;
  private chapterText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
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
    this.music = new SavannahMusicEngine(this, 'menu');
    this.music.setMuted(!Boolean(this.registry.get('optSound') ?? true));
    this.music.start();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.sfx.destroy();
      this.music.destroy();
    });

    this.cameras.main.fadeIn(350, 12, 8, 6);

    // Base sunset sky & stage container (between cinematic letterbox bars)
    this.add.image(0, 0, 'bg-sky').setOrigin(0, 0).setDepth(0);
    this.stageLayer = this.add.container(0, 0).setDepth(2);

    // Cinematic 16-bit letterbox bars (top + bottom caption box)
    this.add.rectangle(480, 32, 960, 64, 0x0d0907, 1).setDepth(20);
    this.add.rectangle(480, 476, 960, 128, 0x0d0907, 1).setDepth(20);
    this.add.rectangle(480, 64, 960, 2, 0x7d8e52, 1).setDepth(21);
    this.add.rectangle(480, 412, 960, 2, 0x7d8e52, 1).setDepth(21);

    this.chapterText = this.add
      .text(24, 24, 'FANGS OF FREEDOM  //  PROLOGUE', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#a7c97e',
      })
      .setDepth(22);

    this.progressText = this.add
      .text(770, 24, '1 / 7', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#f6d58e',
      })
      .setOrigin(1, 0)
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
      .text(44, 424, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#f6d58e',
      })
      .setDepth(22);

    this.captionText = this.add
      .text(44, 446, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#f5ead6',
        wordWrap: { width: 872 },
        lineSpacing: 8,
      })
      .setDepth(22);

    this.promptText = this.add
      .text(926, 518, 'NEXT ▶', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#f6d58e',
      })
      .setOrigin(1, 0.5)
      .setDepth(22)
      .setVisible(false);

    this.slides = [
      {
        chapter: 'PROLOGUE I  //  THE GOLDEN PLAINS',
        speaker: 'NARRATOR',
        speakerColor: '#f6d58e',
        text: 'FOR GENERATIONS THE GREAT SAVANNAH STOOD FREE: ITS ACACIA RIDGES, WATERING HOLES, AND BORDER TOWNS SHARED BY EVERY TRIBE UNDER ONE SUN.',
        setup: () => this.buildSlideGoldenPlains(),
      },
      {
        chapter: 'PROLOGUE II  //  THE IRON HORN INVASION',
        speaker: 'NARRATOR',
        speakerColor: '#ff8a6b',
        text: 'THEN CAME THE IRON HORN REGIME. HYENA MERCENARIES, CROC INFILTRATORS, BUFFALO GUNNERS, VULTURE SNIPERS, AND RHINO JUGGERNAUTS ROLLED SOUTH: SHELLING EVERY OUTPOST TO ASH.',
        setup: () => this.buildSlideOccupation(),
      },
      {
        chapter: 'PROLOGUE III  //  THE OATH ON THE RIDGE',
        speaker: 'KAZI [RECON SCOUT]',
        speakerColor: '#e8a846',
        text: '"THEY THINK FIRE AND BARBED WIRE WILL BREAK US. THEY ARE WRONG. I FOUND FOUR FIGHTERS WHO REFUSE TO KNEEL: TOGETHER WE ARE THE FANGS OF FREEDOM."',
        setup: () => this.buildSlideKaziOath(),
      },
      {
        chapter: 'PROLOGUE IV  //  HAMMER AND POWDER',
        speaker: 'TEMBO & MOSI [BREACHER & SAPPER]',
        speakerColor: '#a7c97e',
        text: 'TEMBO: "MY WARHAMMER SMASHES THEIR BUNKERS TO DUST!"   MOSI: "MY IMPROVED DEMO BOMBS BLOW THE REST: AND WAIT TILL THE NEXT STAGE WHEN I DIG RIGHT UNDER THEIR BASE!"',
        setup: () => this.buildSlideTemboMosi(),
      },
      {
        chapter: 'PROLOGUE V  //  WINGS AND STEEL',
        speaker: 'JALIA & ZOLA [SKIRMISHER & VANGUARD]',
        speakerColor: '#d9c6a3',
        text: 'JALIA: "THE SKY BELONGS TO US: NO VULTURE FLIES PAST MY SPEAR."   ZOLA: "LET THEM SHOOT. MY ARMORED ROLL AND SPIKED TONFAS WILL SHRED THEIR LINE."',
        setup: () => this.buildSlideJaliaZola(),
      },
      {
        chapter: 'PROLOGUE VI  //  THE FIVE STAND TOGETHER',
        speaker: 'THE FANGS OF FREEDOM',
        speakerColor: '#f6d58e',
        text: 'UNITED BENEATH THE BLOOD-RED DUSK, THE FIVE OUTCASTS MARCH INTO THE SCORCHED BORDERLANDS: WHERE REBEL SQUADS ALREADY CLASH AGAINST THE REGIME WALL.',
        setup: () => this.buildSlideSquadRises(),
      },
      {
        chapter: 'STAGE 1-1  //  SCORCHED BORDERLANDS',
        speaker: 'KAZI [RECON SCOUT]',
        speakerColor: '#ff5947',
        text: '"REGIME PATROLS DEAD AHEAD! BLADES OUT, SQUAD: SLICE THROUGH THEIR VANGUARD AND TAKE BACK THE SAVANNAH!"',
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

  private buildSlideGoldenPlains(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x5e3422, 1);
    const tree1 = this.add.image(190, 366, 'flora-acacia-wide-1').setOrigin(0.5, 1).setScale(0.95);
    const tree2 = this.add.image(760, 366, 'flora-acacia-sil-1').setOrigin(0.5, 1).setScale(0.82);
    const bird1 = this.add.image(280, 132, 'prop-bird').setScale(1.4);
    const bird2 = this.add.image(520, 114, 'prop-bird').setScale(1.2);
    const outpost = this.add.image(490, 364, 'struct-tower-intact').setOrigin(0.5, 1).setScale(0.88);
    this.stageLayer.add([mesas, ground, tree1, tree2, outpost, bird1, bird2]);
    this.tweens.add({ targets: [bird1, bird2], x: '+=110', duration: 6000 });
  }

  private buildSlideOccupation(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const tint = this.add.rectangle(480, 240, 960, 360, 0x6e1410, 0.28);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x3b1f15, 1);
    const treeL = this.add.image(120, 362, 'flora-acacia-sil-1').setOrigin(0.5, 1).setScale(0.75);
    const tower = this.add.image(780, 364, 'struct-tower-damaged').setOrigin(0.5, 1).setScale(1.1);
    const fire = this.add.image(780, 336, 'env-campfire').setScale(2.1);
    this.stageLayer.add([mesas, tint, ground, treeL, tower, fire]);

    // Full Regime invasion column!
    const hyena = this.add.sprite(420, 372, 'enemy-hyena-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.15);
    hyena.play('enemy-hyena-walk');
    const croc = this.add.sprite(540, 372, 'enemy-croc-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.15);
    croc.play('enemy-croc-walk');
    const buffalo = this.add.sprite(680, 374, 'enemy-buffalo-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.15);
    buffalo.play('enemy-buffalo-walk');
    const rhino = this.add.sprite(840, 376, 'enemy-rhino-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.22);
    rhino.play('enemy-rhino-walk');
    const vulture = this.add.sprite(600, 196, 'enemy-vulture-sheet', 0).setOrigin(0.5, 1).setFlipX(true).setScale(1.15);
    vulture.play('enemy-vulture-walk');
    this.stageLayer.add([hyena, croc, buffalo, rhino, vulture]);

    this.tweens.add({ targets: [hyena, croc, buffalo, rhino, vulture], x: '-=95', duration: 5200 });
    this.sfx.play('explosion', 0.35, 80);
    this.cameras.main.shake(150, 0.0045);
  }

  private buildSlideKaziOath(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x4b2819, 1);
    const sil = this.add.image(760, 366, 'flora-acacia-sil-2').setOrigin(0.5, 1).setScale(0.85);
    const ruins = this.add.image(690, 364, 'struct-tower-destroyed').setOrigin(0.5, 1).setScale(0.95);
    const kazi = this.add.sprite(290, 378, 'kazi-sheet', 0).setOrigin(0.5, 1).setScale(1.65);
    kazi.play('kazi-idle');
    const blade = this.add
      .image(344, 316, 'weapon-kazi')
      .setOrigin(0.18, 0.5)
      .setScale(1.55)
      .setAngle(-75);
    const arc = this.add
      .sprite(406, 312, 'slice-dice-sheet', 0)
      .setScale(1.4)
      .setAlpha(0);
    this.stageLayer.add([mesas, ground, sil, ruins, kazi, blade, arc]);

    // Kazi actively flourishes & slashes his Twin Combat Blade!
    this.tweens.add({
      targets: blade,
      angle: 68,
      delay: 320,
      duration: 180,
      ease: 'Cubic.easeOut',
      yoyo: true,
      hold: 350,
      repeat: -1,
      repeatDelay: 900,
      onStart: () => {
        kazi.play('kazi-dash', true);
        arc.setAlpha(0.95).play('slice-arc-down');
        this.tweens.add({ targets: arc, alpha: 0, duration: 220 });
        this.sfx.play('dash', 0.45, 30);
      },
      onYoyo: () => {
        kazi.play('kazi-idle', true);
      },
    });
  }

  private buildSlideTemboMosi(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x4b2819, 1);
    const bunker = this.add.image(785, 366, 'struct-bunker-intact').setOrigin(0.5, 1).setScale(1.05);

    // TEMBO wielding Siege Warhammer & SMASHING the ground with a seismic shockwave!
    const tembo = this.add.sprite(250, 378, 'tembo-sheet', 0).setOrigin(0.5, 1).setScale(1.42);
    tembo.play('tembo-idle');
    const hammer = this.add
      .image(304, 304, 'weapon-tembo')
      .setOrigin(0.18, 0.5)
      .setScale(1.45)
      .setAngle(-115);
    const quakeVfx = this.add
      .sprite(386, 336, 'hero-vfx-sheet', 8)
      .setScale(1.7)
      .setAlpha(0);

    // MOSI wielding Trench Pickaxe & planting an upgraded heavy C4 Satchel Bomb!
    const mosi = this.add.sprite(540, 378, 'mosi-sheet', 0).setOrigin(0.5, 1).setScale(1.38);
    mosi.play('mosi-run');
    const pick = this.add
      .image(588, 326, 'weapon-mosi')
      .setOrigin(0.18, 0.5)
      .setScale(1.35)
      .setAngle(-65);
    const bomb = this.add
      .rectangle(685, 356, 18, 12, 0x4c6b36, 1)
      .setStrokeStyle(2, 0xff3b3b)
      .setAlpha(0);
    const blastRing = this.add
      .circle(720, 342, 16, 0xff6e2e, 0)
      .setStrokeStyle(4, 0xfff4c2, 0);

    this.stageLayer.add([mesas, ground, bunker, quakeVfx, tembo, hammer, mosi, pick, bomb, blastRing]);

    // Beat 1: Tembo swings his Siege Warhammer overhead -> SMASH!
    this.tweens.add({
      targets: hammer,
      angle: 82,
      delay: 280,
      duration: 210,
      ease: 'Quart.easeIn',
      onStart: () => tembo.play('tembo-dash', true),
      onComplete: () => {
        quakeVfx.setAlpha(0.95).play('tembo-arc-quake');
        this.tweens.add({ targets: quakeVfx, alpha: 0, scale: 2.1, duration: 360 });
        this.sfx.play('explosion', 0.45, 40, -180);
        this.cameras.main.shake(130, 0.005);
        tembo.play('tembo-idle', true);
      },
    });

    // Beat 2: Mosi swings his pickaxe, plants the heavy C4 satchel, leaps back, and DETONATES the bunker!
    this.tweens.add({
      targets: [mosi, pick],
      x: '+=90',
      delay: 400,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: pick, angle: 55, duration: 130, yoyo: true });
        bomb.setAlpha(1);
        this.tweens.add({ targets: bomb, alpha: 0.35, duration: 90, yoyo: true, repeat: 5 });
        // Mosi leaps back from the armed bomb
        this.tweens.add({
          targets: [mosi, pick],
          x: '-=75',
          delay: 180,
          duration: 320,
          ease: 'Quad.easeOut',
          onComplete: () => mosi.play('mosi-idle', true),
        });
        this.time.delayedCall(720, () => {
          if (!bunker.active) return;
          bomb.setVisible(false);
          bunker.setTexture('struct-bunker-damaged');
          blastRing.setFillStyle(0xff6e2e, 0.85).setStrokeStyle(4, 0xfff4c2, 0.95);
          this.tweens.add({
            targets: blastRing,
            scale: 4.8,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
          });
          this.sfx.play('explosion', 0.55, 40);
          this.cameras.main.shake(160, 0.006);
        });
      },
    });
  }

  private buildSlideJaliaZola(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const ground = this.add.rectangle(480, 386, 960, 62, 0x4b2819, 1);

    // JALIA soaring with her Gale War-Spear & launching a golden thrust + cyclone!
    const jalia = this.add.sprite(230, 244, 'jalia-sheet', 0).setOrigin(0.5, 1).setScale(1.38);
    jalia.play('jalia-glide');
    const spear = this.add
      .image(276, 206, 'weapon-jalia')
      .setOrigin(0.18, 0.5)
      .setScale(1.35)
      .setAngle(10);
    const wind = this.add.image(230, 236, 'glide-wind').setScale(1.35).setAlpha(0.75);
    const spearFx = this.add.sprite(366, 208, 'hero-vfx-sheet', 3).setScale(1.45).setAlpha(0);

    // ZOLA wielding Spiked Tonfas in a spinning Iron Cyclone deflecting enemy tracers!
    const zola = this.add.sprite(580, 378, 'zola-sheet', 0).setOrigin(0.5, 1).setScale(1.42);
    zola.play('zola-dash');
    const tonfa = this.add
      .image(626, 334, 'weapon-zola')
      .setOrigin(0.2, 0.5)
      .setScale(1.4);
    const cycloneFx = this.add.sprite(636, 336, 'hero-vfx-sheet', 11).setScale(1.5).setAlpha(0);
    const tracer = this.add.image(890, 334, 'tracer').setScale(1.6).setFlipX(true);

    this.stageLayer.add([mesas, ground, wind, jalia, spear, spearFx, zola, tonfa, cycloneFx, tracer]);

    // Jalia swoops forward and thrusts her Gale War-Spear!
    this.tweens.add({
      targets: [jalia, spear, wind],
      x: '+=75',
      y: '+=12',
      duration: 620,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.tweens.add({ targets: spear, x: '+=46', duration: 120, yoyo: true });
        spearFx.setPosition(spear.x + 86, spear.y).setAlpha(0.95).play('jalia-arc-thrust');
        this.tweens.add({ targets: spearFx, x: '+=45', alpha: 0, duration: 240 });
        this.sfx.play('dash', 0.45, 30, 140);
      },
    });

    // Enemy tracer flies at Zola -> Zola spins his Spiked Tonfas & DEFLECTS it!
    this.tweens.add({
      targets: tracer,
      x: 645,
      delay: 420,
      duration: 280,
      onComplete: () => {
        this.sfx.play('shield_clang', 0.65);
        cycloneFx.setAlpha(0.95).play('zola-arc-cyclone');
        this.tweens.add({ targets: tonfa, angle: 360, duration: 220 });
        this.tweens.add({ targets: cycloneFx, alpha: 0, scale: 1.8, duration: 260 });
        // Deflected tracer ricochets upward!
        this.tweens.add({
          targets: tracer,
          x: 860,
          y: 160,
          angle: -38,
          alpha: 0,
          duration: 320,
        });
      },
    });
  }

  private buildSlideSquadRises(): void {
    this.clearStage();
    const mesas = this.add.tileSprite(0, 154, 960, 260, 'bg-mesas').setOrigin(0, 0);
    const acacia = this.add.image(480, 368, 'flora-acacia-wide-1').setOrigin(0.5, 1).setScale(0.95);
    const ground = this.add.rectangle(480, 388, 960, 58, 0x4b2819, 1);
    this.stageLayer.add([mesas, acacia, ground]);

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
        delay: idx * 130,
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

    const kazi = this.add.sprite(280, 382, 'kazi-sheet', 0).setOrigin(0.5, 1).setScale(1.85);
    kazi.play('kazi-dash');
    const blade = this.add
      .image(340, 320, 'weapon-kazi')
      .setOrigin(0.18, 0.5)
      .setScale(1.65)
      .setAngle(-85);
    const slash = this.add.sprite(430, 314, 'slice-dice-sheet', 3).setScale(1.75).setAlpha(0);
    const hitmark = this.add.sprite(690, 318, 'slice-hitmark-sheet', 0).setScale(1.6).setAlpha(0);
    const hyena = this.add
      .sprite(720, 380, 'enemy-hyena-sheet', 0)
      .setOrigin(0.5, 1)
      .setFlipX(true)
      .setScale(1.55);
    hyena.play('enemy-hyena-spot');
    this.stageLayer.add([kazi, blade, slash, hitmark, hyena]);

    this.tweens.add({ targets: [kazi, blade], x: '+=85', duration: 480, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: blade, angle: 78, delay: 240, duration: 150, ease: 'Cubic.easeOut' });
    this.tweens.add({
      targets: slash,
      alpha: 0.95,
      x: 475,
      delay: 260,
      duration: 190,
      yoyo: true,
      onStart: () => {
        slash.play('slice-arc-cross');
        hitmark.setAlpha(1).play('slice-hitmark-anim');
        hyena.play('enemy-hyena-hurt');
        this.cameras.main.shake(110, 0.005);
      },
    });
    this.sfx.play('dash', 0.65, 30);
  }

  private playSlide(index: number): void {
    const slide = this.slides[index];
    this.slideIndex = index;
    this.chapterText.setText(slide.chapter);
    this.progressText.setText(`${index + 1} / ${this.slides.length}`);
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
      while (this.typeTimer >= 0.02 && this.charIndex < this.fullCaption.length) {
        this.typeTimer -= 0.02;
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
