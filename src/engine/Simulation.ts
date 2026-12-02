import { BUILDINGS } from '../data/buildings';
import { ITEMS } from '../data/items';
import { CORE_LEVELS, RECIPES } from '../data/recipes';
import {
  BuildingType,
  Direction,
  GameStateSnapshot,
  PlacedEntity,
  Vec3,
} from '../types';
import { DIR_DELTA, posKey, WorldGrid } from './WorldGrid';

const SAVE_KEY = 'pixel_factory_paradise_save_v1';

interface SavedState {
  version: number;
  coreLevel: number;
  coreDelivered: Record<string, number>;
  globalInventory: Record<string, number>;
  timeOfDay: number;
  weather: 'sunny' | 'rain';
  simSpeed: 1 | 2;
  lastSavedAt: number;
  entities: PlacedEntity[];
}

export class Simulation {
  public grid: WorldGrid;
  public coreLevel = 1;
  public coreDelivered: Record<string, number> = {};
  public globalInventory: Record<string, number> = {};
  public powerGenerated = 20;
  public powerConsumed = 0;
  public timeOfDay = 0.28; // Morning
  public weather: 'sunny' | 'rain' = 'sunny';
  public simSpeed: 1 | 2 = 1;
  public lastSavedAt = Date.now();

  public onCoreLevelUp?: (newLevel: number, title: string) => void;
  private saveTimer = 0;
  private weatherTimer = 0;
  private pipePressureMap: Map<string, boolean> = new Map();

  constructor(grid: WorldGrid) {
    this.grid = grid;
    this.initStarterInventory();
  }

  private initStarterInventory(): void {
    this.globalInventory = {
      wood_log: 30,
      plank: 40,
      bamboo_slat: 15,
      stone: 30,
      stone_brick: 15,
      iron_ingot: 15,
      copper_ingot: 12,
      gold_ingot: 6,
      coal: 20,
      cotton: 10,
      clay: 15,
      red_brick: 10,
      glass_bottle: 8,
      mana_shard: 6,
    };
  }

  public initNewGame(): void {
    this.coreLevel = 1;
    this.coreDelivered = {};
    this.initStarterInventory();
    this.timeOfDay = 0.28;
    this.weather = 'sunny';
    this.simSpeed = 1;
    this.grid.setupDemoFactory();
    this.recomputePower();
    this.saveToStorage();
  }

  public getSnapshot(): GameStateSnapshot {
    return {
      coreLevel: this.coreLevel,
      coreDelivered: { ...this.coreDelivered },
      globalInventory: { ...this.globalInventory },
      powerGenerated: this.powerGenerated,
      powerConsumed: this.powerConsumed,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      simSpeed: this.simSpeed,
      entityCount: this.grid.entities.size,
      lastSavedAt: this.lastSavedAt,
    };
  }

  public hasMaterials(cost: { itemId: string; amount: number }[]): boolean {
    for (const c of cost) {
      if ((this.globalInventory[c.itemId] ?? 0) < c.amount) return false;
    }
    return true;
  }

  public spendMaterials(cost: { itemId: string; amount: number }[]): boolean {
    if (!this.hasMaterials(cost)) return false;
    for (const c of cost) {
      this.globalInventory[c.itemId] = (this.globalInventory[c.itemId] ?? 0) - c.amount;
    }
    return true;
  }

  public refundMaterials(cost: { itemId: string; amount: number }[]): void {
    for (const c of cost) {
      this.globalInventory[c.itemId] = (this.globalInventory[c.itemId] ?? 0) + c.amount;
    }
  }

  public tick(rawDt: number): void {
    const dt = Math.min(rawDt, 0.25) * this.simSpeed;

    // Day-night cycle (120s per full day)
    this.timeOfDay = (this.timeOfDay + dt / 120) % 1;

    // Weather cycle
    this.weatherTimer += dt;
    if (this.weatherTimer > 90) {
      this.weatherTimer = 0;
      this.weather = Math.random() < 0.25 ? 'rain' : 'sunny';
    }

    this.recomputePower();
    this.recomputePipePressure();

    const powerOk = this.powerGenerated >= this.powerConsumed;

    // 1. Update machines & gatherers
    for (const entity of this.grid.entities.values()) {
      const def = BUILDINGS[entity.type];
      if (entity.type === 'island_core') {
        entity.status = 'working';
        continue;
      }
      if (def.isLogistics) continue;

      this.updateMachine(entity, dt, powerOk);
    }

    // 2. Update logistics (belts, chutes, ramps, pipes, splitters)
    for (const entity of this.grid.entities.values()) {
      const def = BUILDINGS[entity.type];
      if (!def.isLogistics) continue;

      this.updateLogistics(entity, dt, powerOk);
    }

    // Auto-save every 15 seconds
    this.saveTimer += rawDt;
    if (this.saveTimer >= 15) {
      this.saveTimer = 0;
      this.saveToStorage();
    }
  }

