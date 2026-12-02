import * as THREE from 'three';
import './styles/pixel-ui.css';
import { BUILDINGS } from './data/buildings';
import { ITEMS } from './data/items';
import { CORE_LEVELS, RECIPE_LIST } from './data/recipes';
import {
  directionToRotationY,
  gridToWorld as artGridToWorld,
  MeshFactory,
} from './art/meshFactory';
import { CameraController } from './engine/CameraController';
import { Simulation } from './engine/Simulation';
import { DIR_DELTA, GRID_SIZE, WorldGrid, Z_STEP } from './engine/WorldGrid';
import { BuildingType, Direction, ItemStack, PlacedEntity, ToolMode, Vec3 } from './types';
import { HudController } from './ui/HudController';

interface PathNode {
  pos: Vec3;
  dir: Direction;
  valid: boolean;
}

function main(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  // 1. Engine & World Setup
  const grid = new WorldGrid();
  const sim = new Simulation(grid);
  const loadResult = sim.loadFromStorage();
  if (!loadResult.loaded) {
    sim.initNewGame();
  }

  // 2. Three.js Scene, Renderer & Camera
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x87ceeb);
  scene.background = skyColor;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const camCtrl = new CameraController(window.innerWidth, window.innerHeight);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xfff5e4, 0.85);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d0, 1.15);
  sunLight.position.set(18, 28, 16);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x8ecae6, 0.35);
  fillLight.position.set(-14, 12, -14);
  scene.add(fillLight);

  // 3. MeshFactory & Scene Groups
  const meshFactory = new MeshFactory(scene);
  const terrainGroup = new THREE.Group();
  const buildingGroup = new THREE.Group();
  const movingItemGroup = new THREE.Group();
  const previewGroup = new THREE.Group();
  scene.add(terrainGroup, buildingGroup, movingItemGroup, previewGroup);

  const entityMeshMap = new Map<string, THREE.Group>();
  const entityStatusMap = new Map<string, string>();
  const entityBadgeMap = new Map<string, THREE.Sprite>();
  const movingMeshPool: THREE.Mesh[] = [];

  function buildTerrainMeshes(): void {
    terrainGroup.clear();
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = grid.getTile(x, y)!;
        const tileMesh = meshFactory.createTerrainTile(tile.terrain, tile.x, tile.y, tile.z);
        terrainGroup.add(tileMesh);
      }
    }
  }

  function addEntityMesh(entity: PlacedEntity): void {
    const def = BUILDINGS[entity.type];
    const terrainZ = grid.getTerrainZ(entity.pos.x, entity.pos.y);
    const group = meshFactory.createBuildingMesh(entity, def, terrainZ);
    group.userData.entityId = entity.id;
    group.userData.posZ = entity.pos.z;
    buildingGroup.add(group);
    entityMeshMap.set(entity.id, group);
  }

  function removeEntityMesh(entityId: string): void {
    const group = entityMeshMap.get(entityId);
    if (group) {
      buildingGroup.remove(group);
      entityMeshMap.delete(entityId);
    }
    entityStatusMap.delete(entityId);
    entityBadgeMap.delete(entityId);
  }

  function syncAllEntityMeshes(): void {
    buildingGroup.clear();
    entityMeshMap.clear();
    entityStatusMap.clear();
    entityBadgeMap.clear();
    for (const entity of grid.entities.values()) {
      addEntityMesh(entity);
    }
  }

  buildTerrainMeshes();
  syncAllEntityMeshes();

  // 4. Interaction State
  let toolMode: ToolMode = 'inspect';
  let selectedBuilding: BuildingType = 'belt_wood';
  let buildDir: Direction = 1; // East
  let pendingPath: PathNode[] = [];

  function updateXrayMaterials(): void {
    const xray = camCtrl.state.xrayAbove;
    const cutoffZ = camCtrl.state.zLayerLock ?? 2;
    for (const group of entityMeshMap.values()) {
      const posZ = (group.userData.posZ as number) ?? 0;
      const shouldFade = xray && posZ > cutoffZ;
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          const mats = Array.isArray(mat) ? mat : [mat];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshBasicMaterial) {
              m.transparent = shouldFade;
              m.opacity = shouldFade ? 0.28 : 1.0;
            }
          }
        }
      });
    }
  }

  function computePathCost(nodes: PathNode[]): { cost: ItemStack[]; canAfford: boolean } {
    const validCount = nodes.filter((n) => n.valid).length;
    const def = BUILDINGS[selectedBuilding];
    const costMap: Record<string, number> = {};
    for (const c of def.cost) {
      costMap[c.itemId] = (costMap[c.itemId] ?? 0) + c.amount * validCount;
    }
    const cost: ItemStack[] = Object.entries(costMap).map(([itemId, amount]) => ({
      itemId,
      amount,
    }));
    return { cost, canAfford: sim.hasMaterials(cost) };
  }

  function renderPathPreview(): void {
    previewGroup.clear();
    for (const node of pendingPath) {
      const tile = meshFactory.createPreviewTile(node.valid);
      const wp = artGridToWorld(node.pos.x, node.pos.y, node.pos.z);
      tile.position.set(wp.x, wp.y + 0.06, wp.z);
      tile.rotation.y = directionToRotationY(node.dir);
      previewGroup.add(tile);
    }
  }

  function clearPendingPath(): void {
    pendingPath = [];
    previewGroup.clear();
    hud.hidePathConfirm();
  }

  function tryPlaceSingle(pos: Vec3, dir: Direction): boolean {
    const check = grid.canPlaceBuilding(selectedBuilding, pos);
    if (!check.ok) {
      hud.showToast(check.reason ?? '無法建造');
      return false;
    }
    const def = BUILDINGS[selectedBuilding];
    if (!sim.spendMaterials(def.cost)) {
      hud.showToast('材料不足！');
      return false;
    }
    const ent = grid.placeEntity(selectedBuilding, pos, dir);
    addEntityMesh(ent);
    updateXrayMaterials();
    hud.updateSnapshot(sim.getSnapshot());
    return true;
  }

  // 5. HUD Controller Setup
  const hud = new HudController(
    hudRoot,
    BUILDINGS,
    {
      onSelectBuilding: (type) => {
        selectedBuilding = type;
        if (toolMode !== 'build') {
          toolMode = 'build';
          hud.setToolMode('build');
        }
        clearPendingPath();
      },
      onSetToolMode: (mode) => {
        toolMode = mode;
        clearPendingPath();
        if (mode !== 'inspect') {
          hud.hideInspector();
        }
      },
      onRotateBuildDir: (dir) => {
        buildDir = dir;
        hud.setBuildDirection(buildDir);
      },
      onRotateCamera: (delta) => {
        camCtrl.rotate90(delta);
      },
      onTogglePitch: () => {
        camCtrl.togglePitch();
        hud.updateCameraState(camCtrl.state);
      },
      onToggleXray: () => {
        camCtrl.state.xrayAbove = !camCtrl.state.xrayAbove;
        updateXrayMaterials();
        hud.updateCameraState(camCtrl.state);
      },
      onChangeZLock: (action) => {
        if (action === 'auto') {
          camCtrl.state.zLayerLock = null;
        } else if (action === 'up') {
          camCtrl.state.zLayerLock = Math.min(5, (camCtrl.state.zLayerLock ?? 1) + 1);
        } else {
          camCtrl.state.zLayerLock = Math.max(0, (camCtrl.state.zLayerLock ?? 1) - 1);
        }
        updateXrayMaterials();
        hud.updateCameraState(camCtrl.state);
      },
      onSelectRecipe: (entityId, recipeId) => {
        for (const ent of grid.entities.values()) {
          if (ent.id === entityId) {
            ent.recipeId = recipeId;
            ent.progress = 0;
            hud.showInspector(ent, BUILDINGS[ent.type], RECIPE_LIST, ITEMS);
            hud.showToast('已切換配方');
            break;
          }
        }
      },
      onConfirmPath: () => {
        const validNodes = pendingPath.filter((n) => n.valid);
        if (validNodes.length === 0) {
          clearPendingPath();
          return;
        }
        const { cost, canAfford } = computePathCost(pendingPath);
        if (!canAfford) {
          hud.showToast('材料不足，無法建造整條路徑');
          return;
        }
        sim.spendMaterials(cost);
        let placed = 0;
        for (const node of validNodes) {
          if (grid.canPlaceBuilding(selectedBuilding, node.pos).ok) {
            const ent = grid.placeEntity(selectedBuilding, node.pos, node.dir);
            addEntityMesh(ent);
            placed++;
          }
        }
        clearPendingPath();
        updateXrayMaterials();
        hud.updateSnapshot(sim.getSnapshot());
        hud.showToast(`已建造 ${placed} 個建築`);
      },
      onCancelPath: () => {
        clearPendingPath();
      },
      onToggleSpeed: () => {
        sim.simSpeed = sim.simSpeed === 1 ? 2 : 1;
        hud.updateSnapshot(sim.getSnapshot());
        hud.showToast(`模擬速度：${sim.simSpeed}x`);
      },
      onManualSave: () => {
        sim.saveToStorage();
        hud.updateSnapshot(sim.getSnapshot());
        hud.showToast('進度已儲存');
      },
      onResetSave: () => {
        sim.resetSave();
        syncAllEntityMeshes();
        hud.hideInspector();
        hud.updateSnapshot(sim.getSnapshot());
        hud.showToast('已重置島嶼至初始示範產線');
      },
      onDemolishEntity: (entityId) => {
        for (const ent of grid.entities.values()) {
          if (ent.id === entityId) {
            if (ent.type === 'island_core') {
              hud.showToast('島嶼核心無法拆除');
              return;
            }
            grid.removeEntity(ent.pos);
            removeEntityMesh(ent.id);
            sim.refundMaterials(BUILDINGS[ent.type].cost);
            hud.hideInspector();
            hud.updateSnapshot(sim.getSnapshot());
            hud.showToast('已拆除並退還材料');
            return;
          }
        }
      },
      onRotateEntity: (entityId) => {
        for (const ent of grid.entities.values()) {
          if (ent.id === entityId) {
            const rotated = grid.rotateEntity(ent.pos);
            if (rotated) {
              removeEntityMesh(rotated.id);
              addEntityMesh(rotated);
              updateXrayMaterials();
              hud.showInspector(rotated, BUILDINGS[rotated.type], RECIPE_LIST, ITEMS);
            }
            return;
          }
        }
      },
    },
    ITEMS,
    RECIPE_LIST,
    CORE_LEVELS
  );

  sim.onCoreLevelUp = (newLevel, title) => {
    hud.showToast(`島嶼核心升級 Lv.${newLevel}：${title}！`, 4000);
  };

  hud.setToolMode(toolMode);
  hud.setSelectedBuilding(selectedBuilding);
  hud.setBuildDirection(buildDir);
  hud.updateCameraState(camCtrl.state);
  hud.updateSnapshot(sim.getSnapshot());

  if (loadResult.loaded && loadResult.offlineSeconds > 10) {
    hud.showToast(`歡迎回來！已補算離線 ${loadResult.offlineSeconds} 秒產量`, 3500);
  }

  // 6. Pointer & Touch Input Handling
  const activePointers = new Map<number, { x: number; y: number }>();
  let dragStartPos = { x: 0, y: 0 };
  let lastSinglePos = { x: 0, y: 0 };
  let totalDragDist = 0;
  let isPathDragging = false;
  let lastPinchDist = 0;
  let lastPinchAngle = 0;

  function getTwoPointerMetrics(): { dist: number; angle: number } {
    const pts = Array.from(activePointers.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      angle: Math.atan2(dy, dx),
    };
  }

  function addPathCell(pos: Vec3): void {
    const last = pendingPath[pendingPath.length - 1];
    if (last && last.pos.x === pos.x && last.pos.y === pos.y && last.pos.z === pos.z) {
      return;
    }
    let dir = buildDir;
    if (last) {
      const dx = pos.x - last.pos.x;
      const dy = pos.y - last.pos.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        if (dx === 1) dir = 1;
        else if (dx === -1) dir = 3;
        else if (dy === 1) dir = 2;
        else if (dy === -1) dir = 0;
        last.dir = dir;
      }
    }
    const valid = grid.canPlaceBuilding(selectedBuilding, pos).ok;
    pendingPath.push({ pos, dir, valid });
    renderPathPreview();
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      dragStartPos = { x: e.clientX, y: e.clientY };
      lastSinglePos = { x: e.clientX, y: e.clientY };
      totalDragDist = 0;
      isPathDragging = false;

      if (toolMode === 'build' && e.button === 0) {
        const rect = canvas.getBoundingClientRect();
        const hit = camCtrl.screenToGrid(e.clientX, e.clientY, rect, grid);
        if (hit && BUILDINGS[selectedBuilding].isLogistics) {
          clearPendingPath();
          isPathDragging = true;
          addPathCell(hit);
        }
      }
    } else if (activePointers.size === 2) {
      isPathDragging = false;
      const metrics = getTwoPointerMetrics();
      lastPinchDist = metrics.dist;
      lastPinchAngle = metrics.angle;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const metrics = getTwoPointerMetrics();
      if (lastPinchDist > 0) {
        camCtrl.adjustZoom(metrics.dist / lastPinchDist);
      }
      const dAngle = metrics.angle - lastPinchAngle;
      if (Math.abs(dAngle) < 0.5) {
        camCtrl.rotateYawBy(-dAngle);
      }
      lastPinchDist = metrics.dist;
      lastPinchAngle = metrics.angle;
      return;
    }

    if (activePointers.size === 1) {
      const dx = e.clientX - lastSinglePos.x;
      const dy = e.clientY - lastSinglePos.y;
      totalDragDist += Math.hypot(dx, dy);
      lastSinglePos = { x: e.clientX, y: e.clientY };

      if (e.buttons === 2) {
        camCtrl.rotateYawBy(-dx * 0.008);
        return;
      }

      if (isPathDragging && toolMode === 'build') {
        const rect = canvas.getBoundingClientRect();
        const hit = camCtrl.screenToGrid(e.clientX, e.clientY, rect, grid);
        if (hit) {
          addPathCell(hit);
        }
        return;
      }

      if (totalDragDist > 5) {
        camCtrl.panByScreenDelta(dx, dy, canvas.clientHeight);
      }
    }
  });

  function handleTapAt(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    const hit = camCtrl.screenToGrid(clientX, clientY, rect, grid);
    if (!hit) return;

    if (toolMode === 'inspect') {
      const ent =
        grid.getEntityAt(hit.x, hit.y, hit.z) ??
        grid.getEntitiesAtXY(hit.x, hit.y).pop();
      if (ent) {
        hud.showInspector(ent, BUILDINGS[ent.type], RECIPE_LIST, ITEMS);
      } else {
        hud.hideInspector();
      }
      return;
    }

    if (toolMode === 'build') {
      tryPlaceSingle(hit, buildDir);
      return;
    }

    if (toolMode === 'demolish') {
      const ent =
        grid.getEntityAt(hit.x, hit.y, hit.z) ??
        grid.getEntitiesAtXY(hit.x, hit.y).pop();
      if (!ent) return;
      if (ent.type === 'island_core') {
        hud.showToast('島嶼核心無法拆除');
        return;
      }
      grid.removeEntity(ent.pos);
      removeEntityMesh(ent.id);
      sim.refundMaterials(BUILDINGS[ent.type].cost);
      hud.updateSnapshot(sim.getSnapshot());
      hud.showToast('已拆除建築');
      return;
    }

    if (toolMode === 'rotate') {
      const ent =
        grid.getEntityAt(hit.x, hit.y, hit.z) ??
        grid.getEntitiesAtXY(hit.x, hit.y).pop();
      if (!ent || ent.type === 'island_core') return;
      const rotated = grid.rotateEntity(ent.pos);
      if (rotated) {
        removeEntityMesh(rotated.id);
        addEntityMesh(rotated);
        updateXrayMaterials();
      }
    }
  }

  canvas.addEventListener('pointerup', (e) => {
    const wasSingle = activePointers.size === 1;
    activePointers.delete(e.pointerId);

    if (isPathDragging) {
      isPathDragging = false;
      if (pendingPath.length <= 1) {
        const single = pendingPath[0];
        clearPendingPath();
        if (single) {
          tryPlaceSingle(single.pos, buildDir);
        }
      } else {
        const validCount = pendingPath.filter((n) => n.valid).length;
        const { cost, canAfford } = computePathCost(pendingPath);
        hud.showPathConfirm(validCount, cost, canAfford);
      }
      return;
    }

    if (wasSingle && totalDragDist <= 8 && e.button === 0) {
      handleTapAt(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('pointercancel', (e) => {
    activePointers.delete(e.pointerId);
    isPathDragging = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camCtrl.adjustZoom(e.deltaY < 0 ? 1.12 : 0.89);
    },
    { passive: false }
  );

  // Resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camCtrl.resize(w, h);
  });

  // 7. Main Animation & Simulation Loop
  let lastTime = performance.now();
  let hudSyncTimer = 0;

  function updateDayNightLighting(): void {
    // 0.25 = noon/morning bright, 0.75 = night
    const daylight = Math.max(0.15, Math.sin(sim.timeOfDay * Math.PI * 2) * 0.5 + 0.5);
    const rainDim = sim.weather === 'rain' ? 0.78 : 1.0;

    ambientLight.intensity = (0.42 + daylight * 0.5) * rainDim;
    sunLight.intensity = (0.25 + daylight * 1.0) * rainDim;

    const daySky = new THREE.Color(sim.weather === 'rain' ? 0x6c8ca3 : 0x87ceeb);
    const nightSky = new THREE.Color(0x1b263b);
    skyColor.copy(nightSky).lerp(daySky, daylight);
    scene.background = skyColor;
  }

  function updateMovingItemMeshes(nowSec: number): void {
    movingItemGroup.clear();
    let poolIdx = 0;

    for (const entity of grid.entities.values()) {
      if (entity.movingItems.length === 0) continue;

      for (const m of entity.movingItems) {
        const itemDef = ITEMS[m.itemId];
        if (!itemDef) continue;

        let mesh: THREE.Mesh;
        if (poolIdx < movingMeshPool.length) {
          mesh = movingMeshPool[poolIdx];
          // Update color quickly or recreate if needed
          const mat = mesh.material as THREE.MeshLambertMaterial;
          mat.color.set(itemDef.color);
        } else {
          mesh = meshFactory.createMovingItemMesh(m.itemId, itemDef.color, itemDef.accentColor);
          movingMeshPool.push(mesh);
        }
        poolIdx++;

        // Compute interpolated grid offset along belt/chute/ramp
        const fromDelta = DIR_DELTA[m.fromDir];
        const toDelta = DIR_DELTA[entity.dir];
        let ox = 0;
        let oz = 0;
        if (m.progress < 0.5) {
          const t = m.progress * 2;
          ox = fromDelta.dx * 0.45 * (1 - t);
          oz = fromDelta.dy * 0.45 * (1 - t);
        } else {
          const t = (m.progress - 0.5) * 2;
          ox = toDelta.dx * 0.45 * t;
          oz = toDelta.dy * 0.45 * t;
        }

        let oy = 0.22;
        if (entity.type === 'ramp_up') {
          oy = 0.18 + m.progress * Z_STEP;
        } else if (entity.type === 'ramp_down') {
          oy = 0.18 + (1 - m.progress) * Z_STEP;
        } else if (entity.type === 'chute') {
          oy = 0.25 - m.progress * 0.15;
        }

        const wp = artGridToWorld(entity.pos.x + ox, entity.pos.y + oz, entity.pos.z);
        mesh.position.set(wp.x, wp.y + oy, wp.z);
        mesh.rotation.y = nowSec * 1.5;
        movingItemGroup.add(mesh);
      }
    }
  }

  function updateEntityAnimationsAndBadges(dt: number, nowSec: number): void {
    for (const entity of grid.entities.values()) {
      const group = entityMeshMap.get(entity.id);
      if (!group) continue;

      // Animate spinning blades & floating crystals
      group.traverse((obj) => {
        if (obj.userData.animType === 'spin' && entity.status === 'working') {
          obj.rotation.z += dt * 2.5 * sim.simSpeed;
        } else if (obj.userData.animType === 'float') {
          obj.position.y += Math.sin(nowSec * 3) * 0.002;
          obj.rotation.y += dt * 1.2;
        }
      });

      // Update status badge sprite when status changes
      const prevStatus = entityStatusMap.get(entity.id);
      if (prevStatus !== entity.status) {
        entityStatusMap.set(entity.id, entity.status);
        const oldBadge = entityBadgeMap.get(entity.id);
        if (oldBadge) {
          group.remove(oldBadge);
          entityBadgeMap.delete(entity.id);
        }
        const badge = meshFactory.createStatusBadge(entity.status);
        if (badge) {
          badge.position.set(0, 1.35, 0);
          group.add(badge);
          entityBadgeMap.set(entity.id, badge);
        }
      }
    }
  }

  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    const nowSec = now / 1000;

    sim.tick(dt);
    camCtrl.update(dt);
    updateDayNightLighting();
    updateMovingItemMeshes(nowSec);
    updateEntityAnimationsAndBadges(dt, nowSec);

    hudSyncTimer += dt;
    if (hudSyncTimer >= 0.5) {
      hudSyncTimer = 0;
      const snap = sim.getSnapshot();
      hud.updateSnapshot(snap);

      const inspectedId = hud.getInspectedEntityId();
      if (inspectedId) {
        for (const ent of grid.entities.values()) {
          if (ent.id === inspectedId) {
            hud.showInspector(ent, BUILDINGS[ent.type], RECIPE_LIST, ITEMS);
            break;
          }
        }
      }
    }

    renderer.render(scene, camCtrl.camera);
  }

  requestAnimationFrame(animate);
}

main();
