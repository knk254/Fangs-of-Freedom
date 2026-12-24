import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDestructibleStructure,
  damageStructure,
  pickArtilleryTargetX,
} from '../src/rules/warzone.ts';

test('destructible structures transition intact -> damaged -> destroyed', () => {
  const bunker = createDestructibleStructure(1, 'bunker', 500, 476);
  assert.equal(bunker.stage, 'intact');
  assert.equal(bunker.hp, 5);

  const r1 = damageStructure(bunker, 2);
  assert.equal(r1.hpRemaining, 3);
  assert.equal(r1.stage, 'damaged');
  assert.equal(r1.justDamaged, true);
  assert.equal(r1.justDestroyed, false);

  const r2 = damageStructure(bunker, 3);
  assert.equal(r2.hpRemaining, 0);
  assert.equal(r2.stage, 'destroyed');
  assert.equal(r2.justDestroyed, true);

  // Further hits on destroyed rubble do nothing
  const r3 = damageStructure(bunker, 5);
  assert.equal(r3.justDestroyed, false);
  assert.equal(r3.hpRemaining, 0);
});

test('pickArtilleryTargetX keeps strikes near player and within world bounds', () => {
  const leftEdge = pickArtilleryTargetX(20, 2880, 0.0);
  assert.equal(leftEdge, 80);

  const rightEdge = pickArtilleryTargetX(2860, 2880, 1.0);
  assert.equal(rightEdge, 2800);

  const mid = pickArtilleryTargetX(1000, 2880, 0.75);
  assert.equal(mid, 1110);
});
