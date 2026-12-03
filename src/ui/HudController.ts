import { getBuildingIconDataUrl, getItemIconDataUrl } from '../art/pixelSprites';
import {
  BuildingCategory,
  BuildingDef,
  BuildingInstance,
  BuildingStatus,
  BuildingType,
  DepositType,
  GameSnapshot,
  ItemDef,
  LogisticsUpgradeDef,
  PolicyDef,
  RecipeDef,
  SupplyLink,
  TileCell,
} from '../types';

export interface HudCallbacks {
  onBuildAt: (x: number, y: number, type: BuildingType) => void;
  onUpgradeBuilding: (buildingId: string, levels: 1 | 5) => void;
  onStartLinkMode: (fromBuildingId: string) => void;
  onCancelLinkMode: () => void;
  onRemoveLink: (linkId: string) => void;
  onSelectRecipe: (buildingId: string, recipeId: string) => void;
  onDemolishBuilding: (buildingId: string) => void;
  onUpgradeLogistics: () => void;
  onToggleFuelBoost: () => void;
  onTogglePolicy: (policyId: string) => void;
  onFocusBuilding: (buildingId: string) => void;
  onCenterCamera: () => void;
  onSkipOnboarding: () => void;
  onToggleSpeed: () => void;
  onToggleBgm: () => void;
  onToggleSfx: () => void;
  onResetSave: () => void;
  getMultiUpgradeCost?: (building: BuildingInstance, count: number) => number;
  getDemolishRefund?: (building: BuildingInstance) => number;
}

export interface HudInitData {
  buildings: BuildingDef[] | Record<string, BuildingDef>;
  items: Record<string, ItemDef> | ItemDef[];
  recipes: RecipeDef[];
  logisticsUpgrades: LogisticsUpgradeDef[];
  policies: PolicyDef[];
}

const BUILD_CATEGORIES: { id: BuildingCategory; label: string }[] = [
  { id: 'gather', label: '⛏ 採集' },
  { id: 'basic_process', label: '⚙️ 加工' },
  { id: 'food_craft', label: '🍳 食品' },
  { id: 'advanced_craft', label: '🧵 工坊' },
  { id: 'infra', label: '⚡ 設施' },
];

const DEPOSIT_LABELS: Record<DepositType, string> = {
  none: '🌿 草地空地',
  water: '💧 淡水資源',
  fish_spot: '🐟 漁場魚群',
  fertile_crop: '🌾 肥沃農田',
  fruit_grove: '🍎 熱帶果林',
  pasture_land: '🐄 天然牧草',
  forest: '🌲 茂密森林',
  bamboo_grove: '🎋 青翠竹林',
  stone_ore: '🪨 石礦脈',
  coal_ore: '⚫ 煤礦脈',
  iron_ore: '⚙️ 鐵礦脈',
  copper_ore: '🟠 銅礦脈',
  gold_ore: '🟡 金礦脈',
  mana_vein: '💎 魔力水晶脈',
};

const STATUS_LABELS: Record<BuildingStatus, string> = {
  idle: '待機中',
  working: '運作中',
  no_input: '缺原料',
  output_full: '輸出滿',
  low_power: '缺電力',
};

function calcLevelMult(level: number): number {
  const milestones = Math.floor(level / 5);
  return (1 + (level - 1) * 0.4) * Math.pow(1.5, milestones);
}

