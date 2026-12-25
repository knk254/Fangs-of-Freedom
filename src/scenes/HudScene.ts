import Phaser from 'phaser';
import { ROSTER, type CharacterProfile } from '../characters/roster.ts';
import { getHeroMeleeProfile } from '../rules/combat.ts';

const PIXEL_FONT = '"Press Start 2P", ui-monospace, Consolas, monospace';

export default class HudScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private tokensText!: Phaser.GameObjects.Text;
  private enemiesText!: Phaser.GameObjects.Text;
  private dashBarFill!: Phaser.GameObjects.Rectangle;
  private pauseContainer!: Phaser.GameObjects.Container;
  private slotCards: Array<{
    id: string;
    bg: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
  }> = [];

  constructor() {
    super('hud');
  }

  create(): void {
    const profile = (this.registry.get('character') as CharacterProfile) ?? ROSTER[0];

    // Top-left: crisp pixelated character badge, ability bar, and active weapon/ability
    this.add
      .rectangle(14, 12, 248, 56, 0x16100c, 0.84)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x7d8e52);
    this.titleText = this.add.text(24, 18, `${profile.name} [${profile.role.split(' ')[0]}]`, {
      fontFamily: PIXEL_FONT,
      fontSize: '10px',
      color: '#f6d58e',
    });
    this.weaponText = this.add.text(24, 34, profile.abilityName, {
      fontFamily: PIXEL_FONT,
      fontSize: '8px',
      color: '#c7d3db',
    });

    // Ability energy bar
    this.add.rectangle(24, 52, 224, 8, 0x33271f, 1).setOrigin(0, 0);
    this.dashBarFill = this.add.rectangle(24, 52, 224, 8, 0xe8a846, 1).setOrigin(0, 0);

    // Top-center: Fangs of Freedom Stage 1-1 banner
    this.add
      .text(480, 14, 'FANGS OF FREEDOM', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffffff',
        stroke: '#14110e',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0);
    this.add
      .text(480, 32, 'STAGE 1-1: SCORCHED BORDERLANDS', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: '#f6d58e',
        stroke: '#14110e',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);

    // Top-right: clean arcade counters
    this.tokensText = this.add
      .text(944, 14, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#fff3b0',
        stroke: '#14110e',
        strokeThickness: 3,
      })
      .setOrigin(1, 0);
    this.enemiesText = this.add
      .text(944, 32, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#ff8a6b',
        stroke: '#14110e',
        strokeThickness: 3,
      })
      .setOrigin(1, 0);

    // Bottom: compact pixelated squad selector strip
    this.slotCards = [];
    const startX = 240;
    const y = 518;
    ROSTER.forEach((char, idx) => {
      const cx = startX + idx * 120;
      const isActive = char.id === profile.id;
      const bg = this.add
        .rectangle(cx, y, 112, 24, isActive ? 0x2f3b26 : 0x16100c, 0.86)
        .setStrokeStyle(2, isActive ? 0xe8a846 : 0x4a3d33);
      const label = this.add
        .text(cx, y, `${idx + 1} ${char.name}`, {
          fontFamily: PIXEL_FONT,
          fontSize: '8px',
          color: isActive ? '#f6d58e' : '#9c8f80',
        })
        .setOrigin(0.5);
      this.slotCards.push({ id: char.id, bg, label });
    });

    // Pixelated Pause Menu Overlay (Esc)
    this.buildPauseOverlay();

    const refreshSubLabel = () => {
      const gunOn = Boolean(this.registry.get('gunEnabled'));
      if (gunOn) {
        this.weaponText.setText(String(this.registry.get('weapon') ?? 'SAVANNAH SMG'));
      } else {
        const cur = (this.registry.get('character') as CharacterProfile) ?? profile;
        const melee = getHeroMeleeProfile(cur.id);
        this.weaponText.setText(melee.weaponClass);
      }
    };
    refreshSubLabel();

    const onCharacter = (_p: unknown, nextProfile: CharacterProfile) => {
      this.titleText.setText(`${nextProfile.name} [${nextProfile.role.split(' ')[0]}]`);
      for (const card of this.slotCards) {
        const active = card.id === nextProfile.id;
        card.bg.setFillStyle(active ? 0x2f3b26 : 0x16100c, 0.86);
        card.bg.setStrokeStyle(2, active ? 0xe8a846 : 0x4a3d33);
        card.label.setColor(active ? '#f6d58e' : '#9c8f80');
      }
      refreshSubLabel();
    };

    const refreshCounters = () => {
      const kills = (this.registry.get('kills') as number) ?? 0;
      const total = (this.registry.get('totalEnemies') as number) ?? 0;
      const tokens = (this.registry.get('tokens') as number) ?? 0;
      const totalTokens = (this.registry.get('totalTokens') as number) ?? 0;
      this.tokensText.setText(totalTokens > 0 ? `TOKENS: ${tokens}/${totalTokens}` : '');
      if (total <= 0) {
        this.enemiesText.setText('');
      } else {
        const remaining = Math.max(0, total - kills);
        this.enemiesText.setText(remaining === 0 ? 'OUTPOST CLEARED!' : `HOSTILES: ${remaining}`);
        this.enemiesText.setColor(remaining === 0 ? '#a7c97e' : '#ff8a6b');
      }
    };
    refreshCounters();

    const onWeapon = () => refreshSubLabel();
    const onDash = (_p: unknown, val: number) => {
      this.dashBarFill.width = Math.round(224 * Phaser.Math.Clamp(val, 0, 1));
    };
    const onPaused = (_p: unknown, val: boolean) => {
      this.pauseContainer.setVisible(Boolean(val));
    };

    this.registry.events.on('changedata-character', onCharacter);
    this.registry.events.on('changedata-gunEnabled', onWeapon);
    this.registry.events.on('changedata-weapon', onWeapon);
    this.registry.events.on('changedata-dashReady', onDash);
    this.registry.events.on('changedata-kills', refreshCounters);
    this.registry.events.on('changedata-tokens', refreshCounters);
    this.registry.events.on('changedata-paused', onPaused);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-character', onCharacter);
      this.registry.events.off('changedata-gunEnabled', onWeapon);
      this.registry.events.off('changedata-weapon', onWeapon);
      this.registry.events.off('changedata-dashReady', onDash);
      this.registry.events.off('changedata-kills', refreshCounters);
      this.registry.events.off('changedata-tokens', refreshCounters);
      this.registry.events.off('changedata-paused', onPaused);
    });
  }

  private buildPauseOverlay(): void {
    this.pauseContainer = this.add.container(0, 0).setDepth(50).setVisible(false);

    const shade = this.add.rectangle(480, 270, 960, 540, 0x0d0907, 0.65);
    const panel = this.add
      .rectangle(480, 270, 320, 210, 0x16100c, 0.96)
      .setStrokeStyle(3, 0xe8a846);
    const heading = this.add
      .text(480, 194, 'PAUSED', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: '#f6d58e',
      })
      .setOrigin(0.5);

    this.pauseContainer.add([shade, panel, heading]);

    const buttons = [
      {
        label: 'RESUME',
        action: () => {
          this.registry.set('paused', false);
          const gameScene = this.scene.get('testbed') as Phaser.Scene & {
            physics?: Phaser.Physics.Arcade.ArcadePhysics;
          };
          gameScene.physics?.world.resume();
        },
      },
      {
        label: 'REPLAY CUTSCENE',
        action: () => {
          this.registry.set('paused', false);
          this.scene.stop('testbed');
          this.scene.stop('hud');
          this.scene.start('cutscene');
        },
      },
      {
        label: 'TITLE SCREEN',
        action: () => {
          this.registry.set('paused', false);
          this.scene.stop('testbed');
          this.scene.stop('hud');
          this.scene.start('title');
        },
      },
    ];

    buttons.forEach((btn, idx) => {
      const y = 240 + idx * 44;
      const bg = this.add
        .rectangle(480, y, 254, 34, 0x261c15, 1)
        .setStrokeStyle(2, 0x7d8e52)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(480, y, btn.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#f5ead6',
        })
        .setOrigin(0.5);
      bg.on('pointerover', () => {
        bg.setFillStyle(0x2f3b26, 1);
        bg.setStrokeStyle(2, 0xf6d58e);
        lbl.setColor('#f6d58e');
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(0x261c15, 1);
        bg.setStrokeStyle(2, 0x7d8e52);
        lbl.setColor('#f5ead6');
      });
      bg.on('pointerdown', () => btn.action());
      this.pauseContainer.add([bg, lbl]);
    });
  }
}
