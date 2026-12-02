import { getItemIconDataUrl } from '../art/pixelTextures';
import {
  BuildingCategory,
  BuildingDef,
  BuildingType,
  CameraState,
  CoreLevelRequirement,
  Direction,
  EntityStatus,
  GameStateSnapshot,
  ItemDef,
  ItemStack,
  PlacedEntity,
  RecipeDef,
  ToolMode,
} from '../types';

export interface HudCallbacks {
  onSelectBuilding: (type: BuildingType) => void;
  onSetToolMode: (mode: ToolMode) => void;
  onRotateBuildDir?: (dir: Direction) => void;
  onRotateCamera: (delta: -1 | 1) => void;
  onTogglePitch: () => void;
  onToggleXray: () => void;
  onChangeZLock: (action: 'up' | 'down' | 'auto') => void;
  onSelectRecipe: (entityId: string, recipeId: string) => void;
  onConfirmPath: () => void;
  onCancelPath: () => void;
  onToggleSpeed: () => void;
  onManualSave?: () => void;
  onResetSave: () => void;
  onDemolishEntity?: (entityId: string) => void;
  onRotateEntity?: (entityId: string) => void;
}

const CATEGORY_LABELS: { id: BuildingCategory; label: string }[] = [
  { id: 'logistics', label: '物流滑軌' },
  { id: 'gather', label: '採集農漁' },
  { id: 'workshop', label: '加工工坊' },
  { id: 'magic', label: '魔導核心' },
];

const DIR_LABELS: Record<Direction, string> = {
  0: '⬆北',
  1: '➡東',
  2: '⬇南',
  3: '⬅西',
};

const STATUS_LABELS: Record<EntityStatus, string> = {
  idle: '待機中',
  working: '運作中',
  no_input: '缺原料',
  output_full: '輸出已滿',
  byproduct_clog: '副產物堵塞',
  no_power: '電力不足',
  low_pressure: '水壓不足',
};

export class HudController {
  private container: HTMLElement;
  private buildings: BuildingDef[];
  private callbacks: HudCallbacks;
  private itemsMap: Record<string, ItemDef> = {};
  private recipesList: RecipeDef[] = [];
  private coreLevels: CoreLevelRequirement[] = [];

  private activeCategory: BuildingCategory = 'logistics';
  private selectedBuilding: BuildingType;
  private toolMode: ToolMode = 'inspect';
  private buildDir: Direction = 1;
  private latestSnapshot: GameStateSnapshot | null = null;
  private inspectedEntityId: string | null = null;
  private catalogTab: 'warehouse' | 'items' | 'core' = 'warehouse';
  private selectedCatalogItemId: string | null = null;
  private confirmResetArmed = false;
  private toastTimer: number | null = null;

  // Root elements
  private topCoreBadge!: HTMLElement;
  private topCoreText!: HTMLElement;
  private topCoreBar!: HTMLElement;
  private topPowerPill!: HTMLElement;
  private topEnvPill!: HTMLElement;
  private speedBtn!: HTMLButtonElement;
  private saveStatusEl!: HTMLButtonElement;

  private pitchBtn!: HTMLButtonElement;
  private xrayBtn!: HTMLButtonElement;
  private zIndicatorEl!: HTMLButtonElement;

  private pathConfirmEl!: HTMLElement;
  private pathInfoEl!: HTMLElement;
  private pathConfirmBtn!: HTMLButtonElement;
  private bottomAreaEl!: HTMLElement;

  private toolButtons: Record<ToolMode, HTMLButtonElement> = {} as Record<ToolMode, HTMLButtonElement>;
  private dirBtn!: HTMLButtonElement;
  private catButtons: Record<BuildingCategory, HTMLButtonElement> = {} as Record<
    BuildingCategory,
    HTMLButtonElement
  >;
  private buildingListEl!: HTMLElement;

  private inspectorEl!: HTMLElement;
  private catalogBackdropEl!: HTMLElement;
  private catalogBodyEl!: HTMLElement;
  private catalogTabBtns: Record<'warehouse' | 'items' | 'core', HTMLButtonElement> = {} as Record<
    'warehouse' | 'items' | 'core',
    HTMLButtonElement
  >;
  private toastEl!: HTMLElement;

