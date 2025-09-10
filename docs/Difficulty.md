### Easy

1. **Naked Single** – a cell has only one candidate. *Spot:* a lone pencil mark in a cell.
2. **Hidden Single (in row/col/box)** – a digit appears as a candidate in only one cell of a house. *Spot:* scan candidates per house; one slot only.
3. **Locked Candidates — Pointing** – in a box, candidates for digit d all lie in one row/col → remove d from that row/col outside the box. *Spot:* all d’s in a box line up.
4. **Locked Candidates — Claiming** – in a row/col, candidates for digit d all lie in one box → remove d elsewhere in that box. *Spot:* all d’s in a line fall into one box.

### Lower-Mid

5. **Naked Pair** – two cells in a house share the same 2 candidates → eliminate those two from others in house. *Spot:* twins like {3,7} + {3,7}.
6. **Hidden Pair** – only two cells in a house can take digits a,b → other candidates drop from those cells. *Spot:* two positions are the only ones showing a,b.
7. **Naked Triple** – three cells carry exactly three digits among them. *Spot:* three cells with a union of three candidates.
8. **Hidden Triple** – three digits appear only in three cells of a house. *Spot:* per-digit scan; three digits confined to three cells.
9. **Naked/Hidden Quad** (rare but simple extensions of pairs/triples).

### Mid

10. **X-Wing** – in two rows (or cols), a digit d appears in exactly two columns (or rows) with the same positions → eliminate d from those columns (or rows) elsewhere. *Spot:* rectangle corners for digit d.
11. **Two-String Kite** – a hybrid of box/line logic linking two lines via a box. *Spot:* a single digit forming a “kite” shape enables one elimination.
12. **Skyscraper** – like two X-Wing rows with one shared column link. *Spot:* two “floors” per column/row; remove in the dangling corner.
13. **Turbot Fish (Turbot Effect)** – a short alternating chain using one digit and box/line strong links. *Spot:* strong–weak–strong link chain causing an elimination.
14. **Swordfish** – X-Wing generalized to three rows/cols. *Spot:* three-by-three alignment grid for one digit.
15. **Jellyfish** – like Swordfish but with four rows/cols (rare in human sets).

### Upper-Mid (pattern/wing & uniqueness)

16. **XY-Wing** – three cells A(xy), B(xz), C(yz) with A seeing both B and C → eliminate z from cells that see both B & C. *Spot:* a hinge cell with two spokes.
17. **XYZ-Wing** – A(xyz) sees B(xy) and C(xz) → eliminate z where all three see. *Spot:* a 3-candidate hub and two 2-candidate leaves.
18. **W-Wing / Remote Pairs** – chains based on pairs of the same candidates creating eliminations. *Spot:* two identical pairs linked via a chain.
19. **Unique Rectangle (UR) Types 1–4** – prevents a deadly 2×2 rectangle with two digits → enforce uniqueness to eliminate/force. *Spot:* four cells in two rows & two cols forming a 2-digit rectangle.
20. **BUG / BUG+1** – near-completed grid where every unsolved cell is bivalue (one exception forces a placement). *Spot:* endgame with almost all 2-candidate cells.

### Advanced (coloring & chains)

21. **Simple Coloring / Multi-Coloring** – color candidates of one digit via strong links; same-color conflict → eliminate that color (or the other). *Spot:* two colors for one digit spanning houses.
22. **Nice Loops / AIC (Alternating Inference Chains)** – parity chains of strong/weak links across candidates; can force placements or eliminations. *Spot:* a loop or path that starts/ends on the same digit.
23. **Forcing Chains / Nets** – generalization of AICs; consider consequences of an assumption to force results. *Spot:* “if this is true, that must be false/true.”

### Expert (rare in curated sets)

24. **ALS-XZ / ALS Chains (Almost Locked Sets)** – use overlaps between almost-locked candidate sets to eliminate a digit. *Spot:* cells where a set has N+1 candidates in N cells interacting with another ALS.
25. **Sue de Coq** – combinatorial pattern splitting a house+line intersection. *Spot:* a block/line intersection where candidate partitions force exclusions.
26. **Finned / Kraken Fish** – fish patterns (X-/Swordfish/Jellyfish) with extra “fins” or extended via chaining/coloring. *Spot:* fish plus a fin cell that controls eliminations.

---

## How to use this for difficulty tiers

* **Easy:** up to Locked Candidates; maybe Naked/Hidden Pairs.
* **Medium:** include Triples, X-Wing, Two-String Kite/Skyscraper/Turbot, occasional Hidden Pairs.
* **Hard:** add Swordfish, XY/XYZ-Wing, Unique Rectangles, BUG.
* **Evil/Expert:** coloring (AICs), ALS-based, Sue de Coq, Finned/Kraken fish.


