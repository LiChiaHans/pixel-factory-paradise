import { RelicDef } from '../types';

export const RENT_SCHEDULE: number[] = [35, 95, 220, 480, 950, 1800, 3400, 6200];

export const RELICS: RelicDef[] = [
  {
    id: 'fertile_riverbank',
    name: '肥沃河岸',
    icon: '💧',
    description: '所有水源加成（池塘/灑水器）額外使相鄰作物 +$3。',
  },
  {
    id: 'free_reroll',
    name: '幸運骰子',
    icon: '🎲',
    description: '每天開始時獲得 1 次免費商店重抽機會。',
  },
  {
    id: 'workshop_master',
    name: '工坊大師',
    icon: '⚙️',
    description: '所有加工工坊（Processor）產值永久 ×1.35。',
  },
  {
    id: 'golden_compost',
    name: '黃金堆肥',
    icon: '🌱',
    description: '所有作物與果樹基礎產值永久 +$3。',
  },
  {
    id: 'early_bird',
    name: '早起鳥兒',
    icon: '🐦',
    description: '每天開始時額外獲得 +$12 晨間津貼。',
  },
  {
    id: 'guild_discount',
    name: '商會貴賓卡',
    icon: '🏷️',
    description: '商店購買圖塊與升級費用一律享 8 折優惠！',
  },
  {
    id: 'harvest_season',
    name: '豐收季節',
    icon: '🌾',
    description: '所有蓄力型作物（西瓜、珍珠貝）成長需求天數 -1（最低 1 天）。',
  },
  {
    id: 'mana_resonance',
    name: '魔導共鳴',
    icon: '🔮',
    description: '棋盤上每有一座 Lv.2 或以上圖塊，所有圖塊額外 +$2。',
  },
  {
    id: 'lightning_settlement',
    name: '閃電結算',
    icon: '⚡',
    description: '每天結算總收入額外獲得 +15% 利息加成。',
  },
  {
    id: 'landlord_bane',
    name: '地主剋星',
    icon: '📜',
    description: '每期應繳租金降低 15%！',
  },
];
