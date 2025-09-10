import { Board, Difficulty, Selection, boardsEqual, cloneBoard, stringToBoard } from './game/types';
import { drawBoard, setupCanvas, cellFromPoint, Geometry } from './ui/renderer';
import { play } from './audio/sfx';
import { gameService } from './game/gameService';

// DOM Elements
const notificationEl = document.getElementById('notification') as HTMLElement;
const notificationTitle = document.getElementById('notification-title') as HTMLElement;
const notificationMessage = document.getElementById('notification-message') as HTMLElement;
const closeNotificationBtn = document.getElementById('notification-close') as HTMLButtonElement;
const newGameNotificationBtn = document.getElementById('new-game-notification') as HTMLButtonElement;

interface AppState {
  puzzle: Board;
  solution: Board;
  board: Board;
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
    
    state.puzzle = stringToBoard(game.puzzle);
    state.solution = stringToBoard(game.solution);
    state.board = cloneBoard(state.puzzle);
    state.sel = null;
    state.difficulty = difficulty;
    state.currentGameId = game.gid;
    
    // Update game ID display
    updateGameIdDisplay(game.gid);
    drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
    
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
    play('place');
  } else if (e.key === '0' || e.key === 'Delete' || e.key === 'Backspace') {
    state.board[row][col] = 0;
    play('toggle');
  } else {
    return;
  }
  e.preventDefault();
  drawBoard(canvas, state.geom, state.board, state.puzzle, state.sel);
  checkWinCondition(state);
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
const geom = setupCanvas(canvas);

const state: AppState = {
  puzzle: [], 
  solution: [], 
  board: [], 
  sel: null, 
  geom, 
  difficulty: getDifficulty(),
  currentGameId: null,
  isLoading: false
};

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
  
  // Start the first game
  await newGame(state, state.difficulty);
}

// Start the game
init();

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
