import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createConduitPuzzle,
  resetConduitPuzzle,
  solveConduitBFS,
  STAGE1_INITIAL_LIT,
  STAGE1_TOTEM_SPECS,
  toggleTotem,
  undoConduitMove,
} from '../src/rules/puzzle.ts';

test('Stage 1 Conduit Puzzle is guaranteed solvable in 3 optimal moves via BFS solver', () => {
  const solution = solveConduitBFS(STAGE1_INITIAL_LIT, STAGE1_TOTEM_SPECS);
  assert.ok(solution, 'Stage 1 conduit puzzle must have a valid solution');
  assert.equal(solution.length, 3, `expected 3-move optimal solution, got ${solution.length}`);

  const puzzle = createConduitPuzzle();
  for (const idx of solution) {
    toggleTotem(puzzle, idx);
  }
  assert.equal(puzzle.solved, true);
  assert.deepEqual(puzzle.lit, [true, true, true, true, true]);
});

test('Conduit Puzzle undo and reset restore exact board state and move counter', () => {
  const puzzle = createConduitPuzzle();
  const initialSnapshot = JSON.stringify({ lit: puzzle.lit, moves: puzzle.moves });

  toggleTotem(puzzle, 1);
  assert.equal(puzzle.moves, 1);
  assert.notEqual(JSON.stringify({ lit: puzzle.lit, moves: puzzle.moves }), initialSnapshot);

  assert.equal(undoConduitMove(puzzle), true);
  assert.equal(JSON.stringify({ lit: puzzle.lit, moves: puzzle.moves }), initialSnapshot);

  toggleTotem(puzzle, 0);
  toggleTotem(puzzle, 3);
  assert.equal(puzzle.moves, 2);
  resetConduitPuzzle(puzzle);
  assert.equal(JSON.stringify({ lit: puzzle.lit, moves: puzzle.moves }), initialSnapshot);
});
