import { getPuzzleTileIconUrl } from '../art/pixelSprites';
import {
  FarmKeeperSnapshot,
  PlacedTile,
  PuzzleTileDef,
  RelicDef,
  SaveSlotSummary,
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
  onNewRun: (withTutorial?: boolean) => void;
  onContinueEndless: () => void;
  onToggleBgm: () => void;
  onToggleSfx: () => void;
  onAdvanceTutorial: () => void;
  onSkipTutorial: () => void;
  onRestartTutorial: () => void;
  onManualSave: () => void;
  onListSaveSlots: () => SaveSlotSummary[];
  onSaveToSlot: (slot: 1 | 2 | 3) => void;
  onLoadFromSlot: (slot: 1 | 2 | 3) => void;
  onExportSaveCode: () => string;
  onImportSaveCode: (code: string) => boolean;
}

export interface HudInitData {
  tiles: PuzzleTileDef[] | Record<string, PuzzleTileDef>;
  relics: RelicDef[] | Record<string, RelicDef>;
}

const CATALOG_TABS: { id: TileCategory; label: string }[] = [
  { id: 'crop', label: '🌾 作物' },
  { id: 'fish_animal', label: '🐟 漁牧' },
  { id: 'processor', label: '🏭 加工' },
  { id: 'support', label: '✨ 輔助' },
];

const TUTORIAL_STEPS: Record<number, { title: string; body: string }> = {
  1: {
    title: '1/5 認識目標',
    body: '每 4 天須繳納遞增租金！達標就能挑選永久遺物並擴張棋盤。',
  },
  2: {
    title: '2/5 挑選圖塊',
    body: '點擊下方任一張發光的商店卡來購買圖塊！',
  },
  3: {
    title: '3/5 放置看預覽',
    body: '看棋盤空位預估收益，點一格放上去！（相鄰水源或工坊可觸發加成）',
  },
  4: {
    title: '4/5 結算一天',
    body: '點擊右下角「☀️ 下一天」來收成今日所有金幣！',
  },
  5: {
    title: '5/5 升級與出發',
    body: '點擊棋盤上的圖塊可查看加成明細與「⬆ 升級」，準備好了就出發吧！',
  },
};

