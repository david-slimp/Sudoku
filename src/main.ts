import { Board, Difficulty, Selection, cloneBoard, createEmptyBoard, stringToBoard } from './game/types';
import { drawBoard, setupCanvas, cellFromPoint, Geometry } from './ui/renderer';
import { play } from './audio/sfx';
import { gameService } from './game/gameService';

// DOM Elements
const notificationEl = document.getElementById('notification') as HTMLElement;
const notificationTitle = document.getElementById('notification-title') as HTMLElement;
const notificationMessage = document.getElementById('notification-message') as HTMLElement;
const closeNotificationBtn = document.getElementById('notification-close') as HTMLButtonElement;
const newGameNotificationBtn = document.getElementById('new-game-notification') as HTMLButtonElement;
const tipButton = document.getElementById('tip-button') as HTMLButtonElement | null;
const tipBubble = document.getElementById('tip-bubble') as HTMLElement | null;
const difficultySelect = document.getElementById('difficulty') as HTMLSelectElement | null;
const numberRail = document.querySelector('.number-rail');
const settingsButton = document.getElementById('settings-button') as HTMLButtonElement | null;
const settingsModal = document.getElementById('settings-modal') as HTMLElement | null;
const settingsClose = document.getElementById('settings-close') as HTMLButtonElement | null;
const settingsLoad = document.getElementById('settings-load') as HTMLButtonElement | null;
const settingsInput = document.getElementById('settings-game-id') as HTMLInputElement | null;
const settingsError = document.getElementById('settings-error') as HTMLElement | null;

const tips = [
  'Click a cell, then type 1–9 to place. 0/Delete clears.',
  'Middle-click an empty selected cell to auto-fill pencil marks.',
  'Clue numbers are locked; only blanks can be edited.',
  'Use notes to track candidates. Placing a digit clears that note in peers.',
  'Take your time—there is no penalty for using pencil marks liberally.',
];

interface AppState {
  puzzle: Board;
  solution: Board;
  board: Board;
  notes: number[][]; // bitmask per cell for notes 1..9
  sel: Selection | null;
  geom: Geometry;
  difficulty: Difficulty;
  currentGameId: string | null;
  isLoading: boolean;
}

function getDifficulty(): Difficulty {
  const select = document.getElementById('difficulty') as HTMLSelectElement | null;
  const v = (select?.value || 'easy') as Difficulty;
  return v;
}

function pickTip(): string {
  return tips[Math.floor(Math.random() * tips.length)];
}

function updateTip(text?: string): void {
  const message = text ?? pickTip();
  if (tipBubble) tipBubble.textContent = message;
  if (tipButton) tipButton.title = message;
}

function applyGameToState(state: AppState, game: { gid: string; difficulty: Difficulty; puzzle: string; solution: string }): void {
  state.puzzle = stringToBoard(game.puzzle);
  state.solution = stringToBoard(game.solution);
  state.board = cloneBoard(state.puzzle);
  state.notes = createEmptyBoard();
  state.sel = null;
  state.difficulty = game.difficulty;
  state.currentGameId = game.gid;
  if (difficultySelect) {
    difficultySelect.value = game.difficulty;
  }
  updateGameIdDisplay(game.gid);
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
  updateTip();
}

async function newGame(state: AppState, difficulty: Difficulty): Promise<void> {
  state.isLoading = true;
  try {
    console.log(`Starting new game with difficulty: ${difficulty}`);
    const game = await gameService.getRandomGame(difficulty);
    
    if (!game) {
      const errorMsg = `No games found for difficulty: ${difficulty}. Please try another difficulty.`;
      console.error(errorMsg);
      alert(errorMsg);
      return;
    }

    console.log('Game loaded successfully:', game.gid);
    
    applyGameToState(state, game);
  } catch (error) {
    const errorMsg = `Failed to load game: ${error instanceof Error ? error.message : 'Unknown error'}`;
    console.error('Error loading new game:', error);
    alert(errorMsg);
  } finally {
    state.isLoading = false;
  }
}

function updateGameIdDisplay(gid: string): void {
  const gameIdElement = document.getElementById('game-id');
  if (gameIdElement) {
    gameIdElement.textContent = `Game ID: ${gid}`;
  }
}

