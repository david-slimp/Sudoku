# Sudoku

<div align="center">
  <img src="./sudoku-thumb-01.png" alt="Sudoku Thumbnail" width="50%">
</div>

Sudoku — a modern, player-first Sudoku for the web. Fast generation, smooth play on desktop and mobile, and a clean canvas UI.

## Terminology (Player-Centric)

- Puzzle: A solvable, not-yet-won Sudoku board presented to the player.
- Solved: A puzzle the player has completed (the current board exactly matches the solution).

## Play

- Choose a difficulty (Rank 1-9) and start a new puzzle.
- Click/tap a cell to select; press 1–9 to place a digit; 0/Delete clears.
- Win state triggers when the board matches the solution exactly.

### Difficulty Rank Levels
- **rank-1**: For beginners, can be solved using only basic techniques
- **rank-3**: A gentle introduction to Sudoku
- **rank-5**: Presents a moderate challenge
- **rank-7**: For experienced players
- **rank-9**: The ultimate challenge for Sudoku experts

## Progress & Storage (Local Only)

- The app may keep a small set of puzzles in memory during a session and optionally persist them to localStorage as JSON for future play.
- It can track which puzzles you have already solved by storing a list of puzzle IDs.
- Proposed localStorage keys (subject to change):
  - sudoku.puzzles: JSON array of { id, difficulty, puzzle, solution?, lastPlayedAt }
  - sudoku.solved: JSON array (or set-like) of solved puzzle IDs
- No personal data; everything stays in your browser.

## Development & Docs

- Tech stack: HTML, CSS, TypeScript (Vite), Canvas 2D, Howler (SFX)
- See [docs/MVP.md](./docs/MVP.md) for the detailed architecture, data model, algorithms, and backlog.
