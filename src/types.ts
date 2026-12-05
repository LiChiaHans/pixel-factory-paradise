export type TileCategory = 'crop' | 'fish_animal' | 'processor' | 'support';

export type TileRarity = 'common' | 'uncommon' | 'rare';

export interface PuzzleTileDef {
  id: string;
  name: string;
  category: TileCategory;
  rarity: TileRarity;
  cost: number;
  baseIncome: number;
  growthDays?: number; // e.g., 3 = bursts every 3rd day
  isWaterSource?: boolean;
  shortRule: string;
  description: string;
  color: string;
  accentColor: string;
}

export interface PlacedTile {
  uid: string;
  tileId: string;
  x: number;
  y: number;
  ageDays: number;
  growthProgress: number;
  permBonus: number; // Permanent bonus accumulated (e.g. from Compost Bin)
  lastIncome: number;
  level: number; // 1..3
}

export interface SynergyLinkPreview {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  label: string;
  color: string;
}

export interface TileYieldEval {
  total: number;
  breakdown: string[];
  synergies: SynergyLinkPreview[];
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export interface ShopOffer {
  offerId: string;
  tileId: string;
  cost: number;
  sold: boolean;
}

export type GamePhase =
  | 'playing'
  | 'resolving'
  | 'relic_pick'
  | 'victory'
  | 'gameover';

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface SaveSlotSummary {
  slot: 1 | 2 | 3;
  exists: boolean;
  day?: number;
  cycle?: number;
  cash?: number;
  savedAt?: number;
}

export interface FarmKeeperSnapshot {
  day: number;
  cycle: number; // 1..8+
  daysUntilRent: number; // 1..4
  rentDue: number;
  boardSize: number; // 5, 6, or 7
  cash: number;
  rerollCost: number;
  freeRerollsLeft: number;
  estimatedDayIncome: number;
  phase: GamePhase;
  shopOffers: ShopOffer[];
  activeRelics: string[];
  pendingRelicChoices: RelicDef[];
  selectedOfferId: string | null;
  shovelMode: boolean;
  endlessMode: boolean;
  totalEarned: number;
  bestDayIncome: number;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  tutorialStep: number; // 0 = done/skipped, 1..5 = active step
  lastSavedAt: number;
}
