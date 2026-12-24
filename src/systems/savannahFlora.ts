import Phaser from 'phaser';

const DISTANT_TREES = [
  'flora-acacia-wide-1',
  'flora-acacia-wide-2',
  'flora-acacia-wide-3',
  'flora-acacia-tall-1',
  'flora-acacia-med-1',
  'flora-acacia-med-2',
  'flora-baobab-1',
  'flora-baobab-2',
] as const;

const FAR_SILHOUETTES = ['flora-acacia-sil-1', 'flora-acacia-sil-2'] as const;

/**
 * Preloads the original feathery pixel-art savannah flora sprites generated
 * from the docs/reference/acacia_trees.jpeg blueprint.
 */
export function preloadSavannahFlora(scene: Phaser.Scene): void {
  scene.load.image('flora-acacia-wide-1', 'assets/flora/acacia-wide-1.png');
  scene.load.image('flora-acacia-wide-2', 'assets/flora/acacia-wide-2.png');
  scene.load.image('flora-acacia-wide-3', 'assets/flora/acacia-wide-3.png');
  scene.load.image('flora-acacia-tall-1', 'assets/flora/acacia-tall-1.png');
  scene.load.image('flora-acacia-med-1', 'assets/flora/acacia-med-1.png');
  scene.load.image('flora-acacia-med-2', 'assets/flora/acacia-med-2.png');
  scene.load.image('flora-acacia-sil-1', 'assets/flora/acacia-sil-1.png');
  scene.load.image('flora-acacia-sil-2', 'assets/flora/acacia-sil-2.png');
  scene.load.image('flora-baobab-1', 'assets/flora/baobab-1.png');
  scene.load.image('flora-baobab-2', 'assets/flora/baobab-2.png');
  scene.load.image('flora-acacia-scrub', 'assets/flora/acacia-scrub.png');
  scene.load.image('flora-acacia-sapling', 'assets/flora/acacia-sapling.png');
}

function createShuffleBag<T>(items: readonly T[]): () => T {
  let bag: T[] = [];
  let lastPicked: T | null = null;

  return () => {
    if (bag.length === 0) {
      bag = items.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (lastPicked !== null && bag.length > 1 && bag[bag.length - 1] === lastPicked) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
    }
    const next = bag.pop()!;
    lastPicked = next;
    return next;
  };
}

/**
 * Places authentic savannah trees strictly in the far & distant horizon layers
 * (no close/foreground trees crowding the player characters).
 */
export function spawnRandomizedSavannahFlora(scene: Phaser.Scene, worldWidth: number): void {
  const nextFar = createShuffleBag(FAR_SILHOUETTES);
  const nextDistant = createShuffleBag(DISTANT_TREES);

  // 1. Far Sunset Silhouette Horizon (scrollFactor: 0.20, depth: 1.7)
  let x = Phaser.Math.Between(35, 120);
  const farSpan = Math.round(worldWidth * 0.2) + 960;
  while (x < farSpan) {
    const key = nextFar();
    const scaleX = Phaser.Math.FloatBetween(0.42, 0.68);
    const scaleY = scaleX * Phaser.Math.FloatBetween(0.9, 1.12);
    scene.add
      .image(x, 388 + Phaser.Math.Between(-5, 4), key)
      .setOrigin(0.5, 1)
      .setScale(scaleX, scaleY)
      .setFlipX(Math.random() < 0.5)
      .setScrollFactor(0.2, 0)
      .setDepth(1.7)
      .setAlpha(Phaser.Math.FloatBetween(0.84, 0.94));
    x += Phaser.Math.Between(120, 240);
  }

  // 2. Distant Savannah Horizon Trees (scrollFactor: 0.32, depth: 2.1 — kept well behind the action)
  x = Phaser.Math.Between(60, 160);
  const distSpan = Math.round(worldWidth * 0.32) + 960;
  const tintPool = [0xe8d0b5, 0xdfc1a0, 0xd4b292];
  while (x < distSpan) {
    const key = nextDistant();
    const baseScale = Phaser.Math.FloatBetween(0.44, 0.62);
    const scaleX = baseScale * Phaser.Math.FloatBetween(0.92, 1.08);
    const scaleY = baseScale * Phaser.Math.FloatBetween(0.92, 1.08);
    const tint = tintPool[Math.floor(Math.random() * tintPool.length)];

    scene.add
      .image(x, 404 + Phaser.Math.Between(-4, 4), key)
      .setOrigin(0.5, 1)
      .setScale(scaleX, scaleY)
      .setFlipX(Math.random() < 0.5)
      .setScrollFactor(0.32, 0)
      .setDepth(2.1)
      .setTint(tint)
      .setAlpha(0.92);

    x += Math.random() < 0.25 ? Phaser.Math.Between(120, 175) : Phaser.Math.Between(210, 340);
  }
}
