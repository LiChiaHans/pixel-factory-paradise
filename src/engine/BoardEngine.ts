import { BUILDINGS } from '../data/buildings';
import { ITEMS } from '../data/items';
import { LOGISTICS_UPGRADES, POLICIES, RECIPES } from '../data/recipes';
import {
  BuildingInstance,
  BuildingType,
  ContractOrder,
  DepositType,
  FloatingText,
  GameSnapshot,
  OnboardingState,
  SupplyLink,
  TileCell,
} from '../types';

export const BOARD_SIZE = 14;
const SAVE_KEY = 'pfp_v2_save';

interface SavedV2State {
  version: number;
  cash: number;
  totalEarned: number;
  fuelPool: number;
  fuelBoostActive: boolean;
  logisticsLevel: number;
  simSpeed: 1 | 2;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  lastSavedAt: number;
  buildings: BuildingInstance[];
  links: SupplyLink[];
  unlockedPolicies?: string[];
  activePolicies?: string[];
  activeContract?: ContractOrder | null;
  onboardingSkipped?: boolean;
}

export class BoardEngine {
  public tiles: TileCell[][] = [];
  public buildings: Map<string, BuildingInstance> = new Map();
  public links: SupplyLink[] = [];
  public floatingTexts: FloatingText[] = [];

  public cash = 600;
  public cashPerSec = 0;
  public totalEarned = 0;
  public powerGen = 25;
  public powerUse = 0;
  public fuelPool = 20;
  public fuelBoostActive = false;
  public logisticsLevel = 1;
  public simSpeed: 1 | 2 = 1;
  public bgmEnabled = true;
  public sfxEnabled = true;
  public marketMultipliers: Record<string, number> = {};
  public hotItemIds: string[] = [];
  public unlockedPolicies: string[] = [];
  public activePolicies: string[] = [];
  public activeContract: ContractOrder | null = null;
  public onboardingSkipped = false;
  public lastSavedAt = Date.now();

  public onCoinEarned?: (amount: number, x: number, y: number) => void;
  public onContractCompleted?: (contract: ContractOrder) => void;

  private nextBuildingId = 1;
  private nextLinkId = 1;
  private nextPacketId = 1;
  private nextFloatId = 1;
  private nextContractId = 1;

  private recentEarningsWindow: { time: number; amount: number }[] = [];
  private simTime = 0;
  private marketTimer = 0;
  private saveTimer = 0;

  constructor() {
    this.generateBoard();
    this.initMarket();
  }

  private initMarket(): void {
    for (const id of Object.keys(ITEMS)) {
      this.marketMultipliers[id] = 1.0;
    }
    this.refreshHotItems();
  }

  private refreshHotItems(): void {
    const pool = ['salmon', 'wheat', 'wood_log', 'plank', 'flour', 'bread', 'smoked_salmon', 'iron_ingot', 'apple_pie', 'salmon_sushi'];
    const picked: string[] = [];
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    this.hotItemIds = picked;
  }

  private generateContract(): ContractOrder {
    const tier = this.buildings.size <= 3 ? 0 : this.buildings.size <= 7 ? 1 : 2;
    const pools = [
      ['wood_log', 'wheat', 'salmon', 'stone'],
      ['plank', 'flour', 'smoked_salmon', 'stone_brick', 'bread'],
      ['iron_ingot', 'salmon_sushi', 'apple_pie', 'cotton_cloth', 'brass_ingot'],
    ];
    const candidates = pools[tier];
    const itemId = candidates[Math.floor(Math.random() * candidates.length)];
    const targetAmount = tier === 0 ? 10 : tier === 1 ? 15 : 20;
    const itemPrice = ITEMS[itemId]?.basePrice ?? 15;
    const rewardCash = Math.round(itemPrice * targetAmount * 1.6 + 100);
    return {
      id: `c_${this.nextContractId++}`,
      itemId,
      targetAmount,
      delivered: 0,
      rewardCash,
    };
  }