async function loadGameById(state: AppState, gid: string): Promise<void> {
  const trimmed = gid.trim();
  if (!trimmed) {
    if (settingsError) settingsError.textContent = 'Please enter a Game ID.';
    return;
  }
  state.isLoading = true;
  if (settingsError) settingsError.textContent = '';
  try {
    const game = await gameService.getGameByGid(trimmed);
    if (!game) {
      if (settingsError) settingsError.textContent = 'No game found with that ID.';
      return;
    }
    applyGameToState(state, game);
    closeSettingsModal();
  } catch (error) {
    if (settingsError) settingsError.textContent = 'Failed to load game. Please try again.';
    console.error('Error loading game by ID:', error);
  } finally {
    state.isLoading = false;
  }
}

function showNotification(title: string, message: string, isWin: boolean): void {
  notificationEl.classList.remove('win', 'lose');
  notificationEl.classList.add(isWin ? 'win' : 'lose');
  
  notificationTitle.textContent = title;
  notificationMessage.textContent = message;
  
  // Show the notification
  notificationEl.classList.remove('hidden');
  setTimeout(() => notificationEl.classList.add('visible'), 10);
}

function hideNotification(): void {
  notificationEl.classList.remove('visible');
  // Wait for the transition to complete before hiding
  setTimeout(() => {
    notificationEl.classList.add('hidden');
  }, 300);
}

function trackGameWin(gid: string, difficulty: Difficulty): void {
  try {
    const storageKey = 'sudoku.solved';
    const solvedGames = JSON.parse(localStorage.getItem(storageKey) || '[]');
    
    // Add this game if not already recorded
    if (!solvedGames.some((game: any) => game.id === gid)) {
      const winData = {
        id: gid,
        difficulty,
        status: 'WON',
        timestamp: new Date().toISOString()
      };
      
      solvedGames.push(winData);
      localStorage.setItem(storageKey, JSON.stringify(solvedGames));
      console.log('Game won:', winData);
      
      // Show win notification with Game ID
      showNotification(
        'Congratulations!',
        `You've solved the puzzle!\n\nGame ID:\n${gid}`,
        true
      );
    } else {
      // Game was already won, but we'll still show a notification
      showNotification(
        'Puzzle Complete',
        'You\'ve already solved this puzzle before!',
        true
      );
    }
  } catch (error) {
    console.error('Error tracking game win:', error);
    // Still show notification even if tracking fails
    showNotification(
      'Puzzle Complete!',
      'Great job solving the puzzle!',
      true
    );
  }
}

function checkWinCondition(state: AppState): void {
  let isCorrect = true;
  
  // For Level-1 puzzles, only check the cells that the user has filled in
  // (cells that were empty in the original puzzle)
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      // Skip cells that were part of the original puzzle
      if (state.puzzle[r][c] !== 0) continue;
      
      // Check if the user's entry matches the solution
      if (state.board[r][c] !== state.solution[r][c]) {
        isCorrect = false;
        console.log(`Incorrect value at [${r}][${c}]: Expected ${state.solution[r][c]}, got ${state.board[r][c]}`);
      }
    }
  }
  
  if (!isCorrect) {
    // Check if the board is completely filled but incorrect
    const isBoardFilled = state.board.every(row => 
      row.every(cell => cell !== 0)
    );
    
    if (isBoardFilled) {
      // Show incorrect solution notification with Game ID
      const gameId = state.currentGameId ? `\n\nGame ID: ${state.currentGameId}` : '';
      showNotification(
        'Not Quite Right',
        `The solution isn't correct. Keep trying!${gameId}`,
        false
      );
      play('error');
    }
    return;
  }
  
  // If we get here, the solution is correct
  play('win');
  canvas.classList.add('win');
  
  // Track the win if we have a game ID
  if (state.currentGameId) {
    trackGameWin(state.currentGameId, state.difficulty);
  } else {
    // Fallback notification if no game ID
    showNotification(
      'Puzzle Complete!',
      'Congratulations! You solved the puzzle!',
      true
    );
  }
  
  // Remove the win animation after a delay
  setTimeout(() => canvas.classList.remove('win'), 1000);
}