function formatSavedTime(ts: number): string {
  if (!ts) return '尚未存檔';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export class HudController {
  private container: HTMLElement;
  private tilesMap: Record<string, PuzzleTileDef> = {};
  private tilesList: PuzzleTileDef[] = [];
  private relicsMap: Record<string, RelicDef> = {};
  private callbacks: HudCallbacks;

  private latestSnapshot: FarmKeeperSnapshot | null = null;
  private inspectedCoord: { x: number; y: number } | null = null;
  private modalKind: 'none' | 'catalog' | 'save' | 'relic' | 'end' = 'none';
  private catalogTab: TileCategory = 'crop';
  private restartExpanded = false;
  private toastTimer: number | null = null;

  // DOM Refs
  private cashEl!: HTMLElement;
  private rentTextEl!: HTMLElement;
  private rentFillEl!: HTMLElement;
  private dayBadgeEl!: HTMLElement;
  private sfxBtn!: HTMLButtonElement;
  private tutorialCardEl!: HTMLElement;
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
  private modalTabBtns: Record<TileCategory, HTMLButtonElement> = {} as Record<
    TileCategory,
    HTMLButtonElement
  >;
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

    // 1. Top Stack (Topbar + Tutorial Card + Active Relics)
    const topStack = document.createElement('div');
    topStack.className = 'hud-top-stack';

    const topbar = document.createElement('header');
    topbar.className = 'hud-topbar cozy-panel';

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
    catBtn.title = '圖鑑';
    const saveBtn = this.makeBtn('💾', () => this.showSaveModal());
    saveBtn.title = '存檔與設定';
    this.sfxBtn = this.makeBtn('🔊', () => this.callbacks.onToggleSfx());
    this.sfxBtn.title = '切換音效';
    topBtns.append(catBtn, saveBtn, this.sfxBtn);

    topbar.append(this.cashEl, rentBox, this.dayBadgeEl, topBtns);

    this.tutorialCardEl = document.createElement('div');
    this.tutorialCardEl.className = 'hud-tutorial-card';

    this.relicBarEl = document.createElement('div');
    this.relicBarEl.className = 'hud-relic-bar';

    topStack.append(topbar, this.tutorialCardEl, this.relicBarEl);

    // 2. Bottom Area (Shop Dock & Tile Inspector Drawer)
    const bottomWrap = document.createElement('div');
    bottomWrap.style.display = 'flex';
    bottomWrap.style.flexDirection = 'column';
    bottomWrap.style.width = '100%';
    bottomWrap.style.pointerEvents = 'none';

    this.bottomDockEl = document.createElement('section');
    this.bottomDockEl.className = 'hud-bottom-dock cozy-panel';

    this.shopRowEl = document.createElement('div');
    this.shopRowEl.className = 'hud-shop-row';

    const actionRow = document.createElement('div');
    actionRow.className = 'hud-action-row';
    this.rerollBtn = this.makeBtn('🎲 重抽 $5', () => this.callbacks.onRerollShop());
    this.shovelBtn = this.makeBtn('🗑 鏟除', () => this.callbacks.onToggleShovel());
    this.nextDayBtn = this.makeBtn(
      '☀️ 下一天 (+$0)',
      () => this.callbacks.onNextDay(),
      'is-primary hud-nextday-btn'
    );
    actionRow.append(this.rerollBtn, this.shovelBtn, this.nextDayBtn);

    this.bottomDockEl.append(this.shopRowEl, actionRow);

    this.inspectorEl = document.createElement('section');
    this.inspectorEl.className = 'hud-inspector-drawer cozy-panel';

    bottomWrap.append(this.bottomDockEl, this.inspectorEl);

    // 3. Shared Modal Backdrop
    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'hud-modal-backdrop';
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl && (this.modalKind === 'catalog' || this.modalKind === 'save')) {
        this.closeModal();
      }
    });

    const modal = document.createElement('div');
    modal.className = 'hud-modal cozy-panel';

    const modalHeader = document.createElement('div');
    modalHeader.className = 'hud-modal-header';
    this.modalTitleEl = document.createElement('strong');
    this.modalTitleEl.style.fontSize = '15px';
    this.modalTitleEl.style.color = '#fbbf24';
    this.modalCloseBtn = this.makeBtn('✕ 關閉', () => this.closeModal(), 'is-danger');
    modalHeader.append(this.modalTitleEl, this.modalCloseBtn);

    this.modalTabsEl = document.createElement('div');
    this.modalTabsEl.className = 'hud-modal-tabs';
    for (const tab of CATALOG_TABS) {
      const btn = this.makeBtn(tab.label, () => {
        this.catalogTab = tab.id;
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
    btn.className = extraClass ? `cozy-btn ${extraClass}` : 'cozy-btn';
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

    const pct =
      snapshot.rentDue > 0 ? Math.min(100, Math.round((snapshot.cash / snapshot.rentDue) * 100)) : 100;
    this.rentFillEl.style.width = `${pct}%`;
    this.rentFillEl.classList.toggle('is-ready', rentReady);

    this.dayBadgeEl.textContent = `D${snapshot.day}`;
    this.sfxBtn.textContent = snapshot.sfxEnabled ? '🔊' : '🔇';
    this.sfxBtn.classList.toggle('is-active', snapshot.sfxEnabled);

    // Interactive Tutorial Card
    this.renderTutorialCard(snapshot);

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

    // Shop Offers (with Step 2 tutorial pulse)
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
    this.nextDayBtn.classList.toggle(
      'is-tutorial-pulse',
      isPlaying && snapshot.tutorialStep === 4
    );

    // Phase Modals
    if (snapshot.phase === 'relic_pick') {
      this.modalKind = 'relic';
      this.hideTileInspector();
      this.renderRelicPickModal(snapshot);
    } else if (snapshot.phase === 'victory' || snapshot.phase === 'gameover') {
      this.modalKind = 'end';
      this.hideTileInspector();
      this.renderEndModal(snapshot);
    } else if (this.modalKind === 'relic' || this.modalKind === 'end') {
      this.closeModal();
    } else if (this.modalKind === 'catalog') {
      this.renderCatalogBody();
    } else if (this.modalKind === 'save') {
      this.renderSaveModalBody();
    }
  }

  private renderTutorialCard(snapshot: FarmKeeperSnapshot): void {
    const step = snapshot.tutorialStep;
    if (step < 1 || step > 5 || snapshot.phase !== 'playing') {
      this.tutorialCardEl.classList.remove('is-visible');
      return;
    }

    const info = TUTORIAL_STEPS[step];
    this.tutorialCardEl.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'hud-tut-head';

    const title = document.createElement('span');
    title.className = 'hud-tut-title';
    title.textContent = `🎓 新手引導 ${info.title}`;

    const dots = document.createElement('div');
    dots.className = 'hud-tut-dots';
    for (let i = 1; i <= 5; i++) {
      const dot = document.createElement('span');
      dot.className = 'hud-tut-dot';
      if (i < step) dot.classList.add('is-done');
      if (i === step) dot.classList.add('is-active');
      dots.appendChild(dot);
    }

    head.append(title, dots);

    const body = document.createElement('div');
    body.className = 'hud-tut-body';
    body.textContent = info.body;

    const actions = document.createElement('div');
    actions.className = 'hud-tut-actions';

    if (step === 1) {
      actions.append(
        this.makeBtn('略過', () => this.callbacks.onSkipTutorial()),
        this.makeBtn('下一步 ➔', () => this.callbacks.onAdvanceTutorial(), 'is-amber')
      );
    } else if (step === 5) {
      actions.append(
        this.makeBtn('🎉 完成教學', () => this.callbacks.onAdvanceTutorial(), 'is-primary')
      );
    } else {
      actions.append(this.makeBtn('略過教學', () => this.callbacks.onSkipTutorial()));
    }

    this.tutorialCardEl.append(head, body, actions);
    this.tutorialCardEl.classList.add('is-visible');
  }

  private renderShop(snapshot: FarmKeeperSnapshot): void {
    this.shopRowEl.innerHTML = '';
    const isPlaying = snapshot.phase === 'playing';
    const pulseShop = isPlaying && snapshot.tutorialStep === 2;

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
      if (pulseShop && !offer.sold && canAfford) card.classList.add('is-tutorial-pulse');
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
    sub.style.color = '#a7bdb2';
    sub.textContent = `${def.shortRule} · 預估 +$${yieldEval.total}/天`;
    titleText.append(h3, sub);
    titleWrap.append(img, titleText);

    header.append(titleWrap, this.makeBtn('✕', () => this.hideTileInspector()));
    this.inspectorEl.appendChild(header);

    const bdList = document.createElement('div');
    bdList.className = 'hud-breakdown-list';
    for (const line of yieldEval.breakdown) {
      const chip = document.createElement('span');
      chip.className = 'hud-breakdown-chip';
      chip.textContent = line;
      bdList.appendChild(chip);
    }
    this.inspectorEl.appendChild(bdList);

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

  public showCatalogModal(): void {
    this.modalKind = 'catalog';
    this.modalTitleEl.textContent = '📖 圖塊圖鑑';
    this.modalCloseBtn.style.display = 'inline-flex';
    this.modalTabsEl.style.display = 'grid';
    this.modalBackdropEl.classList.add('is-open');
    this.renderCatalogBody();
  }

  public showSaveModal(): void {
    this.modalKind = 'save';
    this.restartExpanded = false;
    this.modalTitleEl.textContent = '💾 存檔與設定';
    this.modalCloseBtn.style.display = 'inline-flex';
    this.modalTabsEl.style.display = 'none';
    this.modalBackdropEl.classList.add('is-open');
    this.renderSaveModalBody();
  }

  public closeModal(): void {
    this.modalKind = 'none';
    this.restartExpanded = false;
    this.modalBackdropEl.classList.remove('is-open');
  }

  private renderCatalogBody(): void {
    for (const tab of CATALOG_TABS) {
      this.modalTabBtns[tab.id].classList.toggle('is-active', this.catalogTab === tab.id);
    }

    this.modalBodyEl.innerHTML = '';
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
        <strong style="color:#fbbf24;">${t.name}</strong>
        <span style="color:#a7bdb2;"> ($${t.cost} · 基礎 +$${t.baseIncome})</span>
        <div style="color:#4ade80;margin-top:2px;">${t.shortRule}</div>
        <div style="color:#e2e8f0;font-size:10px;">${t.description}</div>
      `;

      row.append(img, info);
      this.modalBodyEl.appendChild(row);
    }
  }

  private renderSaveModalBody(): void {
    this.modalBodyEl.innerHTML = '';
    const snap = this.latestSnapshot;

    // 1. Quick Save Card
    const quickCard = document.createElement('div');
    quickCard.className = 'hud-section-card';
    const qTitle = document.createElement('div');
    qTitle.className = 'hud-section-title';
    qTitle.textContent = '📌 本機自動與手動存檔';
    const qTime = document.createElement('div');
    qTime.style.color = '#a7bdb2';
    qTime.textContent = `上次存檔時間：${formatSavedTime(snap?.lastSavedAt ?? 0)}`;
    const qBtn = this.makeBtn(
      '💾 立即存檔',
      () => {
        this.callbacks.onManualSave();
        this.renderSaveModalBody();
      },
      'is-primary'
    );
    quickCard.append(qTitle, qTime, qBtn);
    this.modalBodyEl.appendChild(quickCard);

    // 2. 3 Independent Save Slots
    const slotsCard = document.createElement('div');
    slotsCard.className = 'hud-section-card';
    const sTitle = document.createElement('div');
    sTitle.className = 'hud-section-title';
    sTitle.textContent = '🗂️ 獨立存檔槽位 (3 格)';
    slotsCard.appendChild(sTitle);

    const slots = this.callbacks.onListSaveSlots();
    for (const s of slots) {
      const row = document.createElement('div');
      row.className = 'hud-slot-row';

      const info = document.createElement('div');
      info.className = 'hud-slot-info';
      const lbl = document.createElement('strong');
      lbl.textContent = `槽位 ${s.slot}`;
      const desc = document.createElement('span');
      desc.style.fontSize = '11px';
      desc.style.color = '#a7bdb2';
      desc.textContent = s.exists
        ? `Day ${s.day} · 第 ${s.cycle} 期 · $${s.cash}`
        : '空槽位';
      info.append(lbl, desc);

      const btns = document.createElement('div');
      btns.className = 'hud-slot-btns';
      const saveSlotBtn = this.makeBtn('存入', () => {
        this.callbacks.onSaveToSlot(s.slot);
        this.renderSaveModalBody();
      });
      const loadSlotBtn = this.makeBtn(
        '讀取',
        () => {
          this.callbacks.onLoadFromSlot(s.slot);
          this.closeModal();
        },
        'is-active'
      );
      loadSlotBtn.disabled = !s.exists;
      btns.append(saveSlotBtn, loadSlotBtn);

      row.append(info, btns);
      slotsCard.appendChild(row);
    }
    this.modalBodyEl.appendChild(slotsCard);

    // 3. Save Code Backup
    const codeCard = document.createElement('div');
    codeCard.className = 'hud-section-card';
    const cTitle = document.createElement('div');
    cTitle.className = 'hud-section-title';
    cTitle.textContent = '🔑 存檔碼匯出 / 匯入';
    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.className = 'hud-code-input';
    codeInput.placeholder = '貼上存檔碼或點擊複製產生...';

    const cRow = document.createElement('div');
    cRow.className = 'hud-action-row';
    const copyBtn = this.makeBtn('📋 複製存檔碼', () => {
      const code = this.callbacks.onExportSaveCode();
      codeInput.value = code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      this.showToast('已產生並複製存檔碼');
    });
    const impBtn = this.makeBtn(
      '📥 匯入還原',
      () => {
        const val = codeInput.value.trim();
        if (!val) {
          this.showToast('請先貼上存檔碼');
          return;
        }
        const ok = this.callbacks.onImportSaveCode(val);
        if (ok) {
          this.closeModal();
        }
      },
      'is-amber'
    );
    cRow.append(copyBtn, impBtn);
    codeCard.append(cTitle, codeInput, cRow);
    this.modalBodyEl.appendChild(codeCard);

    // 4. Sound & Tutorial Controls
    const optCard = document.createElement('div');
    optCard.className = 'hud-section-card';
    const oTitle = document.createElement('div');
    oTitle.className = 'hud-section-title';
    oTitle.textContent = '🎛️ 聲音與教學';

    const oRow = document.createElement('div');
    oRow.className = 'hud-action-row';
    const bgmBtn = this.makeBtn(
      snap?.bgmEnabled ? '🎵 音樂：開' : '🔇 音樂：關',
      () => this.callbacks.onToggleBgm(),
      snap?.bgmEnabled ? 'is-active' : ''
    );
    const sfxBtn = this.makeBtn(
      snap?.sfxEnabled ? '🔊 音效：開' : '🔈 音效：關',
      () => this.callbacks.onToggleSfx(),
      snap?.sfxEnabled ? 'is-active' : ''
    );
    oRow.append(bgmBtn, sfxBtn);

    const tutBtn = this.makeBtn('🎓 重看新手教學', () => {
      this.closeModal();
      this.callbacks.onRestartTutorial();
    });

    optCard.append(oTitle, oRow, tutBtn);
    this.modalBodyEl.appendChild(optCard);

    // 5. Safe Restart Section (2-step confirmation)
    const resetCard = document.createElement('div');
    resetCard.className = 'hud-section-card';
    if (!this.restartExpanded) {
      const restartBtn = this.makeBtn(
        '🔄 重新開始遊戲',
        () => {
          this.restartExpanded = true;
          this.renderSaveModalBody();
        },
        'is-danger'
      );
      resetCard.appendChild(restartBtn);
    } else {
      const warn = document.createElement('div');
      warn.style.color = '#fb7185';
      warn.style.fontWeight = '700';
      warn.textContent = '⚠ 確定要放棄目前進度重新開始嗎？';
      const rRow = document.createElement('div');
      rRow.className = 'hud-action-row';
      rRow.append(
        this.makeBtn(
          '直接重開',
          () => {
            this.closeModal();
            this.callbacks.onNewRun(false);
          },
          'is-danger'
        ),
        this.makeBtn(
          '帶教學重開',
          () => {
            this.closeModal();
            this.callbacks.onNewRun(true);
          },
          'is-amber'
        ),
        this.makeBtn('取消', () => {
          this.restartExpanded = false;
          this.renderSaveModalBody();
        })
      );
      resetCard.append(warn, rRow);
    }
    this.modalBodyEl.appendChild(resetCard);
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
      info.innerHTML = `<strong style="color:#fbbf24;font-size:13px;">${relic.name}</strong><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${relic.description}</div>`;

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
      <div style="font-size:15px;font-weight:800;color:${isWin ? '#4ade80' : '#fb7185'};">
        ${isWin ? '成功繳清全部 8 期租金！' : `未能繳納第 ${snapshot.cycle} 期租金 ($${snapshot.rentDue})`}
      </div>
      <div>存活天數：<strong>D${snapshot.day}</strong>（第 ${snapshot.cycle} 期）</div>
      <div>累計總收入：<strong style="color:#fbbf24;">$${snapshot.totalEarned}</strong></div>
      <div>最高單日收入：<strong style="color:#4ade80;">$${snapshot.bestDayIncome}</strong></div>
    `;

    card.appendChild(this.makeBtn('🔄 再來一局', () => this.callbacks.onNewRun(false), 'is-primary'));

    if (isWin) {
      card.appendChild(
        this.makeBtn('♾ 繼續無盡模式', () => this.callbacks.onContinueEndless(), 'is-active')
      );
    }

    this.modalBodyEl.appendChild(card);
    this.modalBackdropEl.classList.add('is-open');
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
