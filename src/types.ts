export type Direction = 0 | 1 | 2 | 3; // 0: North (-Y/+Z), 1: East (+X), 2: South (+Y/-Z), 3: West (-X)

export interface Vec3 {
  x: number;
  y: number; // grid Y (depth in 2D map)
  z: number; // elevation height (0 = sea/riverbed, 1-2 = plains, 3-5 = hills/mountain)
}

export type TerrainType =
  | 'water'
  | 'beach'
  | 'grass'
  | 'fertile'
  | 'hill'
  | 'rock'
  | 'forest'
  | 'mana_vein';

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
  color: string; // Primary pixel color hex
  accentColor?: string; // Secondary pixel accent hex
  fuelValue?: number; // If usable as fuel
  isFluid?: boolean;
  description: string;
}

export interface ItemStack {
  itemId: string;
  amount: number;
}

export type BuildingCategory = 'logistics' | 'gather' | 'workshop' | 'magic';

export type BuildingType =
  // Logistics (3D height-aware)
  | 'chute'
  | 'belt_wood'
  | 'belt_iron'
  | 'belt_mana'
  | 'ramp_up'
  | 'ramp_down'
  | 'pipe'
  | 'splitter'
  // Gathering (Farms, Orchards, Pastures, Fishing, Mining)
  | 'fishery_dock'
  | 'aquaculture_cage'
  | 'salt_pan'
  | 'farm_plot'
  | 'orchard'
  | 'pasture'
  | 'lumber_hut'
  | 'miner_hut'
  | 'water_pump'
  | 'mana_well'
  // Processing & Workshops
  | 'sawmill'
  | 'stone_mason'
  | 'grain_mill'
  | 'furnace'
  | 'kiln'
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
  // Magic & Core
  | 'mana_recharger'
  | 'island_core';

export interface BuildingDef {
  type: BuildingType;
  name: string;
  category: BuildingCategory;
  cost: ItemStack[];
  isLogistics?: boolean;
  isFluidTransport?: boolean;
  speedMultiplier?: number;
  powerDemand?: number; // negative = generates power
  allowedTerrains?: TerrainType[];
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
  byproducts?: ItemStack[]; // Secondary outputs that clog if not cleared
  duration: number; // seconds
  powerRequired?: number;
  unlockTier?: number;
}

export type EntityStatus =
  | 'idle'
  | 'working'
  | 'no_input'
  | 'output_full'
  | 'byproduct_clog'
  | 'no_power'
  | 'low_pressure';

export interface MovingItem {
  itemId: string;
  progress: number; // 0.0 -> 1.0 along the belt/chute/pipe
  fromDir: Direction;
}

export interface PlacedEntity {
  id: string;
  type: BuildingType;
  pos: Vec3;
  dir: Direction;
  recipeId?: string;
  inputBuffer: Record<string, number>;
  outputBuffer: Record<string, number>;
  progress: number; // 0..duration
  status: EntityStatus;
  movingItems: MovingItem[]; // For belts/chutes/pipes
  splitterToggle?: number; // For alternating splitter outputs
  isElevated?: boolean; // True when placed above terrain height
}

export type ToolMode = 'inspect' | 'build' | 'demolish' | 'rotate';

export interface CameraState {
  targetX: number;
  targetY: number;
  targetZ: number;
  yawIndex: number; // 0..3 or continuous radians
  yaw: number;
  pitchMode: 'isometric' | 'topdown'; // 45 deg vs 75 deg
  zoom: number;
  zLayerLock: number | null; // null = auto terrain height, number = locked Z
  xrayAbove: boolean;
}

export interface CoreLevelRequirement {
  level: number;
  title: string;
  requiredItems: ItemStack[];
}

export interface GameStateSnapshot {
  coreLevel: number;
  coreDelivered: Record<string, number>;
  globalInventory: Record<string, number>;
  powerGenerated: number;
  powerConsumed: number;
  timeOfDay: number; // 0..1 (0.25=morning, 0.75=night)
  weather: 'sunny' | 'rain';
  simSpeed: 1 | 2;
  entityCount: number;
  lastSavedAt: number;
}
