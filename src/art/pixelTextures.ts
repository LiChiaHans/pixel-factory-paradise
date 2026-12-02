import * as THREE from 'three';
import type { EntityStatus, TerrainType } from '../types.ts';

/**
 * Warm, high-contrast pixel-art palette inspired by Stardew Valley, Minecraft, and Terraria.
 */
export const PIXEL_PALETTE = {
  outline: '#2b1d14',
  waterDeep: '#2268a8',
  waterMid: '#3388cc',
  waterLight: '#58b4e8',
  waterFoam: '#d8f4ff',
  sandDark: '#c9a25e',
  sandMid: '#e8c77b',
  sandLight: '#f7dfa0',
  grassDark: '#3f8a36',
  grassMid: '#58ab42',
  grassLight: '#82cf55',
  fertileDark: '#4e2f1d',
  fertileMid: '#684028',
  fertileLight: '#825436',
  dirtDark: '#593722',
  dirtMid: '#784c30',
  dirtLight: '#966442',
  hillDark: '#4f7a38',
  hillMid: '#6b9648',
  hillLight: '#8cb35b',
  rockDark: '#4a525d',
  rockMid: '#687382',
  rockLight: '#8e9bab',
  forestDark: '#265c29',
  forestMid: '#347835',
  forestLight: '#4e9c46',
  manaDark: '#2a1c42',
  manaMid: '#4c2c7a',
  manaGlow: '#a95eff',
  manaCyan: '#4cf0ff',
  woodDark: '#5c381f',
  woodMid: '#85532f',
  woodLight: '#b07446',
  brickDark: '#7a2f24',
  brickMid: '#a84432',
  brickLight: '#cf644c',
  roofRed: '#b83b2e',
  roofRedLight: '#d95745',
  roofBlue: '#355c96',
  roofBlueLight: '#4e80c4',
  roofSlate: '#475063',
  roofSlateLight: '#64718a',
  roofThatch: '#c99b3b',
  roofThatchLight: '#e6bc5a',
  ironDark: '#3d444d',
  ironMid: '#6e7987',
  ironLight: '#a6b3c2',
  goldDark: '#b37b16',
  goldMid: '#e6ac27',
  goldLight: '#ffe066',
  emberOrange: '#ff6e1a',
  emberYellow: '#ffd147',
  pipeBlue: '#2874b8',
  pipeCyan: '#58b8f0',
} as const;

const textureCache = new Map<string, THREE.CanvasTexture>();
const itemIconDataUrlCache = new Map<string, string>();
const statusTextureCache = new Map<EntityStatus, THREE.CanvasTexture>();

function createPixelCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for pixel texture');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random helper for crisp repeatable pixel noise. */
function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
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

function fillNoiseTile(
  ctx: CanvasRenderingContext2D,
  size: number,
  colors: [string, string, string],
  seed: number
): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = hash2d(x, y, seed);
      const color = r < 0.2 ? colors[0] : r < 0.8 ? colors[1] : colors[2];
      px(ctx, x, y, color);
    }
  }
}

export type PixelTextureKey =
  | TerrainType
  | 'dirt_side'
  | 'rock_side'
  | 'wood_wall'
  | 'stone_wall'
  | 'brick_wall'
  | 'roof_red'
  | 'roof_blue'
  | 'roof_slate'
  | 'roof_thatch'
  | 'farm_soil'
  | 'orchard_foliage'
  | 'fishery_plank'
  | 'crystal_mana'
  | 'chute'
  | 'belt_wood'
  | 'belt_iron'
  | 'belt_mana'
  | 'pipe';

function drawArrowPattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  bg: string,
  rail: string,
  arrow: string,
  accent: string
): void {
  px(ctx, 0, 0, bg, size, size);
  // Side rails
  px(ctx, 0, 0, rail, 2, size);
  px(ctx, size - 2, 0, rail, 2, size);
  // Subtle slat lines
  for (let y = 0; y < size; y += 4) {
    px(ctx, 2, y, accent, size - 4, 1);
  }
  // Upward-pointing pixel chevrons (North = -Z in Three.js = top of UV)
  const cx = size / 2;
  const drawChevron = (tipY: number) => {
    px(ctx, cx - 1, tipY, arrow, 2, 1);
    px(ctx, cx - 2, tipY + 1, arrow, 4, 1);
    px(ctx, cx - 3, tipY + 2, arrow, 2, 1);
    px(ctx, cx + 1, tipY + 2, arrow, 2, 1);
    px(ctx, cx - 4, tipY + 3, arrow, 2, 1);
    px(ctx, cx + 2, tipY + 3, arrow, 2, 1);
  };
  drawChevron(2);
  drawChevron(9);
}