function handleKey(state: AppState, e: KeyboardEvent): void {
  if (!state.sel) return;
  const { row, col } = state.sel;
  if (state.puzzle[row][col] !== 0) return; // clue, not editable

  if (e.key >= '1' && e.key <= '9') {
    const v = Number(e.key);
    state.board[row][col] = v;
    state.notes[row][col] = 0; // clear notes when placing a value
    clearValueFromPeerNotes(state.notes, row, col, v);
    play('place');
  } else if (e.key === '0' || e.key === 'Delete' || e.key === 'Backspace') {
    state.board[row][col] = 0;
    state.notes[row][col] = 0; // clear notes when removing a value
    play('toggle');
  } else {
    return;
  }
  e.preventDefault();
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
  checkWinCondition(state);
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
const geom = setupCanvas(canvas);

const state: AppState = {
  puzzle: [], 
  solution: [], 
  board: [],
  notes: createEmptyBoard(),
  sel: null, 
  geom, 
  difficulty: getDifficulty(),
  currentGameId: null,
  isLoading: false
};

function openSettingsModal(): void {
  if (!settingsModal) return;
  settingsModal.classList.remove('hidden');
  if (settingsInput) {
    settingsInput.focus();
    settingsInput.select();
  }
  if (settingsError) settingsError.textContent = '';
}

function closeSettingsModal(): void {
  if (!settingsModal) return;
  settingsModal.classList.add('hidden');
}

// Initialize the game
async function init() {
  // Set up notification event listeners
  closeNotificationBtn.addEventListener('click', hideNotification);
  newGameNotificationBtn.addEventListener('click', () => {
    hideNotification();
    const diff = getDifficulty();
    newGame(state, diff);
  });
  
  // Close notification when clicking outside the content
  notificationEl.addEventListener('click', (e) => {
    if (e.target === notificationEl) {
      hideNotification();
    }
  });

  updateTip();
  
  // Start the first game
  await newGame(state, state.difficulty);
}

// Start the game
init();

document.getElementById('new-game')?.addEventListener('click', () => {
  const diff = getDifficulty();
  newGame(state, diff);
});

settingsButton?.addEventListener('click', () => {
  openSettingsModal();
});

settingsClose?.addEventListener('click', () => {
  closeSettingsModal();
});

settingsModal?.addEventListener('click', (e) => {
  if (e.target === settingsModal) {
    closeSettingsModal();
  }
});

settingsLoad?.addEventListener('click', () => {
  if (settingsInput) {
    loadGameById(state, settingsInput.value);
  }
});

settingsInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (settingsInput) {
      loadGameById(state, settingsInput.value);
    }
  } else if (e.key === 'Escape') {
    closeSettingsModal();
  }
});

difficultySelect?.addEventListener('change', () => {
  const diff = getDifficulty();
  if (state.isLoading) return;
  newGame(state, diff);
});

numberRail?.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  if (!target.classList.contains('rail-btn')) return;
  const value = target.getAttribute('data-value');
  const action = target.getAttribute('data-action');
  if (value) {
    placeValue(state, Number(value));
  } else if (action === 'clear') {
    placeValue(state, 0);
  } else if (action === 'notes') {
    autoNotes(state);
  } else if (action === 'all-notes') {
    fillAllNotes(state);
  }
});

window.addEventListener('resize', () => {
  state.geom = setupCanvas(canvas);
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
});

canvas.addEventListener('mousemove', (e) => {
  // hint user of cell under cursor by moving selection (no commit until click)
});

function pointToNoteHit(geom: Geometry, x: number, y: number): { row: number; col: number; digit: number } | null {
  const { padding, cell } = geom;
  const cx = x - padding;
  const cy = y - padding;
  if (cx < 0 || cy < 0) return null;
  const col = Math.floor(cx / cell);
  const row = Math.floor(cy / cell);
  if (row < 0 || col < 0 || row >= 9 || col >= 9) return null;

  const localX = cx - col * cell;
  const localY = cy - row * cell;
  const sub = cell / 3;
  const noteCol = Math.floor(localX / sub);
  const noteRow = Math.floor(localY / sub);
  if (noteRow < 0 || noteRow > 2 || noteCol < 0 || noteCol > 2) return null;
  const digit = noteRow * 3 + noteCol + 1; // 1..9
  return { row, col, digit };
}

