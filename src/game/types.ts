/**
 * Types and utilities for Sudoku.
 * Strict TypeScript, no any.
 */

export type Cell = number; // 0 = empty, 1..9 = value
export type Board = Cell[][]; // 9x9

export const N = 9 as const;
export const BOX = 3 as const;

export type Difficulty = 'easy' | 'medium' | 'hard' | 'evil';

export interface Selection { row: number; col: number }

export interface PuzzlePair { puzzle: Board; solution: Board }

export function createEmptyBoard(): Board {
  const b: Board = [];
  for (let r = 0; r < N; r++) {
    const row: Cell[] = new Array(N).fill(0);
    b.push(row);
  }
  return b;
}

export function cloneBoard(src: Board): Board {
  return src.map((r) => r.slice());
}

export function boardsEqual(a: Board, b: Board): boolean {
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

export function boxIndex(row: number, col: number): number {
  return Math.floor(row / BOX) * BOX + Math.floor(col / BOX);
}

export function countClues(board: Board): number {
  let n = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) if (board[r][c] !== 0) n++;
  }
  return n;
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < N && col >= 0 && col < N;
}
