import type { BuildingType, DepositType } from '../types.ts';

/**
 * Warm, high-contrast pixel-art palette inspired by Stardew Valley, Minecraft, and Terraria.
 */
export const PIXEL_PALETTE = {
  outline: '#2b1d14',
  shadow: 'rgba(43, 29, 20, 0.28)',
  waterDeep: '#2268a8',
  waterMid: '#3388cc',
  waterLight: '#58b4e8',
  waterFoam: '#d8f4ff',
  grassDark: '#47943b',
  grassMid: '#5eb548',
  grassLight: '#82cf55',
  soilDark: '#4e2f1d',
  soilMid: '#684028',
  soilLight: '#855638',
  woodDark: '#5c381f',
  woodMid: '#85532f',
  woodLight: '#b37749',
  stoneDark: '#4a525d',
  stoneMid: '#6d7887',
  stoneLight: '#97a4b5',
  brickDark: '#7a2f24',
  brickMid: '#a84432',
  brickLight: '#cf644c',
  roofRed: '#b83b2e',
  roofRedLight: '#db5a48',
  roofBlue: '#355c96',
  roofBlueLight: '#5184cc',
  roofSlate: '#475063',
  roofSlateLight: '#68758f',
  roofThatch: '#c99b3b',
  roofThatchLight: '#ebbf5b',
  goldDark: '#b37b16',
  goldMid: '#e6ac27',
  goldLight: '#ffe066',
  ironDark: '#3d444d',
  ironMid: '#6e7987',
  ironLight: '#b2bfcf',
  copperMid: '#d97236',
  copperLight: '#f2a15e',
  manaDark: '#2a1c42',
  manaMid: '#55328a',
  manaGlow: '#b56eff',
  manaCyan: '#4cf0ff',
  emberOrange: '#ff6e1a',
  emberYellow: '#ffd147',
  cream: '#fff4d9',
} as const;

const tileCache = new Map<string, HTMLCanvasElement>();
const buildingCache = new Map<BuildingType, HTMLCanvasElement>();
const buildingIconUrlCache = new Map<BuildingType, string>();
const itemCanvasCache = new Map<string, HTMLCanvasElement>();
const itemIconUrlCache = new Map<string, string>();

function createCanvas(size: number): {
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

function drawGrassBase(
  ctx: CanvasRenderingContext2D,
  size: number,
  variant: number
): void {
  px(ctx, 0, 0, PIXEL_PALETTE.grassMid, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const r = hash2d(x, y, variant + 1);
      if (r < 0.22) {
        px(ctx, x, y, PIXEL_PALETTE.grassDark, 2, 2);
      } else if (r > 0.82) {
        px(ctx, x, y, PIXEL_PALETTE.grassLight, 2, 2);
      }
    }
  }
  // Subtle grid border highlight for crisp board readability
  px(ctx, 0, 0, 'rgba(255,255,255,0.08)', size, 1);
  px(ctx, 0, 0, 'rgba(255,255,255,0.08)', 1, size);
  px(ctx, 0, size - 1, 'rgba(0,0,0,0.1)', size, 1);
  px(ctx, size - 1, 0, 'rgba(0,0,0,0.1)', 1, size);
}

function drawRockCluster(
  ctx: CanvasRenderingContext2D,
  oreColor: string,
  oreHighlight: string,
  baseRock: string = PIXEL_PALETTE.stoneMid
): void {
  // Base rocky mound with dark outline
  px(ctx, 6, 12, PIXEL_PALETTE.outline, 20, 14);
  px(ctx, 8, 9, PIXEL_PALETTE.outline, 15, 16);
  px(ctx, 7, 13, PIXEL_PALETTE.stoneDark, 18, 12);
  px(ctx, 9, 10, baseRock, 13, 13);
  px(ctx, 10, 11, PIXEL_PALETTE.stoneLight, 6, 4);

  // Ore veins / nuggets
  px(ctx, 10, 16, oreColor, 4, 4);
  px(ctx, 11, 16, oreHighlight, 2, 2);
  px(ctx, 17, 13, oreColor, 4, 3);
  px(ctx, 18, 13, oreHighlight, 2, 1);
  px(ctx, 15, 20, oreColor, 5, 3);
  px(ctx, 16, 20, oreHighlight, 2, 1);
}

/**
 * Returns a cached 32x32 pixel-art tile sprite for grass ('none') or any of the 13 DepositTypes.
 */