  public generateBoard(): void {
    this.tiles = [];
    for (let y = 0; y < BOARD_SIZE; y++) {
      const row: TileCell[] = [];
      for (let x = 0; x < BOARD_SIZE; x++) {
        row.push({ x, y, deposit: 'none', buildingId: null });
      }
      this.tiles.push(row);
    }

    const waterCoords: [number, number, DepositType][] = [
      [0, 12, 'fish_spot'], [1, 12, 'water'], [2, 13, 'fish_spot'], [3, 13, 'water'],
      [4, 13, 'fish_spot'], [5, 13, 'water'], [0, 13, 'water'], [1, 13, 'water'],
      [11, 13, 'water'], [12, 13, 'fish_spot'], [13, 12, 'water'], [13, 13, 'water'],
      [0, 5, 'water'], [0, 6, 'fish_spot'],
    ];
    for (const [x, y, dep] of waterCoords) {
      this.tiles[y][x].deposit = dep;
    }

    const fertileCoords: [number, number][] = [
      [3, 8], [4, 8], [4, 9], [5, 9], [7, 9], [8, 9], [8, 10], [3, 10],
    ];
    for (const [x, y] of fertileCoords) {
      this.tiles[y][x].deposit = 'fertile_crop';
    }

    const fruitCoords: [number, number][] = [
      [9, 8], [10, 8], [10, 9], [11, 9], [11, 10],
    ];
    for (const [x, y] of fruitCoords) {
      this.tiles[y][x].deposit = 'fruit_grove';
    }

    const pastureCoords: [number, number][] = [
      [5, 11], [6, 11], [7, 11], [9, 11],
    ];
    for (const [x, y] of pastureCoords) {
      this.tiles[y][x].deposit = 'pasture_land';
    }

    const forestCoords: [number, number][] = [
      [1, 2], [2, 2], [2, 3], [3, 3], [1, 4], [2, 4],
    ];
    for (const [x, y] of forestCoords) {
      this.tiles[y][x].deposit = 'forest';
    }

    const bambooCoords: [number, number][] = [
      [3, 1], [4, 1], [4, 2], [5, 2],
    ];
    for (const [x, y] of bambooCoords) {
      this.tiles[y][x].deposit = 'bamboo_grove';
    }

    const oreCoords: [number, number, DepositType][] = [
      [6, 1, 'stone_ore'], [7, 1, 'stone_ore'], [7, 2, 'stone_ore'],
      [8, 1, 'coal_ore'], [9, 1, 'coal_ore'], [9, 2, 'coal_ore'],
      [10, 2, 'iron_ore'], [11, 2, 'iron_ore'], [10, 3, 'iron_ore'],
      [11, 4, 'copper_ore'], [12, 4, 'copper_ore'], [12, 5, 'copper_ore'],
      [12, 1, 'gold_ore'], [12, 2, 'gold_ore'],
      [11, 1, 'mana_vein'], [12, 3, 'mana_vein'],
    ];
    for (const [x, y, dep] of oreCoords) {
      this.tiles[y][x].deposit = dep;
    }
  }

  public initNewGame(): void {
    this.generateBoard();
    this.buildings.clear();
    this.links = [];
    this.floatingTexts = [];
    this.nextBuildingId = 1;
    this.nextLinkId = 1;
    this.nextPacketId = 1;
    this.cash = 600;
    this.totalEarned = 0;
    this.fuelPool = 20;
    this.fuelBoostActive = false;
    this.logisticsLevel = 1;
    this.simSpeed = 1;
    this.unlockedPolicies = [];
    this.activePolicies = [];
    this.onboardingSkipped = false;
    this.recentEarningsWindow = [];
    this.initMarket();
    this.activeContract = this.generateContract();

    this.placeBuildingInternal('trade_center', 6, 6, 1);
    this.recomputeAdjacencyAndPower();
    this.saveToStorage();
  }

  public isInBounds(x: number, y: number): boolean {
    return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE;
  }

