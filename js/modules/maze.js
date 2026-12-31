/**
 * Offline KidNet — Play Sub-module: Adventure Mazes.
 *
 * Pure deterministic/seedable spanning-tree maze generator (`generateMaze`),
 * strict wall-checked movement validator (`canMove`), BFS shortest-path solver
 * (`solveMazeBfs`), and friendly tablet-first UI supporting:
 * - 3 difficulty levels (Easy 5x5, Medium 7x7, Hard 9x9)
 * - 6 thematic Hero -> Goal pairs with custom transparent inline SVGs
 * - 3 simultaneous controls: finger/stylus path tracing (`PointerEvent`),
 *   tap adjacent cell / straight unobstructed corridor, and large on-screen
 *   arrow pad (`>= 68x68px`) + keyboard arrow keys
 * - Friendly lightbulb hint pulsing the next 2–3 BFS steps toward the goal
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playGentleError,
  playCelebrate,
  playMazeThemeSound,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { MAZE_THEME_SVGS } from '../data/svg_library.js';
import { awardActivityStar } from '../core/state.js';

export const MAZE_LEVELS = [
  { id: 'easy', rows: 5, cols: 5, stars: '⭐', labelKey: 'play.maze.levels.easy' },
  { id: 'medium', rows: 7, cols: 7, stars: '⭐', labelKey: 'play.maze.levels.medium' },
  { id: 'hard', rows: 9, cols: 9, stars: '⭐⭐', labelKey: 'play.maze.levels.hard' },
  { id: 'challenge', rows: 11, cols: 11, stars: '⭐⭐⭐', labelKey: 'play.maze.levels.challenge' },
  { id: 'master', rows: 13, cols: 13, stars: '⭐⭐⭐', labelKey: 'play.maze.levels.master' },
];

export const MAZE_THEMES = [
  { id: 'bunny', accent: '#EA580C', floor: '#FFF7ED', trail: '#FB923C' },
  { id: 'astronaut', accent: '#2563EB', floor: '#EFF6FF', trail: '#38BDF8' },
  { id: 'fire_truck', accent: '#DC2626', floor: '#FEF2F2', trail: '#F87171' },
  { id: 'kitten', accent: '#D97706', floor: '#FFFBEB', trail: '#FBBF24' },
  { id: 'dinosaur', accent: '#16A34A', floor: '#F0FDF4', trail: '#4ADE80' },
  { id: 'pirate_ship', accent: '#0284C7', floor: '#F0F9FF', trail: '#38BDF8' },
];

const DIRECTIONS = [
  { dr: -1, dc: 0, wall: 'top', opposite: 'bottom' },
  { dr: 0, dc: 1, wall: 'right', opposite: 'left' },
  { dr: 1, dc: 0, wall: 'bottom', opposite: 'top' },
  { dr: 0, dc: -1, wall: 'left', opposite: 'right' },
];

/**
 * Create a deterministic seeded pseudo-random generator in `[0, 1)`.
 * @param {number} seed
 * @returns {() => number}
 */
