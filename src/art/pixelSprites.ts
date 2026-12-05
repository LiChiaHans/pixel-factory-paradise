/**
 * Warm, high-contrast pixel-art palette inspired by Stardew Valley, Minecraft, and Terraria.
 */
export const PIXEL_PALETTE = {
  outline: '#261a12',
  shadow: 'rgba(30, 20, 14, 0.28)',
  grassBase: '#4f9c42',
  grassDark: '#458a39',
  grassLight: '#5eb04c',
  soilDark: '#4e2f1d',
  soilMid: '#6b432a',
  soilLight: '#8a593a',
  waterDeep: '#2268a8',
  waterMid: '#358cd1',
  waterLight: '#63bdfa',
  waterFoam: '#dcf5ff',
  woodDark: '#59351c',
  woodMid: '#875430',
  woodLight: '#b87a4b',
  stoneDark: '#464e59',
  stoneMid: '#6c7787',
  stoneLight: '#9aa7b8',
  brickDark: '#7a2f24',
  brickMid: '#ab4533',
  brickLight: '#d46850',
  roofRed: '#bd3d30',
  roofRedLight: '#e05d4c',
  roofBlue: '#355c96',
  roofBlueLight: '#5285cc',
  roofSlate: '#475063',
  roofSlateLight: '#6a7791',
  goldDark: '#b37b16',
  goldMid: '#ebb028',
  goldLight: '#ffe36e',
  manaDark: '#2a1c42',
  manaMid: '#583391',
  manaGlow: '#b870ff',
  manaCyan: '#4cf0ff',
  cream: '#fff5db',
} as const;

const grassCache = new Map<number, HTMLCanvasElement>();
const puzzleSpriteCache = new Map<string, HTMLCanvasElement>();
const puzzleIconUrlCache = new Map<string, string>();

function createCanvas(size = 32): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Returns a cached 32x32 soft, clean grass tile for the puzzle board.
 */
export function getGrassTileSprite(x: number, y: number): HTMLCanvasElement {
  const variant = (x * 3 + y * 5) & 3;
  const cached = grassCache.get(variant);
  if (cached) return cached;

  const size = 32;
  const { canvas, ctx } = createCanvas(size);

  px(ctx, 0, 0, PIXEL_PALETTE.grassBase, size, size);
  for (let py = 0; py < size; py += 2) {
    for (let px0 = 0; px0 < size; px0 += 2) {
      const r = hash2d(px0, py, variant + 7);
      if (r < 0.08) {
        px(ctx, px0, py, PIXEL_PALETTE.grassDark, 2, 2);
      } else if (r > 0.93) {
        px(ctx, px0, py, PIXEL_PALETTE.grassLight, 2, 2);
      }
    }
  }
  if (variant === 1) {
    px(ctx, 10, 12, PIXEL_PALETTE.grassLight, 2, 1);
  } else if (variant === 2) {
    px(ctx, 20, 19, PIXEL_PALETTE.grassDark, 2, 1);
  }

  // Crisp subtle grid edge
  px(ctx, 0, 0, 'rgba(255,255,255,0.06)', size, 1);
  px(ctx, 0, 0, 'rgba(255,255,255,0.06)', 1, size);
  px(ctx, 0, size - 1, 'rgba(0,0,0,0.09)', size, 1);
  px(ctx, size - 1, 0, 'rgba(0,0,0,0.09)', 1, size);

  grassCache.set(variant, canvas);
  return canvas;
}

function drawSoilBed(ctx: CanvasRenderingContext2D): void {
  px(ctx, 3, 18, PIXEL_PALETTE.outline, 26, 11);
  px(ctx, 4, 19, PIXEL_PALETTE.soilDark, 24, 9);
  px(ctx, 5, 20, PIXEL_PALETTE.soilMid, 22, 6);
  px(ctx, 5, 22, PIXEL_PALETTE.soilLight, 22, 1);
  px(ctx, 5, 25, PIXEL_PALETTE.soilLight, 22, 1);
}

