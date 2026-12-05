import { PUZZLE_TILE_LIST, PUZZLE_TILES } from '../data/puzzleTiles';
import { RELICS, RENT_SCHEDULE } from '../data/relics';
import {
  FarmKeeperSnapshot,
  FloatingText,
  GamePhase,
  PlacedTile,
  RelicDef,
  SaveSlotSummary,
  ShopOffer,
  SynergyLinkPreview,
  TileYieldEval,
} from '../types';

const SAVE_KEY = 'pfp_v3_farmkeeper';
const SLOT_KEYS: Record<1 | 2 | 3, string> = {
  1: 'pfp_v3_slot_1',
  2: 'pfp_v3_slot_2',
  3: 'pfp_v3_slot_3',
};

interface SavedFarmKeeper {
  version: number;
  day: number;
  cycle: number;
  daysUntilRent: number;
  boardSize: number;
  cash: number;
  rerollCost: number;
  freeRerollsLeft: number;
  activeRelics: string[];
  shopOffers: ShopOffer[];
  tiles: PlacedTile[];
  endlessMode: boolean;
  totalEarned: number;
  bestDayIncome: number;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  tutorialStep?: number;
  lastSavedAt?: number;
}

export class FarmKeeperEngine {
  public day = 1;
  public cycle = 1;
  public daysUntilRent = 4;
  public boardSize = 5;
  public cash = 25;
  public rerollCost = 5;
  public freeRerollsLeft = 0;
  public phase: GamePhase = 'playing';
  public shopOffers: ShopOffer[] = [];
  public activeRelics: string[] = [];
  public pendingRelicChoices: RelicDef[] = [];
  public selectedOfferId: string | null = null;
  public shovelMode = false;
  public endlessMode = false;
  public totalEarned = 0;
  public bestDayIncome = 0;
  public bgmEnabled = true;
  public sfxEnabled = true;
  public tutorialStep = 1;
  public lastSavedAt = Date.now();

  public tiles: Map<string, PlacedTile> = new Map();
  public floatingTexts: FloatingText[] = [];
  public resolvingTile: { x: number; y: number } | null = null;
  public tileBounceMap: Map<string, number> = new Map();

  public onTileResolved?: (tile: PlacedTile, income: number, comboIndex: number) => void;
  public onRentPaid?: (rent: number, completedCycle: number) => void;
  public onGameOver?: () => void;
  public onStateChanged?: () => void;

  private uidCounter = 1;
  private resolveQueue: PlacedTile[] = [];
  private resolveTimer = 0;
  private resolveCombo = 0;
  private dayIncomeAcc = 0;

  constructor() {
    if (!this.loadFromStorage()) {
      this.startNewRun(true);
    }
  }

  public key(x: number, y: number): string {
    return `${x},${y}`;
  }