export function createSeededRng(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Normalize an optional RNG function or numeric seed into a `() => number` function. */
function normalizeRng(rng) {
  if (typeof rng === 'function') {
    return rng;
  }
  if (typeof rng === 'number' && Number.isFinite(rng)) {
    return createSeededRng(rng);
  }
  return Math.random;
}

/** Check whether a cell coordinate lies inside the maze bounds. */
function isInBounds(maze, cell) {
  if (!maze || !cell) return false;
  const r = cell.row;
  const c = cell.col;
  return (
    Number.isInteger(r) &&
    Number.isInteger(c) &&
    r >= 0 &&
    r < maze.rows &&
    c >= 0 &&
    c < maze.cols
  );
}

/**
 * Generate a 100% solvable spanning-tree maze via iterative randomized DFS
 * (recursive backtracker). Start is `(0, 0)` and goal is `(rows - 1, cols - 1)`.
 *
 * @param {number} rows
 * @param {number} cols
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   rows: number,
 *   cols: number,
 *   start: { row: number, col: number },
 *   goal: { row: number, col: number },
 *   grid: Array<Array<{ row: number, col: number, walls: { top: boolean, right: boolean, bottom: boolean, left: boolean } }>>
 * }}
 */
export function generateMaze(rows, cols, rng = Math.random) {
  const safeRows = Math.max(2, Math.floor(Number(rows) || 5));
  const safeCols = Math.max(2, Math.floor(Number(cols) || 5));
  const nextRand = normalizeRng(rng);

  const grid = [];
  const visited = [];
  for (let r = 0; r < safeRows; r += 1) {
    const rowCells = [];
    const rowVisited = [];
    for (let c = 0; c < safeCols; c += 1) {
      rowCells.push({
        row: r,
        col: c,
        walls: { top: true, right: true, bottom: true, left: true },
      });
      rowVisited.push(false);
    }
    grid.push(rowCells);
    visited.push(rowVisited);
  }

  const stack = [{ row: 0, col: 0 }];
  visited[0][0] = true;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const unvisitedNeighbors = [];

    for (const dir of DIRECTIONS) {
      const nr = current.row + dir.dr;
      const nc = current.col + dir.dc;
      if (nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && !visited[nr][nc]) {
        unvisitedNeighbors.push({ nr, nc, dir });
      }
    }

    if (unvisitedNeighbors.length === 0) {
      stack.pop();
      continue;
    }

    const pickIdx = Math.min(
      unvisitedNeighbors.length - 1,
      Math.floor(Math.max(0, nextRand()) * unvisitedNeighbors.length),
    );
    const chosen = unvisitedNeighbors[pickIdx];

    // Remove the shared wall symmetrically between current and chosen cells.
    grid[current.row][current.col].walls[chosen.dir.wall] = false;
    grid[chosen.nr][chosen.nc].walls[chosen.dir.opposite] = false;

    visited[chosen.nr][chosen.nc] = true;
    stack.push({ row: chosen.nr, col: chosen.nc });
  }

  return {
    rows: safeRows,
    cols: safeCols,
    start: { row: 0, col: 0 },
    goal: { row: safeRows - 1, col: safeCols - 1 },
    grid,
  };
}

/**
 * Strictly validate whether moving from `fromCell` to `toCell` is permitted:
 * both cells must be in bounds, orthogonally adjacent (Manhattan distance 1),
 * and the shared wall between them must be open on both sides.
 *
 * @param {{ rows: number, cols: number, grid: Array<Array<{ walls: object }>> }} maze
 * @param {{ row: number, col: number }} fromCell
 * @param {{ row: number, col: number }} toCell
 * @returns {boolean}
 */
export function canMove(maze, fromCell, toCell) {
  if (!maze || !Array.isArray(maze.grid) || !isInBounds(maze, fromCell) || !isInBounds(maze, toCell)) {
    return false;
  }
  const dr = toCell.row - fromCell.row;
  const dc = toCell.col - fromCell.col;
  if (Math.abs(dr) + Math.abs(dc) !== 1) {
    return false;
  }

  const fromWalls = maze.grid[fromCell.row][fromCell.col].walls;
  const toWalls = maze.grid[toCell.row][toCell.col].walls;

  if (dr === -1) return !fromWalls.top && !toWalls.bottom;
  if (dr === 1) return !fromWalls.bottom && !toWalls.top;
  if (dc === 1) return !fromWalls.right && !toWalls.left;
  if (dc === -1) return !fromWalls.left && !toWalls.right;
  return false;
}

/**
 * Compute the guaranteed shortest valid path between `start` and `goal` using BFS.
 * Returns an array of `{ row, col }` cells including `start` and `goal`,
 * or an empty array `[]` if unreachable or invalid.
 *
 * @param {object} maze
 * @param {{ row: number, col: number }} [start]
 * @param {{ row: number, col: number }} [goal]
 * @returns {Array<{ row: number, col: number }>}
 */