  constructor(
    container: HTMLElement,
    buildings: BuildingDef[] | Record<string, BuildingDef>,
    callbacks: HudCallbacks,
    items?: Record<string, ItemDef> | ItemDef[],
    recipes?: RecipeDef[],
    coreLevels?: CoreLevelRequirement[]
  ) {
    this.container = container;
    this.buildings = Array.isArray(buildings) ? buildings : Object.values(buildings);
    this.callbacks = callbacks;
    this.selectedBuilding = this.buildings[0]?.type ?? 'belt_wood';

    if (items) {
      this.setItemsMap(items);
    }
    if (recipes) {
      this.recipesList = recipes;
    }
    if (coreLevels) {
      this.coreLevels = coreLevels;
    }

    this.renderShell();
    this.renderBuildingList();
    this.setToolMode(this.toolMode);
    this.setBuildDirection(this.buildDir);
  }

  public setCatalogData(
    items: Record<string, ItemDef> | ItemDef[],
    recipes: RecipeDef[],
    coreLevels?: CoreLevelRequirement[]
  ): void {
    this.setItemsMap(items);
    this.recipesList = recipes;
    if (coreLevels) {
      this.coreLevels = coreLevels;
    }
    this.renderBuildingList();
  }

  private setItemsMap(items: Record<string, ItemDef> | ItemDef[]): void {
    if (Array.isArray(items)) {
      this.itemsMap = {};
      for (const item of items) {
        this.itemsMap[item.id] = item;
      }
    } else {
      this.itemsMap = items;
    }
  }