export function getTileSprite(
  deposit: DepositType,
  x: number,
  y: number
): HTMLCanvasElement {
  const variant = deposit === 'none' ? ((x * 3 + y * 5) & 3) : 0;
  const key = `${deposit}:${variant}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const size = 32;
  const { canvas, ctx } = createCanvas(size);

  if (deposit === 'water' || deposit === 'fish_spot') {
    px(ctx, 0, 0, PIXEL_PALETTE.waterMid, size, size);
    for (let py = 0; py < size; py += 2) {
      for (let px0 = 0; px0 < size; px0 += 2) {
        if (hash2d(px0, py, 11) < 0.25) {
          px(ctx, px0, py, PIXEL_PALETTE.waterDeep, 2, 2);
        }
      }
    }
    // Wave highlights
    px(ctx, 4, 6, PIXEL_PALETTE.waterLight, 8, 2);
    px(ctx, 18, 12, PIXEL_PALETTE.waterLight, 9, 2);
    px(ctx, 7, 22, PIXEL_PALETTE.waterLight, 10, 2);
    px(ctx, 20, 26, PIXEL_PALETTE.waterFoam, 4, 1);

    if (deposit === 'fish_spot') {
      // Shimmering fish silhouettes & ripples
      px(ctx, 8, 13, PIXEL_PALETTE.waterFoam, 10, 1);
      px(ctx, 10, 15, '#ff8e53', 6, 3);
      px(ctx, 16, 14, '#ff8e53', 2, 5);
      px(ctx, 11, 16, '#ffd199', 2, 1);
      px(ctx, 17, 20, '#5ce6d0', 5, 3);
      px(ctx, 22, 19, '#5ce6d0', 2, 5);
      px(ctx, 13, 8, PIXEL_PALETTE.waterFoam, 2, 2);
    }
  } else {
    drawGrassBase(ctx, size, variant);

    switch (deposit) {
      case 'none': {
        // Small clover / grass tufts for organic variety
        if (variant === 1) {
          px(ctx, 8, 10, PIXEL_PALETTE.grassLight, 2, 2);
          px(ctx, 21, 22, '#fff08a', 2, 2);
        } else if (variant === 2) {
          px(ctx, 22, 8, PIXEL_PALETTE.grassDark, 2, 2);
          px(ctx, 10, 24, '#ffd1dc', 2, 2);
        } else if (variant === 3) {
          px(ctx, 14, 15, PIXEL_PALETTE.grassLight, 2, 1);
        }
        break;
      }
      case 'fertile_crop': {
        px(ctx, 3, 4, PIXEL_PALETTE.soilDark, 26, 24);
        for (let row = 6; row < 26; row += 5) {
          px(ctx, 5, row, PIXEL_PALETTE.soilMid, 22, 3);
          px(ctx, 5, row + 2, PIXEL_PALETTE.soilLight, 22, 1);
          // Golden wheat / green sprouts
          for (let col = 6; col < 26; col += 4) {
            px(ctx, col, row - 2, '#78cf42', 2, 3);
            px(ctx, col, row - 3, '#f5d142', 2, 1);
          }
        }
        break;
      }
      case 'fruit_grove': {
        // Lush berry & fruit bushes
        for (const [bx, by, fruit] of [
          [7, 7, '#ff4d4d'],
          [17, 9, '#ff9e2c'],
          [10, 18, '#ff4d4d'],
          [19, 19, '#ffd23f'],
        ] as const) {
          px(ctx, bx, by, '#275e2b', 9, 8);
          px(ctx, bx + 1, by + 1, '#419640', 7, 6);
          px(ctx, bx + 2, by + 2, fruit, 2, 2);
          px(ctx, bx + 5, by + 4, fruit, 2, 2);
        }
        break;
      }
      case 'pasture_land': {
        // Lush meadow with wildflowers & hay tuft
        for (const [fx, fy, fc] of [
          [6, 8, '#ffffff'],
          [22, 7, '#ffe066'],
          [10, 21, '#ffd1dc'],
          [24, 22, '#ffffff'],
          [15, 14, '#ffe066'],
        ] as const) {
          px(ctx, fx, fy, fc, 3, 3);
          px(ctx, fx + 1, fy + 1, '#ff9f1c', 1, 1);
        }
        px(ctx, 18, 15, PIXEL_PALETTE.roofThatch, 6, 4);
        px(ctx, 19, 15, PIXEL_PALETTE.roofThatchLight, 4, 2);
        break;
      }
      case 'forest': {
        // Two layered pixel pine/oak trees
        for (const [tx, ty] of [
          [7, 5],
          [17, 11],
        ] as const) {
          px(ctx, tx + 3, ty + 10, PIXEL_PALETTE.woodDark, 4, 6);
          px(ctx, tx, ty + 4, '#1e4d23', 10, 8);
          px(ctx, tx + 1, ty + 1, '#2f7a34', 8, 8);
          px(ctx, tx + 2, ty, '#4ea649', 6, 4);
        }
        break;
      }
      case 'bamboo_grove': {
        // Tall segmented green bamboo stalks
        for (const [bx, bh] of [
          [7, 22],
          [14, 24],
          [21, 20],
        ] as const) {
          px(ctx, bx, 28 - bh, '#357a38', 3, bh);
          px(ctx, bx + 1, 28 - bh, '#7bd959', 1, bh);
          for (let seg = 28 - bh + 4; seg < 27; seg += 5) {
            px(ctx, bx, seg, '#224f24', 3, 1);
          }
          px(ctx, bx + 3, 28 - bh + 2, '#62c445', 3, 2);
        }
        break;
      }
      case 'stone_ore': {
        drawRockCluster(ctx, PIXEL_PALETTE.stoneLight, '#dce4ed');
        break;
      }
      case 'coal_ore': {
        drawRockCluster(ctx, '#1f2229', '#4a505c');
        break;
      }
      case 'iron_ore': {
        drawRockCluster(ctx, '#d47444', '#f5b382');
        break;
      }
      case 'copper_ore': {
        drawRockCluster(ctx, PIXEL_PALETTE.copperMid, '#5cd6b8');
        break;
      }
      case 'gold_ore': {
        drawRockCluster(ctx, PIXEL_PALETTE.goldMid, PIXEL_PALETTE.goldLight);
        break;
      }
      case 'mana_vein': {
        drawRockCluster(
          ctx,
          PIXEL_PALETTE.manaGlow,
          PIXEL_PALETTE.manaCyan,
          PIXEL_PALETTE.manaDark
        );
        // Crystal spires
        px(ctx, 13, 5, PIXEL_PALETTE.manaGlow, 4, 8);
        px(ctx, 14, 6, PIXEL_PALETTE.manaCyan, 2, 5);
        break;
      }
    }
  }

  tileCache.set(key, canvas);
  return canvas;
}

function drawCabin(
  ctx: CanvasRenderingContext2D,
  wall: string,
  wallLight: string,
  roof: string,
  roofLight: string,
  hasChimney = false
): void {
  // Drop shadow
  px(ctx, 4, 26, PIXEL_PALETTE.shadow, 24, 3);
  // Outer outline
  px(ctx, 5, 12, PIXEL_PALETTE.outline, 22, 16);
  // Walls
  px(ctx, 6, 15, wall, 20, 12);
  px(ctx, 6, 15, wallLight, 20, 2);
  // Roof
  px(ctx, 4, 8, PIXEL_PALETTE.outline, 24, 8);
  px(ctx, 5, 9, roof, 22, 6);
  px(ctx, 7, 7, roofLight, 18, 3);
  // Door & window
  px(ctx, 13, 19, PIXEL_PALETTE.woodDark, 6, 8);
  px(ctx, 14, 20, PIXEL_PALETTE.woodMid, 4, 7);
  px(ctx, 8, 18, '#ffe98a', 3, 3);
  px(ctx, 21, 18, '#ffe98a', 3, 3);

  if (hasChimney) {
    px(ctx, 20, 4, PIXEL_PALETTE.outline, 5, 6);
    px(ctx, 21, 5, PIXEL_PALETTE.brickMid, 3, 5);
    px(ctx, 21, 2, '#d8dde6', 2, 2);
  }
}

function buildBuildingCanvas(type: BuildingType): HTMLCanvasElement {
  const size = 32;
  const { canvas, ctx } = createCanvas(size);

  switch (type) {
    case 'trade_center': {
      // Grand central market pavilion with striped awning & gold coin crest
      px(ctx, 3, 27, PIXEL_PALETTE.shadow, 26, 3);
      px(ctx, 4, 11, PIXEL_PALETTE.outline, 24, 17);
      px(ctx, 5, 15, PIXEL_PALETTE.woodMid, 22, 12);
      // Striped red/cream awning
      px(ctx, 3, 7, PIXEL_PALETTE.outline, 26, 9);
      for (let x = 4; x < 28; x += 4) {
        px(ctx, x, 8, PIXEL_PALETTE.roofRed, 2, 7);
        px(ctx, x + 2, 8, PIXEL_PALETTE.cream, 2, 7);
      }
      // Market counter & crates
      px(ctx, 7, 20, PIXEL_PALETTE.woodDark, 18, 3);
      px(ctx, 8, 17, '#ff6b4a', 4, 3);
      px(ctx, 14, 17, '#ffd23f', 4, 3);
      px(ctx, 20, 17, '#62c445', 4, 3);
      // Gold coin emblem on roof
      px(ctx, 13, 3, PIXEL_PALETTE.outline, 6, 6);
      px(ctx, 14, 4, PIXEL_PALETTE.goldMid, 4, 4);
      px(ctx, 15, 5, PIXEL_PALETTE.goldLight, 2, 2);
      break;
    }
    case 'logistics_hub': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.ironMid,
        PIXEL_PALETTE.ironLight,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      // Speed chevron emblem
      px(ctx, 12, 10, PIXEL_PALETTE.goldLight, 8, 2);
      px(ctx, 14, 12, PIXEL_PALETTE.goldMid, 4, 2);
      break;
    }
    case 'wind_mill_power': {
      px(ctx, 10, 26, PIXEL_PALETTE.shadow, 12, 3);
      px(ctx, 11, 12, PIXEL_PALETTE.outline, 10, 15);
      px(ctx, 12, 13, PIXEL_PALETTE.cream, 8, 13);
      px(ctx, 12, 9, PIXEL_PALETTE.roofBlue, 8, 4);
      // Spinning blades
      px(ctx, 15, 2, PIXEL_PALETTE.woodDark, 2, 20);
      px(ctx, 6, 11, PIXEL_PALETTE.woodDark, 20, 2);
      px(ctx, 17, 3, '#ffffff', 3, 7);
      px(ctx, 12, 14, '#ffffff', 3, 7);
      px(ctx, 7, 8, '#ffffff', 7, 3);
      px(ctx, 18, 13, '#ffffff', 7, 3);
      break;
    }
    case 'steam_plant': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.brickMid,
        PIXEL_PALETTE.brickLight,
        PIXEL_PALETTE.ironDark,
        PIXEL_PALETTE.ironMid,
        true
      );
      px(ctx, 8, 4, PIXEL_PALETTE.ironDark, 4, 8);
      px(ctx, 8, 1, '#e6edf5', 4, 3);
      break;
    }
    case 'mana_generator': {
      px(ctx, 7, 26, PIXEL_PALETTE.shadow, 18, 3);
      px(ctx, 8, 14, PIXEL_PALETTE.outline, 16, 13);
      px(ctx, 9, 15, PIXEL_PALETTE.manaDark, 14, 11);
      px(ctx, 12, 4, PIXEL_PALETTE.manaGlow, 8, 12);
      px(ctx, 14, 6, PIXEL_PALETTE.manaCyan, 4, 8);
      break;
    }
    case 'fishery_dock': {
      px(ctx, 4, 18, PIXEL_PALETTE.woodDark, 24, 10);
      px(ctx, 5, 19, PIXEL_PALETTE.woodLight, 22, 6);
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      break;
    }
    case 'aquaculture_cage': {
      px(ctx, 5, 8, PIXEL_PALETTE.woodMid, 22, 18);
      px(ctx, 7, 10, PIXEL_PALETTE.waterLight, 18, 14);
      px(ctx, 10, 14, '#ff8e53', 5, 3);
      px(ctx, 16, 18, '#ffd147', 5, 3);
      break;
    }
    case 'salt_pan': {
      px(ctx, 4, 8, PIXEL_PALETTE.stoneDark, 24, 18);
      px(ctx, 6, 10, '#f4f7fc', 20, 14);
      px(ctx, 9, 13, '#dce8f5', 6, 4);
      px(ctx, 17, 17, '#ffffff', 5, 4);
      break;
    }
    case 'farm_plot': {
      px(ctx, 3, 6, PIXEL_PALETTE.soilDark, 26, 20);
      for (let y = 8; y < 24; y += 5) {
        px(ctx, 5, y, PIXEL_PALETTE.soilMid, 22, 3);
        for (let x = 6; x < 26; x += 4) {
          px(ctx, x, y - 2, '#69c93e', 2, 3);
          px(ctx, x, y - 3, '#f7d54a', 2, 1);
        }
      }
      break;
    }
    case 'orchard': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        '#3a8c38',
        '#62bd4e'
      );
      px(ctx, 8, 9, '#ff4d4d', 3, 3);
      px(ctx, 19, 10, '#ff9f2e', 3, 3);
      break;
    }
    case 'pasture': {
      px(ctx, 4, 8, PIXEL_PALETTE.grassMid, 24, 18);
      px(ctx, 4, 8, PIXEL_PALETTE.woodLight, 24, 2);
      px(ctx, 4, 24, PIXEL_PALETTE.woodLight, 24, 2);
      px(ctx, 4, 8, PIXEL_PALETTE.woodLight, 2, 18);
      px(ctx, 26, 8, PIXEL_PALETTE.woodLight, 2, 18);
      // Cute voxel sheep
      px(ctx, 11, 14, '#fffdf5', 10, 7);
      px(ctx, 9, 15, '#3a322d', 3, 4);
      break;
    }
    case 'lumber_hut':
    case 'bamboo_camp': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofThatch,
        PIXEL_PALETTE.roofThatchLight
      );
      const logC = type === 'bamboo_camp' ? '#62c445' : PIXEL_PALETTE.woodDark;
      px(ctx, 21, 22, logC, 6, 4);
      break;
    }
    case 'quarry_hut':
    case 'coal_mine':
    case 'iron_mine':
    case 'copper_mine':
    case 'gold_mine': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.stoneMid,
        PIXEL_PALETTE.stoneLight,
        PIXEL_PALETTE.roofSlate,
        PIXEL_PALETTE.roofSlateLight
      );
      const accent =
        type === 'coal_mine'
          ? '#22262e'
          : type === 'iron_mine'
            ? '#d47444'
            : type === 'copper_mine'
              ? PIXEL_PALETTE.copperMid
              : type === 'gold_mine'
                ? PIXEL_PALETTE.goldLight
                : PIXEL_PALETTE.stoneLight;
      px(ctx, 7, 21, accent, 5, 5);
      break;
    }
    case 'water_pump': {
      px(ctx, 7, 14, PIXEL_PALETTE.stoneMid, 18, 13);
      px(ctx, 10, 6, PIXEL_PALETTE.waterMid, 12, 10);
      px(ctx, 13, 8, PIXEL_PALETTE.waterFoam, 6, 3);
      break;
    }
    case 'mana_well': {
      px(ctx, 6, 14, PIXEL_PALETTE.stoneDark, 20, 13);
      px(ctx, 9, 16, PIXEL_PALETTE.manaCyan, 14, 6);
      px(ctx, 13, 5, PIXEL_PALETTE.manaGlow, 6, 10);
      break;
    }
    case 'sawmill': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight
      );
      // Sawblade
      px(ctx, 22, 16, PIXEL_PALETTE.ironLight, 6, 6);
      px(ctx, 24, 18, PIXEL_PALETTE.ironDark, 2, 2);
      break;
    }
    case 'stone_mason': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.stoneMid,
        PIXEL_PALETTE.stoneLight,
        PIXEL_PALETTE.roofSlate,
        PIXEL_PALETTE.roofSlateLight
      );
      break;
    }
    case 'grain_mill': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.cream,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight
      );
      px(ctx, 15, 2, PIXEL_PALETTE.woodDark, 2, 16);
      px(ctx, 8, 9, PIXEL_PALETTE.woodDark, 16, 2);
      break;
    }
    case 'furnace':
    case 'kiln':
    case 'forge': {
      drawCabin(
        ctx,
        type === 'kiln' ? PIXEL_PALETTE.brickMid : PIXEL_PALETTE.stoneDark,
        type === 'kiln' ? PIXEL_PALETTE.brickLight : PIXEL_PALETTE.stoneMid,
        PIXEL_PALETTE.roofSlate,
        PIXEL_PALETTE.roofSlateLight,
        true
      );
      // Glowing orange hearth
      px(ctx, 12, 20, PIXEL_PALETTE.emberOrange, 8, 6);
      px(ctx, 14, 21, PIXEL_PALETTE.emberYellow, 4, 4);
      break;
    }
    case 'bakery': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.brickMid,
        PIXEL_PALETTE.brickLight,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight,
        true
      );
      break;
    }
    case 'kitchen':
    case 'smokehouse': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofSlate,
        PIXEL_PALETTE.roofSlateLight,
        true
      );
      break;
    }
    case 'seafood_bar': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.cream,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      break;
    }
    case 'tailor': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.cream,
        '#ffffff',
        '#b83b7a',
        '#de5ca0'
      );
      break;
    }
    case 'apothecary': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.brickMid,
        PIXEL_PALETTE.brickLight,
        '#3a8c4e',
        '#59ba6d'
      );
      px(ctx, 22, 20, '#59ff7a', 4, 5);
      break;
    }
    case 'paper_mill':
    case 'workshop': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodLight,
        PIXEL_PALETTE.roofRed,
        PIXEL_PALETTE.roofRedLight
      );
      break;
    }
    case 'academy': {
      drawCabin(
        ctx,
        PIXEL_PALETTE.stoneMid,
        PIXEL_PALETTE.stoneLight,
        PIXEL_PALETTE.roofBlue,
        PIXEL_PALETTE.roofBlueLight
      );
      px(ctx, 14, 3, PIXEL_PALETTE.goldLight, 4, 4);
      break;
    }
    case 'mana_recharger': {
      px(ctx, 6, 15, PIXEL_PALETTE.stoneDark, 20, 12);
      px(ctx, 11, 4, PIXEL_PALETTE.manaGlow, 10, 14);
      px(ctx, 14, 6, PIXEL_PALETTE.manaCyan, 4, 9);
      break;
    }
  }

  return canvas;
}

/**
 * Returns a cached 32x32 pixel-art sprite for any BuildingType.
 */
export function getBuildingSprite(type: BuildingType): HTMLCanvasElement {
  const cached = buildingCache.get(type);
  if (cached) return cached;
  const canvas = buildBuildingCanvas(type);
  buildingCache.set(type, canvas);
  return canvas;
}

/**
 * Optional helper returning a Data URL for a 32x32 building sprite (useful for UI cards).
 */
export function getBuildingIconDataUrl(type: BuildingType): string {
  const cached = buildingIconUrlCache.get(type);
  if (cached) return cached;
  const url = getBuildingSprite(type).toDataURL('image/png');
  buildingIconUrlCache.set(type, url);
  return url;
}

function buildItemCanvas(
  itemId: string,
  color: string,
  accentColor?: string
): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(16);
  const id = itemId.toLowerCase();
  const main = color || '#d4a359';
  const accent = accentColor || '#fff2c2';
  const dark = PIXEL_PALETTE.outline;

  const dot = (x: number, y: number, c: string, w = 1, h = 1) =>
    px(ctx, x, y, c, w, h);

  if (
    id.includes('fish') ||
    id.includes('salmon') ||
    id.includes('shrimp') ||
    id.includes('crab') ||
    id.includes('sushi')
  ) {
    dot(4, 5, dark, 7, 6);
    dot(11, 4, dark, 3, 8);
    dot(3, 6, dark, 2, 4);
    dot(4, 6, main, 7, 4);
    dot(11, 5, accent, 2, 6);
    dot(6, 7, accent, 3, 2);
    dot(5, 7, dark, 1, 1);
  } else if (
    id.includes('potion') ||
    id.includes('ink') ||
    id.includes('bottle') ||
    id.includes('extract') ||
    id.includes('juice') ||
    id.includes('smoothie') ||
    id.includes('water') ||
    id.includes('soup')
  ) {
    dot(6, 2, dark, 4, 2);
    dot(7, 3, accent, 2, 1);
    dot(6, 4, dark, 4, 2);
    dot(4, 6, dark, 8, 8);
    dot(5, 7, main, 6, 6);
    dot(6, 8, accent, 2, 3);
  } else if (
    id.includes('mana') ||
    id.includes('crystal') ||
    id.includes('pearl') ||
    id.includes('gem')
  ) {
    dot(7, 2, dark, 2, 12);
    dot(5, 4, dark, 6, 8);
    dot(4, 6, dark, 8, 4);
    dot(6, 4, main, 4, 8);
    dot(5, 6, main, 6, 4);
    dot(7, 5, accent, 2, 5);
    dot(7, 4, '#ffffff', 1, 2);
  } else if (
    id.includes('ingot') ||
    id.includes('brick') ||
    id.includes('cheese') ||
    id.includes('butter') ||
    id.includes('plank')
  ) {
    dot(3, 5, dark, 10, 6);
    dot(4, 6, main, 8, 4);
    dot(5, 6, accent, 6, 1);
    dot(4, 9, dark, 8, 1);
  } else if (
    id.includes('ore') ||
    id.includes('stone') ||
    id.includes('coal') ||
    id.includes('salt') ||
    id.includes('clay') ||
    id.includes('sand')
  ) {
    dot(4, 4, dark, 8, 8);
    dot(3, 6, dark, 10, 5);
    dot(5, 5, main, 6, 6);
    dot(4, 7, main, 8, 3);
    dot(6, 6, accent, 2, 2);
    dot(9, 8, accent, 2, 2);
  } else if (id.includes('wood') || id.includes('log') || id.includes('bamboo')) {
    dot(3, 4, dark, 10, 8);
    dot(4, 5, main, 8, 6);
    dot(4, 6, accent, 2, 4);
    dot(7, 6, dark, 4, 1);
    dot(7, 9, dark, 4, 1);
  } else if (
    id.includes('book') ||
    id.includes('scroll') ||
    id.includes('paper') ||
    id.includes('manual') ||
    id.includes('tome')
  ) {
    dot(3, 3, dark, 10, 10);
    dot(4, 4, main, 8, 8);
    dot(5, 4, accent, 1, 8);
    dot(7, 6, accent, 4, 2);
  } else if (
    id.includes('bread') ||
    id.includes('pie') ||
    id.includes('cake') ||
    id.includes('bento') ||
    id.includes('platter')
  ) {
    dot(3, 5, dark, 10, 7);
    dot(4, 4, dark, 8, 2);
    dot(4, 6, main, 8, 5);
    dot(5, 5, accent, 6, 2);
  } else if (
    id.includes('cloth') ||
    id.includes('wool') ||
    id.includes('cloak') ||
    id.includes('suit') ||
    id.includes('dress') ||
    id.includes('leather')
  ) {
    dot(3, 4, dark, 10, 8);
    dot(4, 5, main, 8, 6);
    dot(5, 6, accent, 6, 2);
    dot(5, 9, accent, 4, 1);
  } else if (
    id.includes('wheat') ||
    id.includes('rice') ||
    id.includes('herb') ||
    id.includes('tea') ||
    id.includes('kelp') ||
    id.includes('sugarcane')
  ) {
    dot(7, 3, dark, 2, 10);
    dot(5, 5, dark, 6, 6);
    dot(7, 4, main, 2, 8);
    dot(5, 5, accent, 2, 2);
    dot(9, 7, accent, 2, 2);
    dot(5, 9, main, 2, 2);
  } else {
    dot(4, 4, dark, 8, 8);
    dot(3, 6, dark, 10, 4);
    dot(5, 5, main, 6, 6);
    dot(4, 6, main, 8, 4);
    dot(6, 5, accent, 2, 2);
    dot(7, 3, '#4e9c46', 2, 2);
  }

  return canvas;
}

/**
 * Returns a cached 16x16 pixel-art HTMLCanvasElement for CanvasRenderer moving packets.
 */
export function getItemCanvas(
  itemId: string,
  color: string,
  accentColor?: string
): HTMLCanvasElement {
  const key = `${itemId}|${color}|${accentColor ?? ''}`;
  const cached = itemCanvasCache.get(key);
  if (cached) return cached;

  const canvas = buildItemCanvas(itemId, color, accentColor);
  itemCanvasCache.set(key, canvas);
  return canvas;
}

/**
 * Returns a cached 16x16 pixel-art Data URL for UI display.
 */
export function getItemIconDataUrl(
  itemId: string,
  color: string,
  accentColor?: string
): string {
  const key = `${itemId}|${color}|${accentColor ?? ''}`;
  const cached = itemIconUrlCache.get(key);
  if (cached) return cached;

  const dataUrl = getItemCanvas(itemId, color, accentColor).toDataURL('image/png');
  itemIconUrlCache.set(key, dataUrl);
  return dataUrl;
}