function toggleNote(notes: number[][], row: number, col: number, digit: number): void {
  const bit = 1 << digit;
  const current = notes[row][col] ?? 0;
  notes[row][col] = current ^ bit;
}

const ALL_NOTES_MASK = 0b1111111110; // bits 1..9 set
const noteBit = (v: number): number => 1 << v;

function candidateNotes(board: Board, row: number, col: number): number {
  if (board[row][col] !== 0) return 0;
  let used = 0;
  for (let c = 0; c < 9; c++) {
    const v = board[row][c];
    if (v) used |= noteBit(v);
  }
  for (let r = 0; r < 9; r++) {
    const v = board[r][col];
    if (v) used |= noteBit(v);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      const v = board[rr][cc];
      if (v) used |= noteBit(v);
    }
  }
  return ALL_NOTES_MASK & ~used;
}

function clearValueFromPeerNotes(notes: number[][], row: number, col: number, value: number): void {
  const mask = ~noteBit(value);
  for (let c = 0; c < 9; c++) {
    if (c !== col) notes[row][c] = notes[row][c] & mask;
  }
  for (let r = 0; r < 9; r++) {
    if (r !== row) notes[r][col] = notes[r][col] & mask;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      if (rr === row && cc === col) continue;
      notes[rr][cc] = notes[rr][cc] & mask;
    }
  }
}

function placeValue(state: AppState, value: number): void {
  if (!state.sel) return;
  const { row, col } = state.sel;
  if (state.puzzle[row][col] !== 0) return;
  state.board[row][col] = value;
  state.notes[row][col] = 0;
  if (value !== 0) {
    clearValueFromPeerNotes(state.notes, row, col, value);
    play('place');
  } else {
    play('toggle');
  }
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
  checkWinCondition(state);
}

function autoNotes(state: AppState): void {
  if (!state.sel) return;
  const { row, col } = state.sel;
  if (state.puzzle[row][col] !== 0 || state.board[row][col] !== 0) {
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
    return;
  }
  state.notes[row][col] = candidateNotes(state.board, row, col);
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
}

function fillAllNotes(state: AppState): void {
  let touched = false;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (state.puzzle[r][c] !== 0) continue; // clue, skip
      if (state.board[r][c] !== 0) continue; // already filled
      const notesMask = candidateNotes(state.board, r, c);
      if (state.notes[r][c] !== notesMask) {
        state.notes[r][c] = notesMask;
        touched = true;
      }
    }
  }
  if (touched) {
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
  }
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const cell = cellFromPoint(state.geom, x, y);
  if (cell) {
    const sameCellSelected = state.sel && state.sel.row === cell.row && state.sel.col === cell.col;
    const noteHit = pointToNoteHit(state.geom, x, y);
    // Only allow notes on empty, non-clue cells when the cell is already selected
    if (
      sameCellSelected &&
      noteHit &&
      state.puzzle[cell.row][cell.col] === 0 &&
      state.board[cell.row][cell.col] === 0
    ) {
      toggleNote(state.notes, noteHit.row, noteHit.col, noteHit.digit);
    } else {
      state.sel = { row: cell.row, col: cell.col };
    }
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
  }
});

canvas.addEventListener('auxclick', (e) => {
  if (e.button !== 1) return; // only middle click
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const cell = cellFromPoint(state.geom, x, y);
  if (!cell) return;
  e.preventDefault();

  const { row, col } = cell;
  const wasSelected = state.sel && state.sel.row === row && state.sel.col === col;
  state.sel = { row, col };

  // Require the cell to already be selected to avoid accidental fills
  if (!wasSelected) {
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
    return;
  }

  // Only fill notes for empty, non-clue cells
  if (state.puzzle[row][col] !== 0 || state.board[row][col] !== 0) {
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
    return;
  }

  state.notes[row][col] = candidateNotes(state.board, row, col);
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.notes, state.sel);
});

document.addEventListener('keydown', (e) => handleKey(state, e));
