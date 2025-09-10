import { Board, Difficulty, N, cloneBoard, createEmptyBoard, countClues } from './types';
import { solve, solveUnique } from './solver';

const FALLBACK_SOLUTION: number[][] = [
  [1,2,3,4,5,6,7,8,9],
  [4,5,6,7,8,9,1,2,3],
  [7,8,9,1,2,3,4,5,6],
  [2,1,4,3,6,5,8,9,7],
  [3,6,5,8,9,7,2,1,4],
  [8,9,7,2,1,4,3,6,5],
  [5,3,1,6,4,2,9,7,8],
  [6,4,2,9,7,8,5,3,1],
  [9,7,8,5,3,1,6,4,2],
];

function randInt(max: number): number { return Math.floor(Math.random() * max); }
function shuffle<T>(arr: T[]): T[] { for (let i = arr.length - 1; i > 0; i--) { const j = randInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

function generateSolution(): Board {
  const board = createEmptyBoard();

  // Cells listed in random order helps randomness
  const cells = shuffle(Array.from({ length: N * N }, (_, i) => ({ r: Math.floor(i / N), c: i % N })));

  // For each cell, try digits in random order
  const digits = [1,2,3,4,5,6,7,8,9];

  function isValid(r: number, c: number, v: number): boolean {
    for (let i = 0; i < N; i++) if (board[r][i] === v || board[i][c] === v) return false;
    const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
    for (let rr = 0; rr < 3; rr++) for (let cc = 0; cc < 3; cc++) if (board[br + rr][bc + cc] === v) return false;
    return true;
  }

  function backtrack(idx: number): boolean {
    if (idx === cells.length) return true;
    const { r, c } = cells[idx];
    const order = shuffle(digits.slice());
    for (const v of order) {
      if (isValid(r, c, v)) {
        board[r][c] = v;
        if (backtrack(idx + 1)) return true;
        board[r][c] = 0;
      }
    }
    return false;
  }

  // backtracking should always succeed from empty
  backtrack(0);
  return board;
}

function targetCluesFor(diff: Difficulty): { min: number; max: number } {
  switch (diff) {
    case 'easy': return { min: 36, max: 45 };
    case 'medium': return { min: 30, max: 35 };
    case 'hard': return { min: 26, max: 29 };
    case 'evil': return { min: 22, max: 25 };
  }
}

function deriveEasyPuzzle(solution: Board): Board {
  const puzzle = cloneBoard(solution);
  // remove a small fixed set (symmetric pairs) while keeping uniqueness
  // Try up to some attempts to preserve uniqueness
  const pairs = [
    [0,0],[0,8], [1,3],[1,5], [2,2],[2,6], [3,1],[3,7], [4,4], [5,1],[5,7], [6,2],[6,6], [7,3],[7,5], [8,0],[8,8]
  ];
  for (const [r,c] of pairs) {
    const r2 = N - 1 - r, c2 = N - 1 - c;
    const old1 = puzzle[r][c]; const old2 = puzzle[r2][c2];
    puzzle[r][c] = 0; puzzle[r2][c2] = 0;
    const u = solveUnique(puzzle);
    if (u.solutionsFound !== 1) { puzzle[r][c] = old1; puzzle[r2][c2] = old2; }
  }
  return puzzle;
}

export function generatePuzzleOnce(diff: Difficulty): { puzzle: Board; solution: Board } | null {
  const solution = generateSolution();
  const puzzle = cloneBoard(solution);

  // create list of cell pairs (symmetric across center)
  const pairs: [number, number][][] = [];
  const coords: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) coords.push([r,c]);
  shuffle(coords);

  const target = targetCluesFor(diff);
  const targetCount = target.min + randInt(target.max - target.min + 1);

  // remove pairs while maintaining uniqueness
  let attempts = 0;
  while (countClues(puzzle) > targetCount && attempts < 5000) {
    attempts++;
    const [r,c] = coords[randInt(coords.length)];
    const r2 = N - 1 - r, c2 = N - 1 - c;
    if (puzzle[r][c] === 0 && puzzle[r2][c2] === 0) continue;
    const old1 = puzzle[r][c]; const old2 = puzzle[r2][c2];
    puzzle[r][c] = 0; puzzle[r2][c2] = 0;
    const u = solveUnique(puzzle);
    if (u.solutionsFound !== 1) { puzzle[r][c] = old1; puzzle[r2][c2] = old2; }
  }

  const uniq = solveUnique(puzzle);
  if (uniq.solutionsFound === 1 && uniq.solution) {
    return { puzzle, solution };
  }
  return null;
}

export function generateWithFallback(diff: Difficulty): { puzzle: Board; solution: Board } {
  for (let i = 0; i < 10; i++) {
    const res = generatePuzzleOnce(diff);
    if (res) return res;
    // eslint-disable-next-line no-console
    console.warn(`Generation attempt ${i+1} failed; retrying...`);
  }
  // fallback
  // eslint-disable-next-line no-console
  console.warn('Generator failed after 10 attempts; using fallback.');
  const solution = FALLBACK_SOLUTION.map((r) => r.slice());
  const puzzle = deriveEasyPuzzle(solution);
  const uniq = solveUnique(puzzle);
  if (uniq.solutionsFound !== 1) {
    // safety: ship puzzle == solution as tutorial round
    return { puzzle: cloneBoard(solution), solution };
  }
  return { puzzle, solution };
}
