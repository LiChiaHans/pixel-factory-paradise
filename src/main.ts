import './styles/pixel-ui.css';
import { SoundManager } from './audio/SoundManager';
import { PUZZLE_TILE_LIST, PUZZLE_TILES } from './data/puzzleTiles';
import { RELICS } from './data/relics';
import { FarmKeeperEngine } from './engine/FarmKeeperEngine';
import { PuzzleBoardRenderer } from './engine/PuzzleBoardRenderer';
import { HudController } from './ui/HudController';

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  const sound = new SoundManager();
  const engine = new FarmKeeperEngine();
  sound.setBgmEnabled(engine.bgmEnabled);
  sound.setSfxEnabled(engine.sfxEnabled);

  const renderer = new PuzzleBoardRenderer(canvas);

  let selectedCell: { x: number; y: number } | null = null;

  function syncHud(): void {
    hud.updateSnapshot(engine.getSnapshot());
  }

  function refreshInspectorIfOpen(): void {
    const coord = hud.getInspectedTileCoord();
    if (!coord) return;
    const placed = engine.getTileAt(coord.x, coord.y);
    if (!placed) {
      hud.hideTileInspector();
      return;
    }
    const def = PUZZLE_TILES[placed.tileId];
    const evalRes = engine.evaluateTile(coord.x, coord.y, false);
    const upgradeCost = engine.getUpgradeCost(placed);
    const refund = Math.max(1, Math.round((def?.cost ?? 4) * 0.5 * placed.level));
    hud.showTileInspector(placed, def, evalRes, upgradeCost, refund, engine.cash);
  }

  const hud = new HudController(
    hudRoot,
    {
      tiles: PUZZLE_TILE_LIST,
      relics: RELICS,
    },
    {
      onSelectOffer: (offerId) => {
        sound.unlock();
        sound.playClick();
        selectedCell = null;
        hud.hideTileInspector();
        engine.selectOffer(offerId);
        syncHud();
      },
      onRerollShop: () => {
        sound.unlock();
        const res = engine.rerollShop();
        if (!res.ok) {
          sound.playError();
          hud.showToast(res.reason ?? '無法重抽');
          return;
        }
        sound.playClick();
        syncHud();
        hud.showToast('商店圖塊已更新');
      },
      onToggleShovel: () => {
        sound.unlock();
        sound.playClick();
        selectedCell = null;
        hud.hideTileInspector();
        engine.toggleShovelMode();
        syncHud();
      },
      onNextDay: () => {
        sound.unlock();
        if (engine.phase !== 'playing') return;
        selectedCell = null;
        hud.hideTileInspector();
        engine.startNextDay();
        syncHud();
      },
      onUpgradeTile: (x, y) => {
        sound.unlock();
        const res = engine.upgradeTile(x, y);
        if (!res.ok) {
          sound.playError();
          hud.showToast(res.reason ?? '無法升級');
          return;
        }
        sound.playUpgrade();
        syncHud();
        refreshInspectorIfOpen();
      },
      onRemoveTile: (x, y) => {
        sound.unlock();
        const res = engine.removeTile(x, y);
        if (res.ok) {
          sound.playShovel();
          selectedCell = null;
          hud.hideTileInspector();
          syncHud();
          hud.showToast(`已鏟除並退還 $${res.refund}`);
        }
      },
      onPickRelic: (relicId) => {
        sound.unlock();
        sound.playUpgrade();
        engine.pickRelic(relicId);
        syncHud();
        const r = RELICS.find((item) => item.id === relicId);
        if (r) hud.showToast(`獲得遺物：${r.icon} ${r.name}！`);
      },
      onNewRun: () => {
        sound.unlock();
        sound.playClick();
        selectedCell = null;
        hud.hideTileInspector();
        hud.closeModal();
        engine.startNewRun();
        syncHud();
        hud.showToast('開始新的一局！');
      },
      onContinueEndless: () => {
        sound.unlock();
        sound.playUpgrade();
        engine.continueEndless();
        syncHud();
        hud.showToast('進入無盡模式！');
      },
      onToggleBgm: () => {
        sound.unlock();
        const on = sound.toggleBgm();
        engine.bgmEnabled = on;
        engine.saveToStorage();
        syncHud();
        hud.showToast(on ? 'BGM 已開啟' : 'BGM 已靜音');
      },
      onToggleSfx: () => {
        sound.unlock();
        const on = sound.toggleSfx();
        engine.sfxEnabled = on;
        engine.saveToStorage();
        if (on) sound.playClick();
        syncHud();
        hud.showToast(on ? '音效已開啟' : '音效已靜音');
      },
    }
  );

  engine.onTileResolved = (_tile, _income, comboIndex) => {
    sound.playComboCoin(comboIndex);
  };

  engine.onRentPaid = (rent, completedCycle) => {
    sound.playRentPaid();
    hud.showToast(`第 ${completedCycle} 期租金 $${rent} 已繳清！`, 2600);
  };

  engine.onGameOver = () => {
    sound.playGameOver();
  };

  engine.onStateChanged = () => {
    syncHud();
  };

  syncHud();

  // Board Click / Tap Interaction
  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (engine.phase !== 'playing') return;

    const hit = renderer.screenToTile(e.clientX, e.clientY, engine.boardSize);
    if (!hit) {
      selectedCell = null;
      hud.hideTileInspector();
      if (engine.selectedOfferId) {
        engine.selectOffer(null);
      }
      return;
    }

    const existing = engine.getTileAt(hit.x, hit.y);

    // 1. Shovel mode
    if (engine.shovelMode) {
      if (existing) {
        const res = engine.removeTile(hit.x, hit.y);
        if (res.ok) {
          sound.playShovel();
          selectedCell = null;
          hud.hideTileInspector();
          syncHud();
          hud.showToast(`已鏟除並退還 $${res.refund}`);
        }
      } else {
        engine.toggleShovelMode();
      }
      return;
    }

    // 2. Placement mode (a shop offer is selected)
    if (engine.selectedOfferId) {
      if (existing) {
        sound.playError();
        hud.showToast('此格已有圖塊，請選擇空地放置');
        return;
      }
      const res = engine.buyAndPlace(engine.selectedOfferId, hit.x, hit.y);
      if (!res.ok) {
        sound.playError();
        hud.showToast(res.reason ?? '無法放置');
        return;
      }
      sound.playBuild();
      selectedCell = hit;
      syncHud();
      refreshInspectorIfOpen();
      return;
    }

    // 3. Inspect existing tile
    if (existing) {
      sound.playClick();
      selectedCell = hit;
      const def = PUZZLE_TILES[existing.tileId];
      const evalRes = engine.evaluateTile(hit.x, hit.y, false);
      const upgradeCost = engine.getUpgradeCost(existing);
      const refund = Math.max(1, Math.round((def?.cost ?? 4) * 0.5 * existing.level));
      hud.showTileInspector(existing, def, evalRes, upgradeCost, refund, engine.cash);
    } else {
      selectedCell = null;
      hud.hideTileInspector();
    }
  });

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  let lastTime = performance.now();
  function loop(now: number): void {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    engine.tick(dt);
    renderer.render(engine, selectedCell, now / 1000);
  }

  requestAnimationFrame(loop);
}

main();
