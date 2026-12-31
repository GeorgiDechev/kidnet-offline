/**
 * Automated Node unit tests for PR 5 pure logic modules:
 * - Adventure Mazes: generateMaze, canMove, solveMazeBfs, getMazeHintSteps,
 *   traceStraightCorridor across 5x5, 7x7, 9x9 + 6 Hero->Goal SVG themes
 * - Number-to-Count Matching: createNumberMatchRound (1–5 & 1–10), bijection,
 *   distinctness, 5 visual themes, and isNumberMatchValid
 * - Size Ordering: >= 8 curated sets, createSizeOrderRound, SVG & BG/EN i18n
 *   completeness, and placement/solution validation
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';
import {
  MAZE_THEME_SVGS,
  NUMBER_MATCH_THEME_SVGS,
  SIZE_ORDER_SVGS,
} from '../js/data/svg_library.js';
import {
  MAZE_LEVELS,
  MAZE_THEMES,
  createSeededRng,
  generateMaze,
  canMove,
  solveMazeBfs,
  getMazeHintSteps,
  traceStraightCorridor,
} from '../js/modules/maze.js';
import {
  NUMBER_MATCH_LEVELS,
  NUMBER_MATCH_THEMES,
  createNumberMatchRound,
  isNumberMatchValid,
} from '../js/modules/number_match.js';
import {
  SIZE_ORDER_SETS,
  createSizeOrderRound,
  isSizePlacementCorrect,
  validateSizeOrderSolution,
} from '../js/modules/size_order.js';

/** Resolve a dot-delimited i18n key inside a dictionary object. */
function lookupKey(dict, dotKey) {
  return dotKey.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict);
}

test('Adventure Mazes: 5x5, 7x7, 9x9, 11x11, 13x13 mazes have symmetric walls, 100% BFS solvability, and strict wall blocking', () => {
  assert.deepEqual(
    MAZE_LEVELS.map((lvl) => [lvl.rows, lvl.cols]),
    [
      [5, 5],
      [7, 7],
      [9, 9],
      [11, 11],
      [13, 13],
    ],
  );

  for (const lvl of MAZE_LEVELS) {
    for (let seed = 1; seed <= 8; seed += 1) {
      const maze = generateMaze(lvl.rows, lvl.cols, createSeededRng(seed * 997 + lvl.rows));
      assert.equal(maze.rows, lvl.rows);
      assert.equal(maze.cols, lvl.cols);
      assert.equal(maze.grid.length, lvl.rows);
      assert.deepEqual(maze.start, { row: 0, col: 0 });
      assert.deepEqual(maze.goal, { row: lvl.rows - 1, col: lvl.cols - 1 });
      assert.notDeepEqual(maze.start, maze.goal);

      // Verify boundary walls and internal wall symmetry between every adjacent pair
      for (let r = 0; r < maze.rows; r += 1) {
        assert.equal(maze.grid[r].length, lvl.cols);
        for (let c = 0; c < maze.cols; c += 1) {
          const w = maze.grid[r][c].walls;
          if (r === 0) assert.equal(w.top, true);
          if (r === maze.rows - 1) assert.equal(w.bottom, true);
          if (c === 0) assert.equal(w.left, true);
          if (c === maze.cols - 1) assert.equal(w.right, true);

          if (c + 1 < maze.cols) {
            assert.equal(
              w.right,
              maze.grid[r][c + 1].walls.left,
              `Horizontal wall mismatch at (${r},${c}) <-> (${r},${c + 1})`,
            );
          }
          if (r + 1 < maze.rows) {
            assert.equal(
              w.bottom,
              maze.grid[r + 1][c].walls.top,
              `Vertical wall mismatch at (${r},${c}) <-> (${r + 1},${c})`,
            );
          }
        }
      }

      // BFS must prove 100% solvability from start to goal
      const path = solveMazeBfs(maze, maze.start, maze.goal);
      assert.ok(path.length >= lvl.rows + lvl.cols - 1, 'Shortest path must be at least Manhattan distance');
      assert.deepEqual(path[0], maze.start);
      assert.deepEqual(path[path.length - 1], maze.goal);

      // Every consecutive step along BFS path must satisfy canMove
      for (let i = 0; i < path.length - 1; i += 1) {
        assert.equal(canMove(maze, path[i], path[i + 1]), true);
      }

      // Hint helper must return the next 1..3 contiguous steps along the shortest path
      const hints = getMazeHintSteps(maze, maze.start, 3);
      assert.equal(hints.length, Math.min(3, path.length - 1));
      assert.deepEqual(hints, path.slice(1, 1 + hints.length));

      // Verify strict wall blocking and rejection of diagonals / jumps / out-of-bounds
      assert.equal(canMove(maze, { row: 0, col: 0 }, { row: 1, col: 1 }), false);
      assert.equal(canMove(maze, { row: 0, col: 0 }, { row: 0, col: 2 }), false);
      assert.equal(canMove(maze, { row: 0, col: 0 }, { row: -1, col: 0 }), false);
      assert.equal(canMove(maze, { row: 0, col: 0 }, { row: 0, col: 0 }), false);

      // Find at least one walled adjacent pair and confirm canMove returns false
      let checkedWalledPair = false;
      for (let r = 0; r < maze.rows && !checkedWalledPair; r += 1) {
        for (let c = 0; c < maze.cols && !checkedWalledPair; c += 1) {
          const cell = maze.grid[r][c];
          if (c + 1 < maze.cols && cell.walls.right) {
            assert.equal(canMove(maze, { row: r, col: c }, { row: r, col: c + 1 }), false);
            assert.deepEqual(traceStraightCorridor(maze, { row: r, col: c }, { row: r, col: c + 1 }), []);
            checkedWalledPair = true;
          } else if (r + 1 < maze.rows && cell.walls.bottom) {
            assert.equal(canMove(maze, { row: r, col: c }, { row: r + 1, col: c }), false);
            assert.deepEqual(traceStraightCorridor(maze, { row: r, col: c }, { row: r + 1, col: c }), []);
            checkedWalledPair = true;
          }
        }
      }
      assert.equal(checkedWalledPair, true);

      // First step on BFS path must succeed with traceStraightCorridor
      assert.deepEqual(traceStraightCorridor(maze, path[0], path[1]), [path[1]]);
      // Diagonal trace must always fail
      assert.deepEqual(traceStraightCorridor(maze, { row: 0, col: 0 }, { row: 1, col: 1 }), []);
    }
  }
});