  public isInBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.boardSize && y >= 0 && y < this.boardSize;
  }

  public getTileAt(x: number, y: number): PlacedTile | undefined {
    return this.tiles.get(this.key(x, y));
  }

  public getRentDue(): number {
    const idx = this.cycle - 1;
    const base =
      idx < RENT_SCHEDULE.length
        ? RENT_SCHEDULE[idx]
        : Math.round(RENT_SCHEDULE[RENT_SCHEDULE.length - 1] * Math.pow(1.65, idx - RENT_SCHEDULE.length + 1));
    return this.activeRelics.includes('landlord_bane') ? Math.round(base * 0.85) : base;
  }

  public getEffectiveCost(baseCost: number): number {
    return this.activeRelics.includes('guild_discount') ? Math.max(1, Math.round(baseCost * 0.8)) : baseCost;
  }

  public getUpgradeCost(tile: PlacedTile): number {
    const def = PUZZLE_TILES[tile.tileId];
    if (!def || tile.level >= 3) return 0;
    const raw = Math.round(def.cost * (tile.level === 1 ? 1.5 : 2.5));
    return this.getEffectiveCost(raw);
  }

  public startNewRun(withTutorial = false): void {
    this.day = 1;
    this.cycle = 1;
    this.daysUntilRent = 4;
    this.boardSize = 5;
    this.cash = 25;
    this.rerollCost = 5;
    this.freeRerollsLeft = 0;
    this.phase = 'playing';
    this.activeRelics = [];
    this.pendingRelicChoices = [];
    this.selectedOfferId = null;
    this.shovelMode = false;
    this.endlessMode = false;
    this.totalEarned = 0;
    this.bestDayIncome = 0;
    this.tutorialStep = withTutorial ? 1 : 0;
    this.tiles.clear();
    this.floatingTexts = [];
    this.resolvingTile = null;
    this.resolveQueue = [];
    this.tileBounceMap.clear();
    this.uidCounter = 1;

    this.placeInternal('pond', 1, 2);
    this.placeInternal('wheat', 2, 2);

    this.rollShopOffers();
    this.saveToStorage();
    this.onStateChanged?.();
  }

  public advanceTutorial(): void {
    if (this.tutorialStep <= 0) return;
    if (this.tutorialStep >= 5) {
      this.tutorialStep = 0;
    } else {
      this.tutorialStep += 1;
    }
    this.saveToStorage();
    this.onStateChanged?.();
  }

  public skipTutorial(): void {
    this.tutorialStep = 0;
    this.saveToStorage();
    this.onStateChanged?.();
  }

  public restartTutorial(): void {
    this.tutorialStep = 1;
    this.saveToStorage();
    this.onStateChanged?.();
  }

  private placeInternal(tileId: string, x: number, y: number): PlacedTile {
    const t: PlacedTile = {
      uid: `t_${this.uidCounter++}`,
      tileId,
      x,
      y,
      ageDays: 0,
      growthProgress: 0,
      permBonus: 0,
      lastIncome: 0,
      level: 1,
    };
    this.tiles.set(this.key(x, y), t);
    return t;
  }

  public rollShopOffers(): void {
    const offers: ShopOffer[] = [];
    const pool = PUZZLE_TILE_LIST.filter((def) => {
      if (this.cycle === 1 && def.rarity === 'rare') return false;
      return true;
    });

    for (let i = 0; i < 3; i++) {
      const weighted: typeof pool = [];
      for (const item of pool) {
        const w = item.rarity === 'common' ? 5 : item.rarity === 'uncommon' ? 3 : this.cycle >= 3 ? 2 : 1;
        for (let k = 0; k < w; k++) weighted.push(item);
      }
      const picked = weighted[Math.floor(Math.random() * weighted.length)] ?? PUZZLE_TILE_LIST[0];
      offers.push({
        offerId: `offer_${this.uidCounter++}`,
        tileId: picked.id,
        cost: this.getEffectiveCost(picked.cost),
        sold: false,
      });
    }
    this.shopOffers = offers;
    this.selectedOfferId = null;
  }

  public selectOffer(offerId: string | null): void {
    if (this.phase !== 'playing') return;
    if (offerId === this.selectedOfferId) {
      this.selectedOfferId = null;
    } else {
      const offer = this.shopOffers.find((o) => o.offerId === offerId && !o.sold);
      this.selectedOfferId = offer ? offer.offerId : null;
      if (this.selectedOfferId) {
        this.shovelMode = false;
        if (this.tutorialStep === 2) {
          this.tutorialStep = 3;
        }
      }
    }
    this.onStateChanged?.();
  }

  public toggleShovelMode(): void {
    if (this.phase !== 'playing') return;
    this.shovelMode = !this.shovelMode;
    if (this.shovelMode) this.selectedOfferId = null;
    this.onStateChanged?.();
  }

  public buyAndPlace(offerId: string, x: number, y: number): { ok: boolean; tile?: PlacedTile; reason?: string } {
    if (this.phase !== 'playing') return { ok: false, reason: '結算中無法放置' };
    if (!this.isInBounds(x, y)) return { ok: false, reason: '超出棋盤範圍' };
    if (this.getTileAt(x, y)) return { ok: false, reason: '此格已有圖塊' };

    const offer = this.shopOffers.find((o) => o.offerId === offerId && !o.sold);
    if (!offer) return { ok: false, reason: '商店商品無效' };
    if (this.cash < offer.cost) return { ok: false, reason: `金幣不足（需要 $${offer.cost}）` };

    this.cash -= offer.cost;
    offer.sold = true;
    this.selectedOfferId = null;
    const placed = this.placeInternal(offer.tileId, x, y);
    this.tileBounceMap.set(this.key(x, y), 1.0);

    if (this.tutorialStep === 3) {
      this.tutorialStep = 4;
    }

    this.saveToStorage();
    this.onStateChanged?.();
    return { ok: true, tile: placed };
  }

  public rerollShop(): { ok: boolean; reason?: string } {
    if (this.phase !== 'playing') return { ok: false, reason: '目前無法重抽' };
    if (this.freeRerollsLeft > 0) {
      this.freeRerollsLeft -= 1;
    } else {
      if (this.cash < this.rerollCost) {
        return { ok: false, reason: `金幣不足（重抽需 $${this.rerollCost}）` };
      }
      this.cash -= this.rerollCost;
    }
    this.rollShopOffers();
    this.saveToStorage();
    this.onStateChanged?.();
    return { ok: true };
  }

  public removeTile(x: number, y: number): { ok: boolean; refund: number } {
    if (this.phase !== 'playing') return { ok: false, refund: 0 };
    const t = this.getTileAt(x, y);
    if (!t) return { ok: false, refund: 0 };
    const def = PUZZLE_TILES[t.tileId];
    const refund = Math.max(1, Math.round((def?.cost ?? 4) * 0.5 * t.level));
    this.cash += refund;
    this.tiles.delete(this.key(x, y));
    this.shovelMode = false;
    this.spawnFloat(x, y, `+$${refund}`, '#fbbf24');
    this.saveToStorage();
    this.onStateChanged?.();
    return { ok: true, refund };
  }

  public upgradeTile(x: number, y: number): { ok: boolean; reason?: string } {
    if (this.phase !== 'playing') return { ok: false, reason: '目前無法升級' };
    const t = this.getTileAt(x, y);
    if (!t) return { ok: false, reason: '找不到圖塊' };
    if (t.level >= 3) return { ok: false, reason: '已達最高等級 Lv.3' };
    const cost = this.getUpgradeCost(t);
    if (this.cash < cost) return { ok: false, reason: `金幣不足（需要 $${cost}）` };
    this.cash -= cost;
    t.level += 1;
    this.tileBounceMap.set(this.key(x, y), 1.0);
    this.spawnFloat(x, y, `Lv.${t.level}!`, '#4ade80');
    this.saveToStorage();
    this.onStateChanged?.();
    return { ok: true };
  }

  public evaluateTile(x: number, y: number, isResolvingCheck = false): TileYieldEval {
    const t = this.getTileAt(x, y);
    if (!t) return { total: 0, breakdown: [], synergies: [] };
    return this.evaluateVirtualTile(t, this.tiles, isResolvingCheck);
  }

  public previewPlacement(tileId: string, x: number, y: number): TileYieldEval {
    if (this.getTileAt(x, y)) return { total: 0, breakdown: [], synergies: [] };
    const virtualTile: PlacedTile = {
      uid: 'preview',
      tileId,
      x,
      y,
      ageDays: 0,
      growthProgress: 0,
      permBonus: 0,
      lastIncome: 0,
      level: 1,
    };
    const virtualMap = new Map(this.tiles);
    virtualMap.set(this.key(x, y), virtualTile);
    return this.evaluateVirtualTile(virtualTile, virtualMap, false);
  }

  private evaluateVirtualTile(
    t: PlacedTile,
    gridMap: Map<string, PlacedTile>,
    isResolvingCheck: boolean
  ): TileYieldEval {
    const def = PUZZLE_TILES[t.tileId];
    if (!def) return { total: 0, breakdown: [], synergies: [] };

    const breakdown: string[] = [];
    const synergies: SynergyLinkPreview[] = [];

    const effectiveGrowth = def.growthDays
      ? Math.max(1, def.growthDays - (this.activeRelics.includes('harvest_season') ? 1 : 0))
      : 1;

    if (isResolvingCheck && effectiveGrowth > 1 && t.growthProgress + 1 < effectiveGrowth) {
      breakdown.push(`蓄力成長中 (${t.growthProgress + 1}/${effectiveGrowth} 天)`);
      return { total: 0, breakdown, synergies };
    }

    const levelMult = t.level === 1 ? 1 : t.level === 2 ? 1.8 : 2.8;
    let base = def.baseIncome;
    breakdown.push(`基礎產值 +$${base}`);

    if (t.permBonus > 0) {
      base += t.permBonus;
      breakdown.push(`堆肥強化 +$${t.permBonus}`);
    }

    if (this.activeRelics.includes('golden_compost') && def.category === 'crop') {
      base += 3;
      breakdown.push(`黃金堆肥 +$3`);
    }

    if (this.activeRelics.includes('mana_resonance')) {
      let lv2Count = 0;
      for (const other of gridMap.values()) {
        if (other.level >= 2) lv2Count++;
      }
      if (lv2Count > 0) {
        base += lv2Count * 2;
        breakdown.push(`魔導共鳴 +$${lv2Count * 2}`);
      }
    }

    const orthoDirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const orthoNeighbors: PlacedTile[] = [];
    for (const [dx, dy] of orthoDirs) {
      const nb = gridMap.get(this.key(t.x + dx, t.y + dy));
      if (nb) orthoNeighbors.push(nb);
    }

    const ringNeighbors: PlacedTile[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nb = gridMap.get(this.key(t.x + dx, t.y + dy));
        if (nb) ringNeighbors.push(nb);
      }
    }

    const waterSources = orthoNeighbors.filter((nb) => PUZZLE_TILES[nb.tileId]?.isWaterSource);
    const hasWater = waterSources.length > 0;

    let flatBonus = 0;
    let mult = levelMult;
    if (t.level > 1) {
      breakdown.push(`Lv.${t.level} 等級倍率 ×${levelMult}`);
    }

    const addSyn = (other: PlacedTile, label: string, color = '#4ade80') => {
      synergies.push({
        fromX: other.x,
        fromY: other.y,
        toX: t.x,
        toY: t.y,
        label,
        color,
      });
    };

    if (def.category === 'crop' && hasWater) {
      if (def.id === 'watermelon') {
        flatBonus += 10;
        breakdown.push('相鄰水源 +$10');
      } else {
        mult *= 1.5;
        breakdown.push('相鄰水源 ×1.5');
      }
      if (this.activeRelics.includes('fertile_riverbank')) {
        flatBonus += 3;
        breakdown.push('肥沃河岸 +$3');
      }
      addSyn(waterSources[0], '灌溉', '#38bdf8');
    }

    if (def.id === 'wheat') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'wheat') {
          flatBonus += 2;
          breakdown.push('相鄰小麥 +$2');
          addSyn(nb, '+$2');
        }
      }
    } else if (def.id === 'carrot') {
      for (const nb of orthoNeighbors) {
        if (PUZZLE_TILES[nb.tileId]?.category === 'fish_animal') {
          flatBonus += 4;
          breakdown.push(`相鄰${PUZZLE_TILES[nb.tileId].name} +$4`);
          addSyn(nb, '+$4');
        }
      }
    } else if (def.id === 'tomato') {
      for (const nb of orthoNeighbors) {
        if (PUZZLE_TILES[nb.tileId]?.category === 'crop') {
          flatBonus += 3;
          breakdown.push(`相鄰${PUZZLE_TILES[nb.tileId].name} +$3`);
          addSyn(nb, '+$3');
        }
      }
    } else if (def.id === 'apple_tree') {
      const bee = orthoNeighbors.find((nb) => nb.tileId === 'beehive');
      if (bee) {
        flatBonus += 8;
        breakdown.push('蜂箱授粉 +$8');
        addSyn(bee, '+$8');
      }
    } else if (def.id === 'banana_tree') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'pond') {
          flatBonus += 7;
          breakdown.push('相鄰池塘 +$7');
          addSyn(nb, '+$7');
        }
      }
    } else if (def.id === 'sugarcane') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'bakery' || nb.tileId === 'cafe') {
          flatBonus += 6;
          breakdown.push(`供應${PUZZLE_TILES[nb.tileId].name} +$6`);
          addSyn(nb, '+$6');
        }
      }
    } else if (def.id === 'coffee_tree') {
      const cafe = orthoNeighbors.find((nb) => nb.tileId === 'cafe');
      if (cafe) {
        flatBonus += 14;
        breakdown.push('供應咖啡館 +$14');
        addSyn(cafe, '+$14');
      }
    } else if (def.id === 'pond') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'salmon_cage' || nb.tileId === 'pearl_oyster') {
          flatBonus += 4;
          breakdown.push(`魚類共生 +$4`);
          addSyn(nb, '+$4', '#38bdf8');
        }
      }
    } else if (def.id === 'salmon_cage') {
      if (orthoNeighbors.some((nb) => nb.tileId === 'pond')) {
        const p = orthoNeighbors.find((nb) => nb.tileId === 'pond')!;
        flatBonus += 8;
        breakdown.push('相鄰池塘 +$8');
        addSyn(p, '+$8', '#38bdf8');
      }
      const mill = orthoNeighbors.find((nb) => nb.tileId === 'water_mill');
      if (mill) {
        flatBonus += 5;
        breakdown.push('相鄰水車 +$5');
        addSyn(mill, '+$5');
      }
    } else if (def.id === 'pearl_oyster') {
      const p = orthoNeighbors.find((nb) => nb.tileId === 'pond');
      if (p) {
        flatBonus += 18;
        breakdown.push('相鄰池塘 +$18');
        addSyn(p, '+$18', '#38bdf8');
      }
    } else if (def.id === 'cow_shed') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'wheat' || nb.tileId === 'carrot') {
          flatBonus += 5;
          breakdown.push(`飼料(${PUZZLE_TILES[nb.tileId].name}) +$5`);
          addSyn(nb, '+$5');
        }
      }
    } else if (def.id === 'beehive') {
      for (const nb of ringNeighbors) {
        if (PUZZLE_TILES[nb.tileId]?.category === 'crop') {
          flatBonus += 3;
          addSyn(nb, '+$3');
        }
      }
      const count = ringNeighbors.filter((nb) => PUZZLE_TILES[nb.tileId]?.category === 'crop').length;
      if (count > 0) breakdown.push(`採蜜 ${count} 格作物 +$${count * 3}`);
    } else if (def.id === 'water_mill') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'wheat') {
          flatBonus += 6;
          breakdown.push('磨製小麥 +$6');
          addSyn(nb, '+$6');
        }
      }
      if (hasWater) {
        flatBonus += 5;
        breakdown.push('水力驅動 +$5');
        addSyn(waterSources[0], '+$5', '#38bdf8');
      }
    } else if (def.id === 'bakery') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'water_mill' || nb.tileId === 'wheat') {
          flatBonus += 8;
          breakdown.push(`麵粉原料 +$8`);
          addSyn(nb, '+$8');
        } else if (nb.tileId === 'sugarcane' || nb.tileId === 'apple_tree') {
          flatBonus += 7;
          breakdown.push(`甜點配料 +$7`);
          addSyn(nb, '+$7');
        }
      }
    } else if (def.id === 'smokehouse') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'salmon_cage' || nb.tileId === 'pearl_oyster') {
          flatBonus += 10;
          breakdown.push(`煙燻海味 +$10`);
          addSyn(nb, '+$10');
        }
      }
    } else if (def.id === 'sushi_bar') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'salmon_cage') {
          flatBonus += 12;
          breakdown.push('新鮮鮭魚 +$12');
          addSyn(nb, '+$12');
        } else if (nb.tileId === 'pond') {
          flatBonus += 8;
          breakdown.push('活水保鮮 +$8');
          addSyn(nb, '+$8', '#38bdf8');
        }
      }
    } else if (def.id === 'cheese_maker') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'cow_shed') {
          flatBonus += 11;
          breakdown.push('鮮奶乳源 +$11');
          addSyn(nb, '+$11');
        }
      }
    } else if (def.id === 'cafe') {
      for (const nb of orthoNeighbors) {
        if (nb.tileId === 'coffee_tree' || nb.tileId === 'sugarcane' || nb.tileId === 'cheese_maker') {
          flatBonus += 10;
          breakdown.push(`精選配料 +$10`);
          addSyn(nb, '+$10');
        }
      }
    } else if (def.id === 'mana_tower') {
      let procCount = 0;
      for (const nb of ringNeighbors) {
        if (PUZZLE_TILES[nb.tileId]?.category === 'processor') {
          procCount++;
          addSyn(nb, '+$7', '#c084fc');
        }
      }
      if (procCount > 0) {
        flatBonus += procCount * 7;
        breakdown.push(`共鳴 ${procCount} 座工坊 +$${procCount * 7}`);
      }
    }

    for (const nb of ringNeighbors) {
      if (nb.tileId === 'sprinkler' && def.category === 'crop') {
        flatBonus += 3;
        breakdown.push('灑水器滋潤 +$3');
        addSyn(nb, '+$3', '#38bdf8');
      } else if (nb.tileId === 'scarecrow' && def.category === 'crop') {
        mult *= 1.4;
        breakdown.push('稻草人守護 ×1.4');
        addSyn(nb, '×1.4', '#fbbf24');
      } else if (nb.tileId === 'market_stall') {
        mult *= 1.3;
        breakdown.push('市集攤促銷 ×1.3');
        addSyn(nb, '×1.3', '#fbbf24');
      }
    }

    for (const other of gridMap.values()) {
      if (other.uid !== t.uid && other.y === t.y && other.tileId === 'golden_windmill') {
        mult *= 1.35;
        breakdown.push('黃金風車同列 ×1.35');
        addSyn(other, '×1.35', '#fbbf24');
      }
    }

    if (this.activeRelics.includes('workshop_master') && def.category === 'processor') {
      mult *= 1.35;
      breakdown.push('工坊大師遺物 ×1.35');
    }

    const total = Math.max(0, Math.round((base + flatBonus) * mult));
    return { total, breakdown, synergies };
  }

  public getEstimatedDayIncome(): number {
    let sum = 0;
    for (const t of this.tiles.values()) {
      sum += this.evaluateTile(t.x, t.y, true).total;
    }
    if (this.activeRelics.includes('lightning_settlement')) {
      sum = Math.round(sum * 1.15);
    }
    return sum;
  }

  public startNextDay(): void {
    if (this.phase !== 'playing') return;
    this.selectedOfferId = null;
    this.shovelMode = false;
    this.phase = 'resolving';
    this.resolveQueue = Array.from(this.tiles.values()).sort((a, b) =>
      a.y !== b.y ? a.y - b.y : a.x - b.x
    );
    this.resolveTimer = 0.05;
    this.resolveCombo = 0;
    this.dayIncomeAcc = 0;
    this.onStateChanged?.();
  }

  public tick(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].age += dt;
      if (this.floatingTexts[i].age >= this.floatingTexts[i].duration) {
        this.floatingTexts.splice(i, 1);
      }
    }

    for (const [k, v] of this.tileBounceMap.entries()) {
      const next = v - dt * 3.5;
      if (next <= 0) this.tileBounceMap.delete(k);
      else this.tileBounceMap.set(k, next);
    }

    if (this.phase !== 'resolving') return;

    this.resolveTimer -= dt;
    if (this.resolveTimer > 0) return;

    if (this.resolveQueue.length > 0) {
      const tile = this.resolveQueue.shift()!;
      this.resolveSingleTile(tile);
      this.resolveTimer = 0.14;
      return;
    }

    this.finishDayResolution();
  }

  private resolveSingleTile(tile: PlacedTile): void {
    this.resolvingTile = { x: tile.x, y: tile.y };
    this.tileBounceMap.set(this.key(tile.x, tile.y), 1.0);

    const def = PUZZLE_TILES[tile.tileId];
    const effectiveGrowth = def?.growthDays
      ? Math.max(1, def.growthDays - (this.activeRelics.includes('harvest_season') ? 1 : 0))
      : 1;

    const evalRes = this.evaluateTile(tile.x, tile.y, true);
    tile.ageDays += 1;

    if (effectiveGrowth > 1) {
      tile.growthProgress += 1;
      if (tile.growthProgress >= effectiveGrowth) {
        tile.growthProgress = 0;
      }
    }

    if (tile.tileId === 'compost_bin') {
      const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      for (const [dx, dy] of dirs) {
        const nb = this.getTileAt(tile.x + dx, tile.y + dy);
        if (nb) {
          nb.permBonus += 1;
        }
      }
    }

    tile.lastIncome = evalRes.total;
    if (evalRes.total > 0) {
      this.cash += evalRes.total;
      this.totalEarned += evalRes.total;
      this.dayIncomeAcc += evalRes.total;
      this.spawnFloat(tile.x, tile.y, `+$${evalRes.total}`, '#fbbf24');
      this.onTileResolved?.(tile, evalRes.total, this.resolveCombo);
      this.resolveCombo += 1;
    } else {
      this.spawnFloat(tile.x, tile.y, '🌱', '#4ade80');
    }
    this.onStateChanged?.();
  }

  private finishDayResolution(): void {
    this.resolvingTile = null;

    if (this.activeRelics.includes('lightning_settlement') && this.dayIncomeAcc > 0) {
      const bonus = Math.round(this.dayIncomeAcc * 0.15);
      this.cash += bonus;
      this.totalEarned += bonus;
      this.dayIncomeAcc += bonus;
    }

    if (this.dayIncomeAcc > this.bestDayIncome) {
      this.bestDayIncome = this.dayIncomeAcc;
    }

    if (this.tutorialStep === 4) {
      this.tutorialStep = 5;
    }

    if (this.daysUntilRent <= 1) {
      const rent = this.getRentDue();
      if (this.cash >= rent) {
        this.cash -= rent;
        const finishedCycle = this.cycle;
        this.onRentPaid?.(rent, finishedCycle);

        if (finishedCycle === 8 && !this.endlessMode) {
          this.phase = 'victory';
          this.saveToStorage();
          this.onStateChanged?.();
          return;
        }

        this.cycle += 1;
        this.daysUntilRent = 4;
        this.day += 1;
        if (this.cycle === 2 && this.boardSize < 6) this.boardSize = 6;
        if (this.cycle === 4 && this.boardSize < 7) this.boardSize = 7;

        this.prepareRelicChoices();
        if (this.pendingRelicChoices.length > 0) {
          this.phase = 'relic_pick';
        } else {
          this.advanceToPlayingMorning();
        }
      } else {
        this.phase = 'gameover';
        this.onGameOver?.();
      }
    } else {
      this.daysUntilRent -= 1;
      this.day += 1;
      this.advanceToPlayingMorning();
    }

    this.saveToStorage();
    this.onStateChanged?.();
  }

  private prepareRelicChoices(): void {
    const available = RELICS.filter((r) => !this.activeRelics.includes(r.id));
    const picked: RelicDef[] = [];
    while (picked.length < 3 && available.length > 0) {
      const idx = Math.floor(Math.random() * available.length);
      picked.push(available.splice(idx, 1)[0]);
    }
    this.pendingRelicChoices = picked;
  }

  public pickRelic(relicId: string): void {
    if (this.phase !== 'relic_pick') return;
    if (!this.activeRelics.includes(relicId)) {
      this.activeRelics.push(relicId);
    }
    this.pendingRelicChoices = [];
    this.advanceToPlayingMorning();
    this.saveToStorage();
    this.onStateChanged?.();
  }

  public continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.endlessMode = true;
    this.cycle += 1;
    this.daysUntilRent = 4;
    this.day += 1;
    this.prepareRelicChoices();
    if (this.pendingRelicChoices.length > 0) {
      this.phase = 'relic_pick';
    } else {
      this.advanceToPlayingMorning();
    }
    this.saveToStorage();
    this.onStateChanged?.();
  }

  private advanceToPlayingMorning(): void {
    this.phase = 'playing';
    if (this.activeRelics.includes('early_bird')) {
      this.cash += 12;
      this.totalEarned += 12;
    }
    this.freeRerollsLeft = this.activeRelics.includes('free_reroll') ? 1 : 0;
    this.rollShopOffers();
  }

  public spawnFloat(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      id: `ft_${this.uidCounter++}`,
      x,
      y,
      text,
      color,
      age: 0,
      duration: 1.1,
    });
  }

  public getSnapshot(): FarmKeeperSnapshot {
    return {
      day: this.day,
      cycle: this.cycle,
      daysUntilRent: this.daysUntilRent,
      rentDue: this.getRentDue(),
      boardSize: this.boardSize,
      cash: this.cash,
      rerollCost: this.rerollCost,
      freeRerollsLeft: this.freeRerollsLeft,
      estimatedDayIncome: this.getEstimatedDayIncome(),
      phase: this.phase,
      shopOffers: this.shopOffers.map((o) => ({ ...o })),
      activeRelics: [...this.activeRelics],
      pendingRelicChoices: [...this.pendingRelicChoices],
      selectedOfferId: this.selectedOfferId,
      shovelMode: this.shovelMode,
      endlessMode: this.endlessMode,
      totalEarned: this.totalEarned,
      bestDayIncome: this.bestDayIncome,
      bgmEnabled: this.bgmEnabled,
      sfxEnabled: this.sfxEnabled,
      tutorialStep: this.tutorialStep,
      lastSavedAt: this.lastSavedAt,
    };
  }

  private serializeState(): SavedFarmKeeper {
    this.lastSavedAt = Date.now();
    return {
      version: 3,
      day: this.day,
      cycle: this.cycle,
      daysUntilRent: this.daysUntilRent,
      boardSize: this.boardSize,
      cash: this.cash,
      rerollCost: this.rerollCost,
      freeRerollsLeft: this.freeRerollsLeft,
      activeRelics: this.activeRelics,
      shopOffers: this.shopOffers,
      tiles: Array.from(this.tiles.values()),
      endlessMode: this.endlessMode,
      totalEarned: this.totalEarned,
      bestDayIncome: this.bestDayIncome,
      bgmEnabled: this.bgmEnabled,
      sfxEnabled: this.sfxEnabled,
      tutorialStep: this.tutorialStep,
      lastSavedAt: this.lastSavedAt,
    };
  }

  private applySerializedState(data: SavedFarmKeeper): boolean {
    if (!data || data.version !== 3 || !Array.isArray(data.tiles)) return false;

    this.day = data.day ?? 1;
    this.cycle = data.cycle ?? 1;
    this.daysUntilRent = data.daysUntilRent ?? 4;
    this.boardSize = data.boardSize ?? 5;
    this.cash = data.cash ?? 25;
    this.rerollCost = data.rerollCost ?? 5;
    this.freeRerollsLeft = data.freeRerollsLeft ?? 0;
    this.activeRelics = data.activeRelics ?? [];
    this.shopOffers = data.shopOffers ?? [];
    this.endlessMode = data.endlessMode ?? false;
    this.totalEarned = data.totalEarned ?? 0;
    this.bestDayIncome = data.bestDayIncome ?? 0;
    this.bgmEnabled = data.bgmEnabled ?? true;
    this.sfxEnabled = data.sfxEnabled ?? true;
    this.tutorialStep = typeof data.tutorialStep === 'number' ? data.tutorialStep : 0;
    this.lastSavedAt = data.lastSavedAt ?? Date.now();
    this.phase = 'playing';
    this.selectedOfferId = null;
    this.shovelMode = false;

    this.tiles.clear();
    for (const t of data.tiles) {
      this.tiles.set(this.key(t.x, t.y), t);
    }
    if (this.shopOffers.length === 0) {
      this.rollShopOffers();
    }
    return true;
  }

  public manualSave(): number {
    this.saveToStorage();
    this.onStateChanged?.();
    return this.lastSavedAt;
  }

  public saveToStorage(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.serializeState()));
    } catch {
      // ignore
    }
  }

  public loadFromStorage(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SavedFarmKeeper;
      return this.applySerializedState(data);
    } catch {
      return false;
    }
  }

  public listSaveSlots(): SaveSlotSummary[] {
    const slots: (1 | 2 | 3)[] = [1, 2, 3];
    return slots.map((slot) => {
      try {
        const raw = localStorage.getItem(SLOT_KEYS[slot]);
        if (!raw) return { slot, exists: false };
        const data = JSON.parse(raw) as SavedFarmKeeper;
        if (!data || data.version !== 3) return { slot, exists: false };
        return {
          slot,
          exists: true,
          day: data.day ?? 1,
          cycle: data.cycle ?? 1,
          cash: data.cash ?? 0,
          savedAt: data.lastSavedAt,
        };
      } catch {
        return { slot, exists: false };
      }
    });
  }

  public saveToSlot(slot: 1 | 2 | 3): boolean {
    try {
      const state = this.serializeState();
      localStorage.setItem(SLOT_KEYS[slot], JSON.stringify(state));
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      this.onStateChanged?.();
      return true;
    } catch {
      return false;
    }
  }

  public loadFromSlot(slot: 1 | 2 | 3): boolean {
    try {
      const raw = localStorage.getItem(SLOT_KEYS[slot]);
      if (!raw) return false;
      const data = JSON.parse(raw) as SavedFarmKeeper;
      if (!this.applySerializedState(data)) return false;
      this.saveToStorage();
      this.onStateChanged?.();
      return true;
    } catch {
      return false;
    }
  }

  public exportSaveCode(): string {
    const json = JSON.stringify(this.serializeState());
    return btoa(unescape(encodeURIComponent(json)));
  }

  public importSaveCode(code: string): boolean {
    try {
      const json = decodeURIComponent(escape(atob(code.trim())));
      const data = JSON.parse(json) as SavedFarmKeeper;
      if (!this.applySerializedState(data)) return false;
      this.saveToStorage();
      this.onStateChanged?.();
      return true;
    } catch {
      return false;
    }
  }
}
