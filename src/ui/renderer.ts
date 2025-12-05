/** Canvas renderer for Sudoku board. */
import { Board, N, Selection } from '../game/types';

export interface Geometry {
  gridSize: number;
  padding: number;
  cell: number; // cell size in CSS pixels
  dpr: number;
}

export function setupCanvas(canvas: HTMLCanvasElement): Geometry {
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const container = canvas.parentElement;
  const availableWidth = container ? container.clientWidth : window.innerWidth;
  const availableHeight = container ? container.clientHeight : window.innerHeight;
  const size = Math.min(availableWidth * 0.94, availableHeight * 0.94);
  const padding = 18;
  const gridSize = Math.max(120, Math.floor(size));
  // set CSS size
  canvas.style.width = `${gridSize}px`;
  canvas.style.height = `${gridSize}px`;
  // set internal pixel size
  canvas.width = Math.floor(gridSize * dpr);
  canvas.height = Math.floor(gridSize * dpr);
  const cell = (gridSize - padding * 2) / N;
  return { gridSize, padding, cell, dpr };
}

function withCtx(canvas: HTMLCanvasElement, dpr: number): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context not supported');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function drawBoard(canvas: HTMLCanvasElement, geom: Geometry, board: Board, puzzle: Board, notes: number[][], sel: Selection | null): void {
  const { gridSize, padding, cell, dpr } = geom;
  const ctx = withCtx(canvas, dpr);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, gridSize, gridSize);

  // Selection
  if (sel) {
    ctx.fillStyle = 'rgba(100, 150, 255, 0.25)';
    ctx.fillRect(padding + sel.col * cell, padding + sel.row * cell, cell, cell);
  }

  // Grid lines
  for (let i = 0; i <= N; i++) {
    const x = padding + i * cell;
    const y = padding + i * cell;
    ctx.strokeStyle = (i % 3 === 0) ? '#bbb' : '#444';
    ctx.lineWidth = (i % 3 === 0) ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(padding + N * cell, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, padding);
    ctx.lineTo(x, padding + N * cell);
    ctx.stroke();
  }

  // Numbers and notes
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.floor(cell * 0.55)}px system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, sans-serif`;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const v = board[r][c];
      const x = padding + c * cell + cell / 2;
      const y = padding + r * cell + cell / 2;
      const isClue = puzzle[r][c] !== 0;
      if (v !== 0) {
        ctx.fillStyle = isClue ? '#e0e0e0' : '#7dd3fc';
        ctx.fillText(String(v), x, y);
      } else {
        const nbits = notes?.[r]?.[c] ?? 0;
        if (nbits) {
          const sub = cell / 3;
          ctx.fillStyle = '#888';
          ctx.font = `${Math.floor(cell * 0.22)}px system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, sans-serif`;
          for (let d = 1; d <= 9; d++) {
            if (nbits & (1 << d)) {
              const nr = Math.floor((d - 1) / 3);
              const nc = (d - 1) % 3;
              const nx = padding + c * cell + nc * sub + sub / 2;
              const ny = padding + r * cell + nr * sub + sub / 2;
              ctx.fillText(String(d), nx, ny);
            }
          }
          ctx.font = `${Math.floor(cell * 0.55)}px system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, sans-serif`;
        }
      }
    }
  }
}

export function cellFromPoint(geom: Geometry, x: number, y: number): { row: number; col: number } | null {
  const { padding, cell } = geom;
  const cx = x - padding;
  const cy = y - padding;
  if (cx < 0 || cy < 0) return null;
  const col = Math.floor(cx / cell);
  const row = Math.floor(cy / cell);
  if (row < 0 || col < 0 || row >= N || col >= N) return null;
  return { row, col };
}