test('Adventure Mazes: 6 Hero->Goal themes all have valid transparent SVGs and BG/EN translations', () => {
  assert.equal(MAZE_THEMES.length, 6);
  assert.equal(new Set(MAZE_THEMES.map((t) => t.id)).size, 6);

  for (const theme of MAZE_THEMES) {
    const art = MAZE_THEME_SVGS[theme.id];
    assert.ok(art, `Missing MAZE_THEME_SVGS entry for "${theme.id}"`);
    assert.ok(art.hero.includes('<svg') && art.hero.includes('</svg>'));
    assert.ok(art.goal.includes('<svg') && art.goal.includes('</svg>'));
    assert.ok(typeof lookupKey(bgDict, `play.maze.themes.${theme.id}`) === 'string');
    assert.ok(typeof lookupKey(enDict, `play.maze.themes.${theme.id}`) === 'string');
    assert.ok(typeof lookupKey(bgDict, `play.maze.wins.${theme.id}`) === 'string');
    assert.ok(typeof lookupKey(enDict, `play.maze.wins.${theme.id}`) === 'string');
  }
});

test('Number-to-Count Matching: 1–5 and 1–10 rounds form strict distinct 1-to-1 bijections across all 5 themes', () => {
  assert.deepEqual(NUMBER_MATCH_THEMES, ['stars', 'apples', 'rockets', 'dinosaurs', 'cars']);
  for (const theme of NUMBER_MATCH_THEMES) {
    const svg = NUMBER_MATCH_THEME_SVGS[theme];
    assert.ok(typeof svg === 'string' && svg.includes('<svg') && svg.includes('</svg>'));
  }

  for (const lvl of NUMBER_MATCH_LEVELS) {
    for (let seed = 1; seed <= 15; seed += 1) {
      const theme = NUMBER_MATCH_THEMES[seed % NUMBER_MATCH_THEMES.length];
      const round = createNumberMatchRound(lvl.id, theme, seed * 313);

      assert.equal(round.level, lvl.id);
      assert.equal(round.theme, theme);
      assert.equal(round.pairCount, lvl.pairs);
      assert.equal(round.numerals.length, lvl.pairs);
      assert.equal(round.quantities.length, lvl.pairs);

      const leftCounts = round.numerals.map((item) => item.count);
      const rightCounts = round.quantities.map((item) => item.count);

      // Distinct counts strictly within [min..max]
      assert.equal(new Set(leftCounts).size, lvl.pairs);
      assert.equal(new Set(rightCounts).size, lvl.pairs);
      for (const n of leftCounts) {
        assert.ok(Number.isInteger(n) && n >= lvl.min && n <= lvl.max);
      }

      // Exact 1-to-1 bijection between left numerals and right quantities
      assert.deepEqual(
        leftCounts.slice().sort((a, b) => a - b),
        rightCounts.slice().sort((a, b) => a - b),
      );

      // Columns must not be identically ordered row-for-row
      assert.equal(
        leftCounts.every((n, idx) => n === rightCounts[idx]),
        false,
        'Right column should be independently shuffled from left column',
      );
    }
  }

  // Match validation accuracy
  for (let n = 1; n <= 10; n += 1) {
    assert.equal(isNumberMatchValid(n, n), true);
    assert.equal(isNumberMatchValid(n, n === 10 ? 1 : n + 1), false);
  }
  assert.equal(isNumberMatchValid(3, '3'), false);
  assert.equal(isNumberMatchValid(NaN, NaN), false);
});