function formatCash(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.floor(n)}`;
}

export class HudController {
  private container: HTMLElement;
  private buildingsMap: Record<string, BuildingDef> = {};
  private buildingsList: BuildingDef[] = [];
  private itemsMap: Record<string, ItemDef> = {};
  private recipesList: RecipeDef[] = [];
  private logisticsUpgrades: LogisticsUpgradeDef[] = [];
  private policiesList: PolicyDef[] = [];
  private callbacks: HudCallbacks;

  private latestSnapshot: GameSnapshot | null = null;
  private latestBuildings: Record<string, BuildingInstance> = {};
  private inspectedBuildingId: string | null = null;
  private activeBuildCell: TileCell | null = null;
  private activeBuildCategory: BuildingCategory = 'gather';
  private activeModal: 'none' | 'logistics' | 'control' = 'none';
  private controlTab: 'market' | 'policy' | 'overview' | 'system' = 'market';
  private confirmResetArmed = false;
  private toastTimer: number | null = null;

  // DOM refs
  private cashValEl!: HTMLElement;
  private cashRateEl!: HTMLElement;
  private powerLineEl!: HTMLElement;
  private logisticsBtn!: HTMLButtonElement;
  private sfxBtn!: HTMLButtonElement;

  private onboardingEl!: HTMLElement;
  private onboardingTextEl!: HTMLElement;
  private linkBannerEl!: HTMLElement;
  private linkBannerTextEl!: HTMLElement;

  private buildDrawerEl!: HTMLElement;
  private inspectorDrawerEl!: HTMLElement;
  private modalBackdropEl!: HTMLElement;
  private modalTitleEl!: HTMLElement;
  private modalTabsEl!: HTMLElement;
  private modalBodyEl!: HTMLElement;
  private modalTabBtns: Record<'market' | 'policy' | 'overview' | 'system', HTMLButtonElement> =
    {} as Record<'market' | 'policy' | 'overview' | 'system', HTMLButtonElement>;
  private toastEl!: HTMLElement;

  constructor(container: HTMLElement, data: HudInitData, callbacks: HudCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.buildingsList = Array.isArray(data.buildings)
      ? data.buildings
      : Object.values(data.buildings);
    for (const b of this.buildingsList) {
      this.buildingsMap[b.type] = b;
    }

    if (Array.isArray(data.items)) {
      for (const item of data.items) {
        this.itemsMap[item.id] = item;
      }
    } else {
      this.itemsMap = data.items;
    }

    this.recipesList = data.recipes;
    this.logisticsUpgrades = data.logisticsUpgrades;
    this.policiesList = data.policies;

    this.renderShell();
  }

  private renderShell(): void {
    this.container.innerHTML = '';

    // 1. Top Stack (Minimal Single-Row Topbar + Onboarding Pill + Link Banner)
    const topStack = document.createElement('div');
    topStack.className = 'hud-top-stack';

    const topbar = document.createElement('header');
    topbar.className = 'hud-topbar px-box';

    const metrics = document.createElement('div');
    metrics.className = 'hud-top-metrics';

    const cashLine = document.createElement('div');
    cashLine.className = 'hud-cash-line';
    this.cashValEl = document.createElement('span');
    this.cashValEl.className = 'hud-cash-val';
    this.cashValEl.textContent = '💰 $600';
    this.cashRateEl = document.createElement('span');
    this.cashRateEl.className = 'hud-cash-rate';
    this.cashRateEl.textContent = '+$0/s';
    cashLine.append(this.cashValEl, this.cashRateEl);

    this.powerLineEl = document.createElement('div');
    this.powerLineEl.className = 'hud-power-line';
    this.powerLineEl.textContent = '⚡ 0/0W';

    metrics.append(cashLine, this.powerLineEl);

    const btns = document.createElement('div');
    btns.className = 'hud-top-btns';
    this.logisticsBtn = this.makeBtn('🚚 1.0x', () => this.showLogisticsModal());
    const ctrlBtn = this.makeBtn('📋 總控', () => this.showControlModal('market'));
    const centerBtn = this.makeBtn('🎯', () => this.callbacks.onCenterCamera());
    centerBtn.title = '置中鏡頭';
    this.sfxBtn = this.makeBtn('🔊', () => this.callbacks.onToggleSfx());
    this.sfxBtn.title = '切換音效';

    btns.append(this.logisticsBtn, ctrlBtn, centerBtn, this.sfxBtn);
    topbar.append(metrics, btns);

    // Onboarding capsule
    this.onboardingEl = document.createElement('div');
    this.onboardingEl.className = 'hud-onboarding';
    this.onboardingTextEl = document.createElement('span');
    this.onboardingTextEl.className = 'hud-onboarding-text';
    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'hud-onboarding-skip';
    skipBtn.textContent = '跳過';
    skipBtn.addEventListener('click', () => this.callbacks.onSkipOnboarding());
    this.onboardingEl.append(this.onboardingTextEl, skipBtn);

    // Link Mode Banner
    this.linkBannerEl = document.createElement('div');
    this.linkBannerEl.className = 'hud-link-banner';
    this.linkBannerTextEl = document.createElement('span');
    this.linkBannerTextEl.textContent = '🔗 選擇綠框目標建築建立輸送線';
    const cancelLinkBtn = this.makeBtn('✕ 取消', () => this.callbacks.onCancelLinkMode(), 'is-danger');
    this.linkBannerEl.append(this.linkBannerTextEl, cancelLinkBtn);

    topStack.append(topbar, this.onboardingEl, this.linkBannerEl);

    // 2. Bottom Drawers
    const bottomWrap = document.createElement('div');
    bottomWrap.style.display = 'flex';
    bottomWrap.style.flexDirection = 'column';
    bottomWrap.style.width = '100%';
    bottomWrap.style.pointerEvents = 'none';

    this.buildDrawerEl = document.createElement('section');
    this.buildDrawerEl.className = 'hud-drawer px-box';

    this.inspectorDrawerEl = document.createElement('section');
    this.inspectorDrawerEl.className = 'hud-drawer px-box';

    bottomWrap.append(this.buildDrawerEl, this.inspectorDrawerEl);

    // 3. Shared Modal Backdrop (Control Modal & Logistics Modal)
    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'hud-modal-backdrop';
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl) {
        this.closeModal();
      }
    });

    const modal = document.createElement('div');
    modal.className = 'hud-modal px-box';

    const modalHeader = document.createElement('div');
    modalHeader.className = 'hud-modal-header';
    this.modalTitleEl = document.createElement('strong');
    this.modalTitleEl.style.fontSize = '14px';
    this.modalTitleEl.style.color = '#f5c342';
    const closeModalBtn = this.makeBtn('✕ 關閉', () => this.closeModal(), 'is-danger');
    modalHeader.append(this.modalTitleEl, closeModalBtn);

    this.modalTabsEl = document.createElement('div');
    this.modalTabsEl.className = 'hud-modal-tabs';
    const tabDefs: { id: 'market' | 'policy' | 'overview' | 'system'; label: string }[] = [
      { id: 'market', label: '📈 訂單' },
      { id: 'policy', label: '📜 政策' },
      { id: 'overview', label: '🏭 總覽' },
      { id: 'system', label: '⚙️ 系統' },
    ];
    for (const td of tabDefs) {
      const btn = this.makeBtn(td.label, () => {
        this.controlTab = td.id;
        this.confirmResetArmed = false;
        this.renderControlModalBody();
      });
      this.modalTabBtns[td.id] = btn;
      this.modalTabsEl.appendChild(btn);
    }

    this.modalBodyEl = document.createElement('div');
    this.modalBodyEl.className = 'hud-modal-body';

    modal.append(modalHeader, this.modalTabsEl, this.modalBodyEl);
    this.modalBackdropEl.appendChild(modal);

    // 4. Toast
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast';

    this.container.append(topStack, bottomWrap, this.modalBackdropEl, this.toastEl);
  }

  private makeBtn(label: string, onClick: () => void, extraClass = ''): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = extraClass ? `px-btn ${extraClass}` : 'px-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private createBuildingImg(type: BuildingType): HTMLImageElement {
    const img = document.createElement('img');
    img.className = 'px-sprite-img';
    img.src = getBuildingIconDataUrl(type);
    img.alt = this.buildingsMap[type]?.name ?? type;
    return img;
  }

  private createItemChip(itemId: string, amountText: string | number): HTMLElement {
    const chip = document.createElement('span');
    chip.className = 'hud-item-chip';
    const item = this.itemsMap[itemId];
    if (item) {
      const img = document.createElement('img');
      img.className = 'px-icon-img';
      img.style.width = '16px';
      img.style.height = '16px';
      img.src = getItemIconDataUrl(item.id, item.color, item.accentColor);
      img.alt = item.name;
      chip.appendChild(img);
    }
    const txt = document.createElement('span');
    txt.textContent = `${item?.name ?? itemId}×${amountText}`;
    chip.appendChild(txt);
    return chip;
  }

  private getBuildingRecipeSummary(b: BuildingDef): string {
    const r =
      (b.defaultRecipeId && this.recipesList.find((x) => x.id === b.defaultRecipeId)) ||
      this.recipesList.find((x) => x.buildingType === b.type);
    if (!r) return b.description;
    const ins = r.inputs.map((i) => this.itemsMap[i.itemId]?.name ?? i.itemId).join('+');
    const outs = r.outputs.map((o) => this.itemsMap[o.itemId]?.name ?? o.itemId).join('+');
    return ins ? `${ins} → ${outs}` : `產出 ${outs}`;
  }

  private calcFallbackUpgradeCost(building: BuildingInstance, def: BuildingDef, count: number): number {
    if (this.callbacks.getMultiUpgradeCost) {
      return this.callbacks.getMultiUpgradeCost(building, count);
    }
    let total = 0;
    for (let i = 0; i < count; i++) {
      total += Math.round(def.upgradeBaseCost * Math.pow(1.6, building.level + i - 1));
    }
    return total;
  }

  public updateSnapshot(
    snapshot: GameSnapshot,
    allBuildings?: Record<string, BuildingInstance>
  ): void {
    this.latestSnapshot = snapshot;
    if (allBuildings) {
      this.latestBuildings = allBuildings;
    }

    this.cashValEl.textContent = `💰 $${formatCash(snapshot.cash)}`;
    this.cashRateEl.textContent = `+$${snapshot.cashPerSec.toFixed(1)}/s`;

    const deficit = snapshot.powerUse > snapshot.powerGen;
    this.powerLineEl.textContent = `⚡ ${snapshot.powerGen}/${snapshot.powerUse}W`;
    this.powerLineEl.classList.toggle('is-deficit', deficit);

    this.logisticsBtn.textContent = `🚚 ${snapshot.transportSpeedMult.toFixed(1)}x`;
    this.logisticsBtn.classList.toggle('is-active', snapshot.fuelBoostActive);

    this.sfxBtn.textContent = snapshot.sfxEnabled ? '🔊' : '🔇';
    this.sfxBtn.classList.toggle('is-active', snapshot.sfxEnabled);

    if (snapshot.onboarding && !snapshot.onboarding.done) {
      this.onboardingTextEl.textContent = `新手引導 ${snapshot.onboarding.step}/4：${snapshot.onboarding.label}`;
      this.onboardingEl.classList.add('is-visible');
    } else {
      this.onboardingEl.classList.remove('is-visible');
    }

    if (this.activeModal === 'logistics') {
      this.renderLogisticsModalBody();
    } else if (this.activeModal === 'control') {
      this.renderControlModalBody();
    }
  }

  public setLinkMode(active: boolean, sourceName?: string): void {
    if (active) {
      this.hideBuildDrawer();
      this.hideInspector();
      this.linkBannerTextEl.textContent = sourceName
        ? `🔗 起點「${sourceName}」：點選綠框目標建築`
        : '🔗 請點選綠框目標建築建立輸送線';
    }
    this.linkBannerEl.classList.toggle('is-visible', active);
  }

  public showBuildDrawer(cell: TileCell, currentCash: number): void {
    this.hideInspector();
    this.activeBuildCell = cell;
    this.activeBuildCategory = cell.deposit === 'none' ? 'basic_process' : 'gather';
    this.renderBuildDrawer(currentCash);
    this.buildDrawerEl.classList.add('is-open');
  }

  private renderBuildDrawer(currentCash: number): void {
    const cell = this.activeBuildCell;
    if (!cell) return;
    this.buildDrawerEl.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'hud-drawer-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'hud-drawer-title-text';
    const h3 = document.createElement('h3');
    h3.textContent = `${DEPOSIT_LABELS[cell.deposit]} (${cell.x}, ${cell.y})`;
    const sub = document.createElement('div');
    sub.className = 'hud-drawer-sub';
    sub.textContent = `可用資金 $${formatCash(currentCash)} · 點擊卡片直接建造`;
    titleWrap.append(h3, sub);

    header.append(titleWrap, this.makeBtn('✕', () => this.hideBuildDrawer()));
    this.buildDrawerEl.appendChild(header);

    // 5 Category Tabs
    const tabs = document.createElement('div');
    tabs.className = 'hud-cat-tabs';
    for (const cat of BUILD_CATEGORIES) {
      const btn = this.makeBtn(
        cat.label,
        () => {
          this.activeBuildCategory = cat.id;
          this.renderBuildDrawer(this.latestSnapshot?.cash ?? currentCash);
        },
        cat.id === this.activeBuildCategory ? 'is-active' : ''
      );
      tabs.appendChild(btn);
    }
    this.buildDrawerEl.appendChild(tabs);

    // Filtered Buildings for Category
    const inCat = this.buildingsList.filter(
      (b) => !b.isTradeCenter && b.category === this.activeBuildCategory
    );

    const isCompatible = (b: BuildingDef): boolean => {
      if (b.allowedDeposits.length === 0) return true;
      return b.allowedDeposits.includes(cell.deposit);
    };

    // Sort compatible buildings first
    const sorted = [...inCat].sort((a, b) => Number(isCompatible(b)) - Number(isCompatible(a)));

    if (sorted.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'hud-drawer-sub';
      empty.textContent = '此分類目前無建築項目。';
      this.buildDrawerEl.appendChild(empty);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'hud-build-grid';

    for (const b of sorted) {
      const compat = isCompatible(b);
      const affordable = currentCash >= b.buildCost;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hud-build-card';
      if (!affordable) card.classList.add('is-unaffordable');
      card.disabled = !compat || !affordable;

      const img = this.createBuildingImg(b.type);
      const info = document.createElement('div');
      info.className = 'hud-build-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'hud-build-name';
      nameEl.textContent = b.name;

      const costEl = document.createElement('div');
      costEl.className = affordable ? 'hud-build-cost' : 'hud-build-cost is-short';
      const pwr =
        b.powerDemand < 0
          ? `+${Math.abs(b.powerDemand)}W`
          : b.powerDemand > 0
            ? `-${b.powerDemand}W`
            : '0W';
      costEl.textContent = `$${formatCash(b.buildCost)} · ${pwr}`;

      const metaEl = document.createElement('div');
      metaEl.className = 'hud-build-meta';
      metaEl.textContent = compat
        ? this.getBuildingRecipeSummary(b)
        : cell.deposit === 'none'
          ? '需對應原料格'
          : '需草地空地';

      info.append(nameEl, costEl, metaEl);
      card.append(img, info);

      card.addEventListener('click', () => {
        this.callbacks.onBuildAt(cell.x, cell.y, b.type);
      });

      grid.appendChild(card);
    }

    this.buildDrawerEl.appendChild(grid);
  }

  public hideBuildDrawer(): void {
    this.activeBuildCell = null;
    this.buildDrawerEl.classList.remove('is-open');
  }

  public showInspector(
    building: BuildingInstance,
    def: BuildingDef,
    links: SupplyLink[],
    allBuildings: Record<string, BuildingInstance>,
    currentCash: number
  ): void {
    this.hideBuildDrawer();
    this.inspectedBuildingId = building.id;
    this.latestBuildings = allBuildings;
    this.inspectorDrawerEl.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'hud-drawer-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'hud-drawer-title-wrap';
    titleWrap.appendChild(this.createBuildingImg(building.type));

    const titleText = document.createElement('div');
    titleText.className = 'hud-drawer-title-text';
    const h3 = document.createElement('h3');
    h3.textContent = `${def.name} Lv.${building.level}`;
    const sub = document.createElement('div');
    sub.className = 'hud-drawer-sub';
    sub.textContent = `(${building.x}, ${building.y}) · ${def.description}`;
    titleText.append(h3, sub);
    titleWrap.appendChild(titleText);

    const rightBox = document.createElement('div');
    rightBox.style.display = 'flex';
    rightBox.style.alignItems = 'center';
    rightBox.style.gap = '4px';

    const badge = document.createElement('span');
    badge.className = `hud-status-badge status-${building.status}`;
    badge.textContent = STATUS_LABELS[building.status];
    rightBox.append(badge, this.makeBtn('✕', () => this.hideInspector()));

    header.append(titleWrap, rightBox);
    this.inspectorDrawerEl.appendChild(header);

    // Primary Action Row: +1, +5, Link
    const upg1Cost = this.calcFallbackUpgradeCost(building, def, 1);
    const upg5Cost = this.calcFallbackUpgradeCost(building, def, 5);
    const curMult = calcLevelMult(building.level);
    const nextMult = calcLevelMult(building.level + 1);

    const actionRow = document.createElement('div');
    actionRow.className = 'hud-action-row';

    const upg1Btn = this.makeBtn(
      `⬆ 升級+1 ($${formatCash(upg1Cost)})`,
      () => this.callbacks.onUpgradeBuilding(building.id, 1),
      'is-confirm'
    );
    upg1Btn.disabled = currentCash < upg1Cost;
    actionRow.appendChild(upg1Btn);

    const upg5Btn = this.makeBtn(
      `⬆ +5 ($${formatCash(upg5Cost)})`,
      () => this.callbacks.onUpgradeBuilding(building.id, 5),
      'is-confirm'
    );
    upg5Btn.disabled = currentCash < upg5Cost;
    actionRow.appendChild(upg5Btn);

    if (!def.isTradeCenter) {
      const linkBtn = this.makeBtn(
        '🔗 建立輸送線',
        () => this.callbacks.onStartLinkMode(building.id),
        'is-primary'
      );
      actionRow.appendChild(linkBtn);
    }

    this.inspectorDrawerEl.appendChild(actionRow);

    // Stats Pills
    const statsRow = document.createElement('div');
    statsRow.className = 'hud-stat-pills';

    const speedPill = document.createElement('span');
    speedPill.className = 'hud-stat-pill';
    speedPill.textContent = `產速 ×${curMult.toFixed(2)} → ×${nextMult.toFixed(2)}`;
    statsRow.appendChild(speedPill);

    const adjPct = Math.round(building.adjacencyBonus * 100);
    const adjPill = document.createElement('span');
    adjPill.className = adjPct > 0 ? 'hud-stat-pill is-bonus' : 'hud-stat-pill';
    adjPill.textContent = `相鄰 +${adjPct}%`;
    statsRow.appendChild(adjPill);

    const pwrPill = document.createElement('span');
    pwrPill.className = 'hud-stat-pill';
    pwrPill.textContent = `電力 ${Math.round(building.powerEfficiency * 100)}%`;
    statsRow.appendChild(pwrPill);

    this.inspectorDrawerEl.appendChild(statsRow);

    // Active Recipe Progress & Switcher
    const bRecipes = this.recipesList.filter((r) => r.buildingType === building.type);
    const activeRecipe = bRecipes.find((r) => r.id === building.recipeId);
    if (activeRecipe) {
      const progBox = document.createElement('div');
      progBox.className = 'hud-section-box';
      const pct =
        activeRecipe.duration > 0
          ? Math.min(100, Math.round((building.progress / activeRecipe.duration) * 100))
          : 0;
      const lbl = document.createElement('div');
      lbl.className = 'hud-section-label';
      lbl.textContent = `目前配方：${activeRecipe.name} (${pct}%)`;
      const track = document.createElement('div');
      track.className = 'hud-progress-track';
      const fill = document.createElement('div');
      fill.className = 'hud-progress-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      progBox.append(lbl, track);
      this.inspectorDrawerEl.appendChild(progBox);
    }

    if (bRecipes.length > 1) {
      const recBox = document.createElement('div');
      recBox.className = 'hud-section-box';
      const lbl = document.createElement('div');
      lbl.className = 'hud-section-label';
      lbl.textContent = '切換配方';
      const recList = document.createElement('div');
      recList.className = 'hud-recipe-list';

      for (const r of bRecipes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hud-recipe-btn';
        if (r.id === building.recipeId) btn.classList.add('is-active');

        const nameSpan = document.createElement('span');
        nameSpan.textContent = r.name;

        const chips = document.createElement('div');
        chips.className = 'hud-item-chips';
        for (const inp of r.inputs) {
          chips.appendChild(this.createItemChip(inp.itemId, inp.amount));
        }
        if (r.inputs.length > 0) {
          const arrow = document.createElement('span');
          arrow.textContent = '→';
          chips.appendChild(arrow);
        }
        for (const out of r.outputs) {
          chips.appendChild(this.createItemChip(out.itemId, out.amount));
        }

        btn.append(nameSpan, chips);
        btn.addEventListener('click', () => this.callbacks.onSelectRecipe(building.id, r.id));
        recList.appendChild(btn);
      }

      recBox.append(lbl, recList);
      this.inspectorDrawerEl.appendChild(recBox);
    }

    // I/O Buffers
    const ioBox = document.createElement('div');
    ioBox.className = 'hud-section-box';
    const ioGrid = document.createElement('div');
    ioGrid.className = 'hud-io-grid';

    const inCol = document.createElement('div');
    const inLbl = document.createElement('div');
    inLbl.className = 'hud-section-label';
    inLbl.textContent = '輸入暫存';
    const inChips = document.createElement('div');
    inChips.className = 'hud-item-chips';
    const inEntries = Object.entries(building.inputBuffer).filter(([, v]) => v > 0);
    if (inEntries.length === 0) {
      inChips.textContent = '空';
    } else {
      for (const [id, amt] of inEntries) {
        inChips.appendChild(this.createItemChip(id, Math.floor(amt)));
      }
    }
    inCol.append(inLbl, inChips);

    const outCol = document.createElement('div');
    const outLbl = document.createElement('div');
    outLbl.className = 'hud-section-label';
    outLbl.textContent = '輸出暫存';
    const outChips = document.createElement('div');
    outChips.className = 'hud-item-chips';
    const outEntries = Object.entries(building.outputBuffer).filter(([, v]) => v > 0);
    if (outEntries.length === 0) {
      outChips.textContent = '空';
    } else {
      for (const [id, amt] of outEntries) {
        outChips.appendChild(this.createItemChip(id, Math.floor(amt)));
      }
    }
    outCol.append(outLbl, outChips);

    ioGrid.append(inCol, outCol);
    ioBox.appendChild(ioGrid);
    this.inspectorDrawerEl.appendChild(ioBox);

    // Supply Links List
    const relatedLinks = links.filter(
      (l) => l.fromId === building.id || l.toId === building.id
    );
    if (relatedLinks.length > 0) {
      const linkBox = document.createElement('div');
      linkBox.className = 'hud-section-box';
      const lbl = document.createElement('div');
      lbl.className = 'hud-section-label';
      lbl.textContent = `輸送線清單 (${relatedLinks.length})`;
      linkBox.appendChild(lbl);

      for (const l of relatedLinks) {
        const row = document.createElement('div');
        row.className = 'hud-link-row';
        const isOut = l.fromId === building.id;
        const peer = allBuildings[isOut ? l.toId : l.fromId];
        const peerName = peer ? this.buildingsMap[peer.type]?.name ?? peer.type : '未知';
        const itemName = this.itemsMap[l.itemId]?.name ?? l.itemId;
        const txt = document.createElement('span');
        txt.textContent = isOut
          ? `➡ ${peerName} (${itemName}, ${l.distance.toFixed(1)}格)`
          : `⬅ ${peerName} (${itemName})`;
        const cutBtn = this.makeBtn('✕', () => this.callbacks.onRemoveLink(l.id), 'is-danger');
        row.append(txt, cutBtn);
        linkBox.appendChild(row);
      }

      this.inspectorDrawerEl.appendChild(linkBox);
    }

    // Demolish Footer (with 50% refund)
    if (!def.isTradeCenter) {
      const refund = this.callbacks.getDemolishRefund
        ? this.callbacks.getDemolishRefund(building)
        : Math.round(def.buildCost * 0.5);
      const delBtn = this.makeBtn(
        `🗑️ 拆除建築 (退還 50%: $${formatCash(refund)})`,
        () => {
          this.callbacks.onDemolishBuilding(building.id);
          this.hideInspector();
        },
        'is-danger'
      );
      delBtn.style.width = '100%';
      this.inspectorDrawerEl.appendChild(delBtn);
    }

    this.inspectorDrawerEl.classList.add('is-open');
  }

  public hideInspector(): void {
    this.inspectedBuildingId = null;
    this.inspectorDrawerEl.classList.remove('is-open');
  }

  public getInspectedBuildingId(): string | null {
    return this.inspectedBuildingId;
  }

  public showLogisticsModal(): void {
    this.activeModal = 'logistics';
    this.modalTitleEl.textContent = '🚚 物流加速科技與燃料池';
    this.modalTabsEl.style.display = 'none';
    this.modalBackdropEl.classList.add('is-open');
    this.renderLogisticsModalBody();
  }

  public showControlModal(tab: 'market' | 'policy' | 'overview' | 'system' = 'market'): void {
    this.activeModal = 'control';
    this.controlTab = tab;
    this.modalTitleEl.textContent = '📋 島嶼總控中心';
    this.modalTabsEl.style.display = 'grid';
    this.confirmResetArmed = false;
    this.modalBackdropEl.classList.add('is-open');
    this.renderControlModalBody();
  }

  public closeModal(): void {
    this.activeModal = 'none';
    this.confirmResetArmed = false;
    this.modalBackdropEl.classList.remove('is-open');
  }

  private renderLogisticsModalBody(): void {
    this.modalBodyEl.innerHTML = '';
    const snap = this.latestSnapshot;
    const curLvl = snap?.logisticsLevel ?? 1;
    const cash = snap?.cash ?? 0;

    const fuelCard = document.createElement('div');
    fuelCard.className = 'hud-modal-card is-highlight';
    const fuelTitle = document.createElement('strong');
    fuelTitle.textContent = `⛽ 燃料加速池：${Math.floor(snap?.fuelPool ?? 0)} 單位`;
    const fuelDesc = document.createElement('div');
    fuelDesc.className = 'hud-drawer-sub';
    fuelDesc.textContent = '開啟後消耗煤炭為全島輸送線提供 +50% 額外運速！';
    const fuelBtn = this.makeBtn(
      snap?.fuelBoostActive ? '🔥 燃料加速：開啟中（點擊關閉）' : '⛽ 開啟燃料加速 (+50% 運速)',
      () => this.callbacks.onToggleFuelBoost(),
      snap?.fuelBoostActive ? 'is-confirm' : ''
    );
    fuelCard.append(fuelTitle, fuelDesc, fuelBtn);
    this.modalBodyEl.appendChild(fuelCard);

    for (const upg of this.logisticsUpgrades) {
      const card = document.createElement('div');
      card.className = 'hud-modal-card';
      if (upg.level === curLvl) card.classList.add('is-highlight');

      const head = document.createElement('div');
      head.style.fontWeight = '700';
      head.textContent = `Lv.${upg.level} ${upg.name} (×${upg.speedMult.toFixed(1)} 運速 · 載量 ${upg.capacity})`;
      const desc = document.createElement('div');
      desc.className = 'hud-drawer-sub';
      desc.textContent = upg.description;
      card.append(head, desc);

      if (upg.level === curLvl + 1) {
        const upgBtn = this.makeBtn(
          `⬆ 研發升級 ($${formatCash(upg.cost)})`,
          () => this.callbacks.onUpgradeLogistics(),
          'is-confirm'
        );
        upgBtn.disabled = cash < upg.cost;
        card.appendChild(upgBtn);
      }

      this.modalBodyEl.appendChild(card);
    }
  }

  private renderControlModalBody(): void {
    for (const key of ['market', 'policy', 'overview', 'system'] as const) {
      this.modalTabBtns[key].classList.toggle('is-active', this.controlTab === key);
    }

    this.modalBodyEl.innerHTML = '';
    const snap = this.latestSnapshot;

    if (this.controlTab === 'market') {
      // 1. Active Contract
      const contract = snap?.activeContract;
      if (contract) {
        const cCard = document.createElement('div');
        cCard.className = 'hud-modal-card is-highlight';
        const item = this.itemsMap[contract.itemId];
        const title = document.createElement('strong');
        title.style.color = '#f5c342';
        title.textContent = `📜 商會委託訂單：${item?.name ?? contract.itemId}`;
        const info = document.createElement('div');
        info.textContent = `進度：${contract.delivered} / ${contract.targetAmount} · 獎金 +$${formatCash(contract.rewardCash)}`;
        const track = document.createElement('div');
        track.className = 'hud-progress-track';
        const fill = document.createElement('div');
        fill.className = 'hud-progress-fill';
        const pct = Math.min(100, Math.round((contract.delivered / contract.targetAmount) * 100));
        fill.style.width = `${pct}%`;
        track.appendChild(fill);
        cCard.append(title, info, track);
        this.modalBodyEl.appendChild(cCard);
      }

      // 2. Market List (Hot items first)
      const hotSet = new Set(snap?.hotItemIds ?? []);
      const mults = snap?.marketMultipliers ?? {};
      const sortedItems = Object.values(this.itemsMap).sort(
        (a, b) => Number(hotSet.has(b.id)) - Number(hotSet.has(a.id))
      );

      for (const item of sortedItems) {
        const isHot = hotSet.has(item.id);
        const mult = (mults[item.id] ?? 1.0) * (isHot ? 1.35 : 1.0);
        const price = Math.round(item.basePrice * mult);
        const row = document.createElement('div');
        row.className = 'hud-list-row';

        const left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '6px';
        const img = document.createElement('img');
        img.className = 'px-icon-img';
        img.src = getItemIconDataUrl(item.id, item.color, item.accentColor);
        img.alt = item.name;
        const name = document.createElement('strong');
        name.textContent = item.name;
        left.append(img, name);
        if (isHot) {
          const hot = document.createElement('span');
          hot.className = 'hud-hot-badge';
          hot.textContent = '🔥 +35%';
          left.appendChild(hot);
        }

        const right = document.createElement('div');
        right.style.color = mult >= 1 ? '#4ade80' : '#f87171';
        right.style.fontWeight = '700';
        right.textContent = `$${price} (×${mult.toFixed(2)})`;

        row.append(left, right);
        this.modalBodyEl.appendChild(row);
      }
      return;
    }

    if (this.controlTab === 'policy') {
      const unlocked = new Set(snap?.unlockedPolicies ?? []);
      const active = new Set(snap?.activePolicies ?? []);
      const cash = snap?.cash ?? 0;

      for (const p of this.policiesList) {
        const isUnlocked = unlocked.has(p.id);
        const isActive = active.has(p.id);

        const card = document.createElement('div');
        card.className = isActive ? 'hud-modal-card is-active-policy' : 'hud-modal-card';

        const head = document.createElement('div');
        head.style.display = 'flex';
        head.style.justifyContent = 'space-between';
        head.style.fontWeight = '700';
        const title = document.createElement('span');
        title.textContent = p.name;
        const tag = document.createElement('span');
        tag.style.color = '#38bdf8';
        tag.textContent = p.effectTag;
        head.append(title, tag);

        const desc = document.createElement('div');
        desc.className = 'hud-drawer-sub';
        desc.textContent = p.description;

        const btn = this.makeBtn(
          !isUnlocked
            ? `🔓 解鎖政策 ($${formatCash(p.unlockCost)})`
            : isActive
              ? '✔ 政策啟用中（點擊停用）'
              : '啟用政策',
          () => this.callbacks.onTogglePolicy(p.id),
          isActive ? 'is-confirm' : !isUnlocked ? 'is-primary' : ''
        );
        if (!isUnlocked && cash < p.unlockCost) {
          btn.disabled = true;
        }

        card.append(head, desc, btn);
        this.modalBodyEl.appendChild(card);
      }
      return;
    }

    if (this.controlTab === 'overview') {
      const list = Object.values(this.latestBuildings);
      if (list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'hud-drawer-sub';
        empty.textContent = '尚無建築資訊。';
        this.modalBodyEl.appendChild(empty);
        return;
      }

      for (const b of list) {
        const def = this.buildingsMap[b.type];
        const row = document.createElement('div');
        row.className = 'hud-list-row is-clickable';

        const left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '6px';
        left.appendChild(this.createBuildingImg(b.type));
        const txt = document.createElement('div');
        txt.innerHTML = `<strong>${def?.name ?? b.type} Lv.${b.level}</strong><div class="hud-drawer-sub">(${b.x}, ${b.y}) · 產速 ×${calcLevelMult(b.level).toFixed(1)}</div>`;
        left.appendChild(txt);

        const badge = document.createElement('span');
        badge.className = `hud-status-badge status-${b.status}`;
        badge.textContent = STATUS_LABELS[b.status];

        row.append(left, badge);
        row.addEventListener('click', () => {
          this.closeModal();
          this.callbacks.onFocusBuilding(b.id);
        });
        this.modalBodyEl.appendChild(row);
      }
      return;
    }

    // System tab
    const statCard = document.createElement('div');
    statCard.className = 'hud-modal-card';
    statCard.innerHTML = `
      <strong>🏝️ 島嶼資產統計</strong>
      <div>公司估值：$${formatCash(snap?.valuation ?? 0)}</div>
      <div>累計收益：$${formatCash(snap?.totalEarned ?? 0)}</div>
      <div>建築數量：${snap?.buildingCount ?? 0} 座 · 輸送線：${snap?.linkCount ?? 0} 條</div>
    `;
    this.modalBodyEl.appendChild(statCard);

    const ctrlCard = document.createElement('div');
    ctrlCard.className = 'hud-modal-card';

    const bgmBtn = this.makeBtn(
      snap?.bgmEnabled ? '🎵 背景音樂：開啟' : '🔇 背景音樂：關閉',
      () => this.callbacks.onToggleBgm(),
      snap?.bgmEnabled ? 'is-active' : ''
    );
    const sfxBtn = this.makeBtn(
      snap?.sfxEnabled ? '🔊 互動音效：開啟' : '🔈 互動音效：關閉',
      () => this.callbacks.onToggleSfx(),
      snap?.sfxEnabled ? 'is-active' : ''
    );
    const spdBtn = this.makeBtn(
      `⏩ 模擬速度：${snap?.simSpeed ?? 1}x（點擊切換）`,
      () => this.callbacks.onToggleSpeed(),
      snap?.simSpeed === 2 ? 'is-active' : ''
    );
    const resetBtn = this.makeBtn(
      this.confirmResetArmed ? '⚠ 再次點擊確認重置存檔' : '🗑️ 重置島嶼存檔',
      () => {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          this.renderControlModalBody();
          return;
        }
        this.confirmResetArmed = false;
        this.closeModal();
        this.callbacks.onResetSave();
      },
      'is-danger'
    );

    ctrlCard.append(bgmBtn, sfxBtn, spdBtn, resetBtn);
    this.modalBodyEl.appendChild(ctrlCard);
  }

  public showToast(msg: string, durationMs = 2600): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
      this.toastTimer = null;
    }, durationMs);
  }

  public destroy(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.container.innerHTML = '';
  }
}