  public getTile(x: number, y: number): TileCell | null {
    if (!this.isInBounds(x, y)) return null;
    return this.tiles[y][x];
  }

  public getBuildingAt(x: number, y: number): BuildingInstance | undefined {
    const tile = this.getTile(x, y);
    if (!tile || !tile.buildingId) return undefined;
    return this.buildings.get(tile.buildingId);
  }

  public canPlaceBuilding(type: BuildingType, x: number, y: number): { ok: boolean; reason?: string } {
    const tile = this.getTile(x, y);
    if (!tile) return { ok: false, reason: '超出棋盤範圍' };
    if (tile.buildingId) return { ok: false, reason: '此格已有建築' };

    const def = BUILDINGS[type];
    if (def.allowedDeposits.length > 0 && !def.allowedDeposits.includes(tile.deposit)) {
      return { ok: false, reason: '此地格原料不符' };
    }
    if (this.cash < def.buildCost) {
      return { ok: false, reason: `金幣不足（需要 $${def.buildCost}）` };
    }
    return { ok: true };
  }

  public placeBuilding(type: BuildingType, x: number, y: number): BuildingInstance | null {
    const check = this.canPlaceBuilding(type, x, y);
    if (!check.ok) return null;
    const def = BUILDINGS[type];
    this.cash -= def.buildCost;
    const b = this.placeBuildingInternal(type, x, y, 1);
    this.recomputeAdjacencyAndPower();
    this.saveToStorage();
    return b;
  }

  private placeBuildingInternal(
    type: BuildingType,
    x: number,
    y: number,
    level: number,
    idOverride?: string
  ): BuildingInstance {
    const def = BUILDINGS[type];
    const id = idOverride ?? `b_${this.nextBuildingId++}`;
    const inst: BuildingInstance = {
      id,
      type,
      x,
      y,
      level,
      recipeId: def.defaultRecipeId,
      inputBuffer: {},
      outputBuffer: {},
      progress: 0,
      status: 'idle',
      adjacencyBonus: 0,
      powerEfficiency: 1,
    };
    this.buildings.set(id, inst);
    this.tiles[y][x].buildingId = id;
    return inst;
  }

  public getMultiUpgradeCost(b: BuildingInstance, count: number): number {
    const def = BUILDINGS[b.type];
    let sum = 0;
    for (let i = 0; i < count; i++) {
      sum += Math.round(def.upgradeBaseCost * Math.pow(1.45, b.level - 1 + i));
    }
    return sum;
  }

  public getUpgradeCost(b: BuildingInstance): number {
    return this.getMultiUpgradeCost(b, 1);
  }

  public getBuildingTotalInvested(b: BuildingInstance): number {
    const def = BUILDINGS[b.type];
    let sum = def.buildCost;
    for (let lvl = 1; lvl < b.level; lvl++) {
      sum += Math.round(def.upgradeBaseCost * Math.pow(1.45, lvl - 1));
    }
    return sum;
  }

  public getProductionSpeedMult(b: BuildingInstance): number {
    const base = 1 + (b.level - 1) * 0.4;
    const milestoneFactor = this.activePolicies.includes('milestone_plus') ? 2.0 : 1.5;
    const milestone = Math.pow(milestoneFactor, Math.floor(b.level / 5));
    return base * milestone * (1 + b.adjacencyBonus) * b.powerEfficiency;
  }

  public upgradeBuilding(buildingId: string, levels: 1 | 5 = 1): { ok: boolean; reason?: string } {
    const b = this.buildings.get(buildingId);
    if (!b) return { ok: false, reason: '找不到建築' };
    const cost = this.getMultiUpgradeCost(b, levels);
    if (this.cash < cost) return { ok: false, reason: `金幣不足（需要 $${cost}）` };
    this.cash -= cost;
    b.level += levels;
    this.recomputeAdjacencyAndPower();
    this.saveToStorage();
    return { ok: true };
  }

