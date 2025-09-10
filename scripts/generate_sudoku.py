#!/usr/bin/env python3
"""
Sudoku Puzzle Generator — fast, efficient, offline batch mode

Changes in this version
- Output file now "valid_games.db" (in CWD)
- Content‑based de‑duplication using BASE62 GameID (GID)
- File format: id,difficulty,solved-string,puzzle-string
- On start: load all existing IDs from valid_games.db (and synthesize IDs for any legacy 3‑field lines) to avoid duplicates during this run

Design goals
- High throughput per core (bitmasks + MRV + early‑exit uniqueness)
- Predictable CPU usage (optional sleep + niceness)
- No fallbacks, no time caps; run indefinitely and append results
"""
from __future__ import annotations
import argparse
import base64
import hashlib
import os
import random
import time
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple, Dict, Set

# --------------------------- Config (defaults) ---------------------------
DEFAULT_OUTPUT = Path('valid_games.db')  # Creates/uses file in current working directory
N = 9
BOX = 3
ALL = (1 << N) - 1  # 0b1_111111111

# Target givens per difficulty (bands). Final givens may fall slightly outside.
DIFFICULTY_GIVENS = {
    'Level-1': (60, 65),  # Naked Singles only, high number of givens
    'easy':    (40, 46),
    'medium':  (32, 36),
    'hard':    (26, 30),
    'rank-8':  (22, 25),
}

RNG = random.Random()
RNG.seed()

# --------------------------- Bitmask state ---------------------------

