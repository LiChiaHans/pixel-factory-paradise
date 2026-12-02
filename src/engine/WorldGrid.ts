import { BUILDINGS } from '../data/buildings';
import { BuildingType, Direction, PlacedEntity, TerrainType, Vec3 } from '../types';

export const GRID_SIZE = 20;
export const TILE_SIZE = 1;
export const Z_STEP = 0.8; // World Y height per Z elevation unit (matches MeshFactory.ELEVATION_HEIGHT)

export const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  0: { dx: 0, dy: -1 }, // North (-Y)
  1: { dx: 1, dy: 0 },  // East (+X)
  2: { dx: 0, dy: 1 },  // South (+Y)
  3: { dx: -1, dy: 0 }, // West (-X)
};

export interface TileCell {
  x: number;
  y: number;
  z: number; // 0..5 terrain elevation
  terrain: TerrainType;
}

export function posKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function gridToWorld(pos: Vec3): { wx: number; wy: number; wz: number } {
  return {
    wx: pos.x * TILE_SIZE,
    wy: pos.z * Z_STEP,
    wz: pos.y * TILE_SIZE,
  };
}

export class WorldGrid {
  public tiles: TileCell[][] = [];
  public entities: Map<string, PlacedEntity> = new Map();
  private nextEntityId = 1;

  constructor() {
    this.generateIslandTerrain();
  }

  public isInBounds(x: number, y: number): boolean {
    return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE;
  }

  public getTile(x: number, y: number): TileCell | null {
    if (!this.isInBounds(x, y)) return null;
    return this.tiles[y][x];
  }

  public getTerrainZ(x: number, y: number): number {
    const tile = this.getTile(x, y);
    return tile ? tile.z : 0;
  }

  public getEntityAt(x: number, y: number, z: number): PlacedEntity | undefined {
    return this.entities.get(posKey(x, y, z));
  }

  public getEntitiesAtXY(x: number, y: number): PlacedEntity[] {
    const result: PlacedEntity[] = [];
    for (let z = 0; z <= 6; z++) {
      const ent = this.entities.get(posKey(x, y, z));
      if (ent) result.push(ent);
    }
    return result;
  }

  public canPlaceBuilding(type: BuildingType, pos: Vec3): { ok: boolean; reason?: string } {
    const { x, y, z } = pos;
    if (!this.isInBounds(x, y) || z < 0 || z > 6) {
      return { ok: false, reason: '超出島嶼範圍' };
    }
    if (this.getEntityAt(x, y, z)) {
      return { ok: false, reason: '此位置已有建築' };
    }
    const tile = this.getTile(x, y)!;
    const def = BUILDINGS[type];

    // Cannot place below terrain
    if (z < tile.z) {
      return { ok: false, reason: '無法建在地形內部' };
    }

    // Non-logistics buildings must sit directly on terrain (except island_core)
    if (!def.isLogistics && z !== tile.z) {
      return { ok: false, reason: '加工與採集建築需貼合地面高度' };
    }

    // Terrain restriction check
    if (def.allowedTerrains && !def.allowedTerrains.includes(tile.terrain)) {
      return { ok: false, reason: `地形不符（需 ${def.allowedTerrains.join('/')}）` };
    }

    // Non-water buildings cannot be built directly on deep water unless logistics bridge
    if (!def.isLogistics && !def.allowedTerrains && tile.terrain === 'water') {
      return { ok: false, reason: '無法在深海建造此建築' };
    }

    return { ok: true };
  }

  public placeEntity(
    type: BuildingType,
    pos: Vec3,
    dir: Direction,
    recipeId?: string,
    idOverride?: string
  ): PlacedEntity {
    const def = BUILDINGS[type];
    const terrainZ = this.getTerrainZ(pos.x, pos.y);
    const id = idOverride ?? `ent_${this.nextEntityId++}`;
    const entity: PlacedEntity = {
      id,
      type,
      pos: { ...pos },
      dir,
      recipeId: recipeId ?? def.defaultRecipeId,
      inputBuffer: {},
      outputBuffer: {},
      progress: 0,
      status: 'idle',
      movingItems: [],
      splitterToggle: 0,
      isElevated: pos.z > terrainZ,
    };
    this.entities.set(posKey(pos.x, pos.y, pos.z), entity);
    return entity;
  }

  public removeEntity(pos: Vec3): PlacedEntity | null {
    const key = posKey(pos.x, pos.y, pos.z);
    const ent = this.entities.get(key);
    if (!ent || ent.type === 'island_core') return null;
    this.entities.delete(key);
    return ent;
  }

  public rotateEntity(pos: Vec3): PlacedEntity | null {
    const ent = this.getEntityAt(pos.x, pos.y, pos.z);
    if (!ent || ent.type === 'island_core') return null;
    ent.dir = ((ent.dir + 1) % 4) as Direction;
    return ent;
  }