function drawSmallWorkshop(
  ctx: CanvasRenderingContext2D,
  wall: string,
  wallLight: string,
  roof: string,
  roofLight: string,
  chimney = false
): void {
  px(ctx, 4, 26, PIXEL_PALETTE.shadow, 24, 3);
  px(ctx, 5, 12, PIXEL_PALETTE.outline, 22, 16);
  px(ctx, 6, 15, wall, 20, 12);
  px(ctx, 6, 15, wallLight, 20, 2);
  px(ctx, 4, 8, PIXEL_PALETTE.outline, 24, 8);
  px(ctx, 5, 9, roof, 22, 6);
  px(ctx, 7, 7, roofLight, 18, 3);
  px(ctx, 13, 19, PIXEL_PALETTE.woodDark, 6, 8);
  px(ctx, 14, 20, PIXEL_PALETTE.woodMid, 4, 7);
  px(ctx, 8, 18, '#ffea8a', 3, 3);
  px(ctx, 21, 18, '#ffea8a', 3, 3);
  if (chimney) {
    px(ctx, 20, 4, PIXEL_PALETTE.outline, 5, 6);
    px(ctx, 21, 5, PIXEL_PALETTE.brickMid, 3, 5);
    px(ctx, 21, 2, '#e2e8f0', 2, 2);
  }
}