  public demolishBuilding(buildingId: string): number {
    const b = this.buildings.get(buildingId);
    if (!b || b.type === 'trade_center') return 0;
    const refund = Math.round(this.getBuildingTotalInvested(b) * 0.5);
    this.cash += refund;
    this.tiles[b.y][b.x].buildingId = null;
    this.buildings.delete(buildingId);
    this.links = this.links.filter((l) => l.fromId !== buildingId && l.toId !== buildingId);
    this.recomputeAdjacencyAndPower();
    this.saveToStorage();
    return refund;
  }

  public unlockAndTogglePolicy(policyId: string): { ok: boolean; active?: boolean; reason?: string } {
    const policy = POLICIES.find((p) => p.id === policyId);
    if (!policy) return { ok: false, reason: '找不到政策' };

    if (!this.unlockedPolicies.includes(policyId)) {
      if (this.cash < policy.unlockCost) {
        return { ok: false, reason: `金幣不足（解鎖需 $${policy.unlockCost}）` };
      }
      this.cash -= policy.unlockCost;
      this.unlockedPolicies.push(policyId);
      this.activePolicies.push(policyId);
      this.recomputeAdjacencyAndPower();
      this.saveToStorage();
      return { ok: true, active: true };
    }

    const idx = this.activePolicies.indexOf(policyId);
    if (idx >= 0) {
      this.activePolicies.splice(idx, 1);
      this.recomputeAdjacencyAndPower();
      this.saveToStorage();
      return { ok: true, active: false };
    } else {
      this.activePolicies.push(policyId);
      this.recomputeAdjacencyAndPower();
      this.saveToStorage();
      return { ok: true, active: true };
    }
  }

  public canLinkBuildings(fromId: string, toId: string): { ok: boolean; itemId?: string; reason?: string } {
    if (fromId === toId) return { ok: false, reason: '不可連接自己' };
    const from = this.buildings.get(fromId);
    const to = this.buildings.get(toId);
    if (!from || !to) return { ok: false, reason: '建築不存在' };

    const fromRecipe = from.recipeId ? RECIPES[from.recipeId] : undefined;
    const producedItems = [
      ...(fromRecipe?.outputs.map((o) => o.itemId) ?? []),
      ...(fromRecipe?.byproducts?.map((o) => o.itemId) ?? []),
    ];
    if (producedItems.length === 0 && !BUILDINGS[from.type].isLogisticsHub) {
      return { ok: false, reason: '來源建築沒有可輸出的物資' };
    }

    const toDef = BUILDINGS[to.type];
    if (toDef.isTradeCenter || toDef.isLogisticsHub) {
      const itemId = producedItems[0] ?? Object.keys(from.outputBuffer)[0];
      if (!itemId) return { ok: false, reason: '沒有可運送的物資' };
      const dup = this.links.some((l) => l.fromId === fromId && l.toId === toId && l.itemId === itemId);
      if (dup) return { ok: false, reason: '已存在相同輸送線' };
      return { ok: true, itemId };
    }

    const toRecipe = to.recipeId ? RECIPES[to.recipeId] : undefined;
    if (!toRecipe) return { ok: false, reason: '目標建築無配方' };

    const candidateItems = new Set([
      ...producedItems,
      ...Object.keys(from.outputBuffer),
    ]);
    const matched = toRecipe.inputs.find((inp) => candidateItems.has(inp.itemId));
    if (!matched) {
      return { ok: false, reason: '目標建築不需要來源建築的物資' };
    }

    const dup = this.links.some((l) => l.fromId === fromId && l.toId === toId && l.itemId === matched.itemId);
    if (dup) return { ok: false, reason: '已存在相同輸送線' };
    return { ok: true, itemId: matched.itemId };
  }

