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
    // Fit nicely inside 390x844 mobile portrait
    this.scale = Math.max(0.65, Math.min(1.3, (viewW - 24) / boardPx));
    const scaledBoard = boardPx * this.scale;
    this.offsetX = (viewW - scaledBoard) / 2;
    this.offsetY = Math.max(64, (viewH - scaledBoard) / 2 - 20);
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

    // Deep ocean background around the 14x14 island board
    ctx.fillStyle = '#1f5f8b';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(this.offsetX, this.offsetY);
    const tilePx = BASE_TILE_PX * this.scale;

    // Wooden board frame
    const boardPx = BOARD_SIZE * tilePx;
    ctx.fillStyle = '#4a311e';
    ctx.fillRect(-6, -6, boardPx + 12, boardPx + 12);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, -6, boardPx + 12, boardPx + 12);

    // 1. Draw 14x14 Terrain & Deposit Tiles
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const cell = engine.tiles[y][x];
        const sprite = getTileSprite(cell.deposit, x, y);
        const px = x * tilePx;
        const py = y * tilePx;
        ctx.drawImage(sprite, px, py, tilePx, tilePx);

        // Subtle pixel grid border
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tilePx, tilePx);
      }
    }

    // 2. Draw Buildings
    for (const b of engine.buildings.values()) {
      const px = b.x * tilePx;
      const py = b.y * tilePx;
      const sprite = getBuildingSprite(b.type);
      ctx.drawImage(sprite, px + 2, py + 2, tilePx - 4, tilePx - 4);

      // Link mode target highlight (green pulsing frame)
      if (hl.linkSourceId && hl.linkSourceId !== b.id) {
        const canLink = engine.canLinkBuildings(hl.linkSourceId, b.id).ok;
        if (canLink) {
          const pulse = 0.65 + Math.sin(nowSec * 6) * 0.35;
          ctx.strokeStyle = `rgba(81, 207, 102, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.strokeRect(px + 1, py + 1, tilePx - 2, tilePx - 2);
        }
      }

      // Level badge (top-left)
      const badgeFontSize = Math.max(8, Math.round(9 * Math.min(1.2, this.scale)));
      ctx.font = `bold ${badgeFontSize}px monospace`;
      const lvText = `L${b.level}`;
      const lvW = ctx.measureText(lvText).width + 4;
      ctx.fillStyle = 'rgba(28, 20, 14, 0.85)';
      ctx.fillRect(px + 2, py + 2, lvW, badgeFontSize + 3);
      ctx.fillStyle = '#ffd43b';
      ctx.fillText(lvText, px + 4, py + badgeFontSize + 2);

      // Adjacency bonus badge (top-right)
      if (b.adjacencyBonus > 0) {
        const adjText = `+${Math.round(b.adjacencyBonus * 100)}%`;
        const adjW = ctx.measureText(adjText).width + 4;
        ctx.fillStyle = 'rgba(20, 60, 30, 0.88)';
        ctx.fillRect(px + tilePx - adjW - 2, py + 2, adjW, badgeFontSize + 3);
        ctx.fillStyle = '#69db7c';
        ctx.fillText(adjText, px + tilePx - adjW, py + badgeFontSize + 2);
      }

      // Status dot (bottom-right)
      if (b.status === 'output_full' || b.status === 'low_power') {
        ctx.fillStyle = b.status === 'output_full' ? '#ff922b' : '#ff6b6b';
        ctx.beginPath();
        ctx.arc(px + tilePx - 6, py + tilePx - 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Selected Tile Highlight
    if (hl.selectedTile) {
      const sx = hl.selectedTile.x * tilePx;
      const sy = hl.selectedTile.y * tilePx;
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx + 1, sy + 1, tilePx - 2, tilePx - 2);
    }

    // 4. Draw Supply Links & Moving Item Packets
    for (const link of engine.links) {
      const from = engine.buildings.get(link.fromId);
      const to = engine.buildings.get(link.toId);
      if (!from || !to) continue;

      const x1 = (from.x + 0.5) * tilePx;
      const y1 = (from.y + 0.5) * tilePx;
      const x2 = (to.x + 0.5) * tilePx;
      const y2 = (to.y + 0.5) * tilePx;

      // Dashed animated line
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 130, 0.78)';
      ctx.lineWidth = Math.max(2, 2.2 * this.scale);
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -nowSec * 22;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();

      // Moving item packets
      const itemDef = ITEMS[link.itemId];
      if (itemDef) {
        const itemCanvas = getItemCanvas(itemDef.id, itemDef.color, itemDef.accentColor);
        const iconSize = Math.max(12, Math.round(16 * Math.min(1.25, this.scale)));
        for (const pkt of link.packets) {
          const ix = x1 + (x2 - x1) * pkt.progress - iconSize / 2;
          const iy = y1 + (y2 - y1) * pkt.progress - iconSize / 2;
          ctx.fillStyle = 'rgba(25, 18, 12, 0.7)';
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
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, fx + 1, fy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.restore();
    }

    ctx.restore();
  }
}