function buildPuzzleTileCanvas(tileId: string): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(32);

  switch (tileId) {
    // ================= CROPS & FRUIT TREES (8) =================
    case 'wheat': {
      drawSoilBed(ctx);
      for (const x of [7, 12, 17, 22]) {
        px(ctx, x, 10, '#62a832', 2, 11);
        px(ctx, x - 1, 7, PIXEL_PALETTE.goldMid, 4, 5);
        px(ctx, x, 6, PIXEL_PALETTE.goldLight, 2, 4);
      }
      break;
    }
    case 'carrot': {
      drawSoilBed(ctx);
      for (const x of [8, 15, 22]) {
        // Leafy green tops
        px(ctx, x - 1, 7, '#2f8a36', 5, 5);
        px(ctx, x, 6, '#5cd64b', 3, 4);
        // Bright orange carrot peeking out of soil
        px(ctx, x, 12, PIXEL_PALETTE.outline, 4, 9);
        px(ctx, x + 1, 13, '#ff771c', 2, 7);
        px(ctx, x + 1, 13, '#ffa94d', 1, 4);
      }
      break;
    }
    case 'tomato': {
      drawSoilBed(ctx);
      // Bushy vine + stakes
      px(ctx, 8, 8, '#26692b', 16, 13);
      px(ctx, 9, 9, '#41a341', 14, 10);
      // Plump red tomatoes
      for (const [tx, ty] of [
        [10, 11],
        [18, 10],
        [14, 15],
        [20, 16],
      ] as const) {
        px(ctx, tx, ty, PIXEL_PALETTE.outline, 4, 4);
        px(ctx, tx + 1, ty + 1, '#e63229', 2, 2);
        px(ctx, tx + 1, ty + 1, '#ff8a7a', 1, 1);
      }
      break;
    }
    case 'apple_tree': {
      px(ctx, 11, 26, PIXEL_PALETTE.shadow, 10, 3);
      px(ctx, 13, 16, PIXEL_PALETTE.outline, 6, 11);
      px(ctx, 14, 17, PIXEL_PALETTE.woodMid, 4, 10);
      px(ctx, 6, 5, PIXEL_PALETTE.outline, 20, 15);
      px(ctx, 7, 6, '#2e7d32', 18, 13);
      px(ctx, 9, 7, '#4ab848', 14, 8);
      // Red apples
      for (const [ax, ay] of [
        [9, 10],
        [18, 9],
        [13, 14],
        [20, 14],
      ] as const) {
        px(ctx, ax, ay, '#e82c2c', 3, 3);
        px(ctx, ax, ay, '#ff8f8f', 1, 1);
      }
      break;
    }
    case 'banana_tree': {
      px(ctx, 11, 26, PIXEL_PALETTE.shadow, 10, 3);
      px(ctx, 14, 13, PIXEL_PALETTE.outline, 5, 14);
      px(ctx, 15, 14, '#8f6336', 3, 13);
      // Palm fronds
      px(ctx, 5, 7, '#349138', 10, 4);
      px(ctx, 17, 7, '#349138', 10, 4);
      px(ctx, 9, 4, '#58c44d', 14, 5);
      // Banana bunches
      px(ctx, 11, 12, '#ffe033', 4, 5);
      px(ctx, 18, 12, '#ffd014', 4, 5);
      break;
    }
    case 'watermelon': {
      drawSoilBed(ctx);
      // Big striped watermelons
      for (const [wx, wy] of [
        [6, 12],
        [16, 14],
      ] as const) {
        px(ctx, wx, wy, PIXEL_PALETTE.outline, 10, 9);
        px(ctx, wx + 1, wy + 1, '#2d8237', 8, 7);
        px(ctx, wx + 2, wy + 1, '#68d658', 2, 7);
        px(ctx, wx + 6, wy + 1, '#68d658', 2, 7);
      }
      break;
    }
    case 'sugarcane': {
      drawSoilBed(ctx);
      for (const x of [7, 13, 19, 24]) {
        px(ctx, x, 5, '#48a842', 3, 17);
        px(ctx, x + 1, 5, '#89eb67', 1, 17);
        for (let y = 9; y < 21; y += 4) {
          px(ctx, x, y, '#296b27', 3, 1);
        }
      }
      break;
    }
    case 'coffee_tree': {
      px(ctx, 11, 26, PIXEL_PALETTE.shadow, 10, 3);
      px(ctx, 14, 17, PIXEL_PALETTE.woodDark, 4, 10);
      px(ctx, 7, 6, PIXEL_PALETTE.outline, 18, 14);
      px(ctx, 8, 7, '#27632d', 16, 12);
      px(ctx, 10, 8, '#3f8f41', 12, 8);
      // Coffee cherries (deep red/brown)
      for (const [cx, cy] of [
        [10, 10],
        [18, 9],
        [13, 14],
        [19, 14],
      ] as const) {
        px(ctx, cx, cy, '#962922', 3, 3);
        px(ctx, cx + 1, cy + 1, '#d95345', 1, 1);
      }
      break;
    }

    // ================= FISHING & LIVESTOCK (5) =================
    case 'pond': {
      px(ctx, 3, 6, PIXEL_PALETTE.outline, 26, 20);
      px(ctx, 4, 7, PIXEL_PALETTE.stoneMid, 24, 18);
      px(ctx, 6, 9, PIXEL_PALETTE.waterDeep, 20, 14);
      px(ctx, 7, 10, PIXEL_PALETTE.waterMid, 18, 12);
      px(ctx, 9, 12, PIXEL_PALETTE.waterLight, 6, 2);
      px(ctx, 16, 18, PIXEL_PALETTE.waterFoam, 5, 2);
      // Lily pad
      px(ctx, 19, 11, '#4eb849', 5, 4);
      px(ctx, 21, 12, '#ff85b3', 2, 2);
      break;
    }
    case 'salmon_cage': {
      px(ctx, 4, 6, PIXEL_PALETTE.waterMid, 24, 20);
      px(ctx, 5, 7, PIXEL_PALETTE.woodMid, 22, 2);
      px(ctx, 5, 23, PIXEL_PALETTE.woodMid, 22, 2);
      px(ctx, 5, 7, PIXEL_PALETTE.woodMid, 2, 18);
      px(ctx, 25, 7, PIXEL_PALETTE.woodMid, 2, 18);
      // Salmon inside
      px(ctx, 9, 13, '#ff7b54', 8, 4);
      px(ctx, 17, 12, '#ff7b54', 2, 6);
      px(ctx, 11, 14, '#ffd1ba', 3, 1);
      px(ctx, 13, 19, '#ff7b54', 7, 3);
      break;
    }
    case 'pearl_oyster': {
      px(ctx, 4, 6, PIXEL_PALETTE.waterDeep, 24, 20);
      // Open clam shell with glowing white pearl
      px(ctx, 8, 11, PIXEL_PALETTE.outline, 16, 12);
      px(ctx, 9, 12, '#9e7bb5', 14, 5);
      px(ctx, 9, 17, '#c7a4de', 14, 5);
      px(ctx, 13, 14, '#ffffff', 6, 5);
      px(ctx, 14, 15, '#d9faff', 2, 2);
      break;
    }
    case 'cow_shed': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight
      );
      // Cute spotted cow peeking in front
      px(ctx, 4, 20, PIXEL_PALETTE.outline, 9, 7);
      px(ctx, 5, 21, '#ffffff', 7, 5);
      px(ctx, 7, 21, '#332924', 3, 3);
      px(ctx, 5, 23, '#ffb3c1', 2, 2);
      break;
    }
    case 'beehive': {
      px(ctx, 9, 26, PIXEL_PALETTE.shadow, 14, 3);
      px(ctx, 9, 7, PIXEL_PALETTE.outline, 14, 20);
      px(ctx, 10, 8, PIXEL_PALETTE.goldMid, 12, 18);
      px(ctx, 11, 9, PIXEL_PALETTE.goldLight, 10, 3);
      px(ctx, 10, 14, PIXEL_PALETTE.goldDark, 12, 2);
      px(ctx, 10, 20, PIXEL_PALETTE.goldDark, 12, 2);
      px(ctx, 14, 21, PIXEL_PALETTE.outline, 4, 5);
      // Tiny bees
      px(ctx, 6, 10, '#ffe642', 3, 2);
      px(ctx, 24, 13, '#ffe642', 3, 2);
      break;
    }

    // ================= PROCESSORS & WORKSHOPS (7) =================
    case 'water_mill': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.cream,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      // Waterwheel on side
      px(ctx, 2, 16, PIXEL_PALETTE.outline, 7, 11);
      px(ctx, 3, 17, PIXEL_PALETTE.woodDark, 5, 9);
      px(ctx, 2, 25, PIXEL_PALETTE.waterLight, 8, 3);
      break;
    }
    case 'bakery': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.brickMid,
        PIXEL_PALETTE.brickLight,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight,
        true
      );
      // Bread sign
      px(ctx, 13, 11, PIXEL_PALETTE.goldLight, 6, 3);
      break;
    }
    case 'smokehouse': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.woodDark,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.roofSlate,
        PIXEL_PALETTE.roofSlateLight,
        true
      );
      break;
    }
    case 'sushi_bar': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.cream,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      // Sushi roll emblem
      px(ctx, 13, 10, '#ffffff', 6, 4);
      px(ctx, 15, 11, '#ff5947', 2, 2);
      break;
    }
    case 'cheese_maker': {
      drawSmallWorkshop(
        ctx,
        PIXEL_PALETTE.cream,
        '#ffffff',
        PIXEL_PALETTE.goldMid,
        PIXEL_PALETTE.goldLight
      );
      break;
    }
    case 'cafe': {
      drawSmallWorkshop(
        ctx,
        '#7d4c32',
        '#a86b48',
        '#4a3228',
        '#6e4b3c',
        true
      );
      // Coffee cup sign
      px(ctx, 13, 10, '#ffffff', 6, 4);
      px(ctx, 14, 9, '#d8e2eb', 4, 1);
      break;
    }
    case 'mana_tower': {
      px(ctx, 8, 26, PIXEL_PALETTE.shadow, 16, 3);
      px(ctx, 9, 10, PIXEL_PALETTE.outline, 14, 17);
      px(ctx, 10, 11, PIXEL_PALETTE.stoneDark, 12, 15);
      px(ctx, 11, 3, PIXEL_PALETTE.manaGlow, 10, 10);
      px(ctx, 14, 5, PIXEL_PALETTE.manaCyan, 4, 6);
      px(ctx, 14, 19, PIXEL_PALETTE.manaCyan, 4, 6);
      break;
    }

    // ================= SUPPORT & BOOSTERS (5) =================
    case 'sprinkler': {
      px(ctx, 11, 23, PIXEL_PALETTE.shadow, 10, 4);
      px(ctx, 12, 13, PIXEL_PALETTE.outline, 8, 12);
      px(ctx, 13, 14, PIXEL_PALETTE.stoneLight, 6, 10);
      px(ctx, 10, 11, PIXEL_PALETTE.goldMid, 12, 3);
      // Water spray arcs
      px(ctx, 5, 8, PIXEL_PALETTE.waterLight, 4, 2);
      px(ctx, 23, 8, PIXEL_PALETTE.waterLight, 4, 2);
      px(ctx, 3, 11, PIXEL_PALETTE.waterFoam, 2, 2);
      px(ctx, 27, 11, PIXEL_PALETTE.waterFoam, 2, 2);
      break;
    }
    case 'scarecrow': {
      px(ctx, 14, 13, PIXEL_PALETTE.woodDark, 4, 15);
      px(ctx, 7, 15, PIXEL_PALETTE.woodMid, 18, 3);
      // Flannel coat
      px(ctx, 11, 14, '#c43b33', 10, 8);
      // Pumpkin head & straw hat
      px(ctx, 12, 7, '#ff881a', 8, 7);
      px(ctx, 10, 5, PIXEL_PALETTE.goldMid, 12, 3);
      px(ctx, 13, 3, PIXEL_PALETTE.goldDark, 6, 2);
      break;
    }
    case 'market_stall': {
      px(ctx, 4, 26, PIXEL_PALETTE.shadow, 24, 3);
      px(ctx, 5, 11, PIXEL_PALETTE.outline, 22, 16);
      px(ctx, 6, 15, PIXEL_PALETTE.woodMid, 20, 11);
      // Red/cream striped awning
      px(ctx, 4, 7, PIXEL_PALETTE.outline, 24, 8);
      for (let x = 5; x < 27; x += 4) {
        px(ctx, x, 8, PIXEL_PALETTE.roofRed, 2, 6);
        px(ctx, x + 2, 8, PIXEL_PALETTE.cream, 2, 6);
      }
      px(ctx, 13, 3, PIXEL_PALETTE.goldMid, 6, 4);
      break;
    }
    case 'compost_bin': {
      px(ctx, 5, 25, PIXEL_PALETTE.shadow, 22, 3);
      px(ctx, 6, 10, PIXEL_PALETTE.outline, 20, 16);
      px(ctx, 7, 11, PIXEL_PALETTE.woodMid, 18, 14);
      px(ctx, 7, 16, PIXEL_PALETTE.woodDark, 18, 2);
      // Rich compost & green sprout on top
      px(ctx, 8, 9, PIXEL_PALETTE.soilDark, 16, 4);
      px(ctx, 14, 5, '#68d658', 4, 5);
      break;
    }
    case 'golden_windmill': {
      px(ctx, 9, 26, PIXEL_PALETTE.shadow, 14, 3);
      px(ctx, 10, 11, PIXEL_PALETTE.outline, 12, 16);
      px(ctx, 11, 12, PIXEL_PALETTE.goldMid, 10, 14);
      px(ctx, 11, 8, PIXEL_PALETTE.roofRed, 10, 4);
      // Golden sails
      px(ctx, 15, 2, PIXEL_PALETTE.woodDark, 2, 20);
      px(ctx, 6, 11, PIXEL_PALETTE.woodDark, 20, 2);
      px(ctx, 17, 3, PIXEL_PALETTE.goldLight, 3, 7);
      px(ctx, 12, 14, PIXEL_PALETTE.goldLight, 3, 7);
      px(ctx, 7, 8, PIXEL_PALETTE.goldLight, 7, 3);
      px(ctx, 18, 13, PIXEL_PALETTE.goldLight, 7, 3);
      break;
    }

    default: {
      // Fallback vibrant pixel crate
      px(ctx, 6, 6, PIXEL_PALETTE.outline, 20, 20);
      px(ctx, 7, 7, PIXEL_PALETTE.woodMid, 18, 18);
      px(ctx, 9, 9, PIXEL_PALETTE.goldLight, 14, 14);
    }
  }

  return canvas;
}

/**
 * Returns a cached 32x32 pixel-art sprite for any of the 25 Farm Keeper puzzle tiles.
 */
export function getPuzzleTileSprite(tileId: string): HTMLCanvasElement {
  const cached = puzzleSpriteCache.get(tileId);
  if (cached) return cached;
  const canvas = buildPuzzleTileCanvas(tileId);
  puzzleSpriteCache.set(tileId, canvas);
  return canvas;
}

/**
 * Returns a cached Data URL of the 32x32 pixel-art sprite for UI shop cards & catalog.
 */
export function getPuzzleTileIconUrl(tileId: string): string {
  const cached = puzzleIconUrlCache.get(tileId);
  if (cached) return cached;
  const url = getPuzzleTileSprite(tileId).toDataURL('image/png');
  puzzleIconUrlCache.set(tileId, url);
  return url;
}