def box_index(r: int, c: int) -> int:
    return (r // BOX) * BOX + (c // BOX)

@dataclass
class State:
    board: List[List[int]]
    rowMask: List[int]
    colMask: List[int]
    boxMask: List[int]

    @staticmethod
    def from_board(b: List[List[int]]) -> 'State':
        st = State(board=[row[:] for row in b], rowMask=[0]*N, colMask=[0]*N, boxMask=[0]*N)
        for r in range(N):
            for c in range(N):
                d = st.board[r][c]
                if d:
                    st.place(r, c, d)
        return st

    @staticmethod
    def empty() -> 'State':
        return State(board=[[0]*N for _ in range(N)], rowMask=[0]*N, colMask=[0]*N, boxMask=[0]*N)

    def can_place(self, r: int, c: int, d: int) -> bool:
        bit = 1 << (d - 1)
        b = box_index(r, c)
        return not (self.rowMask[r] & bit or self.colMask[c] & bit or self.boxMask[b] & bit)

    def place(self, r: int, c: int, d: int) -> None:
        bit = 1 << (d - 1)
        b = box_index(r, c)
        self.board[r][c] = d
        self.rowMask[r] |= bit
        self.colMask[c] |= bit
        self.boxMask[b] |= bit

    def unplace(self, r: int, c: int, d: int) -> None:
        bit = 1 << (d - 1)
        b = box_index(r, c)
        self.board[r][c] = 0
        self.rowMask[r] &= ~bit
        self.colMask[c] &= ~bit
        self.boxMask[b] &= ~bit

    def candidates_mask(self, r: int, c: int) -> int:
        return ALL & ~(self.rowMask[r] | self.colMask[c] | self.boxMask[box_index(r, c)])

    def clone(self) -> 'State':
        return State(board=[row[:] for row in self.board], rowMask=self.rowMask[:], colMask=self.colMask[:], boxMask=self.boxMask[:])

# --------------------------- Solving primitives ---------------------------

def _find_mrv(st: State) -> Optional[Tuple[int, int, List[int]]]:
    """Return (r,c,candidates[]) for the empty cell with fewest candidates; None if solved; [] if dead end."""
    best = None
    best_cnt = 10
    for r in range(N):
        row = st.board[r]
        for c in range(N):
            if row[c] != 0:
                continue
            mask = st.candidates_mask(r, c)
            if mask == 0:
                return (r, c, [])
            # Unroll mask to small list without allocation storm
            cand = []
            m = mask
            i = 1
            while m:
                if m & 1:
                    cand.append(i)
                m >>= 1
                i += 1
            if len(cand) < best_cnt:
                best = (r, c, cand)
                best_cnt = len(cand)
                if best_cnt == 1:
                    return best
    return best


def _dfs_fill_random(st: State) -> bool:
    nxt = _find_mrv(st)
    if nxt is None:
        return True
    r, c, cand = nxt
    RNG.shuffle(cand)
    for d in cand:
        st.place(r, c, d)
        if _dfs_fill_random(st):
            return True
        st.unplace(r, c, d)
    return False


def random_solution_grid() -> List[List[int]]:
    st = State.empty()
    # Randomize first row to diversify solutions (cheap entropy)
    digits = list(range(1, 10))
    RNG.shuffle(digits)
    for c, d in enumerate(digits):
        st.place(0, c, d)
    if not _dfs_fill_random(st):
        # Extremely rare with MRV + seeded row; just restart
        return random_solution_grid()
    return [row[:] for row in st.board]


def count_solutions(st: State, limit: int = 2) -> int:
    count = 0
    def dfs() -> bool:
        nonlocal count
        if count >= limit:
            return True
        nxt = _find_mrv(st)
        if nxt is None:
            count += 1
            return count >= limit
        r, c, cand = nxt
        for d in cand:
            st.place(r, c, d)
            if dfs():
                st.unplace(r, c, d)
                return True
            st.unplace(r, c, d)
        return False
    dfs()
    return count

# --------------------------- Puzzle generation ---------------------------

def filled_count(board: List[List[int]]) -> int:
    return sum(1 for r in range(N) for c in range(N) if board[r][c] != 0)


def is_naked_singles_only(puzzle: List[List[int]], solution: List[List[int]]) -> bool:
    """Check if the puzzle can be solved using only Naked Singles strategy."""
    st = State.from_board(puzzle)
    
    while True:
        progress = False
        # Look for cells with exactly one candidate (Naked Single)
        for r in range(N):
            for c in range(N):
                if st.board[r][c] != 0:
                    continue
                mask = st.candidates_mask(r, c)
                if bin(mask).count('1') == 1:  # Exactly one candidate
                    d = (mask & -mask).bit_length()
                    st.place(r, c, d)
                    progress = True
                    break
            if progress:
                break
        
        # If no progress was made, check if the puzzle is solved
        if not progress:
            break
    
    # Check if the puzzle is fully solved
    return all(st.board[r][c] == solution[r][c] for r in range(N) for c in range(N))

def generate_unique_puzzle(difficulty: str, minimal: bool = False) -> Tuple[List[List[int]], List[List[int]]]:
    target_lo, _target_hi = DIFFICULTY_GIVENS.get(difficulty, DIFFICULTY_GIVENS['medium'])
    
    # For Level-1, we need to ensure the puzzle can be solved with Naked Singles only
    is_level1 = difficulty == 'Level-1'
    
    while True:  # Keep trying until we get a valid puzzle
        solution = random_solution_grid()
        st = State.from_board(solution)  # start full, then remove clues

        coords = [(r, c) for r in range(N) for c in range(N)]
        RNG.shuffle(coords)

        # For Level-1, we'll use a simpler removal strategy to ensure Naked Singles work
        if is_level1:
            # Remove cells randomly but ensure we maintain solvability with Naked Singles
            removed = set()
            for r, c in coords:
                if len(removed) >= (N*N - target_lo):
                    break
                if (r, c) in removed:
                    continue
                    
                d = st.board[r][c]
                st.unplace(r, c, d)
                
                # Check if the puzzle is still solvable with Naked Singles
                if is_naked_singles_only([row[:] for row in st.board], solution):
                    removed.add((r, c))
                else:
                    st.place(r, c, d)  # Put it back if it breaks the Naked Singles property
            
            # If we didn't remove enough cells, try again
            if len(removed) < (N*N - target_lo):
                continue
                
            break  # We have a valid Level-1 puzzle
            
        else:  # Original logic for other difficulty levels
            # Symmetric removal (about center) for aesthetics; cache-friendly
            for r, c in coords:
                if st.board[r][c] == 0:
                    continue
                mr, mc = N - 1 - r, N - 1 - c
                if st.board[mr][mc] == 0:
                    continue
                d1 = st.board[r][c]
                st.unplace(r, c, d1)
                if (r, c) != (mr, mc):
                    d2 = st.board[mr][mc]
                    st.unplace(mr, mc, d2)
                # Check uniqueness quickly
                if count_solutions(st, limit=2) != 1:
                    st.place(r, c, d1)
                    if (r, c) != (mr, mc):
                        st.place(mr, mc, d2)
                # Early stop if we reached lower bound of band
                if filled_count(st.board) <= target_lo:
                    break

            if minimal:
                # Try to remove any further removable single clues while keeping uniqueness
                changed = True
                while changed and filled_count(st.board) > target_lo:
                    changed = False
                    order = [(r, c) for r in range(N) for c in range(N) if st.board[r][c] != 0]
                    RNG.shuffle(order)
                    for r, c in order:
                        d = st.board[r][c]
                        st.unplace(r, c, d)
                        if count_solutions(st, 2) == 1:
                            changed = True
                        else:
                            st.place(r, c, d)
                        if filled_count(st.board) <= target_lo:
                            break
            break  # Exit the retry loop for non-Level-1 puzzles

    return [row[:] for row in st.board], solution

# --------------------------- ID + de‑dup ---------------------------

BASE62_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

def _int_to_base62(n: int) -> str:
    if n == 0:
        return '0'
    chars = []
    base = 62
    while n:
        n, r = divmod(n, base)
        chars.append(BASE62_ALPHABET[r])
    return ''.join(reversed(chars))


def make_game_id(solution_str: str, puzzle_str: str, bits: int = 96) -> str:
    """Generate a BASE62 ID from BLAKE2b hash of (solution|puzzle). 
    bits must be a multiple of 8 (default 96)."""
    digest_size = bits // 8
    h = hashlib.blake2b(f"{solution_str}|{puzzle_str}".encode('ascii'), digest_size=digest_size)
    # Convert digest bytes to integer, then base62
    n = int.from_bytes(h.digest(), 'big')
    return _int_to_base62(n)  # Return plain base62 without any prefix


def load_existing_ids(path: Path) -> Set[str]:
    seen: Set[str] = set()
    if not path.exists():
        return seen
    with open(path, 'r', errors='ignore') as f:
        for line in f:
            parts = line.strip().split(',')
            if not parts or not parts[0]:
                continue
            # Add the GID regardless of format (old or new)
            if len(parts) >= 4:
                gid = parts[0]
                # Remove 'S9' prefix if present for consistency
                if gid.startswith('S9'):
                    gid = gid[2:]
                seen.add(gid)
            elif len(parts) == 3:
                # Legacy: solution,difficulty,puzzle — synthesize ID
                sol, _diff, puz = parts
                gid = make_game_id(sol, puz)
                seen.add(gid)
    return seen

# --------------------------- I/O ---------------------------

def board_to_string(board: List[List[int]]) -> str:
    return ''.join(str(board[r][c]) for r in range(N) for c in range(N))

# --------------------------- Difficulty selection ---------------------------

def parse_distro(arg: Optional[str]) -> Dict[str, int]:
    # Format: "Level-1:3,easy:1,medium:1,hard:1,rank-8:1"
    if not arg:
        return {'Level-1':3, 'easy':1, 'medium':1, 'hard':1, 'rank-8':1}
    out: Dict[str, int] = {}
    for part in arg.split(','):
        name, _, w = part.partition(':')
        name = name.strip()
        if not name:
            continue
        if name not in DIFFICULTY_GIVENS:
            raise ValueError(f"Unknown difficulty '{name}'")
        try:
            out[name] = max(1, int(w))
        except Exception:
            out[name] = 1
    return out or {'Level-1':3, 'medium':1}


def choose_difficulty(weights: Dict[str, int]) -> str:
    total = sum(weights.values())
    r = RNG.randrange(total)
    cum = 0
    for k, w in weights.items():
        cum += w
        if r < cum:
            return k
    return next(iter(weights))  # fallback

# --------------------------- Main ---------------------------

def main() -> None:
    ap = argparse.ArgumentParser(description='Fast offline Sudoku generator (no fallbacks).')
    ap.add_argument('--output', type=Path, default=DEFAULT_OUTPUT, help='Output file path (CSV lines)')
    ap.add_argument('--count', type=int, default=0, help='Stop after generating this many puzzles (0 = run forever)')
    ap.add_argument('--difficulty', choices=list(DIFFICULTY_GIVENS.keys()), help='Fixed difficulty (overrides --distro)')
    ap.add_argument('--distro', type=str, default=None, help='Weighted difficulty mix, e.g. "easy:1,medium:3,hard:2,rank-8:1"')
    ap.add_argument('--minimal', action='store_true', help='Enable minimality pass (slower)')
    ap.add_argument('--sleep-ms', type=int, default=0, help='Optional sleep between puzzles to reduce CPU load')
    ap.add_argument('--print-every', type=int, default=50, help='Log progress every N puzzles')
    ap.add_argument('--nice', type=int, default=None, help='Set OS niceness (positive lowers priority)')
    args = ap.parse_args()

    if args.nice is not None and hasattr(os, 'nice'):
        try:
            os.nice(args.nice)
        except Exception:
            pass

    weights = parse_distro(args.distro)
    out = args.output
    out.parent.mkdir(parents=True, exist_ok=True)

    seen_ids = load_existing_ids(out)

    total = 0
    t0 = time.time()

    with open(out, 'a', buffering=1) as f:  # line-buffered
        print(f"Sudoku generator → {out.resolve()} (minimal={args.minimal})")
        try:
            while True:
                diff = args.difficulty or choose_difficulty(weights)
                puzzle, solution = generate_unique_puzzle(diff, minimal=args.minimal)

                sol_s = board_to_string(solution)
                puz_s = board_to_string(puzzle)
                gid = make_game_id(sol_s, puz_s)  # BASE62 ID without S9 prefix

                if gid in seen_ids:
                    if args.sleep_ms > 0:
                        time.sleep(args.sleep_ms / 1000.0)
                    continue  # drop duplicate silently

                seen_ids.add(gid)
                # Write the GID without S9 prefix
                f.write(f"{gid},{diff},{sol_s},{puz_s}\n")
                total += 1

                if args.sleep_ms > 0:
                    time.sleep(args.sleep_ms / 1000.0)

                if args.print_every and (total % args.print_every == 0):
                    dt = time.time() - t0
                    rate = total / dt if dt > 0 else 0.0
                    givens = 81 - puz_s.count('0')
                    print(f"{total:>7} | {diff:<6} | {gid} | givens:{givens:>2} | {rate:6.1f}/s")

                if args.count and total >= args.count:
                    break
        except KeyboardInterrupt:
            print("\nStopped by user")

if __name__ == '__main__':
    main()

