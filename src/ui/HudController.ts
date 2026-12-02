import { getBuildingIconDataUrl, getItemIconDataUrl } from '../art/pixelSprites';
import {
  BuildingDef,
  BuildingInstance,
  BuildingStatus,
  BuildingType,
  DepositType,
  GameSnapshot,
  ItemDef,
  LogisticsUpgradeDef,
  RecipeDef,
  SupplyLink,
  TileCell,
} from '../types';

export interface HudCallbacks {
  onBuildAt: (x: number, y: number, type: BuildingType) => void;
  onUpgradeBuilding: (buildingId: string) => void;
  onStartLinkMode: (fromBuildingId: string) => void;
  onCancelLinkMode: () => void;
  onRemoveLink: (linkId: string) => void;
  onSelectRecipe: (buildingId: string, recipeId: string) => void;
  onDemolishBuilding: (buildingId: string) => void;
  onUpgradeLogistics: () => void;
  onToggleFuelBoost: () => void;
  onToggleSpeed: () => void;
  onToggleBgm: () => void;
  onToggleSfx: () => void;
  onResetSave: () => void;
  getUpgradeCost?: (building: BuildingInstance, def: BuildingDef) => number;
}

export interface HudInitData {
  buildings: BuildingDef[] | Record<string, BuildingDef>;
  items: Record<string, ItemDef> | ItemDef[];
  recipes: RecipeDef[];
  logisticsUpgrades: LogisticsUpgradeDef[];
}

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
  private callbacks: HudCallbacks;

  private latestSnapshot: GameSnapshot | null = null;
  private inspectedBuildingId: string | null = null;
  private activeModal: 'none' | 'logistics' | 'catalog' = 'none';
  private catalogTab: 'market' | 'items' | 'system' = 'market';
  private selectedItemId: string | null = null;
  private confirmResetArmed = false;
  private toastTimer: number | null = null;

  // DOM refs
  private cashValEl!: HTMLElement;
  private cashRateEl!: HTMLElement;
  private powerTextEl!: HTMLElement;
  private powerFillEl!: HTMLElement;
  private logisticsBtn!: HTMLButtonElement;
  private speedBtn!: HTMLButtonElement;
  private bgmBtn!: HTMLButtonElement;
  private sfxBtn!: HTMLButtonElement;
  private linkBannerEl!: HTMLElement;
  private linkBannerTextEl!: HTMLElement;

  private buildDrawerEl!: HTMLElement;
  private inspectorDrawerEl!: HTMLElement;
  private modalBackdropEl!: HTMLElement;
  private modalTitleEl!: HTMLElement;
  private modalTabsEl!: HTMLElement;
  private modalBodyEl!: HTMLElement;
  private modalTabBtns: Record<'market' | 'items' | 'system', HTMLButtonElement> = {} as Record<
    'market' | 'items' | 'system',
    HTMLButtonElement
  >;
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

    this.renderShell();
  }

  private renderShell(): void {
    this.container.innerHTML = '';

    // 1. Top Stack (Topbar + Link Banner)
    const topStack = document.createElement('div');
    topStack.className = 'hud-top-stack';

    const topbar = document.createElement('header');
    topbar.className = 'hud-topbar px-frame';

    const row1 = document.createElement('div');
    row1.className = 'hud-top-row';

    const cashBox = document.createElement('div');
    cashBox.className = 'hud-cash-box';
    this.cashValEl = document.createElement('span');
    this.cashValEl.className = 'hud-cash-val';
    this.cashValEl.textContent = '$600';
    this.cashRateEl = document.createElement('span');
    this.cashRateEl.className = 'hud-cash-rate';
    this.cashRateEl.textContent = '+$0/s';
    cashBox.append(this.cashValEl, this.cashRateEl);

    const powerBox = document.createElement('div');
    powerBox.className = 'hud-power-box';
    this.powerTextEl = document.createElement('div');
    this.powerTextEl.className = 'hud-power-text';
    this.powerTextEl.textContent = '⚡ 0/0W';
    const powerTrack = document.createElement('div');
    powerTrack.className = 'hud-progress-track';
    this.powerFillEl = document.createElement('div');
    this.powerFillEl.className = 'hud-progress-fill';
    powerTrack.appendChild(this.powerFillEl);
    powerBox.append(this.powerTextEl, powerTrack);

    row1.append(cashBox, powerBox);

    const row2 = document.createElement('div');
    row2.className = 'hud-top-actions';

    this.logisticsBtn = this.makeBtn('🚚 1.0x', () => this.showLogisticsModal());
    this.speedBtn = this.makeBtn('1x', () => this.callbacks.onToggleSpeed());
    this.bgmBtn = this.makeBtn('🎵', () => this.callbacks.onToggleBgm());
    this.bgmBtn.title = '切換背景音樂';
    this.sfxBtn = this.makeBtn('🔊', () => this.callbacks.onToggleSfx());
    this.sfxBtn.title = '切換音效';
    const catalogBtn = this.makeBtn('📊 行情圖鑑', () => this.showCatalogModal());

    row2.append(this.logisticsBtn, this.speedBtn, this.bgmBtn, this.sfxBtn, catalogBtn);
    topbar.append(row1, row2);

    // Link Mode Banner
    this.linkBannerEl = document.createElement('div');
    this.linkBannerEl.className = 'hud-link-banner';
    this.linkBannerTextEl = document.createElement('span');
    this.linkBannerTextEl.textContent = '🔗 選擇綠框目標建築建立輸送線';
    const cancelLinkBtn = this.makeBtn('✕ 取消連線', () => this.callbacks.onCancelLinkMode(), 'is-danger');
    this.linkBannerEl.append(this.linkBannerTextEl, cancelLinkBtn);

    topStack.append(topbar, this.linkBannerEl);

    // 2. Bottom Drawers (Build & Inspector)
    const bottomWrap = document.createElement('div');
    bottomWrap.style.display = 'flex';
    bottomWrap.style.flexDirection = 'column';
    bottomWrap.style.width = '100%';
    bottomWrap.style.pointerEvents = 'none';

    this.buildDrawerEl = document.createElement('section');
    this.buildDrawerEl.className = 'hud-drawer px-frame';

    this.inspectorDrawerEl = document.createElement('section');
    this.inspectorDrawerEl.className = 'hud-drawer px-frame';

    bottomWrap.append(this.buildDrawerEl, this.inspectorDrawerEl);

    // 3. Shared Modal Backdrop (Logistics Tech & Market/Catalog)
    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'hud-modal-backdrop';
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl) {
        this.closeModal();
      }
    });

    const modal = document.createElement('div');
    modal.className = 'hud-modal px-frame-parchment';

    const modalHeader = document.createElement('div');
    modalHeader.className = 'hud-modal-header';
    this.modalTitleEl = document.createElement('strong');
    this.modalTitleEl.style.fontSize = '15px';
    const closeModalBtn = this.makeBtn('✕ 關閉', () => this.closeModal(), 'is-danger');
    modalHeader.append(this.modalTitleEl, closeModalBtn);

    this.modalTabsEl = document.createElement('div');
    this.modalTabsEl.className = 'hud-modal-tabs';
    const tabDefs: { id: 'market' | 'items' | 'system'; label: string }[] = [
      { id: 'market', label: '📈 行情' },
      { id: 'items', label: '📖 圖鑑' },
      { id: 'system', label: '⚙️ 系統' },
    ];
    for (const td of tabDefs) {
      const btn = this.makeBtn(td.label, () => {
        this.catalogTab = td.id;
        this.confirmResetArmed = false;
        this.renderCatalogModalBody();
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

  public updateSnapshot(snapshot: GameSnapshot): void {
    this.latestSnapshot = snapshot;

    this.cashValEl.textContent = `$${formatCash(snapshot.cash)}`;
    this.cashRateEl.textContent = `+$${snapshot.cashPerSec.toFixed(1)}/s`;

    const deficit = snapshot.powerUse > snapshot.powerGen;
    this.powerTextEl.textContent = `⚡ ${snapshot.powerGen}/${snapshot.powerUse}W`;
    this.powerTextEl.classList.toggle('is-deficit', deficit);

    const ratio =
      snapshot.powerUse <= 0
        ? 100
        : Math.min(100, Math.round((snapshot.powerGen / snapshot.powerUse) * 100));
    this.powerFillEl.style.width = `${ratio}%`;
    this.powerFillEl.classList.toggle('is-deficit', deficit);

    this.logisticsBtn.textContent = `🚚 ${snapshot.transportSpeedMult.toFixed(1)}x`;
    this.logisticsBtn.classList.toggle('is-active', snapshot.fuelBoostActive);

    this.speedBtn.textContent = `${snapshot.simSpeed}x`;
    this.speedBtn.classList.toggle('is-active', snapshot.simSpeed === 2);

    this.bgmBtn.classList.toggle('is-active', snapshot.bgmEnabled);
    this.bgmBtn.textContent = snapshot.bgmEnabled ? '🎵' : '🔇';

    this.sfxBtn.classList.toggle('is-active', snapshot.sfxEnabled);
    this.sfxBtn.textContent = snapshot.sfxEnabled ? '🔊' : '🔈';

    if (this.activeModal === 'logistics') {
      this.renderLogisticsModalBody();
    } else if (this.activeModal === 'catalog') {
      this.renderCatalogModalBody();
    }
  }

  public setLinkMode(active: boolean, sourceName?: string): void {
    if (active) {
      this.hideBuildDrawer();
      this.hideInspector();
      this.linkBannerTextEl.textContent = sourceName
        ? `🔗 起點「${sourceName}」：請點選綠框目標建築`
        : '🔗 請點選綠框目標建築建立輸送線';
    }
    this.linkBannerEl.classList.toggle('is-visible', active);
  }

  public showBuildDrawer(cell: TileCell, currentCash: number): void {
    this.hideInspector();
    this.buildDrawerEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'hud-drawer-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'hud-drawer-title-text';
    const h3 = document.createElement('h3');
    h3.textContent = `${DEPOSIT_LABELS[cell.deposit]} (${cell.x}, ${cell.y})`;
    const sub = document.createElement('div');
    sub.className = 'hud-drawer-sub';
    sub.textContent = '選擇下方可建造設施（點擊直接建造）';
    titleWrap.append(h3, sub);

    const closeBtn = this.makeBtn('✕', () => this.hideBuildDrawer());
    header.append(titleWrap, closeBtn);
    this.buildDrawerEl.appendChild(header);

    const eligible = this.buildingsList.filter((b) => {
      if (b.isTradeCenter) return false;
      if (cell.deposit === 'none') {
        return b.allowedDeposits.length === 0 || b.allowedDeposits.includes('none');
      }
      return b.allowedDeposits.includes(cell.deposit);
    });

    if (eligible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'hud-drawer-sub';
      empty.textContent = '此地形目前無可建造的設施。';
      this.buildDrawerEl.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'hud-build-grid';

      for (const b of eligible) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'hud-build-card';
        card.disabled = currentCash < b.buildCost;

        const img = this.createBuildingImg(b.type);
        const info = document.createElement('div');
        info.className = 'hud-build-info';

        const nameEl = document.createElement('div');
        nameEl.className = 'hud-build-name';
        nameEl.textContent = b.name;

        const metaEl = document.createElement('div');
        metaEl.className = 'hud-build-meta';
        const pwr =
          b.powerDemand < 0
            ? `+${Math.abs(b.powerDemand)}W`
            : b.powerDemand > 0
              ? `-${b.powerDemand}W`
              : '0W';
        metaEl.textContent = `$${b.buildCost} · ${pwr}`;

        info.append(nameEl, metaEl);
        card.append(img, info);

        card.addEventListener('click', () => {
          this.callbacks.onBuildAt(cell.x, cell.y, b.type);
        });

        grid.appendChild(card);
      }
      this.buildDrawerEl.appendChild(grid);
    }

    this.buildDrawerEl.classList.add('is-open');
  }

  public hideBuildDrawer(): void {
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
    sub.textContent = `座標 (${building.x}, ${building.y}) · ${def.description}`;
    titleText.append(h3, sub);
    titleWrap.appendChild(titleText);

    const rightBox = document.createElement('div');
    rightBox.style.display = 'flex';
    rightBox.style.alignItems = 'center';
    rightBox.style.gap = '4px';

    const badge = document.createElement('span');
    badge.className = `hud-status-badge status-${building.status}`;
    badge.textContent = STATUS_LABELS[building.status];
    rightBox.appendChild(badge);
    rightBox.appendChild(this.makeBtn('✕', () => this.hideInspector()));

    header.append(titleWrap, rightBox);
    this.inspectorDrawerEl.appendChild(header);

    // Stats Pills (Speed, Adjacency, Power)
    const statsRow = document.createElement('div');
    statsRow.className = 'hud-stat-pills';

    const curMult = calcLevelMult(building.level);
    const nextMult = calcLevelMult(building.level + 1);
    const speedPill = document.createElement('span');
    speedPill.className = 'hud-stat-pill';
    speedPill.textContent = `產速 ×${curMult.toFixed(2)}`;
    statsRow.appendChild(speedPill);

    const adjPct = Math.round(building.adjacencyBonus * 100);
    const adjPill = document.createElement('span');
    adjPill.className = adjPct > 0 ? 'hud-stat-pill is-bonus' : 'hud-stat-pill';
    adjPill.textContent = `相鄰加成 +${adjPct}%`;
    statsRow.appendChild(adjPill);

    const pwrPill = document.createElement('span');
    pwrPill.className = 'hud-stat-pill';
    pwrPill.textContent = `電力效率 ${Math.round(building.powerEfficiency * 100)}%`;
    statsRow.appendChild(pwrPill);

    this.inspectorDrawerEl.appendChild(statsRow);

    // Primary Action Row (Upgrade, Link, Demolish)
    const actionRow = document.createElement('div');
    actionRow.className = 'hud-action-row';

    const upgCost = this.callbacks.getUpgradeCost
      ? this.callbacks.getUpgradeCost(building, def)
      : Math.round(def.upgradeBaseCost * Math.pow(1.6, building.level - 1));
    const upgBtn = this.makeBtn(
      `⬆ 升級 Lv.${building.level + 1} ($${formatCash(upgCost)} · ×${nextMult.toFixed(1)})`,
      () => this.callbacks.onUpgradeBuilding(building.id),
      'is-confirm'
    );
    upgBtn.disabled = currentCash < upgCost;
    actionRow.appendChild(upgBtn);

    if (!def.isTradeCenter) {
      const linkBtn = this.makeBtn(
        '🔗 建立輸送線',
        () => this.callbacks.onStartLinkMode(building.id),
        'is-link'
      );
      actionRow.appendChild(linkBtn);

      const delBtn = this.makeBtn(
        '🗑️ 拆除',
        () => {
          this.callbacks.onDemolishBuilding(building.id);
          this.hideInspector();
        },
        'is-danger'
      );
      actionRow.appendChild(delBtn);
    }

    this.inspectorDrawerEl.appendChild(actionRow);

    // Recipe Progress & Switcher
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
      lbl.textContent = `生產進度：${activeRecipe.name} (${pct}%)`;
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

    // Connected Supply Links
    const relatedLinks = links.filter(
      (l) => l.fromId === building.id || l.toId === building.id
    );
    if (relatedLinks.length > 0) {
      const linkBox = document.createElement('div');
      linkBox.className = 'hud-section-box';
      const lbl = document.createElement('div');
      lbl.className = 'hud-section-label';
      lbl.textContent = `輸送線列表 (${relatedLinks.length})`;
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
          ? `➡ 送往 ${peerName} (${itemName}, ${l.distance.toFixed(1)}格)`
          : `⬅ 來自 ${peerName} (${itemName})`;
        const cutBtn = this.makeBtn('✕ 斷開', () => this.callbacks.onRemoveLink(l.id), 'is-danger');
        row.append(txt, cutBtn);
        linkBox.appendChild(row);
      }

      this.inspectorDrawerEl.appendChild(linkBox);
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

  public showCatalogModal(): void {
    this.activeModal = 'catalog';
    this.modalTitleEl.textContent = '📊 市場行情與物資圖鑑';
    this.modalTabsEl.style.display = 'grid';
    this.confirmResetArmed = false;
    this.modalBackdropEl.classList.add('is-open');
    this.renderCatalogModalBody();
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

    // Fuel Boost Pool Card
    const fuelCard = document.createElement('div');
    fuelCard.className = 'hud-tech-card';
    const fuelTitle = document.createElement('strong');
    fuelTitle.textContent = `⛽ 燃料加速池：${Math.floor(snap?.fuelPool ?? 0)} 單位`;
    const fuelDesc = document.createElement('div');
    fuelDesc.textContent = '開啟後消耗煤炭/木炭為全島輸送線提供 +50% 額外運速！';
    const fuelBtn = this.makeBtn(
      snap?.fuelBoostActive ? '🔥 燃料加速：開啟中（點擊關閉）' : '⛽ 開啟燃料加速 (+50% 運速)',
      () => this.callbacks.onToggleFuelBoost(),
      snap?.fuelBoostActive ? 'is-confirm' : ''
    );
    fuelCard.append(fuelTitle, fuelDesc, fuelBtn);
    this.modalBodyEl.appendChild(fuelCard);

    // Logistics Tech Tiers
    for (const upg of this.logisticsUpgrades) {
      const card = document.createElement('div');
      card.className = 'hud-tech-card';
      if (upg.level === curLvl) card.classList.add('is-current');
      if (upg.level < curLvl) card.classList.add('is-done');

      const head = document.createElement('div');
      head.style.display = 'flex';
      head.style.justifyContent = 'space-between';
      head.style.fontWeight = '700';
      head.textContent = `Lv.${upg.level} ${upg.name} (×${upg.speedMult.toFixed(1)} 運速 · 載量 ${upg.capacity})`;

      const desc = document.createElement('div');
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

  private renderCatalogModalBody(): void {
    for (const key of ['market', 'items', 'system'] as const) {
      this.modalTabBtns[key].classList.toggle('is-active', this.catalogTab === key);
    }

    this.modalBodyEl.innerHTML = '';
    const snap = this.latestSnapshot;

    if (this.catalogTab === 'market') {
      const mults = snap?.marketMultipliers ?? {};
      const items = Object.values(this.itemsMap);
      for (const item of items) {
        const mult = mults[item.id] ?? 1.0;
        const price = Math.round(item.basePrice * mult);
        const row = document.createElement('div');
        row.className = 'hud-market-row';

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

        const right = document.createElement('div');
        right.style.textAlign = 'right';
        const priceEl = document.createElement('span');
        priceEl.textContent = `$${price} `;
        const multEl = document.createElement('span');
        multEl.className = mult >= 1 ? 'hud-mult-up' : 'hud-mult-down';
        multEl.textContent = `(×${mult.toFixed(2)})`;
        right.append(priceEl, multEl);

        row.append(left, right);
        this.modalBodyEl.appendChild(row);
      }
      return;
    }

    if (this.catalogTab === 'items') {
      const items = Object.values(this.itemsMap);
      if (!this.selectedItemId && items.length > 0) {
        this.selectedItemId = items[0].id;
      }
      for (const item of items) {
        const row = document.createElement('div');
        row.className = 'hud-market-row';
        row.style.cursor = 'pointer';
        if (item.id === this.selectedItemId) {
          row.style.background = '#ffd88a';
        }

        const left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '6px';
        const img = document.createElement('img');
        img.className = 'px-icon-img';
        img.src = getItemIconDataUrl(item.id, item.color, item.accentColor);
        img.alt = item.name;
        const info = document.createElement('div');
        info.innerHTML = `<strong>${item.name}</strong><div style="font-size:10px">${item.description}</div>`;
        left.append(img, info);

        const price = document.createElement('span');
        price.textContent = `基準 $${item.basePrice}`;

        row.append(left, price);
        row.addEventListener('click', () => {
          this.selectedItemId = item.id;
          this.renderCatalogModalBody();
        });
        this.modalBodyEl.appendChild(row);
      }
      return;
    }

    // System tab
    const sysCard = document.createElement('div');
    sysCard.className = 'hud-tech-card';
    sysCard.innerHTML = `
      <strong>🏝️ 島嶼統計</strong>
      <div>總收益：$${formatCash(snap?.totalEarned ?? 0)}</div>
      <div>已建建築：${snap?.buildingCount ?? 0} 座 · 輸送線：${snap?.linkCount ?? 0} 條</div>
    `;
    const resetBtn = this.makeBtn(
      this.confirmResetArmed ? '⚠ 再次點擊確認重置存檔' : '🗑️ 重置島嶼存檔',
      () => {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          this.renderCatalogModalBody();
          return;
        }
        this.confirmResetArmed = false;
        this.closeModal();
        this.callbacks.onResetSave();
      },
      'is-danger'
    );
    sysCard.appendChild(resetBtn);
    this.modalBodyEl.appendChild(sysCard);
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
