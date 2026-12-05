import { getGrassTileSprite, getPuzzleTileSprite } from '../art/pixelSprites';
import { PUZZLE_TILES } from '../data/puzzleTiles';
import { FarmKeeperEngine } from './FarmKeeperEngine';

export class PuzzleBoardRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private viewW = 390;
  private viewH = 844;

  // Cached board layout metrics for hit-testing
  private boardOriginX = 0;
  private boardOriginY = 0;
  private tilePx = 56;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D Canvas context not available');
    this.ctx = ctx;
    this.resize(window.innerWidth, window.innerHeight);
  }

  public resize(width: number, height: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = width;
    this.viewH = height;
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
  }

  private computeLayout(boardSize: number): void {
    // Reserve top ~88px for HUD/relics and bottom ~245px for shop & Next Day button
    const topReserve = 92;
    const bottomReserve = 248;
    const availW = Math.max(200, this.viewW - 24);
    const availH = Math.max(200, this.viewH - topReserve - bottomReserve);
    const maxBoardPx = Math.min(availW, availH, 460);

    this.tilePx = Math.floor(maxBoardPx / boardSize);
    const boardPx = this.tilePx * boardSize;
    this.boardOriginX = Math.floor((this.viewW - boardPx) / 2);
    this.boardOriginY = Math.floor(topReserve + (availH - boardPx) / 2);
  }

  public screenToTile(clientX: number, clientY: number, boardSize: number): { x: number; y: number } | null {
    this.computeLayout(boardSize);
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const gx = Math.floor((sx - this.boardOriginX) / this.tilePx);
    const gy = Math.floor((sy - this.boardOriginY) / this.tilePx);
    if (gx >= 0 && gx < boardSize && gy >= 0 && gy < boardSize) {
      return { x: gx, y: gy };
    }
    return null;
  }

  public render(
    engine: FarmKeeperEngine,
    selectedCell: { x: number; y: number } | null,
    nowSec: number
  ): void {
    this.computeLayout(engine.boardSize);
    const ctx = this.ctx;
    const tilePx = this.tilePx;
    const boardPx = tilePx * engine.boardSize;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    // Warm deep pine green backdrop
    ctx.fillStyle = '#151f1b';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.translate(this.boardOriginX, this.boardOriginY);

    // Warm wood & cream-gold rounded board frame
    const r = 12;
    const fx = -8;
    const fy = -8;
    const fw = boardPx + 16;
    const fh = boardPx + 16;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, r);
    ctx.fillStyle = '#1f2d27';
    ctx.fill();
    ctx.strokeStyle = 'rgba(243, 229, 198, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner warm wood trim
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-2, -2, boardPx + 4, boardPx + 4);

    // 1. Grass Board Grid
    for (let y = 0; y < engine.boardSize; y++) {
      for (let x = 0; x < engine.boardSize; x++) {
        const grass = getGrassTileSprite(x, y);
        const px = x * tilePx;
        const py = y * tilePx;
        ctx.drawImage(grass, px, py, tilePx, tilePx);
        ctx.strokeStyle = 'rgba(20, 25, 35, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tilePx, tilePx);
      }
    }

    // 2. Placement Preview when a shop offer is selected
    const selectedOffer = engine.selectedOfferId
      ? engine.shopOffers.find((o) => o.offerId === engine.selectedOfferId && !o.sold)
      : undefined;

    if (selectedOffer) {
      for (let y = 0; y < engine.boardSize; y++) {
        for (let x = 0; x < engine.boardSize; x++) {
          if (engine.getTileAt(x, y)) continue;
          const preview = engine.previewPlacement(selectedOffer.tileId, x, y);
          const px = x * tilePx;
          const py = y * tilePx;

          // Subtle placement highlight
          ctx.fillStyle = preview.synergies.length > 0 ? 'rgba(74, 222, 128, 0.22)' : 'rgba(56, 189, 248, 0.14)';
          ctx.fillRect(px + 1, py + 1, tilePx - 2, tilePx - 2);
          ctx.strokeStyle = preview.synergies.length > 0 ? 'rgba(74, 222, 128, 0.7)' : 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 1, py + 1, tilePx - 2, tilePx - 2);

          // Estimated +$X badge in center
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#0f172a';
          ctx.fillText(`+$${preview.total}`, px + tilePx / 2 + 1, py + tilePx / 2 + 5);
          ctx.fillStyle = preview.synergies.length > 0 ? '#4ade80' : '#e2e8f0';
          ctx.fillText(`+$${preview.total}`, px + tilePx / 2, py + tilePx / 2 + 4);
        }
      }
    }

    // 3. Placed Tiles
    for (const tile of engine.tiles.values()) {
      const px = tile.x * tilePx;
      const py = tile.y * tilePx;
      const bounce = engine.tileBounceMap.get(engine.key(tile.x, tile.y)) ?? 0;
      const scaleBoost = 1 + Math.sin(bounce * Math.PI) * 0.14;
      const drawSize = (tilePx - 6) * scaleBoost;
      const offset = (tilePx - drawSize) / 2;

      const sprite = getPuzzleTileSprite(tile.tileId);
      ctx.drawImage(sprite, px + offset, py + offset, drawSize, drawSize);

      // Lv badge (top-right)
      if (tile.level > 1 || true) {
        const lvText = `L${tile.level}`;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'right';
        const lvW = ctx.measureText(lvText).width + 4;
        ctx.fillStyle = 'rgba(20, 25, 35, 0.88)';
        ctx.fillRect(px + tilePx - lvW - 2, py + 2, lvW, 12);
        ctx.fillStyle = tile.level >= 3 ? '#c084fc' : tile.level === 2 ? '#4ade80' : '#94a3b8';
        ctx.fillText(lvText, px + tilePx - 4, py + 11);
      }

      // Growth progress indicator if蓄力型 (e.g. watermelon, pearl_oyster)
      const def = PUZZLE_TILES[tile.tileId];
      if (def?.growthDays && def.growthDays > 1) {
        const effG = Math.max(1, def.growthDays - (engine.activeRelics.includes('harvest_season') ? 1 : 0));
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(20, 25, 35, 0.85)';
        ctx.fillRect(px + 2, py + 2, 22, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`${tile.growthProgress}/${effG}`, px + 4, py + 11);
      }

      // +$X bottom-right estimated yield
      const evalRes = engine.evaluateTile(tile.x, tile.y, false);
      const valText = `+$${evalRes.total}`;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      const valW = ctx.measureText(valText).width + 4;
      ctx.fillStyle = 'rgba(20, 25, 35, 0.88)';
      ctx.fillRect(px + tilePx - valW - 2, py + tilePx - 14, valW, 12);
      ctx.fillStyle = '#f5c342';
      ctx.fillText(valText, px + tilePx - 4, py + tilePx - 5);

      // Shovel mode red warning tint
      if (engine.shovelMode) {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.8)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, tilePx - 4, tilePx - 4);
      }
    }

    // 4. Synergy Links for Selected Tile
    if (selectedCell && !selectedOffer) {
      const selTile = engine.getTileAt(selectedCell.x, selectedCell.y);
      if (selTile) {
        const evalRes = engine.evaluateTile(selTile.x, selTile.y, false);
        for (const syn of evalRes.synergies) {
          const x1 = (syn.fromX + 0.5) * tilePx;
          const y1 = (syn.fromY + 0.5) * tilePx;
          const x2 = (syn.toX + 0.5) * tilePx;
          const y2 = (syn.toY + 0.5) * tilePx;
          ctx.save();
          ctx.strokeStyle = syn.color;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -nowSec * 16;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        }
      }
      // Selected cell gold frame
      ctx.strokeStyle = '#f5c342';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(selectedCell.x * tilePx + 1, selectedCell.y * tilePx + 1, tilePx - 2, tilePx - 2);
    }

    // 5. Resolving Tile Highlight
    if (engine.resolvingTile) {
      const rx = engine.resolvingTile.x * tilePx;
      const ry = engine.resolvingTile.y * tilePx;
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 1, ry + 1, tilePx - 2, tilePx - 2);
    }

    // 6. Floating Coin Texts
    for (const ft of engine.floatingTexts) {
      const t = ft.age / ft.duration;
      const fx = (ft.x + 0.5) * tilePx;
      const fy = (ft.y + 0.25) * tilePx - t * 24;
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