function buildTexture(key: string): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = createPixelCanvas(size);

  switch (key) {
    case 'water': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.waterDeep, PIXEL_PALETTE.waterMid, PIXEL_PALETTE.waterMid],
        1
      );
      // Pixel wave highlights
      px(ctx, 2, 3, PIXEL_PALETTE.waterLight, 4, 1);
      px(ctx, 9, 6, PIXEL_PALETTE.waterLight, 5, 1);
      px(ctx, 4, 11, PIXEL_PALETTE.waterLight, 5, 1);
      px(ctx, 11, 13, PIXEL_PALETTE.waterFoam, 2, 1);
      px(ctx, 3, 3, PIXEL_PALETTE.waterFoam, 1, 1);
      break;
    }
    case 'beach': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.sandDark, PIXEL_PALETTE.sandMid, PIXEL_PALETTE.sandLight],
        2
      );
      px(ctx, 5, 4, PIXEL_PALETTE.sandLight, 2, 1);
      px(ctx, 11, 10, PIXEL_PALETTE.sandDark, 2, 1);
      break;
    }
    case 'grass': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.grassDark, PIXEL_PALETTE.grassMid, PIXEL_PALETTE.grassLight],
        3
      );
      // Tiny clover/flower pixels
      px(ctx, 3, 5, '#ffe875', 1, 1);
      px(ctx, 12, 11, '#fff3b8', 1, 1);
      break;
    }
    case 'fertile': {
      px(ctx, 0, 0, PIXEL_PALETTE.fertileMid, size, size);
      for (let x = 1; x < size; x += 4) {
        px(ctx, x, 0, PIXEL_PALETTE.fertileDark, 1, size);
        px(ctx, x + 1, 0, PIXEL_PALETTE.fertileLight, 1, size);
      }
      break;
    }
    case 'hill': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.hillDark, PIXEL_PALETTE.hillMid, PIXEL_PALETTE.hillLight],
        4
      );
      px(ctx, 2, 2, PIXEL_PALETTE.rockLight, 2, 1);
      px(ctx, 10, 12, PIXEL_PALETTE.rockMid, 2, 1);
      break;
    }
    case 'rock': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.rockDark, PIXEL_PALETTE.rockMid, PIXEL_PALETTE.rockLight],
        5
      );
      // Cracks
      px(ctx, 4, 3, PIXEL_PALETTE.rockDark, 3, 1);
      px(ctx, 7, 4, PIXEL_PALETTE.rockDark, 1, 3);
      px(ctx, 10, 10, PIXEL_PALETTE.rockLight, 3, 1);
      break;
    }
    case 'forest': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.forestDark, PIXEL_PALETTE.forestMid, PIXEL_PALETTE.forestLight],
        6
      );
      px(ctx, 6, 7, PIXEL_PALETTE.woodMid, 2, 2);
      px(ctx, 12, 3, PIXEL_PALETTE.grassLight, 1, 1);
      break;
    }
    case 'mana_vein': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.manaDark, PIXEL_PALETTE.rockDark, PIXEL_PALETTE.manaMid],
        7
      );
      // Glowing crystal veins
      px(ctx, 2, 4, PIXEL_PALETTE.manaGlow, 3, 1);
      px(ctx, 5, 5, PIXEL_PALETTE.manaCyan, 2, 1);
      px(ctx, 9, 10, PIXEL_PALETTE.manaGlow, 4, 1);
      px(ctx, 11, 9, PIXEL_PALETTE.manaCyan, 1, 2);
      break;
    }
    case 'dirt_side': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.dirtDark, PIXEL_PALETTE.dirtMid, PIXEL_PALETTE.dirtLight],
        8
      );
      px(ctx, 0, 0, PIXEL_PALETTE.grassDark, size, 2);
      px(ctx, 0, 2, PIXEL_PALETTE.grassMid, 4, 1);
      px(ctx, 7, 2, PIXEL_PALETTE.grassMid, 5, 1);
      break;
    }
    case 'rock_side': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.rockDark, PIXEL_PALETTE.rockMid, PIXEL_PALETTE.rockLight],
        9
      );
      for (let y = 4; y < size; y += 6) {
        px(ctx, 0, y, PIXEL_PALETTE.rockDark, size, 1);
      }
      break;
    }
    case 'wood_wall': {
      px(ctx, 0, 0, PIXEL_PALETTE.woodMid, size, size);
      for (let y = 0; y < size; y += 4) {
        px(ctx, 0, y, PIXEL_PALETTE.woodDark, size, 1);
        px(ctx, 0, y + 1, PIXEL_PALETTE.woodLight, size, 1);
      }
      px(ctx, 7, 0, PIXEL_PALETTE.woodDark, 1, 8);
      px(ctx, 14, 8, PIXEL_PALETTE.woodDark, 1, 8);
      break;
    }
    case 'stone_wall': {
      px(ctx, 0, 0, PIXEL_PALETTE.rockMid, size, size);
      for (let y = 0; y < size; y += 4) {
        px(ctx, 0, y, PIXEL_PALETTE.rockDark, size, 1);
        const offset = (y / 4) % 2 === 0 ? 0 : 4;
        px(ctx, offset, y, PIXEL_PALETTE.rockDark, 1, 4);
        px(ctx, offset + 8, y, PIXEL_PALETTE.rockDark, 1, 4);
        px(ctx, 1, y + 1, PIXEL_PALETTE.rockLight, 6, 1);
      }
      break;
    }
    case 'brick_wall': {
      px(ctx, 0, 0, PIXEL_PALETTE.brickMid, size, size);
      for (let y = 0; y < size; y += 4) {
        px(ctx, 0, y, '#d9cfc1', size, 1);
        const off = (y / 4) % 2 === 0 ? 0 : 4;
        px(ctx, off, y, '#d9cfc1', 1, 4);
        px(ctx, off + 8, y, '#d9cfc1', 1, 4);
      }
      break;
    }
    case 'roof_red': {
      px(ctx, 0, 0, PIXEL_PALETTE.roofRed, size, size);
      for (let y = 0; y < size; y += 3) {
        px(ctx, 0, y, PIXEL_PALETTE.brickDark, size, 1);
        px(ctx, (y % 2) * 2, y + 1, PIXEL_PALETTE.roofRedLight, 4, 1);
      }
      break;
    }
    case 'roof_blue': {
      px(ctx, 0, 0, PIXEL_PALETTE.roofBlue, size, size);
      for (let y = 0; y < size; y += 3) {
        px(ctx, 0, y, '#233c63', size, 1);
        px(ctx, (y % 2) * 2, y + 1, PIXEL_PALETTE.roofBlueLight, 5, 1);
      }
      break;
    }
    case 'roof_slate': {
      px(ctx, 0, 0, PIXEL_PALETTE.roofSlate, size, size);
      for (let y = 0; y < size; y += 4) {
        px(ctx, 0, y, '#2e3440', size, 1);
        px(ctx, 2, y + 1, PIXEL_PALETTE.roofSlateLight, 4, 1);
      }
      break;
    }
    case 'roof_thatch': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.goldDark, PIXEL_PALETTE.roofThatch, PIXEL_PALETTE.roofThatchLight],
        10
      );
      for (let x = 0; x < size; x += 2) {
        px(ctx, x, 0, PIXEL_PALETTE.roofThatchLight, 1, size);
      }
      break;
    }
    case 'farm_soil': {
      px(ctx, 0, 0, PIXEL_PALETTE.fertileDark, size, size);
      for (let y = 1; y < size; y += 4) {
        px(ctx, 0, y, PIXEL_PALETTE.fertileMid, size, 2);
        px(ctx, 0, y + 2, PIXEL_PALETTE.fertileLight, size, 1);
      }
      break;
    }
    case 'orchard_foliage': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.forestDark, PIXEL_PALETTE.grassMid, PIXEL_PALETTE.grassLight],
        11
      );
      px(ctx, 3, 4, '#ff4d4d', 2, 2);
      px(ctx, 10, 9, '#ff9f2e', 2, 2);
      px(ctx, 6, 12, '#ff4d4d', 2, 2);
      break;
    }
    case 'fishery_plank': {
      px(ctx, 0, 0, PIXEL_PALETTE.woodMid, size, size);
      for (let x = 0; x < size; x += 4) {
        px(ctx, x, 0, PIXEL_PALETTE.woodDark, 1, size);
        px(ctx, x + 1, 0, PIXEL_PALETTE.woodLight, 1, size);
      }
      break;
    }
    case 'crystal_mana': {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.manaMid, PIXEL_PALETTE.manaGlow, PIXEL_PALETTE.manaCyan],
        12
      );
      px(ctx, 3, 3, '#ffffff', 2, 2);
      px(ctx, 10, 10, PIXEL_PALETTE.manaCyan, 3, 3);
      break;
    }
    case 'chute': {
      drawArrowPattern(
        ctx,
        size,
        PIXEL_PALETTE.woodMid,
        PIXEL_PALETTE.woodDark,
        PIXEL_PALETTE.goldLight,
        PIXEL_PALETTE.woodLight
      );
      break;
    }
    case 'belt_wood': {
      drawArrowPattern(
        ctx,
        size,
        '#734b2c',
        PIXEL_PALETTE.woodDark,
        '#f7d26a',
        '#57371e'
      );
      break;
    }
    case 'belt_iron': {
      drawArrowPattern(
        ctx,
        size,
        PIXEL_PALETTE.ironDark,
        PIXEL_PALETTE.ironMid,
        '#ffe066',
        PIXEL_PALETTE.ironMid
      );
      break;
    }
    case 'belt_mana': {
      drawArrowPattern(
        ctx,
        size,
        PIXEL_PALETTE.manaDark,
        PIXEL_PALETTE.manaGlow,
        PIXEL_PALETTE.manaCyan,
        PIXEL_PALETTE.manaMid
      );
      break;
    }
    case 'pipe': {
      px(ctx, 0, 0, PIXEL_PALETTE.pipeBlue, size, size);
      px(ctx, 0, 0, '#184e82', 2, size);
      px(ctx, size - 2, 0, '#184e82', 2, size);
      px(ctx, 5, 0, PIXEL_PALETTE.pipeCyan, 3, size);
      px(ctx, 6, 3, '#d8f4ff', 2, 3);
      px(ctx, 6, 10, '#d8f4ff', 2, 3);
      break;
    }
    default: {
      fillNoiseTile(
        ctx,
        size,
        [PIXEL_PALETTE.woodDark, PIXEL_PALETTE.woodMid, PIXEL_PALETTE.woodLight],
        99
      );
    }
  }

  return finalizeTexture(canvas);
}