test('Size Ordering: >= 8 curated sets with strictly 3 ordered SVG items, BG/EN keys, and accurate grading', () => {
  assert.ok(SIZE_ORDER_SETS.length >= 8, `Expected at least 8 sets, got ${SIZE_ORDER_SETS.length}`);
  assert.equal(new Set(SIZE_ORDER_SETS.map((s) => s.id)).size, SIZE_ORDER_SETS.length);

  for (let idx = 0; idx < SIZE_ORDER_SETS.length; idx += 1) {
    const round = createSizeOrderRound(idx, idx * 421 + 7);
    assert.equal(round.orderedItems.length, 3);
    assert.equal(round.choices.length, 3);

    const [small, medium, large] = round.orderedItems;
    assert.deepEqual(
      round.orderedItems.map((it) => it.sizeKey),
      ['small', 'medium', 'large'],
    );
    assert.deepEqual(
      round.orderedItems.map((it) => it.sizeRank),
      [0, 1, 2],
    );
    assert.ok(small.visualScale < medium.visualScale && medium.visualScale < large.visualScale);

    // Every item must have unique ID, non-empty SVG, and BG + EN labels
    assert.equal(new Set(round.orderedItems.map((it) => it.id)).size, 3);
    for (const item of round.orderedItems) {
      assert.ok(
        typeof SIZE_ORDER_SVGS[item.id] === 'string' && SIZE_ORDER_SVGS[item.id].includes('<svg'),
        `Missing SIZE_ORDER_SVGS for "${item.id}"`,
      );
      assert.ok(item.svg.includes('<svg') && item.svg.includes('</svg>'));
      assert.ok(
        typeof lookupKey(bgDict, item.labelKey) === 'string',
        `Missing BG label for "${item.labelKey}"`,
      );
      assert.ok(
        typeof lookupKey(enDict, item.labelKey) === 'string',
        `Missing EN label for "${item.labelKey}"`,
      );
    }

    // Choices must contain all 3 items and never start pre-sorted [0, 1, 2]
    assert.deepEqual(
      round.choices.map((it) => it.id).sort(),
      round.orderedItems.map((it) => it.id).sort(),
    );
    assert.equal(
      round.choices.every((it, i) => it.sizeRank === i),
      false,
      'Choices should not start already ordered [small, medium, large]',
    );

    // Placement & full-solution grading
    assert.equal(isSizePlacementCorrect(round, 0, small.id), true);
    assert.equal(isSizePlacementCorrect(round, 1, medium.id), true);
    assert.equal(isSizePlacementCorrect(round, 2, large.id), true);
    assert.equal(isSizePlacementCorrect(round, 0, large.id), false);
    assert.equal(isSizePlacementCorrect(round, 2, small.id), false);
    assert.equal(isSizePlacementCorrect(round, 3, large.id), false);

    assert.equal(validateSizeOrderSolution(round, [small.id, medium.id, large.id]), true);
    assert.equal(validateSizeOrderSolution(round, [large.id, medium.id, small.id]), false);
    assert.equal(validateSizeOrderSolution(round, [small.id, large.id, medium.id]), false);
    assert.equal(validateSizeOrderSolution(round, [small.id, medium.id]), false);
  }
});
