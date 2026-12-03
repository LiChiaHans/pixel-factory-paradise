import { LogisticsUpgradeDef, PolicyDef, RecipeDef } from '../types';

export const RECIPES: Record<string, RecipeDef> = {
  // === 漁業採集 ===
  gather_salmon: { id: 'gather_salmon', name: '捕撈鮭魚', buildingType: 'fishery_dock', inputs: [], outputs: [{ itemId: 'salmon', amount: 1 }], duration: 2.5 },
  gather_shrimp: { id: 'gather_shrimp', name: '捕撈鮮蝦', buildingType: 'fishery_dock', inputs: [], outputs: [{ itemId: 'shrimp', amount: 1 }], duration: 2.4 },
  gather_crab: { id: 'gather_crab', name: '捕撈螃蟹', buildingType: 'fishery_dock', inputs: [], outputs: [{ itemId: 'crab', amount: 1 }], duration: 3.0 },
  gather_kelp: { id: 'gather_kelp', name: '採集海帶', buildingType: 'fishery_dock', inputs: [], outputs: [{ itemId: 'kelp', amount: 2 }], duration: 2.2 },
  gather_pearl_oyster: { id: 'gather_pearl_oyster', name: '養殖珍珠貝', buildingType: 'aquaculture_cage', inputs: [], outputs: [{ itemId: 'pearl_oyster', amount: 1 }], byproducts: [{ itemId: 'kelp', amount: 1 }], duration: 3.8 },
  gather_sea_salt: { id: 'gather_sea_salt', name: '日曬製鹽', buildingType: 'salt_pan', inputs: [], outputs: [{ itemId: 'sea_salt', amount: 2 }], duration: 2.8 },

  // === 農田作物 (13 種) ===
  farm_wheat: { id: 'farm_wheat', name: '種植小麥', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'wheat', amount: 2 }], duration: 2.5 },
  farm_rice: { id: 'farm_rice', name: '種植稻米', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'rice', amount: 2 }], duration: 2.6 },
  farm_corn: { id: 'farm_corn', name: '種植玉米', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'corn', amount: 2 }], duration: 2.6 },
  farm_potato: { id: 'farm_potato', name: '種植馬鈴薯', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'potato', amount: 2 }], duration: 2.6 },
  farm_tomato: { id: 'farm_tomato', name: '種植番茄', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'tomato', amount: 2 }], duration: 2.5 },
  farm_carrot: { id: 'farm_carrot', name: '種植胡蘿蔔', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'carrot', amount: 2 }], duration: 2.4 },
  farm_pumpkin: { id: 'farm_pumpkin', name: '種植南瓜', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'pumpkin', amount: 1 }], duration: 3.2 },
  farm_chili: { id: 'farm_chili', name: '種植辣椒', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'chili', amount: 2 }], duration: 2.6 },
  farm_sugarcane: { id: 'farm_sugarcane', name: '種植甘蔗', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'sugarcane', amount: 2 }], duration: 2.8 },
  farm_coffee: { id: 'farm_coffee', name: '種植咖啡豆', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'coffee_bean', amount: 1 }], duration: 3.2 },
  farm_tea: { id: 'farm_tea', name: '種植茶葉', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'tea_leaf', amount: 2 }], duration: 2.8 },
  farm_cocoa: { id: 'farm_cocoa', name: '種植可可豆', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'cocoa_bean', amount: 1 }], duration: 3.2 },
  farm_cotton: { id: 'farm_cotton', name: '種植棉花', buildingType: 'farm_plot', inputs: [], outputs: [{ itemId: 'cotton', amount: 2 }], duration: 2.6 },

  // === 熱帶果園 (5 種) ===
  orchard_apple: { id: 'orchard_apple', name: '採收蘋果', buildingType: 'orchard', inputs: [], outputs: [{ itemId: 'apple', amount: 2 }], duration: 3.0 },
  orchard_banana: { id: 'orchard_banana', name: '採收香蕉', buildingType: 'orchard', inputs: [], outputs: [{ itemId: 'banana', amount: 2 }], duration: 2.8 },
  orchard_watermelon: { id: 'orchard_watermelon', name: '採收西瓜', buildingType: 'orchard', inputs: [], outputs: [{ itemId: 'watermelon', amount: 1 }], duration: 3.4 },
  orchard_strawberry: { id: 'orchard_strawberry', name: '採收草莓', buildingType: 'orchard', inputs: [], outputs: [{ itemId: 'strawberry', amount: 2 }], duration: 2.8 },
  orchard_coconut: { id: 'orchard_coconut', name: '採收椰子', buildingType: 'orchard', inputs: [], outputs: [{ itemId: 'coconut', amount: 2 }], duration: 3.0 },

  // === 牧場 ===
  pasture_milk: { id: 'pasture_milk', name: '擠取鮮奶', buildingType: 'pasture', inputs: [], outputs: [{ itemId: 'milk', amount: 2 }], byproducts: [{ itemId: 'manure', amount: 1 }], duration: 3.4 },
  pasture_wool: { id: 'pasture_wool', name: '修剪羊毛', buildingType: 'pasture', inputs: [], outputs: [{ itemId: 'wool', amount: 2 }], byproducts: [{ itemId: 'manure', amount: 1 }], duration: 3.6 },
  pasture_egg: { id: 'pasture_egg', name: '收集雞蛋', buildingType: 'pasture', inputs: [], outputs: [{ itemId: 'egg', amount: 2 }], duration: 2.8 },
  pasture_hide: { id: 'pasture_hide', name: '取得生皮', buildingType: 'pasture', inputs: [], outputs: [{ itemId: 'raw_hide', amount: 1 }], byproducts: [{ itemId: 'manure', amount: 1 }], duration: 3.8 },

  // === 林業、礦業、抽水、魔力 ===
  gather_wood: { id: 'gather_wood', name: '採伐原木', buildingType: 'lumber_hut', inputs: [], outputs: [{ itemId: 'wood_log', amount: 2 }], duration: 2.5 },
  gather_herb: { id: 'gather_herb', name: '採集藥草', buildingType: 'lumber_hut', inputs: [], outputs: [{ itemId: 'herb', amount: 2 }], duration: 2.6 },
  gather_bamboo: { id: 'gather_bamboo', name: '採收竹子', buildingType: 'bamboo_camp', inputs: [], outputs: [{ itemId: 'bamboo', amount: 2 }], duration: 2.3 },
  mine_stone: { id: 'mine_stone', name: '開採原石', buildingType: 'quarry_hut', inputs: [], outputs: [{ itemId: 'stone', amount: 2 }], duration: 2.6 },
  mine_clay: { id: 'mine_clay', name: '挖掘黏土', buildingType: 'quarry_hut', inputs: [], outputs: [{ itemId: 'clay', amount: 2 }], duration: 2.6 },
  mine_sand: { id: 'mine_sand', name: '採集砂石', buildingType: 'quarry_hut', inputs: [], outputs: [{ itemId: 'sand', amount: 2 }], duration: 2.4 },
  mine_coal: { id: 'mine_coal', name: '開採煤炭', buildingType: 'coal_mine', inputs: [], outputs: [{ itemId: 'coal', amount: 1 }], duration: 2.8 },
  mine_iron: { id: 'mine_iron', name: '開採鐵礦', buildingType: 'iron_mine', inputs: [], outputs: [{ itemId: 'iron_ore', amount: 1 }], duration: 3.0 },
  mine_copper: { id: 'mine_copper', name: '開採銅礦', buildingType: 'copper_mine', inputs: [], outputs: [{ itemId: 'copper_ore', amount: 1 }], duration: 3.0 },
  mine_gold: { id: 'mine_gold', name: '開採金礦', buildingType: 'gold_mine', inputs: [], outputs: [{ itemId: 'gold_ore', amount: 1 }], duration: 3.8 },
  pump_water: { id: 'pump_water', name: '抽取清水', buildingType: 'water_pump', inputs: [], outputs: [{ itemId: 'water', amount: 2 }], duration: 2.0 },
  gather_mana_shard: { id: 'gather_mana_shard', name: '採集魔力碎片', buildingType: 'mana_well', inputs: [], outputs: [{ itemId: 'mana_shard', amount: 1 }], duration: 3.5 },

  // === 建材與金屬加工 ===
  craft_plank: { id: 'craft_plank', name: '裁切木板', buildingType: 'sawmill', inputs: [{ itemId: 'wood_log', amount: 1 }], outputs: [{ itemId: 'plank', amount: 2 }], duration: 2.2 },
  craft_bamboo_slat: { id: 'craft_bamboo_slat', name: '製作竹片', buildingType: 'sawmill', inputs: [{ itemId: 'bamboo', amount: 1 }], outputs: [{ itemId: 'bamboo_slat', amount: 2 }], duration: 2.0 },
  craft_stone_brick: { id: 'craft_stone_brick', name: '打磨石磚', buildingType: 'stone_mason', inputs: [{ itemId: 'stone', amount: 2 }], outputs: [{ itemId: 'stone_brick', amount: 1 }], duration: 2.6 },
  grind_mana_dust: { id: 'grind_mana_dust', name: '研磨魔力粉', buildingType: 'stone_mason', inputs: [{ itemId: 'mana_shard', amount: 1 }], outputs: [{ itemId: 'mana_dust', amount: 2 }], duration: 2.8 },
  smelt_iron: { id: 'smelt_iron', name: '冶煉鐵錠', buildingType: 'furnace', inputs: [{ itemId: 'iron_ore', amount: 1 }, { itemId: 'coal', amount: 1 }], outputs: [{ itemId: 'iron_ingot', amount: 1 }], duration: 3.0 },
  smelt_copper: { id: 'smelt_copper', name: '冶煉銅錠', buildingType: 'furnace', inputs: [{ itemId: 'copper_ore', amount: 1 }, { itemId: 'coal', amount: 1 }], outputs: [{ itemId: 'copper_ingot', amount: 1 }], duration: 3.0 },
  smelt_gold: { id: 'smelt_gold', name: '冶煉金錠', buildingType: 'furnace', inputs: [{ itemId: 'gold_ore', amount: 1 }, { itemId: 'coal', amount: 1 }], outputs: [{ itemId: 'gold_ingot', amount: 1 }], duration: 3.6 },
  smelt_brass: { id: 'smelt_brass', name: '鍛造黃銅錠', buildingType: 'forge', inputs: [{ itemId: 'copper_ingot', amount: 1 }, { itemId: 'iron_ingot', amount: 1 }], outputs: [{ itemId: 'brass_ingot', amount: 1 }], duration: 3.4 },
  forge_brass_gear: { id: 'forge_brass_gear', name: '壓製黃銅機芯', buildingType: 'forge', inputs: [{ itemId: 'brass_ingot', amount: 1 }], outputs: [{ itemId: 'brass_gear', amount: 1 }], duration: 3.2 },
  bake_red_brick: { id: 'bake_red_brick', name: '燒製紅磚', buildingType: 'kiln', inputs: [{ itemId: 'clay', amount: 2 }], outputs: [{ itemId: 'red_brick', amount: 2 }], duration: 2.8 },
  bake_clay_pot: { id: 'bake_clay_pot', name: '燒製陶罐', buildingType: 'kiln', inputs: [{ itemId: 'clay', amount: 1 }], outputs: [{ itemId: 'clay_pot', amount: 1 }], duration: 2.5 },
  bake_glass_bottle: { id: 'bake_glass_bottle', name: '燒製玻璃瓶', buildingType: 'kiln', inputs: [{ itemId: 'sand', amount: 2 }], outputs: [{ itemId: 'glass_bottle', amount: 2 }], duration: 2.8 },
  craft_brass_gear: { id: 'craft_brass_gear', name: '組裝黃銅機芯', buildingType: 'workshop', inputs: [{ itemId: 'brass_ingot', amount: 1 }, { itemId: 'iron_ingot', amount: 1 }], outputs: [{ itemId: 'brass_gear', amount: 2 }], duration: 3.5 },
  tan_leather: { id: 'tan_leather', name: '鞣製熟皮革', buildingType: 'workshop', inputs: [{ itemId: 'raw_hide', amount: 1 }, { itemId: 'sea_salt', amount: 1 }], outputs: [{ itemId: 'leather', amount: 1 }], duration: 3.0 },

  // === 食品加工與料理 ===
  mill_flour: { id: 'mill_flour', name: '研磨麵粉', buildingType: 'grain_mill', inputs: [{ itemId: 'wheat', amount: 2 }], outputs: [{ itemId: 'flour', amount: 2 }], duration: 2.4 },
  mill_sugar: { id: 'mill_sugar', name: '壓榨砂糖', buildingType: 'grain_mill', inputs: [{ itemId: 'sugarcane', amount: 2 }], outputs: [{ itemId: 'sugar', amount: 2 }], duration: 2.4 },
  mill_fish_meal: { id: 'mill_fish_meal', name: '研磨魚粉', buildingType: 'grain_mill', inputs: [{ itemId: 'shrimp', amount: 1 }], outputs: [{ itemId: 'fish_meal', amount: 2 }], duration: 2.6 },
  smoke_salmon: { id: 'smoke_salmon', name: '煙燻鮭魚', buildingType: 'smokehouse', inputs: [{ itemId: 'salmon', amount: 1 }, { itemId: 'wood_log', amount: 1 }], outputs: [{ itemId: 'smoked_salmon', amount: 1 }], duration: 3.0 },
  roast_corn: { id: 'roast_corn', name: '炭烤玉米', buildingType: 'smokehouse', inputs: [{ itemId: 'corn', amount: 1 }, { itemId: 'butter', amount: 1 }], outputs: [{ itemId: 'roasted_corn', amount: 1 }], duration: 2.8 },
  make_sushi: { id: 'make_sushi', name: '製作鮭魚壽司捲', buildingType: 'seafood_bar', inputs: [{ itemId: 'salmon', amount: 1 }, { itemId: 'rice', amount: 1 }, { itemId: 'kelp', amount: 1 }], outputs: [{ itemId: 'salmon_sushi', amount: 2 }], byproducts: [{ itemId: 'fish_meal', amount: 1 }], duration: 3.5 },
  make_seafood_soup: { id: 'make_seafood_soup', name: '燉煮海鮮濃湯', buildingType: 'seafood_bar', inputs: [{ itemId: 'crab', amount: 1 }, { itemId: 'shrimp', amount: 1 }, { itemId: 'milk', amount: 1 }], outputs: [{ itemId: 'seafood_soup', amount: 1 }], duration: 3.8 },
  open_pearl: { id: 'open_pearl', name: '開採珍珠', buildingType: 'seafood_bar', inputs: [{ itemId: 'pearl_oyster', amount: 2 }], outputs: [{ itemId: 'pearl', amount: 1 }], byproducts: [{ itemId: 'fish_meal', amount: 1 }], duration: 3.5 },
  bake_bread: { id: 'bake_bread', name: '烘焙麵包', buildingType: 'bakery', inputs: [{ itemId: 'flour', amount: 2 }], outputs: [{ itemId: 'bread', amount: 1 }], duration: 2.8 },
  churn_butter: { id: 'churn_butter', name: '攪打奶油', buildingType: 'bakery', inputs: [{ itemId: 'milk', amount: 2 }], outputs: [{ itemId: 'butter', amount: 1 }], duration: 2.6 },
  ferment_cheese: { id: 'ferment_cheese', name: '熟成起司', buildingType: 'bakery', inputs: [{ itemId: 'milk', amount: 2 }, { itemId: 'sea_salt', amount: 1 }], outputs: [{ itemId: 'cheese', amount: 1 }], duration: 3.4 },
  bake_apple_pie: { id: 'bake_apple_pie', name: '烘焙蘋果派', buildingType: 'bakery', inputs: [{ itemId: 'flour', amount: 1 }, { itemId: 'apple', amount: 2 }, { itemId: 'sugar', amount: 1 }], outputs: [{ itemId: 'apple_pie', amount: 1 }], duration: 3.6 },
  bake_mocha_cake: { id: 'bake_mocha_cake', name: '烘焙摩卡蛋糕', buildingType: 'bakery', inputs: [{ itemId: 'flour', amount: 1 }, { itemId: 'coffee_bean', amount: 1 }, { itemId: 'chocolate', amount: 1 }], outputs: [{ itemId: 'mocha_cake', amount: 1 }], duration: 4.0 },
  make_tomato_sauce: { id: 'make_tomato_sauce', name: '熬煮番茄醬', buildingType: 'kitchen', inputs: [{ itemId: 'tomato', amount: 2 }, { itemId: 'sea_salt', amount: 1 }], outputs: [{ itemId: 'tomato_sauce', amount: 1 }], duration: 2.8 },
  make_chocolate: { id: 'make_chocolate', name: '製作巧克力', buildingType: 'kitchen', inputs: [{ itemId: 'cocoa_bean', amount: 2 }, { itemId: 'sugar', amount: 1 }], outputs: [{ itemId: 'chocolate', amount: 1 }], duration: 3.2 },
  make_watermelon_smoothie: { id: 'make_watermelon_smoothie', name: '打製西瓜冰沙', buildingType: 'kitchen', inputs: [{ itemId: 'watermelon', amount: 1 }, { itemId: 'sugar', amount: 1 }], outputs: [{ itemId: 'watermelon_smoothie', amount: 2 }], duration: 2.8 },
  make_tropical_platter: { id: 'make_tropical_platter', name: '夏日熱帶拼盤', buildingType: 'kitchen', inputs: [{ itemId: 'banana', amount: 1 }, { itemId: 'coconut', amount: 1 }, { itemId: 'strawberry', amount: 1 }], outputs: [{ itemId: 'tropical_platter', amount: 1 }], duration: 3.4 },
  cook_pumpkin_soup: { id: 'cook_pumpkin_soup', name: '燉煮南瓜濃湯', buildingType: 'kitchen', inputs: [{ itemId: 'pumpkin', amount: 1 }, { itemId: 'butter', amount: 1 }], outputs: [{ itemId: 'pumpkin_soup', amount: 1 }], duration: 3.2 },
  brew_herbal_tea: { id: 'brew_herbal_tea', name: '沖泡香草熱茶', buildingType: 'kitchen', inputs: [{ itemId: 'tea_leaf', amount: 2 }, { itemId: 'water', amount: 1 }], outputs: [{ itemId: 'herbal_tea', amount: 2 }], duration: 2.8 },
  cook_deluxe_bento: { id: 'cook_deluxe_bento', name: '海陸豪華便當', buildingType: 'kitchen', inputs: [{ itemId: 'salmon_sushi', amount: 1 }, { itemId: 'potato', amount: 1 }, { itemId: 'carrot', amount: 1 }], outputs: [{ itemId: 'deluxe_bento', amount: 1 }], duration: 4.2 },

  // === 紡織與服飾 ===
  weave_cotton_cloth: { id: 'weave_cotton_cloth', name: '紡織棉布', buildingType: 'tailor', inputs: [{ itemId: 'cotton', amount: 2 }], outputs: [{ itemId: 'cotton_cloth', amount: 1 }], duration: 2.8 },
  weave_wool_cloth: { id: 'weave_wool_cloth', name: '紡織毛呢布', buildingType: 'tailor', inputs: [{ itemId: 'wool', amount: 2 }], outputs: [{ itemId: 'wool_cloth', amount: 1 }], duration: 3.2 },
  sew_work_outfit: { id: 'sew_work_outfit', name: '縫製工作服', buildingType: 'tailor', inputs: [{ itemId: 'cotton_cloth', amount: 1 }, { itemId: 'leather', amount: 1 }], outputs: [{ itemId: 'work_outfit', amount: 1 }], duration: 3.5 },
  sew_festival_gown: { id: 'sew_festival_gown', name: '縫製慶典禮服', buildingType: 'tailor', inputs: [{ itemId: 'cotton_cloth', amount: 2 }, { itemId: 'color_dye', amount: 1 }], outputs: [{ itemId: 'festival_gown', amount: 1 }], duration: 4.0 },
  sew_mana_cloak: { id: 'sew_mana_cloak', name: '織造魔導披風', buildingType: 'tailor', inputs: [{ itemId: 'wool_cloth', amount: 1 }, { itemId: 'mana_dust', amount: 2 }], outputs: [{ itemId: 'mana_cloak', amount: 1 }], duration: 4.2 },

  // === 藥劑、肥料與染料 ===
  brew_herb_extract: { id: 'brew_herb_extract', name: '萃取草藥液', buildingType: 'apothecary', inputs: [{ itemId: 'herb', amount: 2 }, { itemId: 'water', amount: 1 }], outputs: [{ itemId: 'herb_extract', amount: 1 }], duration: 2.8 },
  mix_color_dye: { id: 'mix_color_dye', name: '調配彩色染料', buildingType: 'apothecary', inputs: [{ itemId: 'chili', amount: 1 }, { itemId: 'clay_pot', amount: 1 }], outputs: [{ itemId: 'color_dye', amount: 2 }], duration: 2.8 },
  craft_organic_fertilizer: { id: 'craft_organic_fertilizer', name: '合成有機肥料', buildingType: 'apothecary', inputs: [{ itemId: 'manure', amount: 1 }, { itemId: 'fish_meal', amount: 1 }], outputs: [{ itemId: 'organic_fertilizer', amount: 2 }], duration: 3.0 },
  craft_mana_fertilizer: { id: 'craft_mana_fertilizer', name: '調和魔力肥料', buildingType: 'apothecary', inputs: [{ itemId: 'organic_fertilizer', amount: 1 }, { itemId: 'mana_dust', amount: 1 }], outputs: [{ itemId: 'mana_fertilizer', amount: 2 }], duration: 3.4 },
  brew_vitality_potion: { id: 'brew_vitality_potion', name: '煉製活力藥水', buildingType: 'apothecary', inputs: [{ itemId: 'herb_extract', amount: 1 }, { itemId: 'glass_bottle', amount: 1 }, { itemId: 'strawberry', amount: 1 }], outputs: [{ itemId: 'vitality_potion', amount: 1 }], duration: 3.6 },
  brew_arcane_potion: { id: 'brew_arcane_potion', name: '煉製秘法藥水', buildingType: 'apothecary', inputs: [{ itemId: 'herb_extract', amount: 1 }, { itemId: 'glass_bottle', amount: 1 }, { itemId: 'mana_dust', amount: 1 }], outputs: [{ itemId: 'arcane_potion', amount: 1 }], duration: 4.0 },

  // === 造紙與知識 ===
  make_paper: { id: 'make_paper', name: '抄造紙張', buildingType: 'paper_mill', inputs: [{ itemId: 'wood_log', amount: 1 }, { itemId: 'bamboo', amount: 1 }], outputs: [{ itemId: 'paper', amount: 3 }], duration: 2.8 },
  make_ink: { id: 'make_ink', name: '調製墨水瓶', buildingType: 'paper_mill', inputs: [{ itemId: 'coal', amount: 1 }, { itemId: 'glass_bottle', amount: 1 }], outputs: [{ itemId: 'ink_bottle', amount: 2 }], duration: 3.0 },
  write_farming_journal: { id: 'write_farming_journal', name: '編寫農業手札', buildingType: 'academy', inputs: [{ itemId: 'paper', amount: 2 }, { itemId: 'ink_bottle', amount: 1 }], outputs: [{ itemId: 'farming_journal', amount: 1 }], duration: 3.6 },
  write_encyclopedia: { id: 'write_encyclopedia', name: '編纂百科書', buildingType: 'academy', inputs: [{ itemId: 'farming_journal', amount: 1 }, { itemId: 'leather', amount: 1 }], outputs: [{ itemId: 'encyclopedia', amount: 1 }], duration: 4.4 },
  write_arcane_tome: { id: 'write_arcane_tome', name: '著述魔導典籍', buildingType: 'academy', inputs: [{ itemId: 'encyclopedia', amount: 1 }, { itemId: 'mana_crystal_charged', amount: 1 }], outputs: [{ itemId: 'arcane_tome', amount: 1 }], byproducts: [{ itemId: 'mana_crystal_depleted', amount: 1 }], duration: 5.0 },

  // === 發電與魔導水晶回收再充能閉環 ===
  burn_coal_power: { id: 'burn_coal_power', name: '燃煤蒸汽發電', buildingType: 'steam_plant', inputs: [{ itemId: 'coal', amount: 1 }], outputs: [], duration: 8.0 },
  burn_mana_power: { id: 'burn_mana_power', name: '魔導水晶發電', buildingType: 'mana_generator', inputs: [{ itemId: 'mana_crystal_charged', amount: 1 }], outputs: [{ itemId: 'mana_crystal_depleted', amount: 1 }], duration: 10.0 },
  charge_mana_crystal: { id: 'charge_mana_crystal', name: '凝聚充能魔力水晶', buildingType: 'mana_recharger', inputs: [{ itemId: 'mana_dust', amount: 2 }, { itemId: 'gold_ingot', amount: 1 }], outputs: [{ itemId: 'mana_crystal_charged', amount: 1 }], duration: 4.0 },
  recharge_depleted_crystal: { id: 'recharge_depleted_crystal', name: '回收再充能水晶', buildingType: 'mana_recharger', inputs: [{ itemId: 'mana_crystal_depleted', amount: 1 }, { itemId: 'mana_dust', amount: 1 }], outputs: [{ itemId: 'mana_crystal_charged', amount: 1 }], duration: 2.6 },
};

