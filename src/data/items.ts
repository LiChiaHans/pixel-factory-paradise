import { ItemDef } from '../types';

export const ITEMS: Record<string, ItemDef> = {
  // === 漁業 Raw Fish & Seafood ===
  salmon: { id: 'salmon', name: '鮭魚', category: 'raw_fish', color: '#e87355', accentColor: '#ffd1c1', basePrice: 16, description: '來自清澈海岸的新鮮肥美鮭魚。' },
  shrimp: { id: 'shrimp', name: '鮮蝦', category: 'raw_fish', color: '#ff8e72', accentColor: '#ffe0d4', basePrice: 14, description: '晶瑩剔透的現撈海蝦。' },
  crab: { id: 'crab', name: '螃蟹', category: 'raw_fish', color: '#d9483b', accentColor: '#f7b267', basePrice: 20, description: '肉質飽滿的紅殼海蟹。' },
  kelp: { id: 'kelp', name: '海帶', category: 'raw_fish', color: '#2e6f40', accentColor: '#56a36b', basePrice: 10, description: '富含礦物質的深海海帶。' },
  sea_salt: { id: 'sea_salt', name: '海鹽', category: 'raw_fish', color: '#f0f4f8', accentColor: '#cbd5e1', basePrice: 12, description: '日曬鹽田結晶出的純淨海鹽。' },
  pearl_oyster: { id: 'pearl_oyster', name: '珍珠貝', category: 'raw_fish', color: '#8e9aaf', accentColor: '#f8edeb', basePrice: 26, description: '偶爾能開出閃耀珍珠的貝類。' },
  pearl: { id: 'pearl', name: '珍珠', category: 'material', color: '#fff5f8', accentColor: '#e2d1f9', basePrice: 110, description: '溫潤閃耀的海洋寶石，用於高階飾品與魔導工藝。' },
  fish_meal: { id: 'fish_meal', name: '魚粉', category: 'material', color: '#c29b70', accentColor: '#e6ccb2', basePrice: 24, description: '富含氮磷的漁業副產品，可製成有機肥料。' },

  // === 農作物 Raw Crops (13) ===
  wheat: { id: 'wheat', name: '小麥', category: 'raw_crop', color: '#e6b84c', accentColor: '#f7e08b', basePrice: 10, description: '金黃飽滿的穀物，磨成麵粉的主要來源。' },
  rice: { id: 'rice', name: '稻米', category: 'raw_crop', color: '#f5f0dc', accentColor: '#d9c89e', basePrice: 12, description: '粒粒分明的白米，壽司與便當的靈魂。' },
  corn: { id: 'corn', name: '玉米', category: 'raw_crop', color: '#f5c736', accentColor: '#58a846', basePrice: 12, description: '香甜多汁的黃玉米。' },
  potato: { id: 'potato', name: '馬鈴薯', category: 'raw_crop', color: '#c9975b', accentColor: '#8c5e35', basePrice: 11, description: '耐放且飽足感十足的塊莖作物。' },
  tomato: { id: 'tomato', name: '番茄', category: 'raw_crop', color: '#e03e2d', accentColor: '#4c993e', basePrice: 13, description: '酸甜多汁的紅番茄。' },
  carrot: { id: 'carrot', name: '胡蘿蔔', category: 'raw_crop', color: '#f27c24', accentColor: '#53a642', basePrice: 11, description: '清脆甘甜的橘色根莖蔬菜。' },
  pumpkin: { id: 'pumpkin', name: '南瓜', category: 'raw_crop', color: '#e86a17', accentColor: '#4d7c2b', basePrice: 18, description: '碩大厚實的秋收南瓜。' },
  chili: { id: 'chili', name: '辣椒', category: 'raw_crop', color: '#cc2222', accentColor: '#3f8f29', basePrice: 14, description: '火辣提味的紅辣椒。' },
  sugarcane: { id: 'sugarcane', name: '甘蔗', category: 'raw_crop', color: '#88c953', accentColor: '#d8f3ab', basePrice: 12, description: '可壓榨提煉砂糖的甜美莖稈。' },
  coffee_bean: { id: 'coffee_bean', name: '咖啡豆', category: 'raw_crop', color: '#6b3e26', accentColor: '#a66d46', basePrice: 20, description: '烘焙後散發濃郁香氣的提神豆果。' },
  tea_leaf: { id: 'tea_leaf', name: '茶葉', category: 'raw_crop', color: '#4f8c3a', accentColor: '#98d474', basePrice: 15, description: '山坡採摘的嫩綠茶菁。' },
  cocoa_bean: { id: 'cocoa_bean', name: '可可豆', category: 'raw_crop', color: '#593325', accentColor: '#9e5c3b', basePrice: 22, description: '製作香濃巧克力的熱帶豆莢。' },
  cotton: { id: 'cotton', name: '棉花', category: 'raw_crop', color: '#f8fafc', accentColor: '#cbd5e1', basePrice: 14, description: '蓬鬆潔白的天然棉絮。' },

  // === 水果 Raw Fruits (5) ===
  apple: { id: 'apple', name: '蘋果', category: 'raw_fruit', color: '#d93636', accentColor: '#f7d486', basePrice: 15, description: '香脆多汁的紅蘋果。' },
  banana: { id: 'banana', name: '香蕉', category: 'raw_fruit', color: '#f7d547', accentColor: '#a37b2c', basePrice: 14, description: '軟糯香甜的熱帶香蕉。' },
  watermelon: { id: 'watermelon', name: '西瓜', category: 'raw_fruit', color: '#348c41', accentColor: '#e84a5f', basePrice: 22, description: '消暑解渴的大西瓜。' },
  strawberry: { id: 'strawberry', name: '草莓', category: 'raw_fruit', color: '#e83b58', accentColor: '#ffd447', basePrice: 18, description: '香氣四溢的鮮紅草莓。' },
  coconut: { id: 'coconut', name: '椰子', category: 'raw_fruit', color: '#7a5230', accentColor: '#f7f4eb', basePrice: 16, description: '海島常見的清涼椰子。' },

  // === 畜牧 Raw Animal ===
  milk: { id: 'milk', name: '鮮奶', category: 'raw_animal', color: '#fcfcfc', accentColor: '#b5d8f7', basePrice: 18, description: '牧場每日現擠的濃醇鮮奶。' },
  egg: { id: 'egg', name: '雞蛋', category: 'raw_animal', color: '#f7e5c6', accentColor: '#e0b879', basePrice: 15, description: '營養豐富的新鮮雞蛋。' },
  wool: { id: 'wool', name: '羊毛', category: 'raw_animal', color: '#f2efe9', accentColor: '#d1cbc0', basePrice: 22, description: '柔軟保暖的天然羊毛。' },
  raw_hide: { id: 'raw_hide', name: '生皮', category: 'raw_animal', color: '#a8764c', accentColor: '#734a28', basePrice: 24, description: '未經鞣製的動物皮革。' },
  manure: { id: 'manure', name: '廄肥', category: 'raw_animal', color: '#6b4c35', accentColor: '#4a3221', basePrice: 8, description: '牧場副產品，可製成有機肥料。' },

  // === 林礦資源與流體 Raw Minerals & Fluids ===
  wood_log: { id: 'wood_log', name: '原木', category: 'raw_mineral', color: '#7d502d', accentColor: '#c9986b', basePrice: 12, fuelValue: 2, description: '堅實的島嶼林木，可鋸成木板或作燃料。' },
  bamboo: { id: 'bamboo', name: '竹子', category: 'raw_mineral', color: '#62a844', accentColor: '#b4e386', basePrice: 11, description: '生長迅速的翠綠竹竿。' },
  herb: { id: 'herb', name: '藥草', category: 'raw_crop', color: '#469e6d', accentColor: '#a7e8be', basePrice: 16, description: '山林採集的療癒芳香草藥。' },
  stone: { id: 'stone', name: '原石', category: 'raw_mineral', color: '#888c94', accentColor: '#5e626b', basePrice: 12, description: '山脈開採的堅硬岩石。' },
  clay: { id: 'clay', name: '黏土', category: 'raw_mineral', color: '#b87654', accentColor: '#8c5337', basePrice: 14, description: '可塑性高的紅褐黏土。' },
  sand: { id: 'sand', name: '砂石', category: 'raw_mineral', color: '#e8d49c', accentColor: '#c9b071', basePrice: 11, description: '細緻的海岸砂石，用於燒製玻璃。' },
  coal: { id: 'coal', name: '煤炭', category: 'raw_mineral', color: '#2b2d33', accentColor: '#525661', basePrice: 18, fuelValue: 5, description: '高熱值礦物燃料，可用於發電或物流燃料加速池。' },
  iron_ore: { id: 'iron_ore', name: '鐵礦', category: 'raw_mineral', color: '#6d7582', accentColor: '#b87456', basePrice: 20, description: '含鐵豐富的赤鐵礦石。' },
  copper_ore: { id: 'copper_ore', name: '銅礦', category: 'raw_mineral', color: '#b8633b', accentColor: '#57a88f', basePrice: 20, description: '帶有銅綠光澤的礦石。' },
  gold_ore: { id: 'gold_ore', name: '金礦', category: 'raw_mineral', color: '#d9a426', accentColor: '#fff08a', basePrice: 36, description: '稀有的閃耀金礦石。' },
  water: { id: 'water', name: '清水', category: 'material', color: '#3aa3e3', accentColor: '#a6e1ff', basePrice: 6, isFluid: true, description: '經由水泵抽取的純淨淡水。' },

  // === 加工建材與金屬 Materials ===
  plank: { id: 'plank', name: '木板', category: 'material', color: '#c28b53', accentColor: '#e3b37d', basePrice: 22, fuelValue: 1, description: '基礎建築與物流軌道材料。' },
  bamboo_slat: { id: 'bamboo_slat', name: '竹片', category: 'material', color: '#91c456', accentColor: '#d2eb9d', basePrice: 20, description: '輕巧耐用的竹製建材。' },
  stone_brick: { id: 'stone_brick', name: '石磚', category: 'material', color: '#9ea4b0', accentColor: '#696e78', basePrice: 32, description: '切割整齊的建築石磚。' },
  red_brick: { id: 'red_brick', name: '紅磚', category: 'material', color: '#b84a39', accentColor: '#e07a68', basePrice: 36, description: '窯燒而成的堅固紅磚。' },
  clay_pot: { id: 'clay_pot', name: '陶罐', category: 'material', color: '#ba6c45', accentColor: '#824628', basePrice: 34, description: '用來盛裝食物或塗料的容器。' },
  glass_bottle: { id: 'glass_bottle', name: '玻璃瓶', category: 'material', color: '#b8e8f5', accentColor: '#ffffff', basePrice: 38, description: '高溫燒製的透明容器，用於藥水與墨水。' },
  iron_ingot: { id: 'iron_ingot', name: '鐵錠', category: 'material', color: '#cfd6e0', accentColor: '#7d8594', basePrice: 55, description: '精煉後的堅固鐵錠。' },
  copper_ingot: { id: 'copper_ingot', name: '銅錠', category: 'material', color: '#e07d4b', accentColor: '#f7b388', basePrice: 55, description: '導電與導熱性極佳的銅錠。' },
  gold_ingot: { id: 'gold_ingot', name: '金錠', category: 'material', color: '#ffd23f', accentColor: '#fff4a3', basePrice: 95, description: '高純度黃金錠，魔導迴路的關鍵導體。' },
  brass_ingot: { id: 'brass_ingot', name: '黃銅錠', category: 'material', color: '#d9a841', accentColor: '#f7dc88', basePrice: 135, description: '銅與鐵精密冶煉的合金錠。' },
  brass_gear: { id: 'brass_gear', name: '黃銅機芯', category: 'material', color: '#c9932c', accentColor: '#ffe28a', basePrice: 185, description: '精密齒輪與機械核心零件。' },
  leather: { id: 'leather', name: '熟皮革', category: 'material', color: '#8f5532', accentColor: '#bd7c51', basePrice: 58, description: '柔韌耐用的鞣製皮革。' },

  // === 食品加工 Food ===
  flour: { id: 'flour', name: '麵粉', category: 'food', color: '#faf5e8', accentColor: '#e3d8be', basePrice: 24, description: '磨坊研磨出的細緻小麥麵粉。' },
  sugar: { id: 'sugar', name: '砂糖', category: 'food', color: '#ffffff', accentColor: '#dbeafe', basePrice: 26, description: '甜蜜的白色晶體砂糖。' },
  butter: { id: 'butter', name: '奶油', category: 'food', color: '#ffe875', accentColor: '#fff6bd', basePrice: 48, description: '香濃滑順的乳製奶油。' },
  cheese: { id: 'cheese', name: '起司', category: 'food', color: '#ffc633', accentColor: '#ffe38f', basePrice: 68, description: '熟成發酵的黃金起司。' },
  bread: { id: 'bread', name: '麵包', category: 'food', color: '#d98a36', accentColor: '#f7cb7e', basePrice: 64, description: '剛出爐外酥內軟的金黃麵包。' },
  tomato_sauce: { id: 'tomato_sauce', name: '番茄醬', category: 'food', color: '#c92a2a', accentColor: '#ff7070', basePrice: 52, description: '濃郁酸甜的料理佐醬。' },
  chocolate: { id: 'chocolate', name: '巧克力', category: 'food', color: '#522b1e', accentColor: '#8c4c35', basePrice: 92, description: '絲滑醇厚的手工巧克力。' },
  smoked_salmon: { id: 'smoked_salmon', name: '煙燻鮭魚', category: 'food', color: '#e05d44', accentColor: '#ffa891', basePrice: 48, description: '木柴慢燻而成的風味鮭魚。' },
  salmon_sushi: { id: 'salmon_sushi', name: '鮭魚壽司捲', category: 'food', color: '#f2f0ea', accentColor: '#e87355', basePrice: 88, description: '海帶、醋飯與鮮鮭魚捲成的精緻壽司。' },
  seafood_soup: { id: 'seafood_soup', name: '海鮮濃湯', category: 'food', color: '#f5b062', accentColor: '#ff6b4a', basePrice: 110, description: '集結鮮蝦、螃蟹與鮮奶的暖胃濃湯。' },
  roasted_corn: { id: 'roasted_corn', name: '烤玉米', category: 'food', color: '#f2b705', accentColor: '#a65d03', basePrice: 78, description: '塗滿奶油炭烤的香甜玉米。' },
  pumpkin_soup: { id: 'pumpkin_soup', name: '南瓜濃湯', category: 'food', color: '#f08222', accentColor: '#ffd28f', basePrice: 88, description: '口感綿密香甜的奶油南瓜湯。' },
  herbal_tea: { id: 'herbal_tea', name: '香草熱茶', category: 'food', color: '#7ab856', accentColor: '#d7f2ba', basePrice: 46, description: '舒緩身心的熱茶飲。' },
  apple_pie: { id: 'apple_pie', name: '蘋果派', category: 'food', color: '#d98a3b', accentColor: '#e84141', basePrice: 120, description: '酥脆派皮包裹肉桂蘋果餡。' },
  watermelon_smoothie: { id: 'watermelon_smoothie', name: '西瓜冰沙', category: 'food', color: '#ff526b', accentColor: '#a8f0b3', basePrice: 65, description: '炎炎夏日的清涼冰沙。' },
  tropical_platter: { id: 'tropical_platter', name: '夏日熱帶拼盤', category: 'food', color: '#ff9d2e', accentColor: '#ffe047', basePrice: 105, description: '香蕉、椰子與草莓組成的海島名產。' },
  deluxe_bento: { id: 'deluxe_bento', name: '海陸豪華便當', category: 'food', color: '#c94c4c', accentColor: '#ffd24d', basePrice: 185, description: '集結壽司、烤肉與時蔬的頂級便當。' },
  mocha_cake: { id: 'mocha_cake', name: '提神摩卡蛋糕', category: 'food', color: '#633828', accentColor: '#f2d3b1', basePrice: 195, description: '融合咖啡與巧克力的雙重甜點。' },

  // === 紡織與服飾 Textiles ===
  cotton_cloth: { id: 'cotton_cloth', name: '棉布', category: 'textile', color: '#eef2f6', accentColor: '#b8c4d4', basePrice: 44, description: '透氣舒適的純棉布料。' },
  wool_cloth: { id: 'wool_cloth', name: '毛呢布', category: 'textile', color: '#d9c6b0', accentColor: '#a38d74', basePrice: 68, description: '厚實保暖的羊毛呢布。' },
  work_outfit: { id: 'work_outfit', name: '工作服', category: 'textile', color: '#426b9c', accentColor: '#8f5532', basePrice: 145, description: '耐磨實穿的工匠連身工作服。' },
  festival_gown: { id: 'festival_gown', name: '慶典禮服', category: 'textile', color: '#d94884', accentColor: '#ffd670', basePrice: 190, description: '海島慶典專用的華麗服飾。' },
  mana_cloak: { id: 'mana_cloak', name: '魔導披風', category: 'textile', color: '#5f3dc4', accentColor: '#9775fa', basePrice: 260, description: '織入魔力絲線的神秘披風。' },

  // === 藥劑與染料 Potions & Extracts ===
  herb_extract: { id: 'herb_extract', name: '草藥萃取液', category: 'potion', color: '#37b24d', accentColor: '#a9e34b', basePrice: 54, description: '濃縮的草藥精華液。' },
  color_dye: { id: 'color_dye', name: '彩色染料', category: 'potion', color: '#e64980', accentColor: '#4dabf7', basePrice: 64, description: '鮮豔的天然植物礦物染料。' },
  organic_fertilizer: { id: 'organic_fertilizer', name: '有機肥料', category: 'potion', color: '#735739', accentColor: '#74b816', basePrice: 48, description: '由魚粉與廄肥調和的高效農肥。' },
  mana_fertilizer: { id: 'mana_fertilizer', name: '魔力肥料', category: 'potion', color: '#7048e8', accentColor: '#74c0fc', basePrice: 98, description: '注入魔力粉的奇蹟肥料。' },
  vitality_potion: { id: 'vitality_potion', name: '活力藥水', category: 'potion', color: '#f03e3e', accentColor: '#ffc9c9', basePrice: 165, description: '飲用後立即恢復體力的紅色藥水。' },
  arcane_potion: { id: 'arcane_potion', name: '秘法藥水', category: 'potion', color: '#4c6ef5', accentColor: '#d0bfff', basePrice: 210, description: '閃耀微光的藍紫色魔力藥水。' },

  // === 造紙與知識 Knowledge ===
  paper: { id: 'paper', name: '紙張', category: 'knowledge', color: '#f5f0e1', accentColor: '#d6ccb2', basePrice: 28, description: '由木漿與竹纖維製成的書寫用紙。' },
  ink_bottle: { id: 'ink_bottle', name: '墨水瓶', category: 'knowledge', color: '#25262b', accentColor: '#5c7cfa', basePrice: 68, description: '深邃不褪色的書寫墨水。' },
  farming_journal: { id: 'farming_journal', name: '農業手札', category: 'knowledge', color: '#5c940d', accentColor: '#f5f0e1', basePrice: 175, description: '記錄海島氣候與作物栽培心得的筆記。' },
  encyclopedia: { id: 'encyclopedia', name: '百科書', category: 'knowledge', color: '#1971c2', accentColor: '#ffd43b', basePrice: 310, description: '彙整工藝與自然知識的厚實典籍。' },
  arcane_tome: { id: 'arcane_tome', name: '魔導典籍', category: 'knowledge', color: '#6741d9', accentColor: '#fcc419', basePrice: 450, description: '記載魔力結晶循環奧秘的高階法典。' },

  // === 魔導循環 Magic Cycle ===
  mana_shard: { id: 'mana_shard', name: '魔力碎片', category: 'raw_mana', color: '#9775fa', accentColor: '#e5dbff', basePrice: 42, description: '自魔力礦脈採集到的天然魔晶碎片。' },
  mana_dust: { id: 'mana_dust', name: '魔力粉', category: 'magic', color: '#b197fc', accentColor: '#f3d9fa', basePrice: 52, description: '研磨後的精純魔力粉末。' },
  mana_crystal_charged: { id: 'mana_crystal_charged', name: '充能魔力水晶', category: 'magic', color: '#7950f2', accentColor: '#66d9e8', basePrice: 280, fuelValue: 15, description: '蘊含龐大魔能的水晶，可用於發電或高階典籍。' },
  mana_crystal_depleted: { id: 'mana_crystal_depleted', name: '耗盡的魔力水晶', category: 'magic', color: '#5c5f66', accentColor: '#868e96', basePrice: 35, description: '能量耗盡的水晶，可送入魔導充能塔回收再充能。' },
};

export const ITEM_LIST: ItemDef[] = Object.values(ITEMS);
