import { Board, Difficulty, Selection, boardsEqual, cloneBoard } from './game/types';
import { generateWithFallback } from './game/generator';
import { drawBoard, setupCanvas, cellFromPoint, Geometry } from './ui/renderer';
import { play } from './audio/sfx';

interface AppState {
  puzzle: Board;
  solution: Board;
  board: Board;
  sel: Selection | null;
  geom: Geometry;
  difficulty: Difficulty;
}

function getDifficulty(): Difficulty {
  const select = document.getElementById('difficulty') as HTMLSelectElement | null;
  const v = (select?.value || 'easy') as Difficulty;
  return v;
}

function newGame(state: AppState, difficulty: Difficulty): void {
  const { puzzle, solution } = generateWithFallback(difficulty);
  state.puzzle = puzzle;
  state.solution = solution;
  state.board = cloneBoard(puzzle);
  state.sel = null;
  state.difficulty = difficulty;
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
}

function handleKey(state: AppState, e: KeyboardEvent): void {
  if (!state.sel) return;
  const { row, col } = state.sel;
  if (state.puzzle[row][col] !== 0) return; // clue, not editable

  if (e.key >= '1' && e.key <= '9') {
    const v = Number(e.key);
    state.board[row][col] = v;
    play('place');
  } else if (e.key === '0' || e.key === 'Delete' || e.key === 'Backspace') {
    state.board[row][col] = 0;
    play('toggle');
  } else {
    return;
  }
  e.preventDefault();
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
  if (boardsEqual(state.board, state.solution)) {
    play('win');
    // Optional: basic visual flash
    canvas.classList.add('win');
    setTimeout(() => canvas.classList.remove('win'), 400);
  }
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
const geom = setupCanvas(canvas);

const state: AppState = {
  puzzle: [], solution: [], board: [], sel: null, geom, difficulty: getDifficulty()
};

// First game
newGame(state, state.difficulty);

document.getElementById('new-game')?.addEventListener('click', () => {
  const diff = getDifficulty();
  newGame(state, diff);
});

window.addEventListener('resize', () => {
  state.geom = setupCanvas(canvas);
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
});

canvas.addEventListener('mousemove', (e) => {
  // hint user of cell under cursor by moving selection (no commit until click)
});

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const cell = cellFromPoint(state.geom, x, y);
  if (cell) {
    state.sel = { row: cell.row, col: cell.col };
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
  }
});

document.addEventListener('keydown', (e) => handleKey(state, e));