/**
 * Returns a cached crisp pixel CanvasTexture for terrain, buildings, or logistics.
 */
export function getPixelTexture(key: PixelTextureKey | string): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;
  const tex = buildTexture(key);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Draws a 16x16 recognizable pixel-art icon for an item on a Canvas and returns it.
 */
function drawItemIconCanvas(
  itemId: string,
  color: string,
  accentColor?: string
): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(16);
  const id = itemId.toLowerCase();
  const main = color || '#d4a359';
  const accent = accentColor || '#fff2c2';
  const dark = PIXEL_PALETTE.outline;

  const dot = (x: number, y: number, c: string, w = 1, h = 1) => px(ctx, x, y, c, w, h);

  if (
    id.includes('fish') ||
    id.includes('salmon') ||
    id.includes('shrimp') ||
    id.includes('crab') ||
    id.includes('sushi')
  ) {
    // Fish / Seafood silhouette
    dot(4, 5, dark, 7, 6);
    dot(11, 4, dark, 3, 8);
    dot(3, 6, dark, 2, 4);
    dot(4, 6, main, 7, 4);
    dot(11, 5, accent, 2, 6);
    dot(6, 7, accent, 3, 2);
    dot(5, 7, dark, 1, 1); // eye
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
    // Bottle / Potion flask
    dot(6, 2, dark, 4, 2);
    dot(7, 3, accent, 2, 1); // cork
    dot(6, 4, dark, 4, 2);
    dot(4, 6, dark, 8, 8);
    dot(5, 7, main, 6, 6);
    dot(6, 8, accent, 2, 3); // highlight
  } else if (
    id.includes('mana') ||
    id.includes('crystal') ||
    id.includes('pearl') ||
    id.includes('gem')
  ) {
    // Faceted crystal / pearl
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
    // Ingot / Bar / Brick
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
    // Chunky mineral cluster
    dot(4, 4, dark, 8, 8);
    dot(3, 6, dark, 10, 5);
    dot(5, 5, main, 6, 6);
    dot(4, 7, main, 8, 3);
    dot(6, 6, accent, 2, 2);
    dot(9, 8, accent, 2, 2);
  } else if (
    id.includes('wood') ||
    id.includes('log') ||
    id.includes('bamboo')
  ) {
    // Log / Bamboo stalk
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
    // Book / Tome
    dot(3, 3, dark, 10, 10);
    dot(4, 4, main, 8, 8);
    dot(5, 4, accent, 1, 8); // spine
    dot(7, 6, accent, 4, 2); // label
  } else if (
    id.includes('bread') ||
    id.includes('pie') ||
    id.includes('cake') ||
    id.includes('bento') ||
    id.includes('platter')
  ) {
    // Baked good / Meal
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
    // Folded fabric / Garment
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
    // Stalks / Leaves
    dot(7, 3, dark, 2, 10);
    dot(5, 5, dark, 6, 6);
    dot(7, 4, main, 2, 8);
    dot(5, 5, accent, 2, 2);
    dot(9, 7, accent, 2, 2);
    dot(5, 9, main, 2, 2);
  } else {
    // Fruit / Crop / Egg / Generic round item
    dot(4, 4, dark, 8, 8);
    dot(3, 6, dark, 10, 4);
    dot(5, 5, main, 6, 6);
    dot(4, 6, main, 8, 4);
    dot(6, 5, accent, 2, 2);
    dot(7, 3, '#4e9c46', 2, 2); // leaf stem
  }

  return canvas;
}

