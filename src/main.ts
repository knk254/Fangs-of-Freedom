import Phaser from 'phaser';
import BootScene from './scenes/BootScene.ts';
import CutsceneScene from './scenes/CutsceneScene.ts';
import HudScene from './scenes/HudScene.ts';
import TestbedScene from './scenes/TestbedScene.ts';
import TitleScene from './scenes/TitleScene.ts';

declare global {
  interface Window {
    game?: Phaser.Game;
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#120d0a',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      fps: 60,
      fixedStep: true,
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, CutsceneScene, TestbedScene, HudScene],
};

window.game = new Phaser.Game(config);