  public generateIslandTerrain(): void {
    this.tiles = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      const row: TileCell[] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        // Outer ocean border
        if (x <= 1 || x >= 18 || y <= 1 || y >= 18) {
          row.push({ x, y, z: 0, terrain: 'water' });
          continue;
        }
        // South-west & south coast bay (water at z=0)
        if (y >= 15 && x <= 7) {
          row.push({ x, y, z: 0, terrain: 'water' });
          continue;
        }
        // South-east cove
        if (y >= 16 && x >= 14) {
          row.push({ x, y, z: 0, terrain: 'water' });
          continue;
        }

        // Island Core Summit Plateau (z=5) around (10..12, 7..9)
        if (x >= 10 && x <= 12 && y >= 7 && y <= 9) {
          row.push({ x, y, z: 5, terrain: 'grass' });
          continue;
        }
        // Core access ledge (z=5) at (8..9, 7..8)
        if ((x === 8 || x === 9) && (y === 7 || y === 8)) {
          row.push({ x, y, z: 5, terrain: 'grass' });
          continue;
        }

        // North-West Mountain & Forest Highlands (z=4)
        if (x >= 2 && x <= 4 && y >= 2 && y <= 4) {
          row.push({ x, y, z: 4, terrain: 'forest' });
          continue;
        }
        if (x >= 2 && x <= 4 && y === 5) {
          row.push({ x, y, z: 4, terrain: 'rock' });
          continue;
        }
        // North-East Mana & Rock Mountain (z=4)
        if (x >= 14 && x <= 16 && y >= 3 && y <= 6) {
          const isMana = x === 15 && (y === 4 || y === 5);
          row.push({ x, y, z: 4, terrain: isMana ? 'mana_vein' : 'rock' });
          continue;
        }

        // Mid-elevation Hills & Tropical Orchards (z=3)
        if (x === 5 && y >= 2 && y <= 6) {
          row.push({ x, y, z: 3, terrain: 'hill' });
          continue;
        }
        if (x >= 13 && x <= 16 && y >= 7 && y <= 10) {
          row.push({ x, y, z: 3, terrain: 'hill' });
          continue;
        }
        if (x >= 6 && x <= 9 && y >= 2 && y <= 4) {
          row.push({ x, y, z: 3, terrain: 'forest' });
          continue;
        }

        // Foothills / Upper Plains (z=2)
        if (x >= 6 && x <= 8 && y >= 5 && y <= 6) {
          row.push({ x, y, z: 2, terrain: 'grass' });
          continue;
        }
        if (x >= 12 && x <= 16 && y >= 11 && y <= 13) {
          row.push({ x, y, z: 2, terrain: 'fertile' });
          continue;
        }

        // Southern Beach (z=1)
        if (y >= 14 && x >= 2 && x <= 17) {
          row.push({ x, y, z: 1, terrain: 'beach' });
          continue;
        }
        if (x === 2 && y >= 10 && y <= 13) {
          row.push({ x, y, z: 1, terrain: 'beach' });
          continue;
        }

        // Central & South-West Fertile Plains (z=1)
        if (x >= 4 && x <= 11 && y >= 9 && y <= 13) {
          row.push({ x, y, z: 1, terrain: 'fertile' });
          continue;
        }

        // Default Plains (z=1 or z=2)
        const z = y < 9 ? 2 : 1;
        row.push({ x, y, z, terrain: 'grass' });
      }
      this.tiles.push(row);
    }
  }

  /**
   * Builds the initial working 3D multi-elevation demo production lines
   * so players immediately see chutes, ground belts, elevated bridges, and ramps in action.
   */
  public setupDemoFactory(): void {
    this.entities.clear();
    this.nextEntityId = 1;

    // 0. Island Core Altar at (10, 8, z=5)
    this.placeEntity('island_core', { x: 10, y: 8, z: 5 }, 2);

    // 1. Mountain Lumber -> Gravity Chute (z=4 -> z=3 -> z=2) -> Sawmill -> Ramp Up to Core (z=5)
    this.placeEntity('lumber_hut', { x: 3, y: 3, z: 4 }, 1, 'gather_wood');
    this.placeEntity('chute', { x: 4, y: 3, z: 4 }, 1);
    this.placeEntity('chute', { x: 5, y: 3, z: 3 }, 1);
    this.placeEntity('chute', { x: 6, y: 3, z: 2 }, 1);
    const sawmill = this.placeEntity('sawmill', { x: 7, y: 3, z: 2 }, 1, 'craft_plank');
    sawmill.inputBuffer['wood_log'] = 4;
    this.placeEntity('belt_wood', { x: 8, y: 3, z: 2 }, 2); // South
    this.placeEntity('ramp_up', { x: 8, y: 4, z: 2 }, 2);   // z=2 -> z=3
    this.placeEntity('ramp_up', { x: 8, y: 5, z: 3 }, 2);   // z=3 -> z=4
    this.placeEntity('ramp_up', { x: 8, y: 6, z: 4 }, 2);   // z=4 -> z=5
    this.placeEntity('belt_wood', { x: 8, y: 7, z: 5 }, 1); // East
    this.placeEntity('belt_wood', { x: 9, y: 7, z: 5 }, 1); // East
    this.placeEntity('belt_wood', { x: 10, y: 7, z: 5 }, 2); // South into Island Core (10,8,5)

    // Pre-seed moving logs & planks for instant visual motion
    this.getEntityAt(4, 3, 4)!.movingItems.push({ itemId: 'wood_log', progress: 0.4, fromDir: 3 });
    this.getEntityAt(5, 3, 3)!.movingItems.push({ itemId: 'wood_log', progress: 0.6, fromDir: 3 });
    this.getEntityAt(8, 3, 2)!.movingItems.push({ itemId: 'plank', progress: 0.3, fromDir: 3 });
    this.getEntityAt(9, 7, 5)!.movingItems.push({ itemId: 'plank', progress: 0.5, fromDir: 3 });

    // 2. Mountain Stone -> Chute -> Stone Mason
    this.placeEntity('miner_hut', { x: 4, y: 5, z: 4 }, 1, 'mine_stone');
    this.placeEntity('chute', { x: 5, y: 5, z: 3 }, 1);
    this.placeEntity('stone_mason', { x: 6, y: 5, z: 2 }, 1, 'craft_stone_brick');

    // 3. Coastal Fishery (z=0) -> Ramp Up -> Smokehouse (z=1) -> Elevated Bridge (z=3) -> Core (z=5)
    this.placeEntity('fishery_dock', { x: 4, y: 16, z: 0 }, 0, 'gather_salmon');
    this.placeEntity('ramp_up', { x: 4, y: 15, z: 0 }, 0); // z=0 -> z=1
    this.placeEntity('belt_wood', { x: 4, y: 14, z: 1 }, 0);
    // Lumber supply for Smokehouse
    this.placeEntity('lumber_hut', { x: 2, y: 13, z: 1 }, 1, 'gather_wood');
    this.placeEntity('belt_wood', { x: 3, y: 13, z: 1 }, 1);
    const smokehouse = this.placeEntity('smokehouse', { x: 4, y: 13, z: 1 }, 0, 'smoke_salmon');
    smokehouse.inputBuffer['salmon'] = 2;
    smokehouse.inputBuffer['wood_log'] = 4;

    this.placeEntity('ramp_up', { x: 4, y: 12, z: 1 }, 0); // z=1 -> z=2
    this.placeEntity('ramp_up', { x: 4, y: 11, z: 2 }, 0); // z=2 -> z=3
    // Elevated bridge at z=3 (terrain below is z=1 fertile!)
    this.placeEntity('belt_wood', { x: 4, y: 10, z: 3 }, 1);
    this.placeEntity('belt_wood', { x: 5, y: 10, z: 3 }, 1); // Crosses OVER (5,10,1)!
    this.placeEntity('belt_wood', { x: 6, y: 10, z: 3 }, 1);
    this.placeEntity('belt_wood', { x: 7, y: 10, z: 3 }, 1);
    this.placeEntity('ramp_up', { x: 8, y: 10, z: 3 }, 0);   // z=3 -> z=4
    this.placeEntity('ramp_up', { x: 8, y: 9, z: 4 }, 0);    // z=4 -> z=5
    this.placeEntity('belt_wood', { x: 8, y: 8, z: 5 }, 1);
    this.placeEntity('belt_wood', { x: 9, y: 8, z: 5 }, 1);  // Feeds Island Core (10,8,5)

    this.getEntityAt(4, 14, 1)!.movingItems.push({ itemId: 'salmon', progress: 0.5, fromDir: 2 });
    this.getEntityAt(5, 10, 3)!.movingItems.push({ itemId: 'smoked_salmon', progress: 0.4, fromDir: 3 });
    this.getEntityAt(7, 10, 3)!.movingItems.push({ itemId: 'smoked_salmon', progress: 0.7, fromDir: 3 });

    // 4. Ground-level Wheat Farm -> Flour Mill -> Bakery (z=1, passing UNDERNEATH elevated bridge at (5,10,3))
    this.placeEntity('farm_plot', { x: 5, y: 12, z: 1 }, 0, 'farm_wheat');
    this.placeEntity('belt_wood', { x: 5, y: 11, z: 1 }, 0);
    this.placeEntity('belt_wood', { x: 5, y: 10, z: 1 }, 0); // Underneath z=3 bridge!
    const mill = this.placeEntity('grain_mill', { x: 5, y: 9, z: 1 }, 1, 'mill_flour');
    mill.inputBuffer['wheat'] = 4;
    const bakery = this.placeEntity('bakery', { x: 6, y: 9, z: 1 }, 1, 'bake_bread');
    bakery.inputBuffer['flour'] = 4;

    this.getEntityAt(5, 10, 1)!.movingItems.push({ itemId: 'wheat', progress: 0.5, fromDir: 2 });
  }
}