  public createLink(fromId: string, toId: string): { ok: boolean; link?: SupplyLink; reason?: string } {
    const check = this.canLinkBuildings(fromId, toId);
    if (!check.ok || !check.itemId) return { ok: false, reason: check.reason };
    const from = this.buildings.get(fromId)!;
    const to = this.buildings.get(toId)!;
    const dist = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const link: SupplyLink = {
      id: `link_${this.nextLinkId++}`,
      fromId,
      toId,
      itemId: check.itemId,
      distance: dist,
      packets: [],
      cooldown: 0,
    };
    this.links.push(link);
    this.saveToStorage();
    return { ok: true, link };
  }

  public removeLink(linkId: string): void {
    this.links = this.links.filter((l) => l.id !== linkId);
    this.saveToStorage();
  }

  public upgradeLogistics(): { ok: boolean; reason?: string } {
    const next = LOGISTICS_UPGRADES.find((u) => u.level === this.logisticsLevel + 1);
    if (!next) return { ok: false, reason: '物流科技已達最高等級' };
    if (this.cash < next.cost) return { ok: false, reason: `金幣不足（需要 $${next.cost}）` };
    this.cash -= next.cost;
    this.logisticsLevel = next.level;
    this.saveToStorage();
    return { ok: true };
  }

  public toggleFuelBoost(): boolean {
    this.fuelBoostActive = !this.fuelBoostActive;
    this.saveToStorage();
    return this.fuelBoostActive;
  }

  public getTransportSpeedMult(from?: BuildingInstance, to?: BuildingInstance): number {
    const tech = LOGISTICS_UPGRADES.find((u) => u.level === this.logisticsLevel) ?? LOGISTICS_UPGRADES[0];
    let mult = tech.speedMult;

    if (this.fuelBoostActive && this.fuelPool > 0) {
      mult *= 1.5;
    }

    if (from && to) {
      for (const b of this.buildings.values()) {
        const def = BUILDINGS[b.type];
        if (!def.isLogisticsHub) continue;
        const r = def.hubRadius ?? 3;
        const nearFrom = Math.abs(b.x - from.x) <= r && Math.abs(b.y - from.y) <= r;
        const nearTo = Math.abs(b.x - to.x) <= r && Math.abs(b.y - to.y) <= r;
        if (nearFrom || nearTo) {
          mult *= 1.5;
          break;
        }
      }
    }
    return mult;
  }

  private recomputeAdjacencyAndPower(): void {
    let gen = 0;
    let use = 0;
    const perNeighborBonus = this.activePolicies.includes('adj_boost') ? 0.375 : 0.25;
    const maxAdjBonus = this.activePolicies.includes('adj_boost') ? 1.5 : 1.0;

    for (const b of this.buildings.values()) {
      const def = BUILDINGS[b.type];
      const scale = 1 + (b.level - 1) * 0.25;
      if (def.powerDemand < 0) {
        gen += Math.round(-def.powerDemand * scale);
      } else if (def.powerDemand > 0) {
        use += Math.round(def.powerDemand * scale);
      }

      let bonus = 0;
      const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      for (const [dx, dy] of dirs) {
        const nb = this.getBuildingAt(b.x + dx, b.y + dy);
        if (!nb) continue;
        const nbDef = BUILDINGS[nb.type];
        if (
          nbDef.category === 'basic_process' ||
          nbDef.category === 'food_craft' ||
          nbDef.category === 'advanced_craft' ||
          nbDef.isLogisticsHub ||
          nbDef.isTradeCenter
        ) {
          bonus += perNeighborBonus;
        }
      }
      b.adjacencyBonus = Math.min(maxAdjBonus, bonus);
    }

    if (this.activePolicies.includes('power_grid')) {
      gen = Math.round(gen * 1.25);
    }

    this.powerGen = gen;
    this.powerUse = use;

    const eff = use <= gen ? 1.0 : Math.max(0.25, gen / Math.max(1, use));
    for (const b of this.buildings.values()) {
      const def = BUILDINGS[b.type];
      b.powerEfficiency = def.powerDemand > 0 ? eff : 1.0;
    }
  }

