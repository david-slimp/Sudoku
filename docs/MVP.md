# Sudoku

**Project:** Sudoku — a modern, polished Sudoku for the web
**Stack:** HTML, CSS, TypeScript (Vite), Canvas 2D (rendering), Howler (SFX)
**Status:** First Draft v0.0.1  (Completed MVP will be v0.1.0)
**Owner:** rock808@David-Slimp.com

---

## 1) Vision

Deliver a delightful, performant Sudoku that works great on desktop and mobile: crisp Canvas grid, smooth keyboard/touch input, unique-solvable puzzles by difficulty, tasteful sound and dark-mode UI. The MVP focuses on core play with rock-solid generation/validation and clean code structure for fast iteration.

---

## 2) Goals (MVP)

* ✅ 9×9 Sudoku with 3×3 boxes (standard rules)
* ✅ Unique-solvable puzzle generation across difficulty tiers (Easy/Medium/Hard/Evil)
* ✅ Fast solver & uniqueness check (backtracking + bitmasks)
* ✅ Responsive Canvas renderer (hi‑DPI aware)
* ✅ Simple inputs: click to select; type 1–9 to place, 0/Del to clear
* ✅ New Game + Difficulty select
* ✅ Win detection (board equals solution)
* ✅ Graceful fallback to a known-correct solved grid if generation fails after 10 attempts
* ✅ SFX via Howler (non-blocking if assets missing)

**Nice-to-haves (Post‑MVP):** Pencil notes, hints, mistake highlighting/limit, timer, undo/redo, color themes, seed sharing, analytics.

---

## 3) Non‑Goals (MVP)

* Auto‑pencil, advanced solving assistants, daily challenge backend, accounts/social, cloud saves, ads or monetization.

---

## 4) Player Experience (UX)

