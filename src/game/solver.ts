import { Board, N, BOX, boxIndex, cloneBoard } from './types';

export interface SolveResult {
  solved: boolean;
  board?: Board;
}

export interface UniqueSolveResult {
  solved: boolean; // true if at least one solution found
  solutionsFound: number; // 0, 1, 2 (capped at 2)
  solution?: Board; // first solution if found
}

/** Bit helpers for 1..9 digits */
function bit(d: number): number { return 1 << d; }

function computeMasks(board: Board) {
  const row: number[] = new Array(N).fill(0);
  const col: number[] = new Array(N).fill(0);
  const box: number[] = new Array(N).fill(0);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const v = board[r][c];
      if (v !== 0) {
        const m = bit(v);
        row[r] |= m; col[c] |= m; box[boxIndex(r,c)] |= m;
      }
    }
  }
  return { row, col, box };
}

function candidatesAt(r: number, c: number, masks: {row:number[];col:number[];box:number[]}): number {
  const used = masks.row[r] | masks.col[c] | masks.box[boxIndex(r,c)];
  // bits 1..9 represent used digits; invert and mask to 1..9 bits
  const ALL = 0b1111111110; // bits 1..9 set; bit0 unused
  return (~used) & ALL;
}

function countBits(x: number): number {
  // Brian Kernighan's algorithm
  let n = 0;
  while (x) { x &= x - 1; n++; }
  return n;
}

function pickNextCell(board: Board, masks: {row:number[];col:number[];box:number[]}): {r:number;c:number;bits:number} | null {
  let best: {r:number;c:number;bits:number} | null = null;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c] === 0) {
        const bits = candidatesAt(r, c, masks);
        const cb = countBits(bits);
        if (cb === 0) return { r, c, bits: 0 };
        if (!best || cb < countBits(best.bits)) best = { r, c, bits };
        if (cb === 1) return best; // MRV shortcut
      }
    }
  }
  return best; // null if full
}

export function solve(board: Board): SolveResult {
  const b = cloneBoard(board);
  const masks = computeMasks(b);

  function place(r: number, c: number, v: number) {
    b[r][c] = v; const m = bit(v);
    masks.row[r] |= m; masks.col[c] |= m; masks.box[boxIndex(r,c)] |= m;
  }
  function remove(r: number, c: number, v: number) {
    b[r][c] = 0; const m = bit(v);
    masks.row[r] &= ~m; masks.col[c] &= ~m; masks.box[boxIndex(r,c)] &= ~m;
  }

  function backtrack(): boolean {
    const pick = pickNextCell(b, masks);
    if (!pick) return true; // solved
    if (pick.bits === 0) return false;
    const { r, c, bits } = pick;
    for (let d = 1; d <= 9; d++) {
      const m = bit(d);
      if (bits & m) {
        place(r, c, d);
        if (backtrack()) return true;
        remove(r, c, d);
      }
    }
    return false;
  }

  const ok = backtrack();
  return ok ? { solved: true, board: b } : { solved: false };
}

export function solveUnique(board: Board): UniqueSolveResult {
  const b = cloneBoard(board);
  const masks = computeMasks(b);
  let found = 0;
  let firstSolution: Board | undefined;

  function place(r: number, c: number, v: number) {
    b[r][c] = v; const m = bit(v);
    masks.row[r] |= m; masks.col[c] |= m; masks.box[boxIndex(r,c)] |= m;
  }
  function remove(r: number, c: number, v: number) {
    b[r][c] = 0; const m = bit(v);
    masks.row[r] &= ~m; masks.col[c] &= ~m; masks.box[boxIndex(r,c)] &= ~m;
  }

  function backtrack(): void {
    if (found >= 2) return; // stop at 2
    const pick = pickNextCell(b, masks);
    if (!pick) {
      found++;
      if (!firstSolution) firstSolution = cloneBoard(b);
      return;
    }
    if (pick.bits === 0) return;
    const { r, c, bits } = pick;
    for (let d = 1; d <= 9; d++) {
      if (found >= 2) break;
      const m = bit(d);
      if (bits & m) {
        place(r, c, d);
        backtrack();
        remove(r, c, d);
      }
    }
  }

  backtrack();
  return { solved: found > 0, solutionsFound: Math.min(found, 2), solution: firstSolution };
}