  private renderShell(): void {
    this.container.innerHTML = '';

    // 1. Topbar
    const topbar = document.createElement('header');
    topbar.className = 'hud-topbar px-frame';

    const topRow = document.createElement('div');
    topRow.className = 'hud-top-row';

    const coreBox = document.createElement('div');
    coreBox.className = 'hud-core-box';
    this.topCoreBadge = document.createElement('span');
    this.topCoreBadge.className = 'hud-core-badge';
    this.topCoreBadge.textContent = 'Lv.1';

    const progWrap = document.createElement('div');
    progWrap.className = 'hud-core-progress-wrap';
    this.topCoreText = document.createElement('div');
    this.topCoreText.className = 'hud-core-progress-text';
    this.topCoreText.textContent = '島嶼核心目標';

    const progTrack = document.createElement('div');
    progTrack.className = 'hud-progress-track';
    this.topCoreBar = document.createElement('div');
    this.topCoreBar.className = 'hud-progress-fill';
    progTrack.appendChild(this.topCoreBar);
    progWrap.append(this.topCoreText, progTrack);
    coreBox.append(this.topCoreBadge, progWrap);

    const metrics = document.createElement('div');
    metrics.className = 'hud-metrics';
    this.topPowerPill = document.createElement('span');
    this.topPowerPill.className = 'hud-pill';
    this.topPowerPill.textContent = '⚡ 0/0';
    this.topEnvPill = document.createElement('span');
    this.topEnvPill.className = 'hud-pill';
    this.topEnvPill.textContent = '☀️ 晴';
    metrics.append(this.topPowerPill, this.topEnvPill);

    topRow.append(coreBox, metrics);

    const actionRow = document.createElement('div');
    actionRow.className = 'hud-top-actions';

    this.speedBtn = this.makeBtn('1x 速度', () => this.callbacks.onToggleSpeed());
    const catalogBtn = this.makeBtn('📦 倉庫圖鑑', () => {
      this.showCatalog(this.itemsMap, this.recipesList, this.coreLevels);
    });

    this.saveStatusEl = document.createElement('button');
    this.saveStatusEl.type = 'button';
    this.saveStatusEl.className = 'hud-save-status';
    this.saveStatusEl.textContent = '💾 自動存檔';
    this.saveStatusEl.addEventListener('click', () => {
      if (this.callbacks.onManualSave) {
        this.callbacks.onManualSave();
      } else {
        this.showToast('進度已自動保存於本機');
      }
    });

    actionRow.append(this.speedBtn, catalogBtn, this.saveStatusEl);
    topbar.append(topRow, actionRow);

    // 2. Middle Layer with Right-Side Thumb Rail
    const middleLayer = document.createElement('div');
    middleLayer.className = 'hud-middle-layer';

    const rightRail = document.createElement('aside');
    rightRail.className = 'hud-right-rail';
    rightRail.setAttribute('aria-label', '單手視角與高度控制');

    const rotRow = document.createElement('div');
    rotRow.className = 'hud-rail-row';
    const rotLeft = this.makeBtn('↺', () => this.callbacks.onRotateCamera(-1), 'hud-rail-btn');
    rotLeft.title = '逆時針旋轉 90°';
    const rotRight = this.makeBtn('↻', () => this.callbacks.onRotateCamera(1), 'hud-rail-btn');
    rotRight.title = '順時針旋轉 90°';
    rotRow.append(rotLeft, rotRight);

    this.pitchBtn = this.makeBtn('45°', () => this.callbacks.onTogglePitch(), 'hud-rail-btn');
    this.pitchBtn.title = '切換 45° / 75° 俯視角';

    this.xrayBtn = this.makeBtn('X-Ray', () => this.callbacks.onToggleXray(), 'hud-rail-btn');
    this.xrayBtn.title = '切層透視高層建築';

    const zGroup = document.createElement('div');
    zGroup.className = 'hud-rail-group';
    const zUpBtn = this.makeBtn('Z+1', () => this.callbacks.onChangeZLock('up'), 'hud-rail-btn');
    this.zIndicatorEl = document.createElement('button');
    this.zIndicatorEl.type = 'button';
    this.zIndicatorEl.className = 'hud-z-indicator';
    this.zIndicatorEl.textContent = 'Auto';
    this.zIndicatorEl.title = '點擊重設為自動高度';
    this.zIndicatorEl.addEventListener('click', () => this.callbacks.onChangeZLock('auto'));
    const zDownBtn = this.makeBtn('Z-1', () => this.callbacks.onChangeZLock('down'), 'hud-rail-btn');
    zGroup.append(zUpBtn, this.zIndicatorEl, zDownBtn);

    rightRail.append(rotRow, this.pitchBtn, this.xrayBtn, zGroup);
    middleLayer.appendChild(rightRail);

    // 3. Bottom Area: Path Confirm + Bottom Build Dock
    const bottomArea = document.createElement('div');
    bottomArea.className = 'hud-bottom-area';
    this.bottomAreaEl = bottomArea;

    this.pathConfirmEl = document.createElement('div');
    this.pathConfirmEl.className = 'hud-path-confirm px-frame';
    this.pathInfoEl = document.createElement('div');
    this.pathInfoEl.className = 'hud-path-info';
    const pathActions = document.createElement('div');
    pathActions.className = 'hud-path-actions';
    this.pathConfirmBtn = this.makeBtn('✔ 確認建造', () => this.callbacks.onConfirmPath(), 'is-confirm');
    const pathCancelBtn = this.makeBtn('✕ 取消', () => this.callbacks.onCancelPath(), 'is-danger');
    pathActions.append(this.pathConfirmBtn, pathCancelBtn);
    this.pathConfirmEl.append(this.pathInfoEl, pathActions);

    const bottomDock = document.createElement('section');
    bottomDock.className = 'hud-bottom-dock px-frame';

    const toolRow = document.createElement('div');
    toolRow.className = 'hud-tool-row';
    const tools: { mode: ToolMode; label: string }[] = [
      { mode: 'inspect', label: '🔍 檢視' },
      { mode: 'build', label: '🔨 建造' },
      { mode: 'rotate', label: '🔄 旋轉' },
      { mode: 'demolish', label: '🗑️ 拆除' },
    ];
    for (const t of tools) {
      const btn = this.makeBtn(t.label, () => {
        this.setToolMode(t.mode);
        this.callbacks.onSetToolMode(t.mode);
      });
      this.toolButtons[t.mode] = btn;
      toolRow.appendChild(btn);
    }

    this.dirBtn = this.makeBtn(DIR_LABELS[this.buildDir], () => {
      const next = (((this.buildDir + 1) % 4) as Direction);
      this.setBuildDirection(next);
      this.callbacks.onRotateBuildDir?.(next);
    }, 'hud-dir-btn');
    this.dirBtn.title = '切換建造方向';
    toolRow.appendChild(this.dirBtn);

    const catTabs = document.createElement('div');
    catTabs.className = 'hud-cat-tabs';
    for (const cat of CATEGORY_LABELS) {
      const btn = this.makeBtn(cat.label, () => {
        this.activeCategory = cat.id;
        this.updateCategoryTabs();
        this.renderBuildingList();
      }, 'hud-cat-tab');
      this.catButtons[cat.id] = btn;
      catTabs.appendChild(btn);
    }

    this.buildingListEl = document.createElement('div');
    this.buildingListEl.className = 'hud-building-list';

    bottomDock.append(toolRow, catTabs, this.buildingListEl);
    bottomArea.append(this.pathConfirmEl, bottomDock);

    // 4. Inspector Drawer
    this.inspectorEl = document.createElement('section');
    this.inspectorEl.className = 'hud-inspector-drawer px-frame';

    // 5. Catalog Modal
    this.catalogBackdropEl = document.createElement('div');
    this.catalogBackdropEl.className = 'hud-modal-backdrop';
    this.catalogBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.catalogBackdropEl) {
        this.hideCatalog();
      }
    });

    const modal = document.createElement('div');
    modal.className = 'hud-catalog-modal px-frame-parchment';

    const modalHeader = document.createElement('div');
    modalHeader.className = 'hud-modal-header';
    const modalTitle = document.createElement('strong');
    modalTitle.textContent = '📖 島嶼倉庫與物資圖鑑';
    modalTitle.style.fontSize = '15px';
    const closeModalBtn = this.makeBtn('✕ 關閉', () => this.hideCatalog(), 'is-danger');
    modalHeader.append(modalTitle, closeModalBtn);

    const modalTabs = document.createElement('div');
    modalTabs.className = 'hud-modal-tabs';
    const tabDefs: { id: 'warehouse' | 'items' | 'core'; label: string }[] = [
      { id: 'warehouse', label: '總倉庫' },
      { id: 'items', label: '全圖鑑' },
      { id: 'core', label: '核心目標' },
    ];
    for (const td of tabDefs) {
      const btn = this.makeBtn(td.label, () => {
        this.catalogTab = td.id;
        this.confirmResetArmed = false;
        this.renderCatalogBody();
      });
      this.catalogTabBtns[td.id] = btn;
      modalTabs.appendChild(btn);
    }

    this.catalogBodyEl = document.createElement('div');
    this.catalogBodyEl.className = 'hud-modal-body';

    modal.append(modalHeader, modalTabs, this.catalogBodyEl);
    this.catalogBackdropEl.appendChild(modal);

    // 6. Toast
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast';

    this.container.append(
      topbar,
      middleLayer,
      bottomArea,
      this.inspectorEl,
      this.catalogBackdropEl,
      this.toastEl
    );

    this.updateCategoryTabs();
  }

  private makeBtn(label: string, onClick: () => void, extraClass = ''): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = extraClass ? `px-btn ${extraClass}` : 'px-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private updateCategoryTabs(): void {
    for (const cat of CATEGORY_LABELS) {
      this.catButtons[cat.id].classList.toggle('is-active', cat.id === this.activeCategory);
    }
  }

  private renderBuildingList(): void {
    this.buildingListEl.innerHTML = '';
    const filtered = this.buildings.filter((b) => b.category === this.activeCategory);

    for (const b of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hud-building-card';
      if (b.type === this.selectedBuilding) {
        card.classList.add('is-selected');
      }

      const head = document.createElement('div');
      head.className = 'hud-building-head';
      const swatch = document.createElement('span');
      swatch.className = 'hud-building-swatch';
      swatch.style.backgroundColor = b.color;
      const nameEl = document.createElement('span');
      nameEl.textContent = b.name;
      head.append(swatch, nameEl);

      const costEl = document.createElement('div');
      costEl.className = 'hud-building-cost';
      costEl.textContent =
        b.cost.length === 0
          ? '免費'
          : b.cost
              .slice(0, 2)
              .map((c) => `${this.getItemName(c.itemId)}×${c.amount}`)
              .join(' ');

      card.append(head, costEl);
      card.addEventListener('click', () => {
        this.selectedBuilding = b.type;
        this.setToolMode('build');
        this.callbacks.onSetToolMode('build');
        this.callbacks.onSelectBuilding(b.type);
        this.renderBuildingList();
      });

      this.buildingListEl.appendChild(card);
    }
  }

  public updateSnapshot(snapshot: GameStateSnapshot): void {
    this.latestSnapshot = snapshot;
    this.topCoreBadge.textContent = `Lv.${snapshot.coreLevel}`;

    const currentGoal = this.coreLevels.find((c) => c.level === snapshot.coreLevel);
    if (currentGoal && currentGoal.requiredItems.length > 0) {
      let totalReq = 0;
      let totalDel = 0;
      for (const req of currentGoal.requiredItems) {
        totalReq += req.amount;
        totalDel += Math.min(req.amount, snapshot.coreDelivered[req.itemId] ?? 0);
      }
      const pct = totalReq > 0 ? Math.min(100, Math.round((totalDel / totalReq) * 100)) : 0;
      this.topCoreBar.style.width = `${pct}%`;
      this.topCoreText.textContent = `${currentGoal.title} (${pct}%)`;
    } else {
      const deliveredCount = Object.values(snapshot.coreDelivered).reduce((a, b) => a + b, 0);
      this.topCoreBar.style.width = `${Math.min(100, deliveredCount % 100)}%`;
      this.topCoreText.textContent = `核心已收 ${deliveredCount} | 建築 ${snapshot.entityCount}`;
    }

    const netPower = snapshot.powerGenerated - snapshot.powerConsumed;
    this.topPowerPill.textContent = `⚡ ${netPower >= 0 ? '+' : ''}${netPower}`;
    this.topPowerPill.classList.toggle('is-deficit', netPower < 0);

    const isDay = snapshot.timeOfDay >= 0.2 && snapshot.timeOfDay <= 0.72;
    const dayIcon = isDay ? '☀️' : '🌙';
    const weatherIcon = snapshot.weather === 'rain' ? '🌧️' : '晴';
    this.topEnvPill.textContent = `${dayIcon} ${weatherIcon}`;

    this.speedBtn.textContent = `${snapshot.simSpeed}x 速度`;
    this.speedBtn.classList.toggle('is-active', snapshot.simSpeed === 2);

    if (snapshot.lastSavedAt > 0) {
      const secAgo = Math.max(0, Math.floor((Date.now() - snapshot.lastSavedAt) / 1000));
      this.saveStatusEl.textContent = secAgo < 60 ? '💾 已存檔' : `💾 ${Math.floor(secAgo / 60)}分前`;
    }

    if (this.catalogBackdropEl.classList.contains('is-open')) {
      this.renderCatalogBody();
    }
  }

  public updateCameraState(camera: Partial<CameraState>): void {
    if (camera.pitchMode !== undefined) {
      const isTop = camera.pitchMode === 'topdown';
      this.pitchBtn.textContent = isTop ? '75°' : '45°';
      this.pitchBtn.classList.toggle('is-active', isTop);
    }
    if (camera.xrayAbove !== undefined) {
      this.xrayBtn.classList.toggle('is-active', camera.xrayAbove);
    }
    if (camera.zLayerLock !== undefined) {
      const locked = camera.zLayerLock !== null;
      this.zIndicatorEl.textContent = locked ? `Z:${camera.zLayerLock}` : 'Auto';
      this.zIndicatorEl.classList.toggle('is-locked', locked);
    }
  }

  public setToolMode(mode: ToolMode): void {
    this.toolMode = mode;
    for (const key of Object.keys(this.toolButtons) as ToolMode[]) {
      this.toolButtons[key].classList.toggle('is-active', key === mode);
    }
  }

  public setSelectedBuilding(type: BuildingType): void {
    this.selectedBuilding = type;
    const def = this.buildings.find((b) => b.type === type);
    if (def && def.category !== this.activeCategory) {
      this.activeCategory = def.category;
      this.updateCategoryTabs();
    }
    this.renderBuildingList();
  }

  public setBuildDirection(dir: Direction): void {
    this.buildDir = dir;
    if (this.dirBtn) {
      this.dirBtn.textContent = DIR_LABELS[dir];
    }
  }

  public showPathConfirm(count: number, cost: ItemStack[], canAfford: boolean): void {
    this.pathInfoEl.innerHTML = '';
    const title = document.createElement('strong');
    title.textContent = `路徑預覽：${count} 格`;

    const costLine = document.createElement('div');
    costLine.className = 'hud-path-cost';
    if (cost.length === 0) {
      costLine.textContent = '無材料消耗';
    } else {
      for (const stack of cost) {
        const chip = this.createItemChip(stack.itemId, stack.amount);
        costLine.appendChild(chip);
      }
    }

    this.pathInfoEl.append(title, costLine);
    this.pathConfirmBtn.disabled = !canAfford;
    this.pathConfirmBtn.textContent = canAfford ? '✔ 確認建造' : '材料不足';
    this.pathConfirmEl.classList.add('is-visible');
  }

  public hidePathConfirm(): void {
    this.pathConfirmEl.classList.remove('is-visible');
  }

  public showInspector(
    entity: PlacedEntity,
    def: BuildingDef,
    recipes: RecipeDef[],
    items: Record<string, ItemDef>
  ): void {
    this.setItemsMap(items);
    this.inspectedEntityId = entity.id;
    this.inspectorEl.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'hud-drawer-header';

    const titleBox = document.createElement('div');
    titleBox.className = 'hud-drawer-title';
    const h3 = document.createElement('h3');
    h3.textContent = def.name;
    const sub = document.createElement('div');
    sub.className = 'hud-drawer-sub';
    const powerText =
      def.powerDemand === undefined || def.powerDemand === 0
        ? '無耗電'
        : def.powerDemand < 0
          ? `發電 +${Math.abs(def.powerDemand)}`
          : `耗電 ${def.powerDemand}`;
    sub.textContent = `Z=${entity.pos.z}${entity.isElevated ? ' (高架)' : ''} · ${DIR_LABELS[entity.dir]} · ${powerText}`;
    titleBox.append(h3, sub);

    const rightControls = document.createElement('div');
    rightControls.style.display = 'flex';
    rightControls.style.gap = '4px';
    rightControls.style.alignItems = 'center';

    const statusBadge = document.createElement('span');
    statusBadge.className = `hud-status-badge status-${entity.status}`;
    statusBadge.textContent = STATUS_LABELS[entity.status];
    rightControls.appendChild(statusBadge);

    if (this.callbacks.onRotateEntity) {
      rightControls.appendChild(
        this.makeBtn('🔄', () => this.callbacks.onRotateEntity?.(entity.id))
      );
    }
    if (this.callbacks.onDemolishEntity && entity.type !== 'island_core') {
      rightControls.appendChild(
        this.makeBtn(
          '🗑️',
          () => {
            this.callbacks.onDemolishEntity?.(entity.id);
            this.hideInspector();
          },
          'is-danger'
        )
      );
    }
    rightControls.appendChild(this.makeBtn('✕', () => this.hideInspector()));

    header.append(titleBox, rightControls);
    this.inspectorEl.appendChild(header);

    // Progress bar for active recipe
    const activeRecipe = recipes.find((r) => r.id === entity.recipeId);
    if (activeRecipe) {
      const progSec = document.createElement('div');
      progSec.className = 'hud-drawer-section';
      const label = document.createElement('div');
      label.className = 'hud-section-label';
      const pct =
        activeRecipe.duration > 0
          ? Math.min(100, Math.round((entity.progress / activeRecipe.duration) * 100))
          : 0;
      label.textContent = `目前配方：${activeRecipe.name} (${pct}%)`;
      const track = document.createElement('div');
      track.className = 'hud-progress-track';
      const fill = document.createElement('div');
      fill.className = 'hud-progress-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      progSec.append(label, track);
      this.inspectorEl.appendChild(progSec);
    }

    // I/O Buffers
    const ioSec = document.createElement('div');
    ioSec.className = 'hud-drawer-section';
    const ioGrid = document.createElement('div');
    ioGrid.className = 'hud-io-grid';

    const inBox = document.createElement('div');
    const inLbl = document.createElement('div');
    inLbl.className = 'hud-section-label';
    inLbl.textContent = '輸入暫存';
    const inChips = document.createElement('div');
    inChips.className = 'hud-item-chips';
    const inEntries = Object.entries(entity.inputBuffer).filter(([, v]) => v > 0);
    if (inEntries.length === 0) {
      inChips.textContent = '空';
    } else {
      for (const [id, amt] of inEntries) {
        inChips.appendChild(this.createItemChip(id, amt));
      }
    }
    inBox.append(inLbl, inChips);

    const outBox = document.createElement('div');
    const outLbl = document.createElement('div');
    outLbl.className = 'hud-section-label';
    outLbl.textContent = '輸出暫存';
    const outChips = document.createElement('div');
    outChips.className = 'hud-item-chips';
    const outEntries = Object.entries(entity.outputBuffer).filter(([, v]) => v > 0);
    if (outEntries.length === 0) {
      outChips.textContent = '空';
    } else {
      for (const [id, amt] of outEntries) {
        outChips.appendChild(this.createItemChip(id, amt));
      }
    }
    outBox.append(outLbl, outChips);

    ioGrid.append(inBox, outBox);
    ioSec.appendChild(ioGrid);
    this.inspectorEl.appendChild(ioSec);

    // Recipe Switcher
    const buildingRecipes = recipes.filter((r) => r.buildingType === entity.type);
    if (buildingRecipes.length > 0) {
      const recSec = document.createElement('div');
      recSec.className = 'hud-drawer-section';
      const recLbl = document.createElement('div');
      recLbl.className = 'hud-section-label';
      recLbl.textContent = '切換生產配方';
      const recList = document.createElement('div');
      recList.className = 'hud-recipe-list';

      for (const rec of buildingRecipes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hud-recipe-btn';
        if (rec.id === entity.recipeId) {
          btn.classList.add('is-active');
        }

        const left = document.createElement('span');
        left.textContent = rec.name;

        const right = document.createElement('div');
        right.className = 'hud-item-chips';
        for (const inp of rec.inputs) {
          right.appendChild(this.createItemChip(inp.itemId, inp.amount));
        }
        const arrow = document.createElement('span');
        arrow.textContent = '→';
        right.appendChild(arrow);
        for (const out of rec.outputs) {
          right.appendChild(this.createItemChip(out.itemId, out.amount));
        }
        if (rec.byproducts && rec.byproducts.length > 0) {
          const plus = document.createElement('span');
          plus.textContent = '+副';
          right.appendChild(plus);
          for (const bp of rec.byproducts) {
            right.appendChild(this.createItemChip(bp.itemId, bp.amount));
          }
        }

        btn.append(left, right);
        btn.addEventListener('click', () => {
          this.callbacks.onSelectRecipe(entity.id, rec.id);
        });
        recList.appendChild(btn);
      }

      recSec.append(recLbl, recList);
      this.inspectorEl.appendChild(recSec);
    }

    this.bottomAreaEl.style.display = 'none';
    this.inspectorEl.classList.add('is-open');
  }

  public hideInspector(): void {
    this.inspectedEntityId = null;
    this.inspectorEl.classList.remove('is-open');
    this.bottomAreaEl.style.display = 'flex';
  }

  public getInspectedEntityId(): string | null {
    return this.inspectedEntityId;
  }

  public showCatalog(
    items: Record<string, ItemDef> | ItemDef[],
    recipes: RecipeDef[],
    coreLevels?: CoreLevelRequirement[]
  ): void {
    this.setItemsMap(items);
    this.recipesList = recipes;
    if (coreLevels) {
      this.coreLevels = coreLevels;
    }
    this.confirmResetArmed = false;
    this.catalogBackdropEl.classList.add('is-open');
    this.renderCatalogBody();
  }

  public hideCatalog(): void {
    this.catalogBackdropEl.classList.remove('is-open');
    this.confirmResetArmed = false;
  }

  private renderCatalogBody(): void {
    for (const key of ['warehouse', 'items', 'core'] as const) {
      this.catalogTabBtns[key].classList.toggle('is-active', this.catalogTab === key);
    }

    this.catalogBodyEl.innerHTML = '';

    if (this.catalogTab === 'warehouse') {
      const inv = this.latestSnapshot?.globalInventory ?? {};
      const entries = Object.entries(inv).filter(([, amt]) => amt > 0);
      if (entries.length === 0) {
        const empty = document.createElement('div');
        empty.textContent = '目前總倉庫尚無物資，請將產線輸送至「島嶼核心」或等待採集！';
        empty.style.color = '#331c0f';
        this.catalogBodyEl.appendChild(empty);
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'hud-catalog-grid';
      for (const [itemId, amt] of entries) {
        const item = this.itemsMap[itemId];
        if (!item) continue;
        grid.appendChild(this.createCatalogCard(item, `庫存 ${amt}`));
      }
      this.catalogBodyEl.appendChild(grid);
    } else if (this.catalogTab === 'items') {
      const grid = document.createElement('div');
      grid.className = 'hud-catalog-grid';
      const allItems = Object.values(this.itemsMap);
      if (!this.selectedCatalogItemId && allItems.length > 0) {
        this.selectedCatalogItemId = allItems[0].id;
      }

      for (const item of allItems) {
        const card = this.createCatalogCard(item, item.name);
        if (item.id === this.selectedCatalogItemId) {
          card.classList.add('is-selected');
        }
        grid.appendChild(card);
      }
      this.catalogBodyEl.appendChild(grid);
    } else {
      this.renderCoreTab();
      return;
    }

    if (this.selectedCatalogItemId && this.itemsMap[this.selectedCatalogItemId]) {
      this.catalogBodyEl.appendChild(
        this.createItemRouteDetail(this.itemsMap[this.selectedCatalogItemId])
      );
    }
  }

  private renderCoreTab(): void {
    const snap = this.latestSnapshot;
    const detail = document.createElement('div');
    detail.className = 'hud-catalog-detail';

    const title = document.createElement('strong');
    title.textContent = `目前核心等級：Lv.${snap?.coreLevel ?? 1}`;
    detail.appendChild(title);

    if (this.coreLevels.length === 0) {
      const info = document.createElement('div');
      info.textContent = '持續將各類農漁、加工與魔導物資送入島嶼核心以提升等級！';
      detail.appendChild(info);
    } else {
      for (const lvl of this.coreLevels) {
        const row = document.createElement('div');
        row.style.borderTop = '1px solid #b87646';
        row.style.paddingTop = '6px';
        const header = document.createElement('div');
        header.style.fontWeight = '700';
        const done = snap ? snap.coreLevel > lvl.level : false;
        header.textContent = `Lv.${lvl.level} ${lvl.title} ${done ? '✔ 已達成' : ''}`;
        row.appendChild(header);

        const chips = document.createElement('div');
        chips.className = 'hud-item-chips';
        chips.style.marginTop = '4px';
        for (const req of lvl.requiredItems) {
          const delivered = snap?.coreDelivered[req.itemId] ?? 0;
          const label = lvl.level === snap?.coreLevel ? `${delivered}/${req.amount}` : `${req.amount}`;
          chips.appendChild(this.createItemChip(req.itemId, label));
        }
        row.appendChild(chips);
        detail.appendChild(row);
      }
    }

    const resetWrap = document.createElement('div');
    resetWrap.style.marginTop = '8px';
    resetWrap.style.display = 'flex';
    resetWrap.style.justifyContent = 'flex-end';

    const resetBtn = this.makeBtn(
      this.confirmResetArmed ? '⚠ 再次點擊確認重置存檔' : '🗑️ 重置島嶼存檔',
      () => {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          this.renderCatalogBody();
          return;
        }
        this.confirmResetArmed = false;
        this.hideCatalog();
        this.callbacks.onResetSave();
      },
      'is-danger'
    );
    resetWrap.appendChild(resetBtn);
    detail.appendChild(resetWrap);

    this.catalogBodyEl.appendChild(detail);
  }

  private createCatalogCard(item: ItemDef, subText: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-catalog-item';

    const img = document.createElement('img');
    img.className = 'px-icon-img';
    img.src = getItemIconDataUrl(item.id, item.color, item.accentColor);
    img.alt = item.name;

    const name = document.createElement('div');
    name.textContent = item.name;
    name.style.fontWeight = '700';

    const sub = document.createElement('div');
    sub.textContent = subText;
    sub.style.fontSize = '10px';
    sub.style.opacity = '0.85';

    btn.append(img, name, sub);
    btn.addEventListener('click', () => {
      this.selectedCatalogItemId = item.id;
      this.renderCatalogBody();
    });
    return btn;
  }

  private createItemRouteDetail(item: ItemDef): HTMLElement {
    const box = document.createElement('div');
    box.className = 'hud-catalog-detail';

    const head = document.createElement('div');
    head.style.display = 'flex';
    head.style.alignItems = 'center';
    head.style.gap = '8px';

    const img = document.createElement('img');
    img.className = 'px-icon-img';
    img.src = getItemIconDataUrl(item.id, item.color, item.accentColor);
    img.alt = item.name;

    const titleWrap = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.name;
    const desc = document.createElement('div');
    desc.style.fontSize = '11px';
    desc.textContent = item.description;
    titleWrap.append(title, desc);
    head.append(img, titleWrap);
    box.appendChild(head);

    const producedBy = this.recipesList.filter(
      (r) =>
        r.outputs.some((o) => o.itemId === item.id) ||
        (r.byproducts?.some((b) => b.itemId === item.id) ?? false)
    );
    const usedIn = this.recipesList.filter((r) => r.inputs.some((i) => i.itemId === item.id));

    const prodTitle = document.createElement('div');
    prodTitle.style.fontWeight = '700';
    prodTitle.textContent = `產出配方 (${producedBy.length})`;
    box.appendChild(prodTitle);

    if (producedBy.length === 0) {
      const none = document.createElement('div');
      none.textContent = '自然採集或初始資源';
      none.style.fontSize = '11px';
      box.appendChild(none);
    } else {
      for (const r of producedBy.slice(0, 4)) {
        box.appendChild(this.createRecipeSummaryLine(r));
      }
    }

    const useTitle = document.createElement('div');
    useTitle.style.fontWeight = '700';
    useTitle.textContent = `加工用途 (${usedIn.length})`;
    box.appendChild(useTitle);

    if (usedIn.length === 0) {
      const none = document.createElement('div');
      none.textContent = '最終成品或可交付島嶼核心';
      none.style.fontSize = '11px';
      box.appendChild(none);
    } else {
      for (const r of usedIn.slice(0, 4)) {
        box.appendChild(this.createRecipeSummaryLine(r));
      }
    }

    return box;
  }

  private createRecipeSummaryLine(recipe: RecipeDef): HTMLElement {
    const bName = this.buildings.find((b) => b.type === recipe.buildingType)?.name ?? recipe.buildingType;
    const row = document.createElement('div');
    row.style.fontSize = '11px';
    const ins = recipe.inputs.map((i) => `${this.getItemName(i.itemId)}×${i.amount}`).join(' + ') || '無';
    const outs = recipe.outputs.map((o) => `${this.getItemName(o.itemId)}×${o.amount}`).join(' + ');
    row.textContent = `[${bName}] ${ins} → ${outs}`;
    return row;
  }

  private createItemChip(itemId: string, amount: number | string): HTMLElement {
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
    txt.textContent = `${this.getItemName(itemId)}×${amount}`;
    chip.appendChild(txt);
    return chip;
  }

  private getItemName(itemId: string): string {
    return this.itemsMap[itemId]?.name ?? itemId;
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