  public getOnboardingState(): OnboardingState {
    if (this.onboardingSkipped) {
      return { step: 5, label: '新手引導已完成', done: true };
    }
    const arr = Array.from(this.buildings.values());
    const hasGather = arr.some((b) => BUILDINGS[b.type].category === 'gather');
    if (!hasGather) {
      return { step: 1, label: '1/4 點擊彩色原料格建造採集廠', done: false };
    }
    if (this.links.length === 0) {
      return { step: 2, label: '2/4 點建築「建立輸送線」連至市集', done: false };
    }
    const hasUpgraded = arr.some((b) => b.level >= 2);
    if (!hasUpgraded) {
      return { step: 3, label: '3/4 升級任意建築至 Lv.2', done: false };
    }
    const hasProcessor = arr.some((b) => {
      const cat = BUILDINGS[b.type].category;
      return cat === 'basic_process' || cat === 'food_craft' || cat === 'advanced_craft';
    });
    if (!hasProcessor && this.logisticsLevel < 2) {
      return { step: 4, label: '4/4 建造加工廠或升級物流科技', done: false };
    }
    return { step: 5, label: '新手引導已完成！', done: true };
  }

  public getValuation(): number {
    let total = this.cash;
    for (const b of this.buildings.values()) {
      total += Math.round(this.getBuildingTotalInvested(b) * 0.8);
    }
    return Math.round(total);
  }

  public tick(rawDt: number): void {
    const dt = Math.min(0.25, rawDt) * this.simSpeed;
    this.simTime += dt;

    for (const b of this.buildings.values()) {
      const def = BUILDINGS[b.type];
      if (def.isTradeCenter || def.isLogisticsHub) {
        b.status = 'working';
        continue;
      }

      const recipe = b.recipeId ? RECIPES[b.recipeId] : undefined;
      if (!recipe) {
        b.status = 'idle';
        continue;
      }

      const totalOut = Object.values(b.outputBuffer).reduce((s, v) => s + v, 0);
      if (totalOut >= 20 + b.level * 5) {
        b.status = 'output_full';
        continue;
      }

      const hasInputs = recipe.inputs.every(
        (inp) => (b.inputBuffer[inp.itemId] ?? 0) >= inp.amount
      );
      if (!hasInputs) {
        b.status = 'no_input';
        continue;
      }

      b.status = b.powerEfficiency < 0.7 ? 'low_power' : 'working';
      b.progress += dt * this.getProductionSpeedMult(b);

      if (b.progress >= recipe.duration) {
        b.progress -= recipe.duration;
        for (const inp of recipe.inputs) {
          b.inputBuffer[inp.itemId] -= inp.amount;
        }
        for (const out of recipe.outputs) {
          b.outputBuffer[out.itemId] = (b.outputBuffer[out.itemId] ?? 0) + out.amount;
          const itemDef = ITEMS[out.itemId];
          if (itemDef?.fuelValue && this.fuelPool < 100) {
            this.fuelPool = Math.min(100, this.fuelPool + itemDef.fuelValue * 0.2);
          }
        }
        if (recipe.byproducts) {
          for (const bp of recipe.byproducts) {
            b.outputBuffer[bp.itemId] = (b.outputBuffer[bp.itemId] ?? 0) + bp.amount;
          }
        }
      }
    }

    const tech = LOGISTICS_UPGRADES.find((u) => u.level === this.logisticsLevel) ?? LOGISTICS_UPGRADES[0];
    if (this.fuelBoostActive && this.fuelPool > 0) {
      const burnMult = this.activePolicies.includes('eco_fuel') ? 0.6 : 1.0;
      this.fuelPool = Math.max(0, this.fuelPool - dt * 0.6 * burnMult);
      if (this.fuelPool <= 0) this.fuelBoostActive = false;
    }

    for (const link of this.links) {
      const from = this.buildings.get(link.fromId);
      const to = this.buildings.get(link.toId);
      if (!from || !to) continue;

      const speedTilesPerSec = 1.6 * this.getTransportSpeedMult(from, to);
      link.cooldown -= dt;
      const available = from.outputBuffer[link.itemId] ?? 0;
      if (link.cooldown <= 0 && available >= 1 && link.packets.length < 4) {
        const sendAmt = Math.min(available, tech.capacity);
        from.outputBuffer[link.itemId] -= sendAmt;
        link.packets.push({
          id: `pkt_${this.nextPacketId++}`,
          itemId: link.itemId,
          amount: sendAmt,
          progress: 0,
          speedTilesPerSec,
        });
        link.cooldown = Math.max(0.35, 1.1 / tech.speedMult);
      }

      for (let i = link.packets.length - 1; i >= 0; i--) {
        const pkt = link.packets[i];
        pkt.progress += (dt * speedTilesPerSec) / Math.max(1, link.distance);
        if (pkt.progress >= 1.0) {
          this.deliverPacket(to, pkt.itemId, pkt.amount);
          link.packets.splice(i, 1);
        }
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].age += rawDt;
      if (this.floatingTexts[i].age >= this.floatingTexts[i].duration) {
        this.floatingTexts.splice(i, 1);
      }
    }

    this.recentEarningsWindow = this.recentEarningsWindow.filter((e) => this.simTime - e.time <= 5);
    const sum5s = this.recentEarningsWindow.reduce((s, e) => s + e.amount, 0);
    this.cashPerSec = Math.round((sum5s / 5) * 10) / 10;

    this.marketTimer += dt;
    if (this.marketTimer >= 35) {
      this.marketTimer = 0;
      for (const id of Object.keys(this.marketMultipliers)) {
        const delta = (Math.random() - 0.5) * 0.24;
        this.marketMultipliers[id] = Math.max(0.75, Math.min(1.45, +(this.marketMultipliers[id] + delta).toFixed(2)));
      }
      this.refreshHotItems();
    }

    this.saveTimer += rawDt;
    if (this.saveTimer >= 15) {
      this.saveTimer = 0;
      this.saveToStorage();
    }
  }