  private recomputePower(): void {
    let gen = 0;
    let cons = 0;
    for (const entity of this.grid.entities.values()) {
      const demand = BUILDINGS[entity.type].powerDemand ?? 0;
      if (demand < 0) {
        gen += -demand;
      } else if (demand > 0) {
        cons += demand;
      }
    }
    this.powerGenerated = gen;
    this.powerConsumed = cons;
  }

  private recomputePipePressure(): void {
    this.pipePressureMap.clear();
    const queue: { x: number; y: number; z: number; sourceZ: number }[] = [];

    for (const entity of this.grid.entities.values()) {
      if (entity.type === 'water_pump') {
        queue.push({
          x: entity.pos.x,
          y: entity.pos.y,
          z: entity.pos.z,
          sourceZ: entity.pos.z,
        });
      }
    }

    const visited = new Set<string>();
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const d of [0, 1, 2, 3] as Direction[]) {
        const { dx, dy } = DIR_DELTA[d];
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        for (const nz of [cur.z, cur.z - 1, cur.z + 1]) {
          const k = posKey(nx, ny, nz);
          if (visited.has(k)) continue;
          const neighbor = this.grid.getEntityAt(nx, ny, nz);
          if (!neighbor || neighbor.type !== 'pipe') continue;
          visited.add(k);
          // Water pressure rule: cannot push higher than sourceZ
          const hasPressure = nz <= cur.sourceZ;
          this.pipePressureMap.set(k, hasPressure);
          if (hasPressure) {
            queue.push({ x: nx, y: ny, z: nz, sourceZ: cur.sourceZ });
          }
        }
      }
    }
  }

  private updateMachine(entity: PlacedEntity, dt: number, globalPowerOk: boolean): void {
    const def = BUILDINGS[entity.type];
    if (!globalPowerOk && (def.powerDemand ?? 0) > 0) {
      entity.status = 'no_power';
      return;
    }

    const recipe = entity.recipeId ? RECIPES[entity.recipeId] : undefined;
    if (!recipe) {
      entity.status = 'idle';
      return;
    }

    // Check byproduct clog
    if (recipe.byproducts) {
      for (const bp of recipe.byproducts) {
        if ((entity.outputBuffer[bp.itemId] ?? 0) >= 6) {
          entity.status = 'byproduct_clog';
          this.tryEjectOutputs(entity);
          return;
        }
      }
    }

    // Check main output full
    for (const out of recipe.outputs) {
      if ((entity.outputBuffer[out.itemId] ?? 0) >= 10) {
        entity.status = 'output_full';
        this.tryEjectOutputs(entity);
        return;
      }
    }

    // Check inputs
    for (const inp of recipe.inputs) {
      if ((entity.inputBuffer[inp.itemId] ?? 0) < inp.amount) {
        entity.status = 'no_input';
        this.tryEjectOutputs(entity);
        return;
      }
    }

    entity.status = 'working';
    entity.progress += dt;

    if (entity.progress >= recipe.duration) {
      entity.progress -= recipe.duration;
      // Consume inputs
      for (const inp of recipe.inputs) {
        entity.inputBuffer[inp.itemId] = (entity.inputBuffer[inp.itemId] ?? 0) - inp.amount;
      }
      // Produce outputs & also credit globalInventory for convenience
      for (const out of recipe.outputs) {
        entity.outputBuffer[out.itemId] = (entity.outputBuffer[out.itemId] ?? 0) + out.amount;
        this.globalInventory[out.itemId] = (this.globalInventory[out.itemId] ?? 0) + out.amount;
      }
      if (recipe.byproducts) {
        for (const bp of recipe.byproducts) {
          entity.outputBuffer[bp.itemId] = (entity.outputBuffer[bp.itemId] ?? 0) + bp.amount;
          this.globalInventory[bp.itemId] = (this.globalInventory[bp.itemId] ?? 0) + bp.amount;
        }
      }
    }

    this.tryEjectOutputs(entity);
  }

  private tryEjectOutputs(entity: PlacedEntity): void {
    const outputKeys = Object.keys(entity.outputBuffer).filter(
      (k) => (entity.outputBuffer[k] ?? 0) > 0
    );
    if (outputKeys.length === 0) return;

    // Try primary direction first, then other 3 directions for multi-output convenience
    const dirsToTry: Direction[] = [
      entity.dir,
      ((entity.dir + 1) % 4) as Direction,
      ((entity.dir + 3) % 4) as Direction,
      ((entity.dir + 2) % 4) as Direction,
    ];

    for (const d of dirsToTry) {
      const { dx, dy } = DIR_DELTA[d];
      const nx = entity.pos.x + dx;
      const ny = entity.pos.y + dy;

      // Check same Z or 1 below (e.g. chute at foot of hill)
      const target =
        this.grid.getEntityAt(nx, ny, entity.pos.z) ??
        this.grid.getEntityAt(nx, ny, entity.pos.z - 1);

      if (!target) continue;

      for (const itemId of outputKeys) {
        if ((entity.outputBuffer[itemId] ?? 0) <= 0) continue;
        if (this.canAcceptItem(target, itemId, d)) {
          this.pushItemToEntity(target, itemId, ((d + 2) % 4) as Direction);
          entity.outputBuffer[itemId] -= 1;
          return; // 1 item ejected per tick per machine
        }
      }
    }
  }

  private updateLogistics(entity: PlacedEntity, dt: number, globalPowerOk: boolean): void {
    const def = BUILDINGS[entity.type];
    if (!globalPowerOk && (def.powerDemand ?? 0) > 0) {
      entity.status = 'no_power';
      return;
    }

    if (entity.type === 'pipe') {
      const hasPressure = this.pipePressureMap.get(posKey(entity.pos.x, entity.pos.y, entity.pos.z));
      if (hasPressure === false) {
        entity.status = 'low_pressure';
        return;
      }
    }

    const speed = def.speedMultiplier ?? 1.0;
    entity.status = entity.movingItems.length > 0 ? 'working' : 'idle';

    // Advance items along the belt/chute/ramp/pipe
    for (let i = entity.movingItems.length - 1; i >= 0; i--) {
      const item = entity.movingItems[i];
      item.progress = Math.min(1.0, item.progress + dt * speed * 0.9);

      if (item.progress >= 1.0) {
        const transferred = this.tryTransferFromLogistics(entity, item.itemId);
        if (transferred) {
          entity.movingItems.splice(i, 1);
        } else {
          entity.status = 'output_full';
        }
      }
    }
  }

  private tryTransferFromLogistics(entity: PlacedEntity, itemId: string): boolean {
    if (entity.type === 'splitter') {
      const offsets = [0, 1, 3]; // Forward, Right, Left
      const start = entity.splitterToggle ?? 0;
      for (let i = 0; i < 3; i++) {
        const d = ((entity.dir + offsets[(start + i) % 3]) % 4) as Direction;
        const { dx, dy } = DIR_DELTA[d];
        const target = this.grid.getEntityAt(entity.pos.x + dx, entity.pos.y + dy, entity.pos.z);
        if (target && this.canAcceptItem(target, itemId, d)) {
          this.pushItemToEntity(target, itemId, ((d + 2) % 4) as Direction);
          entity.splitterToggle = (start + 1) % 3;
          return true;
        }
      }
      return false;
    }

    const { dx, dy } = DIR_DELTA[entity.dir];
    const nx = entity.pos.x + dx;
    const ny = entity.pos.y + dy;

    let target: PlacedEntity | undefined;
    if (entity.type === 'ramp_up') {
      target = this.grid.getEntityAt(nx, ny, entity.pos.z + 1);
    } else if (entity.type === 'ramp_down') {
      target = this.grid.getEntityAt(nx, ny, entity.pos.z - 1);
    } else if (entity.type === 'chute') {
      // Chutes can drop down 1 Z level or stay level, never go up
      target =
        this.grid.getEntityAt(nx, ny, entity.pos.z) ??
        this.grid.getEntityAt(nx, ny, entity.pos.z - 1);
    } else {
      target = this.grid.getEntityAt(nx, ny, entity.pos.z);
    }

    if (!target) return false;
    if (!this.canAcceptItem(target, itemId, entity.dir)) return false;

    this.pushItemToEntity(target, itemId, ((entity.dir + 2) % 4) as Direction);
    return true;
  }

  private canAcceptItem(target: PlacedEntity, itemId: string, _fromMoveDir: Direction): boolean {
    if (target.type === 'island_core') return true;

    const def = BUILDINGS[target.type];
    const item = ITEMS[itemId];

    if (target.type === 'pipe') {
      if (!item?.isFluid) return false;
      const hasPressure = this.pipePressureMap.get(posKey(target.pos.x, target.pos.y, target.pos.z));
      if (hasPressure === false) return false;
      return target.movingItems.length < 2;
    }

    if (def.isLogistics) {
      if (item?.isFluid) return false;
      return target.movingItems.length < 2;
    }

    // Machine: check if its recipe needs this item
    const recipe = target.recipeId ? RECIPES[target.recipeId] : undefined;
    if (!recipe) return false;
    const needsItem = recipe.inputs.some((inp) => inp.itemId === itemId);
    if (!needsItem) return false;
    return (target.inputBuffer[itemId] ?? 0) < 12;
  }

  private pushItemToEntity(target: PlacedEntity, itemId: string, fromDir: Direction): void {
    if (target.type === 'island_core') {
      this.coreDelivered[itemId] = (this.coreDelivered[itemId] ?? 0) + 1;
      this.globalInventory[itemId] = (this.globalInventory[itemId] ?? 0) + 1;
      this.checkCoreLevelUp();
      return;
    }

    const def = BUILDINGS[target.type];
    if (def.isLogistics) {
      target.movingItems.push({ itemId, progress: 0, fromDir });
    } else {
      target.inputBuffer[itemId] = (target.inputBuffer[itemId] ?? 0) + 1;
    }
  }

  private checkCoreLevelUp(): void {
    const req = CORE_LEVELS.find((l) => l.level === this.coreLevel);
    if (!req) return;
    const complete = req.requiredItems.every(
      (r) => (this.coreDelivered[r.itemId] ?? 0) >= r.amount
    );
    if (complete) {
      this.coreLevel += 1;
      const nextReq = CORE_LEVELS.find((l) => l.level === this.coreLevel);
      this.onCoreLevelUp?.(this.coreLevel, nextReq ? nextReq.title : '滿級天堂島');
    }
  }

  public saveToStorage(): void {
    this.lastSavedAt = Date.now();
    const payload: SavedState = {
      version: 1,
      coreLevel: this.coreLevel,
      coreDelivered: this.coreDelivered,
      globalInventory: this.globalInventory,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      simSpeed: this.simSpeed,
      lastSavedAt: this.lastSavedAt,
      entities: Array.from(this.grid.entities.values()),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadFromStorage(): { loaded: boolean; offlineSeconds: number } {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { loaded: false, offlineSeconds: 0 };
      const data = JSON.parse(raw) as SavedState;
      if (!data || data.version !== 1 || !Array.isArray(data.entities)) {
        return { loaded: false, offlineSeconds: 0 };
      }

      this.coreLevel = data.coreLevel ?? 1;
      this.coreDelivered = data.coreDelivered ?? {};
      this.globalInventory = data.globalInventory ?? {};
      this.timeOfDay = data.timeOfDay ?? 0.28;
      this.weather = data.weather ?? 'sunny';
      this.simSpeed = data.simSpeed ?? 1;

      this.grid.entities.clear();
      for (const ent of data.entities) {
        this.grid.entities.set(posKey(ent.pos.x, ent.pos.y, ent.pos.z), ent);
      }

      // Offline catch-up simulation (clamped to 1 hour, simulated in fast steps)
      const elapsedSec = Math.max(0, Math.min(3600, (Date.now() - (data.lastSavedAt ?? Date.now())) / 1000));
      if (elapsedSec > 5) {
        const steps = Math.min(180, Math.floor(elapsedSec / 1.0));
        for (let i = 0; i < steps; i++) {
          this.tick(0.25);
        }
      }

      this.recomputePower();
      return { loaded: true, offlineSeconds: Math.floor(elapsedSec) };
    } catch {
      return { loaded: false, offlineSeconds: 0 };
    }
  }

  public resetSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.initNewGame();
  }
}
