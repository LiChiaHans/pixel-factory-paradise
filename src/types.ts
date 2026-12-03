export interface GridPos {
  x: number;
  y: number;
}

export type DepositType =
  | 'none'
  | 'water'
  | 'fish_spot'
  | 'fertile_crop'
  | 'fruit_grove'
  | 'pasture_land'
  | 'forest'
  | 'bamboo_grove'
  | 'stone_ore'
  | 'coal_ore'
  | 'iron_ore'
  | 'copper_ore'
  | 'gold_ore'
  | 'mana_vein';

export interface TileCell {
  x: number;
  y: number;
  deposit: DepositType;
  buildingId: string | null;
}

export type ItemCategory =
  | 'raw_crop'
  | 'raw_fruit'
  | 'raw_fish'
  | 'raw_animal'
  | 'raw_mineral'
  | 'raw_mana'
  | 'material'
  | 'food'
  | 'textile'
  | 'potion'
  | 'knowledge'
  | 'magic';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  color: string;
  accentColor?: string;
  basePrice: number;
  fuelValue?: number;
  isFluid?: boolean;
  description: string;
}

export interface ItemStack {
  itemId: string;
  amount: number;
}

export type BuildingCategory =
  | 'gather'
  | 'basic_process'
  | 'food_craft'
  | 'advanced_craft'
  | 'infra';

export type BuildingType =
  // Trade & Infrastructure
  | 'trade_center'
  | 'logistics_hub'
  | 'wind_mill_power'
  | 'steam_plant'
  | 'mana_generator'
  // Gathering (Deposits required)
  | 'fishery_dock'
  | 'aquaculture_cage'
  | 'salt_pan'
  | 'farm_plot'
  | 'orchard'
  | 'pasture'
  | 'lumber_hut'
  | 'bamboo_camp'
  | 'quarry_hut'
  | 'coal_mine'
  | 'iron_mine'
  | 'copper_mine'
  | 'gold_mine'
  | 'water_pump'
  | 'mana_well'
  // Basic Processing
  | 'sawmill'
  | 'stone_mason'
  | 'grain_mill'
  | 'furnace'
  | 'kiln'
  // Specialized Workshops
  | 'workshop'
  | 'bakery'
  | 'kitchen'
  | 'smokehouse'
  | 'seafood_bar'
  | 'tailor'
  | 'apothecary'
  | 'paper_mill'
  | 'academy'
  | 'forge'
  | 'mana_recharger';

export interface BuildingDef {
  type: BuildingType;
  name: string;
  category: BuildingCategory;
  buildCost: number;
  upgradeBaseCost: number;
  allowedDeposits: DepositType[]; // Empty = can be built on 'none' (empty grass) or any; ['none'] = empty grass only
  powerDemand: number; // Negative = generates power (Watts)
  isTradeCenter?: boolean;
  isLogisticsHub?: boolean;
  hubRadius?: number;
  defaultRecipeId?: string;
  description: string;
  color: string;
}

export interface RecipeDef {
  id: string;
  name: string;
  buildingType: BuildingType;
  inputs: ItemStack[];
  outputs: ItemStack[];
  byproducts?: ItemStack[];
  duration: number; // Base seconds at Lv.1
}

export type BuildingStatus =
  | 'idle'
  | 'working'
  | 'no_input'
  | 'output_full'
  | 'low_power';

export interface BuildingInstance {
  id: string;
  type: BuildingType;
  x: number;
  y: number;
  level: number;
  recipeId?: string;
  inputBuffer: Record<string, number>;
  outputBuffer: Record<string, number>;
  progress: number;
  status: BuildingStatus;
  adjacencyBonus: number; // e.g., 0.25 = +25%
  powerEfficiency: number; // 0..1
}

export interface TransitPacket {
  id: string;
  itemId: string;
  amount: number;
  progress: number; // 0.0 -> 1.0
  speedTilesPerSec: number;
}

export interface SupplyLink {
  id: string;
  fromId: string;
  toId: string;
  itemId: string;
  distance: number; // Manhattan / Euclidean grid distance
  packets: TransitPacket[];
  cooldown: number;
}

export interface LogisticsUpgradeDef {
  level: number;
  name: string;
  speedMult: number;
  capacity: number;
  cost: number;
  description: string;
}

export interface FloatingText {
  id: string;
  x: number; // grid x
  y: number; // grid y
  text: string;
  color: string;
  age: number; // seconds
  duration: number;
}

export interface PolicyDef {
  id: string;
  name: string;
  description: string;
  unlockCost: number;
  effectTag: string;
}

export interface ContractOrder {
  id: string;
  itemId: string;
  targetAmount: number;
  delivered: number;
  rewardCash: number;
}

export interface OnboardingState {
  step: number; // 1..4, 5 = completed
  label: string;
  done: boolean;
}

export interface GameSnapshot {
  boardSize: number;
  cash: number;
  cashPerSec: number;
  totalEarned: number;
  valuation: number;
  powerGen: number;
  powerUse: number;
  fuelPool: number;
  fuelBoostActive: boolean;
  logisticsLevel: number;
  transportSpeedMult: number;
  simSpeed: 1 | 2;
  marketMultipliers: Record<string, number>;
  hotItemIds: string[];
  unlockedPolicies: string[];
  activePolicies: string[];
  activeContract: ContractOrder | null;
  onboarding: OnboardingState;
  buildingCount: number;
  linkCount: number;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  lastSavedAt: number;
}