  private deliverPacket(to: BuildingInstance, itemId: string, amount: number): void {
    const def = BUILDINGS[to.type];
    if (def.isTradeCenter) {
      const item = ITEMS[itemId];
      const base = item?.basePrice ?? 10;
      const mult = this.marketMultipliers[itemId] ?? 1.0;
      const hotBonus = this.hotItemIds.includes(itemId) ? 1.35 : 1.0;
      const policyBonus = this.activePolicies.includes('free_trade') ? 1.2 : 1.0;
      const coreBonus = 1 + (to.level - 1) * 0.15;
      const earned = Math.round(base * mult * hotBonus * policyBonus * coreBonus * amount);
      this.cash += earned;
      this.totalEarned += earned;
      this.recentEarningsWindow.push({ time: this.simTime, amount: earned });
      this.floatingTexts.push({
        id: `ft_${this.nextFloatId++}`,
        x: to.x,
        y: to.y,
        text: `+$${earned}`,
        color: '#f5c342',
        age: 0,
        duration: 1.2,
      });
      this.onCoinEarned?.(earned, to.x, to.y);

      if (this.activeContract && this.activeContract.itemId === itemId) {
        this.activeContract.delivered += amount;
        if (this.activeContract.delivered >= this.activeContract.targetAmount) {
          const completed = this.activeContract;
          this.cash += completed.rewardCash;
          this.totalEarned += completed.rewardCash;
          this.floatingTexts.push({
            id: `ft_${this.nextFloatId++}`,
            x: to.x,
            y: Math.max(0, to.y - 0.6),
            text: `委託達成 +$${completed.rewardCash}`,
            color: '#4ade80',
            age: 0,
            duration: 1.8,
          });
          this.onContractCompleted?.(completed);
          this.activeContract = this.generateContract();
        }
      }
      return;
    }

    if (def.isLogisticsHub) {
      to.outputBuffer[itemId] = (to.outputBuffer[itemId] ?? 0) + amount;
      return;
    }

    to.inputBuffer[itemId] = (to.inputBuffer[itemId] ?? 0) + amount;
  }