export function solveMazeBfs(maze, start = maze?.start, goal = maze?.goal) {
  if (!maze || !isInBounds(maze, start) || !isInBounds(maze, goal)) {
    return [];
  }
  if (start.row === goal.row && start.col === goal.col) {
    return [{ row: start.row, col: start.col }];
  }

  const keyOf = (r, c) => `${r},${c}`;
  const queue = [{ row: start.row, col: start.col }];
  const parentMap = new Map();
  parentMap.set(keyOf(start.row, start.col), null);

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head];
    head += 1;

    for (const dir of DIRECTIONS) {
      const next = { row: curr.row + dir.dr, col: curr.col + dir.dc };
      const nextKey = keyOf(next.row, next.col);
      if (parentMap.has(nextKey)) {
        continue;
      }
      if (!canMove(maze, curr, next)) {
        continue;
      }
      parentMap.set(nextKey, curr);
      if (next.row === goal.row && next.col === goal.col) {
        const path = [];
        let cursor = next;
        while (cursor) {
          path.push({ row: cursor.row, col: cursor.col });
          cursor = parentMap.get(keyOf(cursor.row, cursor.col)) || null;
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }

  return [];
}

/**
 * Return the next `1..maxSteps` valid cells along the shortest BFS path toward
 * `maze.goal` for the friendly lightbulb hint button.
 *
 * @param {object} maze
 * @param {{ row: number, col: number }} currentCell
 * @param {number} [maxSteps=3]
 * @returns {Array<{ row: number, col: number }>}
 */
export function getMazeHintSteps(maze, currentCell, maxSteps = 3) {
  const safeMax = Math.max(1, Math.min(6, Math.floor(Number(maxSteps) || 3)));
  const path = solveMazeBfs(maze, currentCell, maze?.goal);
  if (path.length <= 1) {
    return [];
  }
  return path.slice(1, 1 + safeMax);
}

/**
 * Return the ordered step cells along a straight unobstructed orthogonal
 * corridor between `fromCell` and `toCell`, or `[]` if blocked or diagonal.
 *
 * @param {object} maze
 * @param {{ row: number, col: number }} fromCell
 * @param {{ row: number, col: number }} toCell
 * @returns {Array<{ row: number, col: number }>}
 */
export function traceStraightCorridor(maze, fromCell, toCell) {
  if (!isInBounds(maze, fromCell) || !isInBounds(maze, toCell)) {
    return [];
  }
  const dr = toCell.row - fromCell.row;
  const dc = toCell.col - fromCell.col;
  if ((dr === 0 && dc === 0) || (dr !== 0 && dc !== 0)) {
    return [];
  }
  const stepR = Math.sign(dr);
  const stepC = Math.sign(dc);
  const steps = [];
  let curr = { row: fromCell.row, col: fromCell.col };
  while (curr.row !== toCell.row || curr.col !== toCell.col) {
    const next = { row: curr.row + stepR, col: curr.col + stepC };
    if (!canMove(maze, curr, next)) {
      return [];
    }
    steps.push(next);
    curr = next;
  }
  return steps;
}

/**
 * Count the number of dead-end cells (cells with 3 closed walls, excluding
 * start and goal) to verify branching complexity on larger challenge mazes.
 *
 * @param {object} maze
 * @returns {number}
 */
export function countMazeDeadEnds(maze) {
  if (!maze || !Array.isArray(maze.grid)) {
    return 0;
  }
  let deadEnds = 0;
  for (let r = 0; r < maze.rows; r += 1) {
    for (let c = 0; c < maze.cols; c += 1) {
      if (
        (r === maze.start.row && c === maze.start.col) ||
        (r === maze.goal.row && c === maze.goal.col)
      ) {
        continue;
      }
      const w = maze.grid[r][c].walls;
      const closed = (w.top ? 1 : 0) + (w.right ? 1 : 0) + (w.bottom ? 1 : 0) + (w.left ? 1 : 0);
      if (closed === 3) {
        deadEnds += 1;
      }
    }
  }
  return deadEnds;
}

/**
 * Find a short wall-free step sequence (<= `maxSteps`, default 3) between
 * `fromCell` and `toCell` so finger/stylus dragging smoothly rounds 90-degree
 * corners inside tighter 11×11 and 13×13 corridors without ever crossing walls.
 *
 * @param {object} maze
 * @param {{ row: number, col: number }} fromCell
 * @param {{ row: number, col: number }} toCell
 * @param {number} [maxSteps=3]
 * @returns {Array<{ row: number, col: number }>}
 */
export function findShortDragPath(maze, fromCell, toCell, maxSteps = 3) {
  if (!isInBounds(maze, fromCell) || !isInBounds(maze, toCell)) {
    return [];
  }
  if (fromCell.row === toCell.row && fromCell.col === toCell.col) {
    return [];
  }
  const limit = Math.max(1, Math.min(4, Math.floor(Number(maxSteps) || 3)));
  const manhattan = Math.abs(toCell.row - fromCell.row) + Math.abs(toCell.col - fromCell.col);
  if (manhattan > limit) {
    return [];
  }

  const keyOf = (r, c) => `${r},${c}`;
  const queue = [{ row: fromCell.row, col: fromCell.col, depth: 0 }];
  const parentMap = new Map();
  parentMap.set(keyOf(fromCell.row, fromCell.col), null);

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head];
    head += 1;
    if (curr.depth >= limit) {
      continue;
    }
    for (const dir of DIRECTIONS) {
      const next = { row: curr.row + dir.dr, col: curr.col + dir.dc };
      const nextKey = keyOf(next.row, next.col);
      if (parentMap.has(nextKey) || !canMove(maze, curr, next)) {
        continue;
      }
      parentMap.set(nextKey, curr);
      if (next.row === toCell.row && next.col === toCell.col) {
        const steps = [];
        let cursor = next;
        while (cursor && !(cursor.row === fromCell.row && cursor.col === fromCell.col)) {
          steps.push({ row: cursor.row, col: cursor.col });
          cursor = parentMap.get(keyOf(cursor.row, cursor.col)) || null;
        }
        steps.reverse();
        return steps;
      }
      queue.push({ row: next.row, col: next.col, depth: curr.depth + 1 });
    }
  }
  return [];
}