export const RECIPE_LIST: RecipeDef[] = Object.values(RECIPES);

export const LOGISTICS_UPGRADES: LogisticsUpgradeDef[] = [
  {
    level: 1,
    name: '木製手推車',
    speedMult: 1.0,
    capacity: 2,
    cost: 0,
    description: '基礎人力手推車，適合短距離島內配送。',
  },
  {
    level: 2,
    name: '強化木板貨車',
    speedMult: 1.5,
    capacity: 4,
    cost: 250,
    description: '運速提升至 1.5x，單批可載運 4 件物資。',
  },
  {
    level: 3,
    name: '蒸汽動力貨車',
    speedMult: 2.2,
    capacity: 6,
    cost: 650,
    description: '運速提升至 2.2x，單批可載運 6 件物資。',
  },
  {
    level: 4,
    name: '島嶼鐵道快運',
    speedMult: 3.2,
    capacity: 10,
    cost: 1500,
    description: '運速提升至 3.2x，單批可載運 10 件物資。',
  },
  {
    level: 5,
    name: '魔導空間傳送網',
    speedMult: 5.0,
    capacity: 16,
    cost: 3500,
    description: '運速提升至 5.0x，幾乎瞬間跨越整座海島！',
  },
];

export const POLICIES: PolicyDef[] = [
  {
    id: 'adj_boost',
    name: '相鄰協同強化',
    description: '所有建築的相鄰加成效果額外 +50%（每鄰格 +37.5%）。',
    unlockCost: 300,
    effectTag: '相鄰 +50%',
  },
  {
    id: 'power_grid',
    name: '高效智慧電網',
    description: '全島發電設施總發電量提升 +25%。',
    unlockCost: 450,
    effectTag: '發電 +25%',
  },
  {
    id: 'free_trade',
    name: '海島自由貿易',
    description: '市集中心收購所有商品價格額外提升 +20%。',
    unlockCost: 600,
    effectTag: '售價 +20%',
  },
  {
    id: 'eco_fuel',
    name: '節能物流調度',
    description: '開啟燃料加速池時，燃料消耗速度降低 40%。',
    unlockCost: 500,
    effectTag: '省油 40%',
  },
  {
    id: 'milestone_plus',
    name: '工業里程碑倍增',
    description: '建築每達 5 級的里程碑產速加成由 ×1.5 提升至 ×2.0！',
    unlockCost: 900,
    effectTag: '5級里程碑 ×2',
  },
];
