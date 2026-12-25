import Phaser from 'phaser';
import { ROSTER } from '../characters/roster.ts';
import { SavannahMusicEngine } from '../systems/savannahMusic.ts';
import { SfxManager } from '../systems/sfxManager.ts';

const PIXEL_FONT = '"Press Start 2P", ui-monospace, Consolas, monospace';

type MenuPanel = 'main' | 'options' | 'controls';

export default class TitleScene extends Phaser.Scene {
  private sfx!: SfxManager;
  private music!: SavannahMusicEngine;
  private bgMesas!: Phaser.GameObjects.TileSprite;
  private bgMidground!: Phaser.GameObjects.TileSprite;
  private panel: MenuPanel = 'main';
  private selectedIndex = 0;

  private mainContainer!: Phaser.GameObjects.Container;
  private optionsContainer!: Phaser.GameObjects.Container;
  private controlsContainer!: Phaser.GameObjects.Container;

  private mainButtons: Array<{ bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }> = [];
  private optionRows: Array<{
    key: string;
    bg: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
    value: Phaser.GameObjects.Text;
  }> = [];

  private flashTimer = 0.9;
  private keyUp!: Phaser.Input.Keyboard.Key;
  private keyDown!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('title');
  }

  init(): void {
    this.panel = 'main';
    this.selectedIndex = 0;
    this.mainButtons = [];
    this.optionRows = [];
    this.flashTimer = 0.9;

    // Initialize shared game options in registry if not yet set
    if (this.registry.get('optSound') === undefined) this.registry.set('optSound', true);
    if (this.registry.get('optGuns') === undefined) this.registry.set('optGuns', false);
    if (this.registry.get('optGore') === undefined) this.registry.set('optGore', 'BRUTAL');
    if (this.registry.get('optPalette') === undefined) this.registry.set('optPalette', true);
  }

  create(): void {
    this.sfx = new SfxManager(this);
    const soundOn = Boolean(this.registry.get('optSound'));
    this.sound.mute = !soundOn;
    this.music = new SavannahMusicEngine(this, 'menu');
    this.music.setMuted(!soundOn);
    this.music.start();
    const onSoundChanged = (_p: unknown, val: boolean) => {
      this.sound.mute = !Boolean(val);
      this.music.setMuted(!Boolean(val));
    };
    this.registry.events.on('changedata-optSound', onSoundChanged);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-optSound', onSoundChanged);
      this.sfx.destroy();
      this.music.destroy();
    });

    this.drawAnimatedBackdrop();
    this.drawTitleLogo();
    this.buildMainMenu();
    this.buildOptionsMenu();
    this.buildControlsPanel();
    this.showPanel('main');

    const kb = this.input.keyboard!;
    this.keyUp = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.keyDown = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
  }

  private drawAnimatedBackdrop(): void {
    this.add.image(0, 0, 'bg-sky').setOrigin(0, 0).setDepth(0);
    this.bgMesas = this.add.tileSprite(0, 158, 960, 260, 'bg-mesas').setOrigin(0, 0).setDepth(1);
    this.bgMidground = this.add
      .tileSprite(0, 250, 960, 260, 'bg-midground')
      .setOrigin(0, 0)
      .setDepth(2);

    // Distant sunset silhouette acacias framing the title
    this.add.image(118, 396, 'flora-acacia-sil-1').setOrigin(0.5, 1).setScale(0.68).setDepth(2.2);
    this.add.image(835, 398, 'flora-acacia-sil-2').setOrigin(0.5, 1).setScale(0.66).setDepth(2.2);

    // Solid foreground savannah ridge
    for (let x = 0; x < 960; x += 32) {
      this.add.image(x + 16, 492, 'tile-cliff-top').setDepth(4);
      this.add.image(x + 16, 524, 'tile-cliff-body').setDepth(4);
    }

    // All 5 Fangs of Freedom heroes animated on the ridge!
    const squadPositions = [
      { id: 'kazi', x: 148, y: 478 },
      { id: 'mosi', x: 242, y: 478 },
      { id: 'jalia', x: 716, y: 478 },
      { id: 'tembo', x: 814, y: 478 },
      { id: 'zola', x: 896, y: 478 },
    ];
    for (const p of squadPositions) {
      const profile = ROSTER.find((r) => r.id === p.id)!;
      const sp = this.add
        .sprite(p.x, p.y, profile.spriteKey, 0)
        .setOrigin(0.5, 1)
        .setFlipX(p.x > 480)
        .setDepth(6);
      sp.play(`${p.id}-idle`);
    }

    // Subtle dark vignette behind the center menu for razor-sharp readability
    this.add.rectangle(480, 270, 960, 540, 0x120a07, 0.24).setDepth(5);
  }

  private drawTitleLogo(): void {
    // Pixelated military nameplate behind title
    const plate = this.add.graphics().setDepth(10);
    plate.fillStyle(0x16100c, 0.92);
    plate.fillRect(162, 34, 636, 114);
    plate.lineStyle(4, 0x7d8e52, 1);
    plate.strokeRect(162, 34, 636, 114);
    plate.lineStyle(2, 0xe8a846, 1);
    plate.strokeRect(170, 42, 620, 98);
    // Corner pixel rivets
    plate.fillStyle(0xc7d3db, 1);
    for (const [rx, ry] of [
      [176, 48],
      [780, 48],
      [176, 130],
      [780, 130],
    ]) {
      plate.fillRect(rx, ry, 5, 5);
    }

    this.add
      .text(480, 74, 'FANGS OF FREEDOM', {
        fontFamily: PIXEL_FONT,
        fontSize: '30px',
        color: '#f6d58e',
        stroke: '#1b0f0a',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(480, 116, 'SAVANNAH GUERILLAS  //  16-BIT ACTION PLATFORMER', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#a7c97e',
        stroke: '#14110e',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(11);
  }

  private buildMainMenu(): void {
    this.mainContainer = this.add.container(0, 0).setDepth(15);

    const frame = this.add
      .rectangle(480, 314, 340, 214, 0x16100c, 0.92)
      .setStrokeStyle(3, 0x7d8e52);
    this.mainContainer.add(frame);

    const items = [
      { label: 'START GAME', action: () => this.startCampaign() },
      { label: 'SKIP TO STAGE 1-1', action: () => this.startStageDirect() },
      { label: 'OPTIONS', action: () => this.showPanel('options') },
      { label: 'CONTROLS', action: () => this.showPanel('controls') },
    ];

    items.forEach((item, idx) => {
      const y = 242 + idx * 46;
      const bg = this.add
        .rectangle(480, y, 292, 36, 0x261c15, 1)
        .setStrokeStyle(2, 0x5c4a38)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(480, y, item.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '13px',
          color: '#f5ead6',
        })
        .setOrigin(0.5);

      bg.on('pointerover', () => {
        if (this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          this.sfx.play('hero_switch', 0.3, 0);
          this.refreshSelection();
        }
      });
      bg.on('pointerdown', () => {
        this.selectedIndex = idx;
        this.sfx.play('token_pickup', 0.5, 0);
        item.action();
      });

      this.mainContainer.add([bg, label]);
      this.mainButtons.push({ bg, label });
    });

    const footer = this.add
      .text(480, 444, 'PRESS ENTER OR CLICK TO SELECT', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#f6d58e',
        stroke: '#14110e',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: footer, alpha: 0.35, duration: 650, yoyo: true, repeat: -1 });
    this.mainContainer.add(footer);
  }

  private buildOptionsMenu(): void {
    this.optionsContainer = this.add.container(0, 0).setDepth(15);

    const frame = this.add
      .rectangle(480, 316, 460, 256, 0x16100c, 0.95)
      .setStrokeStyle(3, 0xe8a846);
    const header = this.add
      .text(480, 208, 'OPTIONS', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: '#f6d58e',
      })
      .setOrigin(0.5);
    this.optionsContainer.add([frame, header]);

    const defs = [
      { key: 'optSound', label: 'SOUND FX' },
      { key: 'optGuns', label: 'GUNS MODE' },
      { key: 'optGore', label: 'GORE LEVEL' },
      { key: 'optPalette', label: 'PALETTE FX' },
      { key: 'back', label: 'BACK TO TITLE' },
    ];

    defs.forEach((d, idx) => {
      const y = 248 + idx * 38;
      const bg = this.add
        .rectangle(480, y, 412, 32, 0x261c15, 1)
        .setStrokeStyle(2, 0x5c4a38)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(290, y, d.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#f5ead6',
        })
        .setOrigin(0, 0.5);
      const value = this.add
        .text(670, y, '', {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#a7c97e',
        })
        .setOrigin(1, 0.5);

      bg.on('pointerover', () => {
        if (this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          this.sfx.play('hero_switch', 0.25, 0);
          this.refreshSelection();
        }
      });
      bg.on('pointerdown', () => {
        this.selectedIndex = idx;
        this.activateOptionRow(idx);
      });

      this.optionsContainer.add([bg, label, value]);
      this.optionRows.push({ key: d.key, bg, label, value });
    });
  }

  private buildControlsPanel(): void {
    this.controlsContainer = this.add.container(0, 0).setDepth(15);

    const frame = this.add
      .rectangle(480, 316, 520, 260, 0x16100c, 0.95)
      .setStrokeStyle(3, 0xe8a846);
    const header = this.add
      .text(480, 206, 'CONTROLS', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: '#f6d58e',
      })
      .setOrigin(0.5);

    const lines = [
      'A / D or ARROWS    MOVE',
      'SPACE / W          JUMP & CLIMB',
      'J / F / CLICK      MELEE COMBO (OR FIRE GUN)',
      'V / C / R-CLICK    HERO CHAIN ATTACK',
      'SHIFT / X / K      SQUAD SIGNATURE ABILITY',
      '1 - 5              HOT-SWAP SQUAD HERO',
      'G / Q              TOGGLE GUNS / SWAP GUN',
      'M / ESC            MUTE AUDIO / PAUSE MENU',
    ];
    const body = this.add
      .text(248, 224, lines.join('\n\n'), {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#e8dcc8',
        lineSpacing: 1,
      })
      .setOrigin(0, 0);

    const backBg = this.add
      .rectangle(480, 426, 200, 30, 0x2f3b26, 1)
      .setStrokeStyle(2, 0xe8a846)
      .setInteractive({ useHandCursor: true });
    const backLbl = this.add
      .text(480, 426, 'BACK', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#f6d58e',
      })
      .setOrigin(0.5);
    backBg.on('pointerdown', () => {
      this.sfx.play('hero_switch', 0.4, 0);
      this.showPanel('main');
    });

    this.controlsContainer.add([frame, header, body, backBg, backLbl]);
  }

  private showPanel(next: MenuPanel): void {
    this.panel = next;
    this.selectedIndex = 0;
    this.mainContainer.setVisible(next === 'main');
    this.optionsContainer.setVisible(next === 'options');
    this.controlsContainer.setVisible(next === 'controls');
    this.refreshOptionsValues();
    this.refreshSelection();
  }

  private refreshOptionsValues(): void {
    for (const row of this.optionRows) {
      if (row.key === 'optSound') {
        const on = Boolean(this.registry.get('optSound'));
        row.value.setText(on ? 'ON' : 'OFF');
        row.value.setColor(on ? '#a7c97e' : '#ff6b6b');
      } else if (row.key === 'optGuns') {
        const on = Boolean(this.registry.get('optGuns'));
        row.value.setText(on ? 'ON' : 'MELEE');
        row.value.setColor(on ? '#f6d58e' : '#a4e0de');
      } else if (row.key === 'optGore') {
        const mode = String(this.registry.get('optGore') ?? 'BRUTAL');
        row.value.setText(mode);
        row.value.setColor(mode === 'BRUTAL' ? '#ff5252' : '#f6d58e');
      } else if (row.key === 'optPalette') {
        const on = Boolean(this.registry.get('optPalette'));
        row.value.setText(on ? 'ON' : 'OFF');
        row.value.setColor(on ? '#a7c97e' : '#9c8f80');
      } else {
        row.value.setText('');
      }
    }
  }

  private refreshSelection(): void {
    if (this.panel === 'main') {
      this.mainButtons.forEach((btn, idx) => {
        const active = idx === this.selectedIndex;
        btn.bg.setFillStyle(active ? 0x2f3b26 : 0x221812, 1);
        btn.bg.setStrokeStyle(2, active ? 0xf6d58e : 0x5c4a38);
        btn.label.setColor(active ? '#f6d58e' : '#d4c6b2');
      });
    } else if (this.panel === 'options') {
      this.optionRows.forEach((row, idx) => {
        const active = idx === this.selectedIndex;
        row.bg.setFillStyle(active ? 0x2f3b26 : 0x221812, 1);
        row.bg.setStrokeStyle(2, active ? 0xf6d58e : 0x5c4a38);
        row.label.setColor(active ? '#f6d58e' : '#d4c6b2');
      });
    }
  }

  private activateOptionRow(idx: number): void {
    const row = this.optionRows[idx];
    if (!row) return;
    if (row.key === 'back') {
      this.sfx.play('hero_switch', 0.4, 0);
      this.showPanel('main');
      return;
    }
    if (row.key === 'optSound') {
      const next = !Boolean(this.registry.get('optSound'));
      this.registry.set('optSound', next);
      this.sound.mute = !next;
    } else if (row.key === 'optGuns') {
      this.registry.set('optGuns', !Boolean(this.registry.get('optGuns')));
    } else if (row.key === 'optGore') {
      const cur = String(this.registry.get('optGore') ?? 'BRUTAL');
      this.registry.set('optGore', cur === 'BRUTAL' ? 'CLASSIC' : 'BRUTAL');
    } else if (row.key === 'optPalette') {
      this.registry.set('optPalette', !Boolean(this.registry.get('optPalette')));
    }
    this.sfx.play('hero_switch', 0.45, 20);
    this.refreshOptionsValues();
  }

  private startCampaign(): void {
    this.cameras.main.fadeOut(320, 12, 8, 6);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('cutscene');
    });
  }

  private startStageDirect(): void {
    this.cameras.main.fadeOut(280, 12, 8, 6);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('testbed');
    });
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 1 / 30);

    // Gentle living parallax drift on title screen
    this.bgMesas.tilePositionX += 6 * dt;
    this.bgMidground.tilePositionX += 14 * dt;

    // Distant horizon war flash on the title screen
    this.flashTimer -= dt;
    if (this.flashTimer <= 0) {
      this.flashTimer = Phaser.Math.FloatBetween(1.1, 2.5);
      const fx = Phaser.Math.Between(140, 820);
      const flash = this.add.circle(fx, 360, 26, 0xffa63d, 0.35).setDepth(1.5);
      this.tweens.add({
        targets: flash,
        scale: 2.2,
        alpha: 0,
        duration: 260,
        onComplete: () => flash.destroy(),
      });
    }

    // Keyboard navigation
    const up = Phaser.Input.Keyboard.JustDown(this.keyUp) || Phaser.Input.Keyboard.JustDown(this.keyW);
    const down = Phaser.Input.Keyboard.JustDown(this.keyDown) || Phaser.Input.Keyboard.JustDown(this.keyS);
    const confirm =
      Phaser.Input.Keyboard.JustDown(this.keyEnter) || Phaser.Input.Keyboard.JustDown(this.keySpace);
    const back = Phaser.Input.Keyboard.JustDown(this.keyEsc);

    if (this.panel === 'controls') {
      if (back || confirm) {
        this.sfx.play('hero_switch', 0.4, 0);
        this.showPanel('main');
      }
      return;
    }

    const count = this.panel === 'main' ? this.mainButtons.length : this.optionRows.length;
    if (up) {
      this.selectedIndex = (this.selectedIndex - 1 + count) % count;
      this.sfx.play('hero_switch', 0.3, 0);
      this.refreshSelection();
    } else if (down) {
      this.selectedIndex = (this.selectedIndex + 1) % count;
      this.sfx.play('hero_switch', 0.3, 0);
      this.refreshSelection();
    } else if (back && this.panel === 'options') {
      this.sfx.play('hero_switch', 0.4, 0);
      this.showPanel('main');
    } else if (confirm) {
      if (this.panel === 'main') {
        this.sfx.play('token_pickup', 0.5, 0);
        if (this.selectedIndex === 0) this.startCampaign();
        else if (this.selectedIndex === 1) this.startStageDirect();
        else if (this.selectedIndex === 2) this.showPanel('options');
        else if (this.selectedIndex === 3) this.showPanel('controls');
      } else {
        this.activateOptionRow(this.selectedIndex);
      }
    }
  }
}