/**
 * Generates and caches a crisp 16x16 pixel-art Data URL for UI display.
 */
export function getItemIconDataUrl(
  itemId: string,
  color: string,
  accentColor?: string
): string {
  const key = `${itemId}|${color}|${accentColor ?? ''}`;
  const cached = itemIconDataUrlCache.get(key);
  if (cached) return cached;

  const canvas = drawItemIconCanvas(itemId, color, accentColor);
  const dataUrl = canvas.toDataURL('image/png');
  itemIconDataUrlCache.set(key, dataUrl);
  return dataUrl;
}

/**
 * Returns a cached 16x16 CanvasTexture for moving items in 3D space.
 */
export function getItemPixelTexture(
  itemId: string,
  color: string,
  accentColor?: string
): THREE.CanvasTexture {
  const key = `item:${itemId}|${color}|${accentColor ?? ''}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = drawItemIconCanvas(itemId, color, accentColor);
  const tex = finalizeTexture(canvas);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates and caches a 16x16 pixel status bubble texture for entity alerts.
 */
export function getStatusBadgeTexture(status: EntityStatus): THREE.CanvasTexture | null {
  if (status === 'idle' || status === 'working') return null;

  const cached = statusTextureCache.get(status);
  if (cached) return cached;

  const { canvas, ctx } = createPixelCanvas(16);

  // Pixel speech bubble background
  px(ctx, 2, 1, PIXEL_PALETTE.outline, 12, 11);
  px(ctx, 1, 2, PIXEL_PALETTE.outline, 14, 9);
  px(ctx, 6, 12, PIXEL_PALETTE.outline, 4, 2);
  px(ctx, 7, 14, PIXEL_PALETTE.outline, 2, 1);

  px(ctx, 3, 2, '#fff8e6', 10, 9);
  px(ctx, 2, 3, '#fff8e6', 12, 7);
  px(ctx, 7, 11, '#fff8e6', 2, 2);

  switch (status) {
    case 'no_input': {
      // Amber question / empty box
      px(ctx, 6, 4, '#d97a16', 4, 1);
      px(ctx, 9, 5, '#d97a16', 2, 2);
      px(ctx, 7, 7, '#d97a16', 2, 1);
      px(ctx, 7, 9, '#d97a16', 2, 2);
      break;
    }
    case 'output_full': {
      // Red exclamation / full crate
      px(ctx, 5, 4, '#d4332a', 6, 5);
      px(ctx, 6, 5, '#ff9c7a', 4, 1);
      px(ctx, 7, 9, '#d4332a', 2, 1);
      break;
    }
    case 'byproduct_clog': {
      // Purple/orange clog X
      px(ctx, 5, 4, '#a83279', 2, 2);
      px(ctx, 9, 4, '#a83279', 2, 2);
      px(ctx, 7, 6, '#e05626', 2, 2);
      px(ctx, 5, 8, '#a83279', 2, 2);
      px(ctx, 9, 8, '#a83279', 2, 2);
      break;
    }
    case 'no_power': {
      // Yellow lightning bolt
      px(ctx, 8, 3, '#e69500', 3, 2);
      px(ctx, 6, 5, '#ffd52e', 4, 2);
      px(ctx, 8, 7, '#e69500', 3, 2);
      px(ctx, 6, 9, '#ffd52e', 3, 2);
      break;
    }
    case 'low_pressure': {
      // Blue water droplet
      px(ctx, 7, 3, '#2b82d4', 2, 2);
      px(ctx, 6, 5, '#4db2ff', 4, 3);
      px(ctx, 6, 8, '#2b82d4', 4, 2);
      px(ctx, 7, 6, '#d8f4ff', 1, 2);
      break;
    }
  }

  const tex = finalizeTexture(canvas);
  statusTextureCache.set(status, tex);
  return tex;
}
