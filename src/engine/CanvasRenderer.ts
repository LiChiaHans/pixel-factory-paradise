import { getBuildingSprite, getItemCanvas, getTileSprite } from '../art/pixelSprites';
import { ITEMS } from '../data/items';
import { GridPos } from '../types';
import { BOARD_SIZE, BoardEngine } from './BoardEngine';

const BASE_TILE_PX = 44;

export interface RenderHighlightState {
  selectedTile: GridPos | null;
  linkSourceId: string | null;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;

  public offsetX = 0;
  public offsetY = 0;
  public scale = 1.0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D Canvas context not available');
    this.ctx = ctx;
    this.resize(window.innerWidth, window.innerHeight);
    this.centerBoard();
  }

  public resize(width: number, height: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
  }

  public centerBoard(): void {
    const viewW = this.canvas.width / this.dpr;
    const viewH = this.canvas.height / this.dpr;
    const boardPx = BOARD_SIZE * BASE_TILE_PX;
    this.scale = Math.max(0.65, Math.min(1.25, (viewW - 24) / boardPx));
    const scaledBoard = boardPx * this.scale;
    this.offsetX = (viewW - scaledBoard) / 2;
    this.offsetY = Math.max(76, (viewH - scaledBoard) / 2 - 16);
  }

  public focusOnTile(x: number, y: number): void {
    const viewW = this.canvas.width / this.dpr;
    const viewH = this.canvas.height / this.dpr;
    const tilePx = BASE_TILE_PX * this.scale;
    this.offsetX = viewW / 2 - (x + 0.5) * tilePx;
    this.offsetY = viewH * 0.42 - (y + 0.5) * tilePx;
  }

  public pan(dxPx: number, dyPx: number): void {
    this.offsetX += dxPx;
    this.offsetY += dyPx;
  }

  public zoomAt(factor: number, centerX: number, centerY: number): void {
    const newScale = Math.max(0.55, Math.min(2.6, this.scale * factor));
    const ratio = newScale / this.scale;
    this.offsetX = centerX - (centerX - this.offsetX) * ratio;
    this.offsetY = centerY - (centerY - this.offsetY) * ratio;
    this.scale = newScale;
  }

  public screenToTile(clientX: number, clientY: number): GridPos | null {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const tilePx = BASE_TILE_PX * this.scale;
    const gx = Math.floor((sx - this.offsetX) / tilePx);
    const gy = Math.floor((sy - this.offsetY) / tilePx);
    if (gx >= 0 && gx < BOARD_SIZE && gy >= 0 && gy < BOARD_SIZE) {
      return { x: gx, y: gy };
    }
    return null;
  }

  public render(engine: BoardEngine, hl: RenderHighlightState, nowSec: number): void {
    const ctx = this.ctx;
    const viewW = this.canvas.width / this.dpr;
    const viewH = this.canvas.height / this.dpr;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    // Minimalist dark slate-navy backdrop
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(this.offsetX, this.offsetY);
    const tilePx = BASE_TILE_PX * this.scale;

    // Crisp 2px pixel board frame
    const boardPx = BOARD_SIZE * tilePx;
    ctx.fillStyle = '#141923';
    ctx.fillRect(-4, -4, boardPx + 8, boardPx + 8);
    ctx.strokeStyle = '#2b3648';
    ctx.lineWidth = 2;
    ctx.strokeRect(-4, -4, boardPx + 8, boardPx + 8);

    // 1. Draw 14x14 Terrain & Deposit Tiles
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const cell = engine.tiles[y][x];
        const sprite = getTileSprite(cell.deposit, x, y);
        const px = x * tilePx;
        const py = y * tilePx;
        ctx.drawImage(sprite, px, py, tilePx, tilePx);

        // Soft minimal grid lines
        ctx.strokeStyle = 'rgba(20, 25, 35, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tilePx, tilePx);
      }
    }

    // 1b. Adjacency 4-tile hint when a building is selected
    if (hl.selectedTile && !hl.linkSourceId) {
      const selB = engine.getBuildingAt(hl.selectedTile.x, hl.selectedTile.y);
      if (selB) {
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        for (const [dx, dy] of dirs) {
          const nx = selB.x + dx;
          const ny = selB.y + dy;
          if (!engine.isInBounds(nx, ny)) continue;
          ctx.fillStyle = 'rgba(74, 222, 128, 0.18)';
          ctx.fillRect(nx * tilePx + 1, ny * tilePx + 1, tilePx - 2, tilePx - 2);
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(nx * tilePx + 1, ny * tilePx + 1, tilePx - 2, tilePx - 2);
        }
      }
    }

    // 2. Draw Buildings
    for (const b of engine.buildings.values()) {
      const px = b.x * tilePx;
      const py = b.y * tilePx;
      const sprite = getBuildingSprite(b.type);
      ctx.drawImage(sprite, px + 2, py + 2, tilePx - 4, tilePx - 4);

      if (hl.linkSourceId && hl.linkSourceId !== b.id) {
        const canLink = engine.canLinkBuildings(hl.linkSourceId, b.id).ok;
        if (canLink) {
          const pulse = 0.65 + Math.sin(nowSec * 6) * 0.35;
          ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.strokeRect(px + 1, py + 1, tilePx - 2, tilePx - 2);
        }
      }

      const badgeFontSize = Math.max(8, Math.round(9 * Math.min(1.15, this.scale)));
      ctx.font = `bold ${badgeFontSize}px monospace`;
      const lvText = `L${b.level}`;
      const lvW = ctx.measureText(lvText).width + 4;
      ctx.fillStyle = 'rgba(20, 25, 35, 0.88)';
      ctx.fillRect(px + 2, py + 2, lvW, badgeFontSize + 3);
      ctx.fillStyle = '#f5c342';
      ctx.fillText(lvText, px + 4, py + badgeFontSize + 2);

      if (b.adjacencyBonus > 0) {
        const adjText = `+${Math.round(b.adjacencyBonus * 100)}%`;
        const adjW = ctx.measureText(adjText).width + 4;
        ctx.fillStyle = 'rgba(20, 45, 35, 0.88)';
        ctx.fillRect(px + tilePx - adjW - 2, py + 2, adjW, badgeFontSize + 3);
        ctx.fillStyle = '#4ade80';
        ctx.fillText(adjText, px + tilePx - adjW, py + badgeFontSize + 2);
      }

      if (b.status === 'output_full' || b.status === 'low_power') {
        ctx.fillStyle = b.status === 'output_full' ? '#fb923c' : '#f87171';
        ctx.beginPath();
        ctx.arc(px + tilePx - 6, py + tilePx - 7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Selected Tile Highlight
    if (hl.selectedTile) {
      const sx = hl.selectedTile.x * tilePx;
      const sy = hl.selectedTile.y * tilePx;
      ctx.strokeStyle = '#f5c342';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx + 1, sy + 1, tilePx - 2, tilePx - 2);
    }

    // 4. Clean Semi-transparent Supply Links & Moving Cargo
    for (const link of engine.links) {
      const from = engine.buildings.get(link.fromId);
      const to = engine.buildings.get(link.toId);
      if (!from || !to) continue;

      const x1 = (from.x + 0.5) * tilePx;
      const y1 = (from.y + 0.5) * tilePx;
      const x2 = (to.x + 0.5) * tilePx;
      const y2 = (to.y + 0.5) * tilePx;

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = Math.max(1.8, 2 * this.scale);
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -nowSec * 20;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();

      const itemDef = ITEMS[link.itemId];
      if (itemDef) {
        const itemCanvas = getItemCanvas(itemDef.id, itemDef.color, itemDef.accentColor);
        const iconSize = Math.max(11, Math.round(14 * Math.min(1.2, this.scale)));
        for (const pkt of link.packets) {
          const ix = x1 + (x2 - x1) * pkt.progress - iconSize / 2;
          const iy = y1 + (y2 - y1) * pkt.progress - iconSize / 2;
          ctx.fillStyle = 'rgba(20, 25, 35, 0.85)';
          ctx.fillRect(ix - 1, iy - 1, iconSize + 2, iconSize + 2);
          ctx.drawImage(itemCanvas, ix, iy, iconSize, iconSize);
        }
      }
    }

    // 5. Floating +$ Texts
    for (const ft of engine.floatingTexts) {
      const t = ft.age / ft.duration;
      const fx = (ft.x + 0.5) * tilePx;
      const fy = (ft.y + 0.2) * tilePx - t * 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, fx + 1, fy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.restore();
    }

    ctx.restore();
  }
}
