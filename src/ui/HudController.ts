import { getPuzzleTileIconUrl } from '../art/pixelSprites';
import {
  FarmKeeperSnapshot,
  PlacedTile,
  PuzzleTileDef,
  RelicDef,
  TileCategory,
  TileYieldEval,
} from '../types';

export interface HudCallbacks {
  onSelectOffer: (offerId: string) => void;
  onRerollShop: () => void;
  onToggleShovel: () => void;
  onNextDay: () => void;
  onUpgradeTile: (x: number, y: number) => void;
  onRemoveTile: (x: number, y: number) => void;
  onPickRelic: (relicId: string) => void;
  onNewRun: () => void;
  onContinueEndless: () => void;
  onToggleBgm: () => void;
  onToggleSfx: () => void;
}

export interface HudInitData {
  tiles: PuzzleTileDef[] | Record<string, PuzzleTileDef>;
  relics: RelicDef[] | Record<string, RelicDef>;
}

const CATALOG_TABS: { id: TileCategory | 'system'; label: string }[] = [
  { id: 'crop', label: '🌾 作物' },
  { id: 'fish_animal', label: '🐟 漁牧' },
  { id: 'processor', label: '🏭 加工' },
  { id: 'support', label: '✨ 輔助' },
  { id: 'system', label: '⚙️ 系統' },
];

export class HudController {
  private container: HTMLElement;
  private tilesMap: Record<string, PuzzleTileDef> = {};
  private tilesList: PuzzleTileDef[] = [];
  private relicsMap: Record<string, RelicDef> = {};
  private callbacks: HudCallbacks;

  private latestSnapshot: FarmKeeperSnapshot | null = null;
  private inspectedCoord: { x: number; y: number } | null = null;
  private catalogOpen = false;
  private catalogTab: TileCategory | 'system' = 'crop';
  private confirmResetArmed = false;
  private toastTimer: number | null = null;

  // DOM Refs
  private cashEl!: HTMLElement;
  private rentTextEl!: HTMLElement;
  private rentFillEl!: HTMLElement;
  private dayBadgeEl!: HTMLElement;
  private sfxBtn!: HTMLButtonElement;
  private relicBarEl!: HTMLElement;

  private bottomDockEl!: HTMLElement;
  private shopRowEl!: HTMLElement;
  private rerollBtn!: HTMLButtonElement;
  private shovelBtn!: HTMLButtonElement;
  private nextDayBtn!: HTMLButtonElement;

  private inspectorEl!: HTMLElement;

  private modalBackdropEl!: HTMLElement;
  private modalTitleEl!: HTMLElement;
  private modalCloseBtn!: HTMLButtonElement;
  private modalTabsEl!: HTMLElement;
  private modalTabBtns: Record<string, HTMLButtonElement> = {};
  private modalBodyEl!: HTMLElement;
  private toastEl!: HTMLElement;

  constructor(container: HTMLElement, data: HudInitData, callbacks: HudCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.tilesList = Array.isArray(data.tiles) ? data.tiles : Object.values(data.tiles);
    for (const t of this.tilesList) {
      this.tilesMap[t.id] = t;
    }

    const relicList = Array.isArray(data.relics) ? data.relics : Object.values(data.relics);
    for (const r of relicList) {
      this.relicsMap[r.id] = r;
    }

    this.renderShell();
  }