* **Layout:** Centered square board, dark theme. Header with title + difficulty + New Game. Footer with brief tips.
* **Input:**

  * Mouse/touch select a cell.
  * Keyboard: digits **1–9** to set; **0**/**Delete** to clear.
  * Only empty (non‑clue) cells are editable.
* **Feedback:** Subtle cell highlight on select; optional SFX on place/error/win; toast-free MVP.
* **Win:** When the board matches the solution exactly.
* **Accessibility:** High contrast grid lines; keyboard play; ARIA labels on controls; no critical information conveyed by sound alone.

---

## 5) Game Rules (recap)

* Fill a 9×9 grid so that each **row**, **column**, and each **3×3 box** contains digits **1–9** exactly once.
* Starting clues are immutable; only blanks may change.

---

## 6) Architecture Overview

```
src/
  game/
    types.ts        # Board types & helpers
    solver.ts       # Backtracking solver + uniqueness count (cap at 2)
    generator.ts    # Full-grid gen + clue removal with uniqueness checks
  ui/
    renderer.ts     # Canvas drawing (grid, numbers, selection)
  audio/
    sfx.ts          # Howler wrapper (optional)
  styles/
    style.css       # Dark theme UI
  main.ts           # App glue: state, input, new game, win check
public/
  sfx/              # place.ogg, error.ogg, toggle.ogg, win.ogg (optional)
```

* **State:** `puzzle` (immutable clues), `solution` (final solved board), `board` (player edits), `sel` (selected cell).
* **Render loop:** Immediate mode; redraw on selection/placement/resize.
* **Determinism:** Generator uses PRNG; consider seeded RNG post‑MVP for shareable puzzles.

* **Terminology (Player-Centric):**
  * Puzzle — a solvable, not‑yet‑won Sudoku board presented to the player.
  * Solved — a puzzle the player has completed (the current board exactly matches the solution).

* **Persistence (Local Only):**
  * Purpose: stash a small set of puzzles for future play and mark which have been solved, without a backend.
  * Mechanism: `localStorage` with JSON payloads; no personal data; everything stays in the browser.
  * STORAGE_KEY: rock808_sudoku_v1
    * `sudoku.puzzles`: JSON array of `{ id, difficulty, puzzle, solution?, lastPlayedAt }`
    * `sudoku.solved`: JSON array (or set-like) of solved puzzle `id`s

---

## 7) Data Model (TypeScript)

```ts
export type Cell = number;        // 0 = empty, 1..9 = value
export type Board = Cell[][];     // 9x9
export const N = 9;               // grid size
export const BOX = 3;             // sub‑box size
```

---

## 8) Algorithms

### 8.1 Solver (backtracking + bitmasks)

* Keep three bitmasks per row/col/box to track used digits; **O(1)** candidate checks.
* Pre-collect empties, sorted by fewest candidates first (MRV heuristic) to reduce branching.
* **Uniqueness check:** run backtracking and **stop after 2 solutions** → yields 0/1/2+ quickly.

**Acceptance**: For any valid board, `solveUnique(board)` returns `{ solved: true, solutionsFound: 1 }` for unique puzzles.

### 8.2 Full Solution Grid Generation

* Start from an empty board.
* Randomize order of placements (e.g., random first row, then solve) to obtain a complete valid solution grid.

### 8.3 Puzzle Generation (clue removal with uniqueness)

* Start with a full solution grid.
* Remove symmetric pairs of clues to keep aesthetics.
* After each removal, call `solveUnique(puzzle)`. If not exactly one solution, **revert** the removal.
* Stop when reaching the target clue count for difficulty.

**Difficulty → target clues (MVP defaults):**

* Easy: 36–45
* Medium: 30–35
* Hard: 26–29
* Evil: 22–25

### 8.4 Fallback Logic (very important)

If generation cannot produce a unique puzzle within **10 attempts**, use a known-good solved board to derive a puzzle or to directly populate `solution` and backfill `puzzle` with a safe, playable configuration.

```ts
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

function generateWithFallback(diff: Difficulty) {
  for (let i = 0; i < 10; i++) {
    const res = generatePuzzle(diff);        // uniqueness-checked
    if (res) return res;                      // return puzzle+solution
  }
  // Fallback path:
  const solution = FALLBACK_SOLUTION.map(r => r.slice());
  // Derive an easy puzzle by clearing some symmetric cells but **not** breaking uniqueness.
  // (Safety: if in doubt, ship puzzle == solution for a no-op tutorial round.)
  return { puzzle: deriveEasyPuzzle(solution), solution };
}
```

> **Note:** `deriveEasyPuzzle()` may clear a small, curated set of symmetric cells and re-validate uniqueness; if uniqueness fails, reduce clearings.

---

## 9) UI Spec (MVP)

* **Board:**

  * Padding: 16px inside canvas; grid lines every cell with thicker lines every 3.
  * Numbers: center aligned, font size ≈ 55% of cell size.
  * Selection: translucent highlight rectangle.
* **Header:** Title ("Sudoku"), difficulty `<select>`, `New Game` button.
* **Footer:** Short usage hint.
* **Responsive:** Canvas scales to min(90vw, 90vh); device pixel ratio aware.

---

## 10) Controls & Shortcuts

* Mouse/touch: click/tap to select cell
* Keyboard: `1…9` place digit; `0`/`Del` to clear
* (Post‑MVP) Hold `Alt` to toggle pencil mode; `H` for hint; `U`/`R` undo/redo

---

## 11) Audio

* Use Howler for lightweight SFX hooks: `place`, `error`, `toggle`, `win`.
* If audio files missing, the wrapper **no‑ops** and logs a warning.
* File names: `public/sfx/{place,error,toggle,win}.ogg`.

---

## 12) Performance

* Avoid layout thrash: single canvas draw per action.
* Precompute cell geometry on resize.
* Solver/generator are synchronous; keep attempts capped (10) and MRV heuristic to remain snappy.

---

## 13) Error Handling & Logging

* Console warnings for non-fatal issues (missing SFX, failed generation attempt).
* On generator hard-fail, log a clear message: `Generator failed after 10 attempts; using fallback.`

---

## 14) Accessibility

* High contrast grid and text.
* Keyboard-only play supported.
* ARIA labels for controls; no time limits.

---

## 15) Build & Run

```bash
npm i
npm run dev     # Vite dev server
npm run build   # production build
npm run preview # preview production build
```

---

## 16) Definition of Done (MVP)

* New Game reliably produces a **unique** puzzle (or uses fallback after 10 tries).
* Player can finish a game with keyboard only.
* Win state triggers and is visually/audibly confirmed.
* Works on latest Chrome/Firefox/Edge/Safari desktop + mobile Safari/Chrome.
* No console errors in normal flow.

---

## 17) QA Checklist

**Functional**

* [ ] Clues are immutable
* [ ] Editable cells accept 1–9, reject others
* [ ] Delete/0 clears editable cells only
* [ ] New Game respects selected difficulty
* [ ] Win triggers only on exact match to solution

**Generation**

* [ ] `solutionsFound === 1` for produced puzzles
* [ ] Capped to ≤10 attempts per New Game
* [ ] Fallback engages when expected

**Visual**

* [ ] Grid lines align at all sizes, DPR > 1 ok
* [ ] Selection highlight matches clicked cell

**Performance**

* [ ] New Game under \~200ms on typical desktop
* [ ] Input latency negligible (<16ms frame)

**Accessibility**

* [ ] Playable with keyboard only
* [ ] Labels/readable contrast

---

## 18) Testing Strategy

* **Unit tests (post‑MVP optional):**

  * Solver: valid board solves; invalid board returns `solved:false`; uniqueness counter stops at 2.
  * Generator: puzzles validate to 1 solution across difficulty; symmetry holds when enabled.
  * Utils: box indexing, mask ops.
* **Manual:** Play through all difficulties; resize stress; mobile safari tap accuracy.

---

## 19) Coding Standards

* TypeScript strict mode; no `any` in core modules.
* Pure functions in `game/`; side-effects in `main.ts` only.
* Small modules, clear names; avoid magic numbers.

---

## 20) Future Enhancements (Backlog)

* Pencil notes
* Hint system (single-candidate fill)
* Mistake highlighting / limit
* Timer, pause, best times
* Seeded puzzles + share links
* Themes & color‑blind palette
* Undo/redo history
* Animations (placement pulse)

---

## 21) Appendix — Fallback Solved Grid

This grid is **correctly solved** and will be used as a last‑resort fallback after 10 failed generation attempts.

```
1 2 3 | 4 5 6 | 7 8 9
4 5 6 | 7 8 9 | 1 2 3
7 8 9 | 1 2 3 | 4 5 6
------+-------+------
2 1 4 | 3 6 5 | 8 9 7
3 6 5 | 8 9 7 | 2 1 4
8 9 7 | 2 1 4 | 3 6 5
------+-------+------
5 3 1 | 6 4 2 | 9 7 8
6 4 2 | 9 7 8 | 5 3 1
9 7 8 | 5 3 1 | 6 4 2
```

**TypeScript constant:**

```ts
export const FALLBACK_SOLUTION: number[][] = [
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
```

> **Implementation note:** Gate the generator attempts (e.g., `for (let i=0;i<10;i++)`) and fall back deterministically. Log a concise warning and continue—the player should never see an error.