/** Render a filled golden star SVG for the victory banner. */
function renderVictoryStar() {
  return `<svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
      fill="#FACC15" stroke="#CA8A04" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

/** Extract inner markup of an `80x80` SVG so it can be embedded directly inside an SVG `<g>`. */
function extractSvgInner(svgMarkup) {
  return svgMarkup.replace(/^<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
}

/**
 * Mount the Adventure Mazes game into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountMaze(container) {
  let levelId = 'easy';
  let themeId = 'bunny';
  let seedCounter = (Date.now() & 0x7fffffff) || 17;
  let maze = null;
  let heroCell = { row: 0, col: 0 };
  let trail = [{ row: 0, col: 0 }];
  let hintCells = [];
  let stars = 0;
  let solved = false;
  let hintTimerId = null;
  let bumpTimerId = null;
  let lastStepSoundAt = 0;
  let activePointerId = null;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CELL_SIZE = 80;
  const PAD = 14;

  const getLevel = () => MAZE_LEVELS.find((lvl) => lvl.id === levelId) || MAZE_LEVELS[0];
  const getTheme = () => MAZE_THEMES.find((th) => th.id === themeId) || MAZE_THEMES[0];

  const clearTimers = () => {
    if (hintTimerId !== null) {
      clearTimeout(hintTimerId);
      hintTimerId = null;
    }
    if (bumpTimerId !== null) {
      clearTimeout(bumpTimerId);
      bumpTimerId = null;
    }
  };

  const buildNewMaze = () => {
    clearTimers();
    const lvl = getLevel();
    seedCounter = (seedCounter + 104729) >>> 0;
    maze = generateMaze(lvl.rows, lvl.cols, createSeededRng(seedCounter));
    heroCell = { row: maze.start.row, col: maze.start.col };
    trail = [{ row: heroCell.row, col: heroCell.col }];
    hintCells = [];
    solved = false;
    activePointerId = null;
  };

  const cellCenter = (cell) => ({
    x: PAD + cell.col * CELL_SIZE + CELL_SIZE / 2,
    y: PAD + cell.row * CELL_SIZE + CELL_SIZE / 2,
  });

  const buildTrailPoints = () =>
    trail
      .map((cell) => {
        const pt = cellCenter(cell);
        return `${pt.x},${pt.y}`;
      })
      .join(' ');

  /** Update hero position, glowing trail, and hint overlay in-place without rebuilding DOM. */
  const syncBoardDynamicSvg = () => {
    const heroGroup = container.querySelector('#maze-hero-group');
    const trailGlow = container.querySelector('#maze-trail-glow');
    const trailCore = container.querySelector('#maze-trail-core');
    const hintLayer = container.querySelector('#maze-hint-layer');

    if (heroGroup) {
      const heroX = PAD + heroCell.col * CELL_SIZE + 8;
      const heroY = PAD + heroCell.row * CELL_SIZE + 8;
      heroGroup.setAttribute('transform', `translate(${heroX}, ${heroY}) scale(0.8)`);
    }

    const pts = buildTrailPoints();
    if (trailGlow) trailGlow.setAttribute('points', pts);
    if (trailCore) trailCore.setAttribute('points', pts);

    if (hintLayer) {
      hintLayer.innerHTML = '';
      hintCells.forEach((cell, idx) => {
        const pt = cellCenter(cell);
        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', String(pt.x));
        circle.setAttribute('cy', String(pt.y));
        circle.setAttribute('r', '18');
        circle.setAttribute('class', 'maze-hint-dot');
        circle.style.animationDelay = `${idx * 120}ms`;
        hintLayer.appendChild(circle);
      });
    }
  };

  /** Trigger a gentle visual shake when a child taps against a wall. */
  const showGentleWallBump = () => {
    const stage = container.querySelector('#maze-board-wrap');
    if (stage) {
      stage.classList.remove('maze-bump');
      void stage.offsetWidth;
      stage.classList.add('maze-bump');
      if (bumpTimerId !== null) clearTimeout(bumpTimerId);
      bumpTimerId = window.setTimeout(() => {
        bumpTimerId = null;
        stage.classList.remove('maze-bump');
      }, 280);
    }
    playGentleError();
  };

  /** Push or backtrack a single validated adjacent cell step. */
  const applyValidatedStep = (nextCell, silent = false) => {
    if (solved) return false;
    if (!canMove(maze, heroCell, nextCell)) {
      return false;
    }

    const existingIdx = trail.findIndex((c) => c.row === nextCell.row && c.col === nextCell.col);
    if (existingIdx !== -1) {
      // Smoothly undo the trail when backtracking.
      trail = trail.slice(0, existingIdx + 1);
    } else {
      trail.push({ row: nextCell.row, col: nextCell.col });
    }

    heroCell = { row: nextCell.row, col: nextCell.col };
    if (hintCells.length > 0) {
      hintCells = hintCells.filter((c) => !(c.row === heroCell.row && c.col === heroCell.col));
    }

    const now = performance.now();
    if (!silent && now - lastStepSoundAt > 90) {
      playPop();
      lastStepSoundAt = now;
    }

    syncBoardDynamicSvg();

    if (heroCell.row === maze.goal.row && heroCell.col === maze.goal.col) {
      solved = true;
      stars += 1;
      hintCells = [];
      activePointerId = null;
      clearTimers();
      playCelebrate();
      playMazeThemeSound(themeId);
      awardActivityStar('maze', 1);
      render();
      void speakKey(`play.maze.wins.${themeId}`, t(`play.maze.wins.${themeId}`), getLang());
    }

    return true;
  };

  /** Move one cell in a cardinal direction (from arrow pad or keyboard). */
  const tryDirectionMove = (dr, dc) => {
    if (solved) return;
    const target = { row: heroCell.row + dr, col: heroCell.col + dc };
    if (!applyValidatedStep(target, false)) {
      showGentleWallBump();
    }
  };

  /** Convert a pointer client position into a `{ row, col }` cell inside the SVG maze. */
  const clientPointToCell = (svgEl, clientX, clientY) => {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const viewW = maze.cols * CELL_SIZE + PAD * 2;
    const viewH = maze.rows * CELL_SIZE + PAD * 2;
    const svgX = ((clientX - rect.left) / rect.width) * viewW;
    const svgY = ((clientY - rect.top) / rect.height) * viewH;
    const col = Math.floor((svgX - PAD) / CELL_SIZE);
    const row = Math.floor((svgY - PAD) / CELL_SIZE);
    if (row < 0 || row >= maze.rows || col < 0 || col >= maze.cols) {
      return null;
    }
    return { row, col };
  };

  /** Build the static + dynamic SVG markup for the current maze board. */
  const renderMazeSvg = () => {
    const theme = getTheme();
    const themeArt = MAZE_THEME_SVGS[theme.id] || MAZE_THEME_SVGS.bunny;
    const viewW = maze.cols * CELL_SIZE + PAD * 2;
    const viewH = maze.rows * CELL_SIZE + PAD * 2;
    const wallWidth =
      maze.cols >= 13 ? 5.5 : maze.cols >= 11 ? 6 : maze.cols >= 9 ? 6.5 : maze.cols >= 7 ? 7.5 : 8.5;
    const trailGlowWidth = maze.cols >= 11 ? 18 : 22;
    const trailCoreWidth = maze.cols >= 11 ? 8 : 9;

    // Subtle corridor center dots for pre-readers to spot cell centers easily
    const dotsParts = [];
    for (let r = 0; r < maze.rows; r += 1) {
      for (let c = 0; c < maze.cols; c += 1) {
        const pt = cellCenter({ row: r, col: c });
        dotsParts.push(`<circle cx="${pt.x}" cy="${pt.y}" r="3.5" fill="#CBD5E1" opacity="0.7"/>`);
      }
    }

    // Crisp wall lines (outer border + interior walls)
    const wallParts = [];
    for (let r = 0; r < maze.rows; r += 1) {
      for (let c = 0; c < maze.cols; c += 1) {
        const cell = maze.grid[r][c];
        const x0 = PAD + c * CELL_SIZE;
        const y0 = PAD + r * CELL_SIZE;
        const x1 = x0 + CELL_SIZE;
        const y1 = y0 + CELL_SIZE;

        if (r === 0 && cell.walls.top) {
          wallParts.push(`M${x0} ${y0}H${x1}`);
        }
        if (c === 0 && cell.walls.left) {
          wallParts.push(`M${x0} ${y0}V${y1}`);
        }
        if (cell.walls.right) {
          wallParts.push(`M${x1} ${y0}V${y1}`);
        }
        if (cell.walls.bottom) {
          wallParts.push(`M${x0} ${y1}H${x1}`);
        }
      }
    }

    const startCenter = cellCenter(maze.start);
    const goalX = PAD + maze.goal.col * CELL_SIZE + 8;
    const goalY = PAD + maze.goal.row * CELL_SIZE + 8;
    const heroX = PAD + heroCell.col * CELL_SIZE + 8;
    const heroY = PAD + heroCell.row * CELL_SIZE + 8;
    const trailPts = buildTrailPoints();

    const hintMarkup = hintCells
      .map((cell, idx) => {
        const pt = cellCenter(cell);
        return `<circle cx="${pt.x}" cy="${pt.y}" r="18" class="maze-hint-dot" style="animation-delay:${idx * 120}ms;"/>`;
      })
      .join('');

    return `
      <svg
        id="maze-board-svg"
        class="maze-svg"
        viewBox="0 0 ${viewW} ${viewH}"
        role="application"
        aria-label="${t('play.tabs.maze')}"
      >
        <rect x="4" y="4" width="${viewW - 8}" height="${viewH - 8}" rx="20" fill="${theme.floor}" stroke="#CBD5E1" stroke-width="3"/>
        <g aria-hidden="true">${dotsParts.join('')}</g>
        <circle cx="${startCenter.x}" cy="${startCenter.y}" r="24" fill="#DCFCE7" stroke="#22C55E" stroke-width="3" stroke-dasharray="6 5" opacity="0.9"/>
        <g id="maze-hint-layer">${hintMarkup}</g>
        <polyline
          id="maze-trail-glow"
          points="${trailPts}"
          fill="none"
          stroke="${theme.trail}"
          stroke-width="${trailGlowWidth}"
          stroke-linecap="round"
          stroke-linejoin="round"
          opacity="0.34"
        />
        <polyline
          id="maze-trail-core"
          points="${trailPts}"
          fill="none"
          stroke="${theme.accent}"
          stroke-width="${trailCoreWidth}"
          stroke-linecap="round"
          stroke-linejoin="round"
          opacity="0.85"
        />
        <path
          d="${wallParts.join(' ')}"
          fill="none"
          stroke="#334155"
          stroke-width="${wallWidth}"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <g class="maze-goal-group" transform="translate(${goalX}, ${goalY}) scale(0.8)">
          ${extractSvgInner(themeArt.goal)}
        </g>
        <g id="maze-hero-group" class="maze-hero-group" transform="translate(${heroX}, ${heroY}) scale(0.8)">
          ${extractSvgInner(themeArt.hero)}
        </g>
      </svg>
    `;
  };

  const render = () => {
    const levelBtnsHtml = MAZE_LEVELS.map(
      (lvl) => `
        <button
          type="button"
          class="tier-btn maze-tier-btn ${lvl.id === levelId ? 'active' : ''}"
          data-maze-level="${lvl.id}"
          aria-pressed="${lvl.id === levelId ? 'true' : 'false'}"
          aria-label="${t(lvl.labelKey)}"
        >
          <span class="tier-stars" aria-hidden="true">${lvl.stars}</span>
          <span class="tier-count" aria-hidden="true">${lvl.rows}×${lvl.cols}</span>
          <span class="tier-text-label">${t(lvl.labelKey)}</span>
        </button>`,
    ).join('');

    const themePillsHtml = MAZE_THEMES.map((th) => {
      const art = MAZE_THEME_SVGS[th.id];
      return `
        <button
          type="button"
          class="maze-theme-pill ${th.id === themeId ? 'active' : ''}"
          data-maze-theme="${th.id}"
          aria-label="${t(`play.maze.themes.${th.id}`)}"
        >
          <span class="maze-pill-icons">
            <span class="maze-mini-icon">${art.hero}</span>
            <span class="maze-pill-arrow" aria-hidden="true">→</span>
            <span class="maze-mini-icon">${art.goal}</span>
          </span>
          <span class="maze-pill-label">${t(`play.maze.themes.${th.id}`)}</span>
        </button>`;
    }).join('');

    const victoryHtml = solved
      ? `
        <div class="celebration-box maze-win-banner bounce-pop">
          <div class="stars-row" aria-hidden="true">
            ${renderVictoryStar()}${renderVictoryStar()}${renderVictoryStar()}
          </div>
          <h2 class="maze-win-title">${t(`play.maze.wins.${themeId}`)}</h2>
          <button type="button" id="btn-maze-new-win" class="pill-btn primary-btn">
            ${t('play.maze.newMaze')}
          </button>
        </div>`
      : '';

    container.innerHTML = `
      <div class="maze-panel">
        <div class="game-controls">
          <div class="tool-group maze-tier-group" role="group" aria-label="${t('play.maze.chooseDifficulty')}">
            ${levelBtnsHtml}
          </div>
          <span class="timer-chip">${t('play.maze.starsLabel', { count: stars })}</span>
          <button type="button" id="btn-maze-hint" class="pill-btn accent-btn maze-hint-btn" ${solved ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.2 2.2h4.8c.1-.8.5-1.6 1.2-2.2A6 6 0 0 0 12 3z"
                fill="#FEF08A" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>${t('play.maze.hintBtn')}</span>
          </button>
          <button type="button" id="btn-maze-new" class="pill-btn secondary-btn">
            ${t('play.maze.newMaze')}
          </button>
        </div>

        <div class="maze-themes-bar" role="group" aria-label="${t('play.maze.chooseTheme')}">
          ${themePillsHtml}
        </div>

        <p class="activity-hint" style="margin:0 0 12px;">${t('play.maze.controlsHint')}</p>

        <div class="maze-workspace">
          <div class="maze-board-wrap" id="maze-board-wrap">
            ${renderMazeSvg()}
          </div>

          <div class="maze-dpad-panel">
            <div class="maze-dpad" role="group" aria-label="${t('play.maze.controlsHint')}">
              <span class="dpad-spacer" aria-hidden="true"></span>
              <button type="button" class="maze-arrow-btn" data-maze-dir="up" aria-label="${t('play.maze.dirUp')}">↑</button>
              <span class="dpad-spacer" aria-hidden="true"></span>
              <button type="button" class="maze-arrow-btn" data-maze-dir="left" aria-label="${t('play.maze.dirLeft')}">←</button>
              <button type="button" class="maze-arrow-btn" data-maze-dir="down" aria-label="${t('play.maze.dirDown')}">↓</button>
              <button type="button" class="maze-arrow-btn" data-maze-dir="right" aria-label="${t('play.maze.dirRight')}">→</button>
            </div>
          </div>
        </div>

        ${victoryHtml}
      </div>
    `;

    // Wire difficulty level buttons
    container.querySelectorAll('[data-maze-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-maze-level');
        if (!nextLevel || nextLevel === levelId) return;
        playPop();
        levelId = nextLevel;
        buildNewMaze();
        render();
      });
    });

    // Wire theme selector pills (updates visuals immediately; keeps unsolved maze or refreshes solved)
    container.querySelectorAll('[data-maze-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-maze-theme');
        if (!nextTheme || nextTheme === themeId) return;
        playPop();
        themeId = nextTheme;
        if (solved) {
          buildNewMaze();
        }
        render();
      });
    });

    // Wire New Maze buttons
    const onNewMaze = () => {
      playPop();
      stopSpeech();
      buildNewMaze();
      render();
    };
    container.querySelector('#btn-maze-new')?.addEventListener('click', onNewMaze);
    container.querySelector('#btn-maze-new-win')?.addEventListener('click', onNewMaze);

    // Wire Friendly Hint button (Lightbulb)
    container.querySelector('#btn-maze-hint')?.addEventListener('click', () => {
      if (solved) return;
      playPop();
      hintCells = getMazeHintSteps(maze, heroCell, 3);
      syncBoardDynamicSvg();
      void speakKey('play.maze.hintSpoken', t('play.maze.hintSpoken'), getLang());
      if (hintTimerId !== null) clearTimeout(hintTimerId);
      hintTimerId = window.setTimeout(() => {
        hintTimerId = null;
        hintCells = [];
        syncBoardDynamicSvg();
      }, 4500);
    });

    // Wire Large On-Screen Arrow Pad
    container.querySelectorAll('.maze-arrow-btn[data-maze-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.getAttribute('data-maze-dir');
        if (dir === 'up') tryDirectionMove(-1, 0);
        else if (dir === 'down') tryDirectionMove(1, 0);
        else if (dir === 'left') tryDirectionMove(0, -1);
        else if (dir === 'right') tryDirectionMove(0, 1);
      });
    });

    // Wire Finger / Stylus Path Tracing & Tap Adjacent / Straight Corridor on the SVG board
    const svgEl = container.querySelector('#maze-board-svg');
    if (svgEl) {
      svgEl.addEventListener('pointerdown', (event) => {
        if (solved) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();

        const cell = clientPointToCell(svgEl, event.clientX, event.clientY);
        if (!cell) return;

        activePointerId = event.pointerId;
        try {
          svgEl.setPointerCapture(event.pointerId);
        } catch (error) {
          console.warn('[KidNet Maze] setPointerCapture skipped:', error);
        }

        // If tapping on hero's cell, simply begin path tracing
        if (cell.row === heroCell.row && cell.col === heroCell.col) {
          playPop();
          return;
        }

        // If tapping an orthogonally adjacent open cell or straight unobstructed corridor, move there
        const straightSteps = traceStraightCorridor(maze, heroCell, cell);
        if (straightSteps.length > 0) {
          for (const stepCell of straightSteps) {
            if (!applyValidatedStep(stepCell, false) || solved) {
              break;
            }
          }
          return;
        }

        // If tapping an adjacent walled cell, give gentle bump feedback
        const dist = Math.abs(cell.row - heroCell.row) + Math.abs(cell.col - heroCell.col);
        if (dist === 1) {
          showGentleWallBump();
        }
      });

      svgEl.addEventListener('pointermove', (event) => {
        if (solved || activePointerId !== event.pointerId) return;
        const cell = clientPointToCell(svgEl, event.clientX, event.clientY);
        if (!cell) return;
        if (cell.row === heroCell.row && cell.col === heroCell.col) return;

        // Strictly wall-blocked cell-by-cell, straight-corridor, or short 90-degree corner drag validation
        if (canMove(maze, heroCell, cell)) {
          applyValidatedStep(cell, false);
        } else {
          const straightSteps = traceStraightCorridor(maze, heroCell, cell);
          const dragSteps =
            straightSteps.length > 0 ? straightSteps : findShortDragPath(maze, heroCell, cell, 3);
          if (dragSteps.length > 0) {
            for (const stepCell of dragSteps) {
              if (!applyValidatedStep(stepCell, false) || solved) {
                break;
              }
            }
          }
        }
      });

      const releaseTrace = (event) => {
        if (activePointerId !== event.pointerId) return;
        activePointerId = null;
      };
      svgEl.addEventListener('pointerup', releaseTrace);
      svgEl.addEventListener('pointercancel', releaseTrace);
    }
  };

  // Desktop keyboard arrow keys for convenient testing and accessibility
  const onKeyDown = (event) => {
    if (document.body.classList.contains('modal-open')) return;
    const tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      tryDirectionMove(-1, 0);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      tryDirectionMove(1, 0);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      tryDirectionMove(0, -1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      tryDirectionMove(0, 1);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  buildNewMaze();
  render();
  void speakKey('play.maze.prompt', t('play.maze.prompt'), getLang());

  return () => {
    clearTimers();
    window.removeEventListener('keydown', onKeyDown);
    stopSpeech();
  };
}