  private renderShell(): void {
    this.container.innerHTML = '';

    // 1. Top Stack (Minimal Single-Row Topbar + Active Relics)
    const topStack = document.createElement('div');
    topStack.className = 'hud-top-stack';

    const topbar = document.createElement('header');
    topbar.className = 'hud-topbar px-box';

    this.cashEl = document.createElement('span');
    this.cashEl.className = 'hud-cash-pill';
    this.cashEl.textContent = '💰 $25';

    const rentBox = document.createElement('div');
    rentBox.className = 'hud-rent-box';
    this.rentTextEl = document.createElement('div');
    this.rentTextEl.className = 'hud-rent-text';
    this.rentTextEl.textContent = '剩 4 天 · 租 $35';
    const track = document.createElement('div');
    track.className = 'hud-progress-track';
    this.rentFillEl = document.createElement('div');
    this.rentFillEl.className = 'hud-progress-fill';
    track.appendChild(this.rentFillEl);
    rentBox.append(this.rentTextEl, track);

    this.dayBadgeEl = document.createElement('span');
    this.dayBadgeEl.className = 'hud-day-badge';
    this.dayBadgeEl.textContent = 'D1';

    const topBtns = document.createElement('div');
    topBtns.className = 'hud-top-btns';
    const catBtn = this.makeBtn('📖', () => this.showCatalogModal());
    catBtn.title = '圖鑑與系統';
    this.sfxBtn = this.makeBtn('🔊', () => this.callbacks.onToggleSfx());
    this.sfxBtn.title = '切換音效';
    topBtns.append(catBtn, this.sfxBtn);

    topbar.append(this.cashEl, rentBox, this.dayBadgeEl, topBtns);

    this.relicBarEl = document.createElement('div');
    this.relicBarEl.className = 'hud-relic-bar';

    topStack.append(topbar, this.relicBarEl);

    // 2. Bottom Area (Shop Dock & Tile Inspector Drawer)
    const bottomWrap = document.createElement('div');
    bottomWrap.style.display = 'flex';
    bottomWrap.style.flexDirection = 'column';
    bottomWrap.style.width = '100%';
    bottomWrap.style.pointerEvents = 'none';

    this.bottomDockEl = document.createElement('section');
    this.bottomDockEl.className = 'hud-bottom-dock px-box';

    this.shopRowEl = document.createElement('div');
    this.shopRowEl.className = 'hud-shop-row';

    const actionRow = document.createElement('div');
    actionRow.className = 'hud-action-row';
    this.rerollBtn = this.makeBtn('🎲 重抽 $5', () => this.callbacks.onRerollShop());
    this.shovelBtn = this.makeBtn('🗑 鏟除', () => this.callbacks.onToggleShovel());
    this.nextDayBtn = this.makeBtn('☀️ 下一天 (+$0)', () => this.callbacks.onNextDay(), 'is-primary hud-nextday-btn');
    actionRow.append(this.rerollBtn, this.shovelBtn, this.nextDayBtn);

    this.bottomDockEl.append(this.shopRowEl, actionRow);

    this.inspectorEl = document.createElement('section');
    this.inspectorEl.className = 'hud-inspector-drawer px-box';

    bottomWrap.append(this.bottomDockEl, this.inspectorEl);

    // 3. Shared Modal Backdrop (Relic Pick / Catalog / Victory & Gameover)
    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'hud-modal-backdrop';
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl && this.catalogOpen) {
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
    this.modalCloseBtn = this.makeBtn('✕ 關閉', () => this.closeModal(), 'is-danger');
    modalHeader.append(this.modalTitleEl, this.modalCloseBtn);

    this.modalTabsEl = document.createElement('div');
    this.modalTabsEl.className = 'hud-modal-tabs';
    for (const tab of CATALOG_TABS) {
      const btn = this.makeBtn(tab.label, () => {
        this.catalogTab = tab.id;
        this.confirmResetArmed = false;
        this.renderCatalogBody();
      });
      this.modalTabBtns[tab.id] = btn;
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

  public updateSnapshot(snapshot: FarmKeeperSnapshot): void {
    this.latestSnapshot = snapshot;

    // Topbar
    this.cashEl.textContent = `💰 $${snapshot.cash}`;
    const rentReady = snapshot.cash >= snapshot.rentDue;
    this.rentTextEl.textContent = `剩 ${snapshot.daysUntilRent} 天 · 租 $${snapshot.rentDue}`;
    this.rentTextEl.classList.toggle('is-ready', rentReady);

    const pct = snapshot.rentDue > 0 ? Math.min(100, Math.round((snapshot.cash / snapshot.rentDue) * 100)) : 100;
    this.rentFillEl.style.width = `${pct}%`;
    this.rentFillEl.classList.toggle('is-ready', rentReady);

    this.dayBadgeEl.textContent = `D${snapshot.day}`;
    this.sfxBtn.textContent = snapshot.sfxEnabled ? '🔊' : '🔇';
    this.sfxBtn.classList.toggle('is-active', snapshot.sfxEnabled);

    // Active Relics
    this.relicBarEl.innerHTML = '';
    if (snapshot.activeRelics.length > 0) {
      for (const rId of snapshot.activeRelics) {
        const relic = this.relicsMap[rId];
        if (!relic) continue;
        const chip = document.createElement('span');
        chip.className = 'hud-relic-chip';
        chip.textContent = `${relic.icon} ${relic.name}`;
        chip.title = relic.description;
        this.relicBarEl.appendChild(chip);
      }
      this.relicBarEl.classList.add('is-visible');
    } else {
      this.relicBarEl.classList.remove('is-visible');
    }

    // Shop Offers
    this.renderShop(snapshot);

    // Action Row
    const isPlaying = snapshot.phase === 'playing';
    if (snapshot.freeRerollsLeft > 0) {
      this.rerollBtn.textContent = `🎲 免費 (${snapshot.freeRerollsLeft})`;
      this.rerollBtn.disabled = !isPlaying;
    } else {
      this.rerollBtn.textContent = `🎲 重抽 $${snapshot.rerollCost}`;
      this.rerollBtn.disabled = !isPlaying || snapshot.cash < snapshot.rerollCost;
    }

    this.shovelBtn.classList.toggle('is-danger', snapshot.shovelMode);
    this.shovelBtn.disabled = !isPlaying;

    if (snapshot.phase === 'resolving') {
      this.nextDayBtn.textContent = '⏳ 結算中...';
      this.nextDayBtn.disabled = true;
    } else {
      this.nextDayBtn.textContent = `☀️ 下一天 (+$${snapshot.estimatedDayIncome})`;
      this.nextDayBtn.disabled = !isPlaying;
    }

    // Phase Modals
    if (snapshot.phase === 'relic_pick') {
      this.catalogOpen = false;
      this.hideTileInspector();
      this.renderRelicPickModal(snapshot);
    } else if (snapshot.phase === 'victory' || snapshot.phase === 'gameover') {
      this.catalogOpen = false;
      this.hideTileInspector();
      this.renderEndModal(snapshot);
    } else if (this.catalogOpen) {
      this.renderCatalogBody();
    } else {
      this.modalBackdropEl.classList.remove('is-open');
    }
  }

  private renderShop(snapshot: FarmKeeperSnapshot): void {
    this.shopRowEl.innerHTML = '';
    const isPlaying = snapshot.phase === 'playing';

    for (const offer of snapshot.shopOffers) {
      const def = this.tilesMap[offer.tileId];
      if (!def) continue;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hud-shop-card';
      const canAfford = snapshot.cash >= offer.cost;
      if (offer.sold) card.classList.add('is-sold');
      if (!offer.sold && !canAfford) card.classList.add('is-short');
      if (snapshot.selectedOfferId === offer.offerId) card.classList.add('is-selected');
      card.disabled = !isPlaying || offer.sold || !canAfford;

      const catBar = document.createElement('div');
      catBar.className = `hud-cat-bar hud-cat-${def.category}`;

      const img = document.createElement('img');
      img.className = 'px-sprite-img';
      img.src = getPuzzleTileIconUrl(def.id);
      img.alt = def.name;

      const name = document.createElement('div');
      name.className = 'hud-shop-name';
      name.textContent = def.name;

      const cost = document.createElement('div');
      cost.className = canAfford ? 'hud-shop-cost' : 'hud-shop-cost is-short';
      cost.textContent = offer.sold ? '已售出' : `$${offer.cost}`;

      const rule = document.createElement('div');
      rule.className = 'hud-shop-rule';
      rule.textContent = def.shortRule;

      card.append(catBar, img, name, cost, rule);
      card.addEventListener('click', () => {
        this.callbacks.onSelectOffer(offer.offerId);
      });

      this.shopRowEl.appendChild(card);
    }
  }

  public showTileInspector(
    placed: PlacedTile,
    def: PuzzleTileDef,
    yieldEval: TileYieldEval,
    upgradeCost: number,
    refundAmount: number,
    currentCash: number
  ): void {
    this.inspectedCoord = { x: placed.x, y: placed.y };
    this.bottomDockEl.style.display = 'none';
    this.inspectorEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'hud-drawer-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'hud-drawer-title';
    const img = document.createElement('img');
    img.className = 'px-sprite-img';
    img.src = getPuzzleTileIconUrl(def.id);
    img.alt = def.name;

    const titleText = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = `${def.name} Lv.${placed.level}`;
    const sub = document.createElement('div');
    sub.style.fontSize = '11px';
    sub.style.color = '#94a3b8';
    sub.textContent = `${def.shortRule} · 預估 +$${yieldEval.total}/天`;
    titleText.append(h3, sub);
    titleWrap.append(img, titleText);

    header.append(titleWrap, this.makeBtn('✕', () => this.hideTileInspector()));
    this.inspectorEl.appendChild(header);

    // Yield Breakdown
    const bdList = document.createElement('div');
    bdList.className = 'hud-breakdown-list';
    for (const line of yieldEval.breakdown) {
      const chip = document.createElement('span');
      chip.className = 'hud-breakdown-chip';
      chip.textContent = line;
      bdList.appendChild(chip);
    }
    this.inspectorEl.appendChild(bdList);

    // Upgrade & Remove Buttons
    const actions = document.createElement('div');
    actions.className = 'hud-action-row';

    const isMax = placed.level >= 3;
    const upgBtn = this.makeBtn(
      isMax ? '⭐ 已滿級 (Lv.3)' : `⬆ 升級 Lv.${placed.level + 1} ($${upgradeCost})`,
      () => this.callbacks.onUpgradeTile(placed.x, placed.y),
      'is-primary'
    );
    upgBtn.style.flex = '1';
    upgBtn.disabled = isMax || currentCash < upgradeCost;

    const delBtn = this.makeBtn(
      `🗑 鏟除 (退 $${refundAmount})`,
      () => {
        this.callbacks.onRemoveTile(placed.x, placed.y);
        this.hideTileInspector();
      },
      'is-danger'
    );

    actions.append(upgBtn, delBtn);
    this.inspectorEl.appendChild(actions);

    this.inspectorEl.classList.add('is-open');
  }

  public hideTileInspector(): void {
    this.inspectedCoord = null;
    this.inspectorEl.classList.remove('is-open');
    this.bottomDockEl.style.display = 'flex';
  }

  public getInspectedTileCoord(): { x: number; y: number } | null {
    return this.inspectedCoord;
  }

  private renderRelicPickModal(snapshot: FarmKeeperSnapshot): void {
    this.modalTitleEl.textContent = `🎉 第 ${snapshot.cycle} 期租金繳清！選擇 1 項遺物`;
    this.modalCloseBtn.style.display = 'none';
    this.modalTabsEl.style.display = 'none';
    this.modalBodyEl.innerHTML = '';

    for (const relic of snapshot.pendingRelicChoices) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hud-relic-card';

      const icon = document.createElement('span');
      icon.className = 'hud-relic-icon';
      icon.textContent = relic.icon;

      const info = document.createElement('div');
      info.innerHTML = `<strong style="color:#f5c342;font-size:13px;">${relic.name}</strong><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${relic.description}</div>`;

      card.append(icon, info);
      card.addEventListener('click', () => this.callbacks.onPickRelic(relic.id));
      this.modalBodyEl.appendChild(card);
    }

    this.modalBackdropEl.classList.add('is-open');
  }

  private renderEndModal(snapshot: FarmKeeperSnapshot): void {
    const isWin = snapshot.phase === 'victory';
    this.modalTitleEl.textContent = isWin ? '🏆 恭喜通關！傳奇農場主' : '💸 租金不足，農場破產';
    this.modalCloseBtn.style.display = 'none';
    this.modalTabsEl.style.display = 'none';
    this.modalBodyEl.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'hud-summary-card';
    card.innerHTML = `
      <div style="font-size:15px;font-weight:800;color:${isWin ? '#4ade80' : '#f87171'};">
        ${isWin ? '成功繳清全部 8 期租金！' : `未能繳納第 ${snapshot.cycle} 期租金 ($${snapshot.rentDue})`}
      </div>
      <div>存活天數：<strong>D${snapshot.day}</strong>（第 ${snapshot.cycle} 期）</div>
      <div>累計總收入：<strong style="color:#f5c342;">$${snapshot.totalEarned}</strong></div>
      <div>最高單日收入：<strong style="color:#4ade80;">$${snapshot.bestDayIncome}</strong></div>
    `;

    const newRunBtn = this.makeBtn('🔄 再來一局', () => this.callbacks.onNewRun(), 'is-primary');
    card.appendChild(newRunBtn);

    if (isWin) {
      const endlessBtn = this.makeBtn(
        '♾ 繼續無盡模式',
        () => this.callbacks.onContinueEndless(),
        'is-active'
      );
      card.appendChild(endlessBtn);
    }

    this.modalBodyEl.appendChild(card);
    this.modalBackdropEl.classList.add('is-open');
  }

  public showCatalogModal(): void {
    this.catalogOpen = true;
    this.confirmResetArmed = false;
    this.modalTitleEl.textContent = '📖 圖塊圖鑑與系統';
    this.modalCloseBtn.style.display = 'inline-flex';
    this.modalTabsEl.style.display = 'grid';
    this.modalBackdropEl.classList.add('is-open');
    this.renderCatalogBody();
  }

  public closeModal(): void {
    this.catalogOpen = false;
    this.confirmResetArmed = false;
    this.modalBackdropEl.classList.remove('is-open');
  }

  private renderCatalogBody(): void {
    for (const tab of CATALOG_TABS) {
      this.modalTabBtns[tab.id].classList.toggle('is-active', this.catalogTab === tab.id);
    }

    this.modalBodyEl.innerHTML = '';

    if (this.catalogTab === 'system') {
      const snap = this.latestSnapshot;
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
      const resetBtn = this.makeBtn(
        this.confirmResetArmed ? '⚠ 再次點擊確認重開新局' : '🔄 重新開始新局',
        () => {
          if (!this.confirmResetArmed) {
            this.confirmResetArmed = true;
            this.renderCatalogBody();
            return;
          }
          this.confirmResetArmed = false;
          this.closeModal();
          this.callbacks.onNewRun();
        },
        'is-danger'
      );
      this.modalBodyEl.append(bgmBtn, sfxBtn, resetBtn);
      return;
    }

    const filtered = this.tilesList.filter((t) => t.category === this.catalogTab);
    for (const t of filtered) {
      const row = document.createElement('div');
      row.className = 'hud-catalog-row';

      const img = document.createElement('img');
      img.className = 'px-sprite-img';
      img.src = getPuzzleTileIconUrl(t.id);
      img.alt = t.name;

      const info = document.createElement('div');
      info.innerHTML = `
        <strong style="color:#f5c342;">${t.name}</strong>
        <span style="color:#94a3b8;"> ($${t.cost} · 基礎 +$${t.baseIncome})</span>
        <div style="color:#4ade80;margin-top:2px;">${t.shortRule}</div>
        <div style="color:#cbd5e1;font-size:10px;">${t.description}</div>
      `;

      row.append(img, info);
      this.modalBodyEl.appendChild(row);
    }
  }

  public showToast(msg: string, durationMs = 2400): void {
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