  public getSnapshot(): GameSnapshot {
    return {
      boardSize: BOARD_SIZE,
      cash: Math.round(this.cash),
      cashPerSec: this.cashPerSec,
      totalEarned: Math.round(this.totalEarned),
      valuation: this.getValuation(),
      powerGen: this.powerGen,
      powerUse: this.powerUse,
      fuelPool: Math.round(this.fuelPool),
      fuelBoostActive: this.fuelBoostActive,
      logisticsLevel: this.logisticsLevel,
      transportSpeedMult: this.getTransportSpeedMult(),
      simSpeed: this.simSpeed,
      marketMultipliers: { ...this.marketMultipliers },
      hotItemIds: [...this.hotItemIds],
      unlockedPolicies: [...this.unlockedPolicies],
      activePolicies: [...this.activePolicies],
      activeContract: this.activeContract ? { ...this.activeContract } : null,
      onboarding: this.getOnboardingState(),
      buildingCount: this.buildings.size,
      linkCount: this.links.length,
      bgmEnabled: this.bgmEnabled,
      sfxEnabled: this.sfxEnabled,
      lastSavedAt: this.lastSavedAt,
    };
  }

  public saveToStorage(): void {
    this.lastSavedAt = Date.now();
    const payload: SavedV2State = {
      version: 2,
      cash: this.cash,
      totalEarned: this.totalEarned,
      fuelPool: this.fuelPool,
      fuelBoostActive: this.fuelBoostActive,
      logisticsLevel: this.logisticsLevel,
      simSpeed: this.simSpeed,
      bgmEnabled: this.bgmEnabled,
      sfxEnabled: this.sfxEnabled,
      lastSavedAt: this.lastSavedAt,
      buildings: Array.from(this.buildings.values()),
      links: this.links,
      unlockedPolicies: this.unlockedPolicies,
      activePolicies: this.activePolicies,
      activeContract: this.activeContract,
      onboardingSkipped: this.onboardingSkipped,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  public loadFromStorage(): { loaded: boolean; offlineSeconds: number } {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { loaded: false, offlineSeconds: 0 };
      const data = JSON.parse(raw) as SavedV2State;
      if (!data || data.version !== 2 || !Array.isArray(data.buildings)) {
        return { loaded: false, offlineSeconds: 0 };
      }

      this.generateBoard();
      this.buildings.clear();
      this.links = data.links ?? [];

      for (const b of data.buildings) {
        this.buildings.set(b.id, b);
        if (this.isInBounds(b.x, b.y)) {
          this.tiles[b.y][b.x].buildingId = b.id;
        }
      }

      this.cash = data.cash ?? 600;
      this.totalEarned = data.totalEarned ?? 0;
      this.fuelPool = data.fuelPool ?? 20;
      this.fuelBoostActive = data.fuelBoostActive ?? false;
      this.logisticsLevel = data.logisticsLevel ?? 1;
      this.simSpeed = data.simSpeed ?? 1;
      this.bgmEnabled = data.bgmEnabled ?? true;
      this.sfxEnabled = data.sfxEnabled ?? true;
      this.unlockedPolicies = data.unlockedPolicies ?? [];
      this.activePolicies = data.activePolicies ?? [];
      this.activeContract = data.activeContract ?? this.generateContract();
      this.onboardingSkipped = data.onboardingSkipped ?? false;

      this.recomputeAdjacencyAndPower();

      const elapsed = Math.max(0, Math.min(3600, (Date.now() - (data.lastSavedAt ?? Date.now())) / 1000));
      if (elapsed > 5) {
        const steps = Math.min(180, Math.floor(elapsed));
        for (let i = 0; i < steps; i++) {
          this.tick(0.25);
        }
      }
      return { loaded: true, offlineSeconds: Math.floor(elapsed) };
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
