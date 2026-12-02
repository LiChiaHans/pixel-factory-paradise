import './styles/pixel-ui.css';
import { SoundManager } from './audio/SoundManager';
import { BUILDING_LIST, BUILDINGS } from './data/buildings';
import { ITEMS } from './data/items';
import { LOGISTICS_UPGRADES, RECIPE_LIST } from './data/recipes';
import { BoardEngine } from './engine/BoardEngine';
import { CanvasRenderer } from './engine/CanvasRenderer';
import { BuildingInstance, GridPos } from './types';
import { HudController } from './ui/HudController';

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  const sound = new SoundManager();
  const engine = new BoardEngine();
  const loadRes = engine.loadFromStorage();
  if (!loadRes.loaded) {
    engine.initNewGame();
  }
  sound.setBgmEnabled(engine.bgmEnabled);
  sound.setSfxEnabled(engine.sfxEnabled);

  const renderer = new CanvasRenderer(canvas);

  let selectedTile: GridPos | null = null;
  let linkSourceId: string | null = null;

  function buildingsRecord(): Record<string, BuildingInstance> {
    const rec: Record<string, BuildingInstance> = {};
    for (const [id, b] of engine.buildings.entries()) {
      rec[id] = b;
    }
    return rec;
  }

  function refreshInspectorIfOpen(): void {
    const id = hud.getInspectedBuildingId();
    if (!id) return;
    const b = engine.buildings.get(id);
    if (!b) {
      hud.hideInspector();
      return;
    }
    hud.showInspector(b, BUILDINGS[b.type], engine.links, buildingsRecord(), engine.cash);
  }

  const hud = new HudController(
    hudRoot,
    {
      buildings: BUILDING_LIST,
      items: ITEMS,
      recipes: RECIPE_LIST,
      logisticsUpgrades: LOGISTICS_UPGRADES,
    },
    {
      onBuildAt: (x, y, type) => {
        sound.unlock();
        const check = engine.canPlaceBuilding(type, x, y);
        if (!check.ok) {
          sound.playError();
          hud.showToast(check.reason ?? '無法建造');
          return;
        }
        const b = engine.placeBuilding(type, x, y);
        if (b) {
          sound.playBuild();
          hud.hideBuildDrawer();
          hud.updateSnapshot(engine.getSnapshot());
          hud.showInspector(b, BUILDINGS[b.type], engine.links, buildingsRecord(), engine.cash);
          hud.showToast(`已建造 ${BUILDINGS[type].name}`);
        }
      },
      onUpgradeBuilding: (buildingId) => {
        sound.unlock();
        const res = engine.upgradeBuilding(buildingId);
        if (!res.ok) {
          sound.playError();
          hud.showToast(res.reason ?? '無法升級');
          return;
        }
        sound.playUpgrade();
        const b = engine.buildings.get(buildingId);
        hud.updateSnapshot(engine.getSnapshot());
        refreshInspectorIfOpen();
        if (b) {
          hud.showToast(`${BUILDINGS[b.type].name} 升級至 Lv.${b.level}！`);
        }
      },
      onStartLinkMode: (fromBuildingId) => {
        sound.unlock();
        sound.playClick();
        const b = engine.buildings.get(fromBuildingId);
        if (!b) return;
        linkSourceId = fromBuildingId;
        hud.hideInspector();
        hud.setLinkMode(true, BUILDINGS[b.type].name);
      },
      onCancelLinkMode: () => {
        sound.playClick();
        linkSourceId = null;
        hud.setLinkMode(false);
      },
      onRemoveLink: (linkId) => {
        sound.playClick();
        engine.removeLink(linkId);
        hud.updateSnapshot(engine.getSnapshot());
        refreshInspectorIfOpen();
        hud.showToast('已斷開輸送線');
      },
      onSelectRecipe: (buildingId, recipeId) => {
        sound.playClick();
        const b = engine.buildings.get(buildingId);
        if (!b) return;
        b.recipeId = recipeId;
        b.progress = 0;
        engine.saveToStorage();
        refreshInspectorIfOpen();
        hud.showToast('已切換配方');
      },
      onDemolishBuilding: (buildingId) => {
        sound.unlock();
        if (engine.demolishBuilding(buildingId)) {
          sound.playClick();
          hud.hideInspector();
          hud.updateSnapshot(engine.getSnapshot());
          hud.showToast('已拆除並退還 50% 費用');
        } else {
          sound.playError();
          hud.showToast('市集中心無法拆除');
        }
      },
      onUpgradeLogistics: () => {
        sound.unlock();
        const res = engine.upgradeLogistics();
        if (!res.ok) {
          sound.playError();
          hud.showToast(res.reason ?? '無法升級物流');
          return;
        }
        sound.playUpgrade();
        hud.updateSnapshot(engine.getSnapshot());
        hud.showLogisticsModal();
        hud.showToast(`物流升級至 Lv.${engine.logisticsLevel}！`);
      },
      onToggleFuelBoost: () => {
        sound.unlock();
        const active = engine.toggleFuelBoost();
        sound.playClick();
        hud.updateSnapshot(engine.getSnapshot());
        hud.showLogisticsModal();
        hud.showToast(active ? '燃料加速已開啟 (+50% 運速)' : '燃料加速已關閉');
      },
      onToggleSpeed: () => {
        sound.unlock();
        sound.playClick();
        engine.simSpeed = engine.simSpeed === 1 ? 2 : 1;
        hud.updateSnapshot(engine.getSnapshot());
        hud.showToast(`模擬速度：${engine.simSpeed}x`);
      },
      onToggleBgm: () => {
        sound.unlock();
        const on = sound.toggleBgm();
        engine.bgmEnabled = on;
        engine.saveToStorage();
        hud.updateSnapshot(engine.getSnapshot());
        hud.showToast(on ? 'BGM 已開啟' : 'BGM 已靜音');
      },
      onToggleSfx: () => {
        sound.unlock();
        const on = sound.toggleSfx();
        engine.sfxEnabled = on;
        engine.saveToStorage();
        if (on) sound.playClick();
        hud.updateSnapshot(engine.getSnapshot());
        hud.showToast(on ? '音效已開啟' : '音效已靜音');
      },
      onResetSave: () => {
        sound.playClick();
        linkSourceId = null;
        selectedTile = null;
        hud.setLinkMode(false);
        hud.hideInspector();
        hud.hideBuildDrawer();
        engine.resetSave();
        renderer.centerBoard();
        hud.updateSnapshot(engine.getSnapshot());
        hud.showToast('已重置島嶼棋盤');
      },
      getUpgradeCost: (b) => engine.getUpgradeCost(b),
    }
  );

  engine.onCoinEarned = () => {
    sound.playCoin();
  };

  hud.updateSnapshot(engine.getSnapshot());
  if (loadRes.loaded && loadRes.offlineSeconds > 10) {
    hud.showToast(`歡迎回來！已補算離線 ${loadRes.offlineSeconds} 秒收益`, 3200);
  }

  // Pointer & Touch Pan / Pinch-Zoom / Tap-Tile
  const pointers = new Map<number, { x: number; y: number }>();
  let lastSingle = { x: 0, y: 0 };
  let totalDrag = 0;
  let lastPinchDist = 0;

  function handleTileTap(clientX: number, clientY: number): void {
    sound.unlock();
    const hit = renderer.screenToTile(clientX, clientY);
    if (!hit) {
      if (linkSourceId) {
        linkSourceId = null;
        hud.setLinkMode(false);
      } else {
        selectedTile = null;
        hud.hideBuildDrawer();
        hud.hideInspector();
      }
      return;
    }

    selectedTile = hit;
    const targetBuilding = engine.getBuildingAt(hit.x, hit.y);

    // Link mode active -> try creating a supply link to targetBuilding
    if (linkSourceId) {
      if (!targetBuilding) {
        sound.playError();
        hud.showToast('請點擊綠框標記的目標建築');
        return;
      }
      const res = engine.createLink(linkSourceId, targetBuilding.id);
      if (!res.ok) {
        sound.playError();
        hud.showToast(res.reason ?? '無法建立輸送線');
        return;
      }
      sound.playLink();
      const srcId = linkSourceId;
      linkSourceId = null;
      hud.setLinkMode(false);
      hud.updateSnapshot(engine.getSnapshot());
      const srcB = engine.buildings.get(srcId);
      if (srcB) {
        hud.showInspector(srcB, BUILDINGS[srcB.type], engine.links, buildingsRecord(), engine.cash);
      }
      hud.showToast(`已建立輸送線：${ITEMS[res.link!.itemId]?.name ?? res.link!.itemId}`);
      return;
    }

    // Normal mode: inspect existing building or open build drawer for tile
    if (targetBuilding) {
      sound.playClick();
      hud.hideBuildDrawer();
      hud.showInspector(
        targetBuilding,
        BUILDINGS[targetBuilding.type],
        engine.links,
        buildingsRecord(),
        engine.cash
      );
    } else {
      sound.playClick();
      hud.hideInspector();
      const cell = engine.getTile(hit.x, hit.y);
      if (cell) {
        hud.showBuildDrawer(cell, engine.cash);
      }
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      lastSingle = { x: e.clientX, y: e.clientY };
      totalDrag = 0;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      if (lastPinchDist > 0) {
        renderer.zoomAt(dist / lastPinchDist, cx, cy);
      }
      lastPinchDist = dist;
      return;
    }

    if (pointers.size === 1) {
      const dx = e.clientX - lastSingle.x;
      const dy = e.clientY - lastSingle.y;
      totalDrag += Math.hypot(dx, dy);
      lastSingle = { x: e.clientX, y: e.clientY };
      if (totalDrag > 5) {
        renderer.pan(dx, dy);
      }
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (wasSingle && totalDrag <= 8 && e.button === 0) {
      handleTileTap(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      renderer.zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY);
    },
    { passive: false }
  );

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  let lastTime = performance.now();
  let hudTimer = 0;

  function loop(now: number): void {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    engine.tick(dt);
    renderer.render(engine, { selectedTile, linkSourceId }, now / 1000);

    hudTimer += dt;
    if (hudTimer >= 0.4) {
      hudTimer = 0;
      hud.updateSnapshot(engine.getSnapshot());
      refreshInspectorIfOpen();
    }
  }

  requestAnimationFrame(loop);
}

main();
