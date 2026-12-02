import * as THREE from 'three';
import type {
  BuildingDef,
  BuildingType,
  Direction,
  EntityStatus,
  PlacedEntity,
  TerrainType,
} from '../types.ts';
import {
  PIXEL_PALETTE,
  getItemPixelTexture,
  getPixelTexture,
  getStatusBadgeTexture,
} from './pixelTextures.ts';

export const TILE_SIZE = 1;
export const ELEVATION_HEIGHT = 0.8;

/**
 * Converts grid coordinates (x, y, z=elevation) to Three.js world coordinates (Y-up).
 */
export function gridToWorld(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x * TILE_SIZE, z * ELEVATION_HEIGHT, y * TILE_SIZE);
}

/**
 * Converts grid Direction (0: North/-Z, 1: East/+X, 2: South/+Z, 3: West/-X) to Y-axis rotation.
 */
export function directionToRotationY(dir: Direction): number {
  switch (dir) {
    case 0:
      return 0;
    case 1:
      return -Math.PI / 2;
    case 2:
      return Math.PI;
    case 3:
      return Math.PI / 2;
  }
}

export class MeshFactory {
  private readonly scene?: THREE.Scene;
  private readonly materialCache = new Map<string, THREE.Material>();
  private readonly geometryCache = new Map<string, THREE.BufferGeometry>();

  constructor(scene?: THREE.Scene) {
    this.scene = scene;
  }

  public getScene(): THREE.Scene | undefined {
    return this.scene;
  }

  private getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
    const cached = this.geometryCache.get(key) as THREE.BoxGeometry | undefined;
    if (cached) return cached;
    const geo = new THREE.BoxGeometry(w, h, d);
    this.geometryCache.set(key, geo);
    return geo;
  }

  private getPlaneGeo(w: number, h: number): THREE.PlaneGeometry {
    const key = `plane:${w.toFixed(3)}:${h.toFixed(3)}`;
    const cached = this.geometryCache.get(key) as THREE.PlaneGeometry | undefined;
    if (cached) return cached;
    const geo = new THREE.PlaneGeometry(w, h);
    this.geometryCache.set(key, geo);
    return geo;
  }

  private getTexturedMat(
    texKey: string,
    opts?: {
      transparent?: boolean;
      opacity?: number;
      emissive?: string;
      emissiveIntensity?: number;
      side?: THREE.Side;
    }
  ): THREE.MeshLambertMaterial {
    const key = `tex:${texKey}:${opts?.transparent ? 1 : 0}:${opts?.opacity ?? 1}:${opts?.emissive ?? ''}:${opts?.side ?? THREE.FrontSide}`;
    const cached = this.materialCache.get(key) as THREE.MeshLambertMaterial | undefined;
    if (cached) return cached;

    const mat = new THREE.MeshLambertMaterial({
      map: getPixelTexture(texKey),
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      emissive: opts?.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      side: opts?.side ?? THREE.FrontSide,
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  private getColorMat(
    hex: string,
    opts?: {
      emissive?: string;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
    }
  ): THREE.MeshLambertMaterial {
    const key = `col:${hex}:${opts?.emissive ?? ''}:${opts?.emissiveIntensity ?? 0}:${opts?.opacity ?? 1}`;
    const cached = this.materialCache.get(key) as THREE.MeshLambertMaterial | undefined;
    if (cached) return cached;

    const mat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(hex),
      emissive: opts?.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material | THREE.Material[]
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.getBoxGeo(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /**
   * Creates a 3D voxel terrain tile at grid (x, y, z).
   * Top surface sits at y = z * ELEVATION_HEIGHT (water slightly recessed with ripple).
   */
  public createTerrainTile(
    type: TerrainType,
    x: number,
    y: number,
    z: number
  ): THREE.Object3D {
    const group = new THREE.Group();
    group.position.set(x * TILE_SIZE, 0, y * TILE_SIZE);
    group.userData = { gridX: x, gridY: y, gridZ: z, terrainType: type };

    const topY = z * ELEVATION_HEIGHT;
    const baseBottom = -0.45;

    if (type === 'water') {
      // Sandy seabed
      this.addBox(
        group,
        TILE_SIZE,
        0.35,
        TILE_SIZE,
        0,
        baseBottom + 0.175,
        0,
        this.getTexturedMat('beach')
      );
      // Subtle wave ripple height based on coordinates
      const waveOffset = Math.sin(x * 0.9 + y * 0.7) * 0.03;
      const waterH = 0.28 + waveOffset;
      const waterMesh = new THREE.Mesh(
        this.getBoxGeo(TILE_SIZE, waterH, TILE_SIZE),
        this.getTexturedMat('water', { transparent: true, opacity: 0.88 })
      );
      waterMesh.position.set(0, topY - 0.14 + waveOffset * 0.5, 0);
      waterMesh.receiveShadow = true;
      group.add(waterMesh);
      return group;
    }

    const totalHeight = Math.max(0.45, topY - baseBottom);
    const centerY = topY - totalHeight / 2;

    const sideKey =
      type === 'rock' || type === 'mana_vein' || type === 'hill'
        ? 'rock_side'
        : type === 'beach'
          ? 'beach'
          : 'dirt_side';

    const topMat = this.getTexturedMat(type);
    const sideMat = this.getTexturedMat(sideKey);

    // BoxGeometry material order: +X, -X, +Y (top), -Y (bottom), +Z, -Z
    const block = new THREE.Mesh(this.getBoxGeo(TILE_SIZE, totalHeight, TILE_SIZE), [
      sideMat,
      sideMat,
      topMat,
      sideMat,
      sideMat,
      sideMat,
    ]);
    block.position.set(0, centerY, 0);
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);

    // Extra 3D terrain props for visual richness
    if (type === 'forest') {
      this.addVoxelTree(group, -0.22, topY, -0.18, 0.95);
      if ((x + y) % 2 === 0) {
        this.addVoxelTree(group, 0.24, topY, 0.2, 0.75);
      }
    } else if (type === 'rock') {
      this.addBox(
        group,
        0.34,
        0.2,
        0.3,
        -0.18,
        topY + 0.1,
        0.14,
        this.getTexturedMat('rock')
      );
      this.addBox(
        group,
        0.22,
        0.14,
        0.22,
        0.2,
        topY + 0.07,
        -0.16,
        this.getColorMat(PIXEL_PALETTE.rockLight)
      );
    } else if (type === 'mana_vein') {
      const crystalMat = this.getTexturedMat('crystal_mana', {
        emissive: PIXEL_PALETTE.manaGlow,
        emissiveIntensity: 0.45,
      });
      this.addBox(group, 0.18, 0.42, 0.18, -0.1, topY + 0.21, 0.05, crystalMat);
      this.addBox(group, 0.14, 0.28, 0.14, 0.14, topY + 0.14, -0.12, crystalMat);
      this.addBox(
        group,
        0.1,
        0.22,
        0.1,
        0.16,
        topY + 0.11,
        0.18,
        this.getColorMat(PIXEL_PALETTE.manaCyan, {
          emissive: PIXEL_PALETTE.manaCyan,
          emissiveIntensity: 0.5,
        })
      );
    }

    return group;
  }

  private addVoxelTree(
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    scale: number
  ): void {
    const trunkH = 0.36 * scale;
    this.addBox(
      parent,
      0.14 * scale,
      trunkH,
      0.14 * scale,
      x,
      baseY + trunkH / 2,
      z,
      this.getColorMat(PIXEL_PALETTE.woodDark)
    );
    this.addBox(
      parent,
      0.44 * scale,
      0.26 * scale,
      0.44 * scale,
      x,
      baseY + trunkH + 0.1 * scale,
      z,
      this.getColorMat(PIXEL_PALETTE.forestMid)
    );
    this.addBox(
      parent,
      0.3 * scale,
      0.22 * scale,
      0.3 * scale,
      x,
      baseY + trunkH + 0.3 * scale,
      z,
      this.getColorMat(PIXEL_PALETTE.forestLight)
    );
  }

  /**
   * Creates a distinctive 3D voxel building or logistics mesh, with automatic
   * support pillars when elevated above terrainZ.
   */
  public createBuildingMesh(
    entity: PlacedEntity,
    def: BuildingDef,
    terrainZ: number
  ): THREE.Group {
    const root = new THREE.Group();
    root.position.set(
      entity.pos.x * TILE_SIZE,
      entity.pos.z * ELEVATION_HEIGHT,
      entity.pos.y * TILE_SIZE
    );
    root.userData = { entityId: entity.id, buildingType: entity.type };

    // Auto-generate support pillars if elevated above terrain
    if (entity.pos.z > terrainZ) {
      const drop = (entity.pos.z - terrainZ) * ELEVATION_HEIGHT;
      const isWoodSupport =
        entity.type === 'chute' ||
        entity.type === 'belt_wood' ||
        entity.type === 'fishery_dock' ||
        entity.type === 'lumber_hut' ||
        entity.type === 'farm_plot';
      this.addElevationSupports(root, drop, isWoodSupport);
    }

    const body = new THREE.Group();
    body.rotation.y = directionToRotationY(entity.dir);
    root.add(body);

    this.populateBuildingGeometry(body, entity.type, def);

    return root;
  }

  private addElevationSupports(
    root: THREE.Group,
    drop: number,
    isWood: boolean
  ): void {
    const mat = this.getColorMat(
      isWood ? PIXEL_PALETTE.woodDark : PIXEL_PALETTE.ironMid
    );
    const postSize = 0.1;
    const offset = 0.34;
    const yCenter = -drop / 2;

    this.addBox(root, postSize, drop, postSize, -offset, yCenter, -offset, mat);
    this.addBox(root, postSize, drop, postSize, offset, yCenter, -offset, mat);
    this.addBox(root, postSize, drop, postSize, -offset, yCenter, offset, mat);
    this.addBox(root, postSize, drop, postSize, offset, yCenter, offset, mat);

    // Horizontal cross-beam for tall stilts
    if (drop >= ELEVATION_HEIGHT * 1.5) {
      const midY = -drop * 0.5;
      this.addBox(root, offset * 2, 0.07, 0.07, 0, midY, -offset, mat);
      this.addBox(root, offset * 2, 0.07, 0.07, 0, midY, offset, mat);
      this.addBox(root, 0.07, 0.07, offset * 2, -offset, midY, 0, mat);
      this.addBox(root, 0.07, 0.07, offset * 2, offset, midY, 0, mat);
    }
  }

  private populateBuildingGeometry(
    body: THREE.Group,
    type: BuildingType,
    def: BuildingDef
  ): void {
    switch (type) {
      // ================= LOGISTICS =================
      case 'chute': {
        const woodMat = this.getColorMat(PIXEL_PALETTE.woodDark);
        this.addBox(body, 0.72, 0.08, 0.96, 0, 0.04, 0, this.getTexturedMat('chute'));
        this.addBox(body, 0.08, 0.18, 0.96, -0.34, 0.11, 0, woodMat);
        this.addBox(body, 0.08, 0.18, 0.96, 0.34, 0.11, 0, woodMat);
        break;
      }
      case 'belt_wood':
      case 'belt_iron':
      case 'belt_mana': {
        const isMana = type === 'belt_mana';
        const frameColor =
          type === 'belt_wood'
            ? PIXEL_PALETTE.woodDark
            : type === 'belt_iron'
              ? PIXEL_PALETTE.ironMid
              : PIXEL_PALETTE.manaMid;
        this.addBox(body, 0.76, 0.1, 0.96, 0, 0.05, 0, this.getColorMat(frameColor));
        this.addBox(
          body,
          0.62,
          0.04,
          0.98,
          0,
          0.11,
          0,
          this.getTexturedMat(type, {
            emissive: isMana ? PIXEL_PALETTE.manaGlow : undefined,
            emissiveIntensity: isMana ? 0.35 : 0,
          })
        );
        break;
      }
      case 'ramp_up':
      case 'ramp_down': {
        const isUp = type === 'ramp_up';
        const slopeLen = Math.hypot(TILE_SIZE, ELEVATION_HEIGHT);
        const angle = Math.atan2(ELEVATION_HEIGHT, TILE_SIZE);
        const rampGroup = new THREE.Group();
        rampGroup.position.set(
          0,
          isUp ? ELEVATION_HEIGHT / 2 : -ELEVATION_HEIGHT / 2,
          0
        );
        rampGroup.rotation.x = isUp ? angle : -angle;

        this.addBox(
          rampGroup,
          0.74,
          0.1,
          slopeLen,
          0,
          0,
          0,
          this.getColorMat(PIXEL_PALETTE.ironDark)
        );
        this.addBox(
          rampGroup,
          0.6,
          0.04,
          slopeLen,
          0,
          0.06,
          0,
          this.getTexturedMat('belt_iron')
        );
        // Side rails
        this.addBox(
          rampGroup,
          0.07,
          0.18,
          slopeLen,
          -0.34,
          0.06,
          0,
          this.getColorMat(PIXEL_PALETTE.woodMid)
        );
        this.addBox(
          rampGroup,
          0.07,
          0.18,
          slopeLen,
          0.34,
          0.06,
          0,
          this.getColorMat(PIXEL_PALETTE.woodMid)
        );
        body.add(rampGroup);
        break;
      }
      case 'pipe': {
        const pipeMat = this.getTexturedMat('pipe');
        const flangeMat = this.getColorMat(PIXEL_PALETTE.ironLight);
        this.addBox(body, 0.34, 0.34, 0.96, 0, 0.22, 0, pipeMat);
        this.addBox(body, 0.42, 0.42, 0.1, 0, 0.22, -0.4, flangeMat);
        this.addBox(body, 0.42, 0.42, 0.1, 0, 0.22, 0.4, flangeMat);
        break;
      }
      case 'splitter': {
        this.addBox(
          body,
          0.84,
          0.42,
          0.84,
          0,
          0.21,
          0,
          this.getColorMat(PIXEL_PALETTE.woodMid)
        );
        this.addBox(
          body,
          0.88,
          0.1,
          0.88,
          0,
          0.42,
          0,
          this.getColorMat(PIXEL_PALETTE.goldMid)
        );
        // Output port markers (North, East, West)
        const portMat = this.getColorMat(PIXEL_PALETTE.emberYellow);
        this.addBox(body, 0.22, 0.18, 0.08, 0, 0.2, -0.43, portMat);
        this.addBox(body, 0.08, 0.18, 0.22, 0.43, 0.2, 0, portMat);
        this.addBox(body, 0.08, 0.18, 0.22, -0.43, 0.2, 0, portMat);
        break;
      }

      // ================= GATHERING =================
      case 'fishery_dock': {
        // Wooden pier deck
        this.addBox(
          body,
          0.94,
          0.12,
          0.94,
          0,
          0.08,
          0,
          this.getTexturedMat('fishery_plank')
        );
        // Corner pilings
        const postMat = this.getColorMat(PIXEL_PALETTE.woodDark);
        this.addBox(body, 0.1, 0.4, 0.1, -0.4, 0.1, -0.4, postMat);
        this.addBox(body, 0.1, 0.4, 0.1, 0.4, 0.1, -0.4, postMat);
        this.addBox(body, 0.1, 0.4, 0.1, -0.4, 0.1, 0.4, postMat);
        this.addBox(body, 0.1, 0.4, 0.1, 0.4, 0.1, 0.4, postMat);
        // Cozy shack + blue roof
        this.addBox(
          body,
          0.54,
          0.42,
          0.48,
          -0.1,
          0.35,
          0.12,
          this.getTexturedMat('wood_wall')
        );
        this.addBox(
          body,
          0.64,
          0.16,
          0.58,
          -0.1,
          0.62,
          0.12,
          this.getTexturedMat('roof_blue')
        );
        // Fishing pole
        this.addBox(body, 0.05, 0.55, 0.05, 0.28, 0.4, -0.25, postMat);
        break;
      }
      case 'aquaculture_cage': {
        const woodMat = this.getColorMat(PIXEL_PALETTE.woodMid);
        this.addBox(body, 0.88, 0.08, 0.1, 0, 0.06, -0.4, woodMat);
        this.addBox(body, 0.88, 0.08, 0.1, 0, 0.06, 0.4, woodMat);
        this.addBox(body, 0.1, 0.08, 0.88, -0.4, 0.06, 0, woodMat);
        this.addBox(body, 0.1, 0.08, 0.88, 0.4, 0.06, 0, woodMat);
        this.addBox(
          body,
          0.7,
          0.04,
          0.7,
          0,
          0.03,
          0,
          this.getColorMat(PIXEL_PALETTE.waterLight, { transparent: true, opacity: 0.65 })
        );
        break;
      }
      case 'salt_pan': {
        const stoneMat = this.getTexturedMat('stone_wall');
        this.addBox(body, 0.9, 0.12, 0.9, 0, 0.06, 0, stoneMat);
        this.addBox(
          body,
          0.72,
          0.06,
          0.72,
          0,
          0.11,
          0,
          this.getColorMat('#f5f7fa')
        );
        break;
      }
      case 'farm_plot': {
        this.addBox(
          body,
          0.92,
          0.1,
          0.92,
          0,
          0.05,
          0,
          this.getTexturedMat('farm_soil')
        );
        // Crossed pixel crop tufts
        const cropMat = this.getColorMat('#7cd444');
        const goldCropMat = this.getColorMat('#f2c84b');
        for (const ox of [-0.24, 0, 0.24]) {
          for (const oz of [-0.22, 0.22]) {
            this.addBox(body, 0.12, 0.28, 0.06, ox, 0.22, oz, cropMat);
            this.addBox(body, 0.06, 0.28, 0.12, ox, 0.22, oz, goldCropMat);
          }
        }
        break;
      }
      case 'orchard': {
        this.addBox(
          body,
          0.92,
          0.08,
          0.92,
          0,
          0.04,
          0,
          this.getTexturedMat('grass')
        );
        const trunkMat = this.getColorMat(PIXEL_PALETTE.woodDark);
        const foliageMat = this.getTexturedMat('orchard_foliage');
        for (const [ox, oz] of [
          [-0.22, -0.18],
          [0.22, 0.18],
        ]) {
          this.addBox(body, 0.12, 0.38, 0.12, ox, 0.23, oz, trunkMat);
          this.addBox(body, 0.42, 0.36, 0.42, ox, 0.54, oz, foliageMat);
        }
        break;
      }
      case 'pasture': {
        this.addBox(body, 0.92, 0.06, 0.92, 0, 0.03, 0, this.getTexturedMat('grass'));
        const fenceMat = this.getColorMat(PIXEL_PALETTE.woodLight);
        // Fence rails
        this.addBox(body, 0.9, 0.18, 0.06, 0, 0.15, -0.42, fenceMat);
        this.addBox(body, 0.9, 0.18, 0.06, 0, 0.15, 0.42, fenceMat);
        this.addBox(body, 0.06, 0.18, 0.9, -0.42, 0.15, 0, fenceMat);
        this.addBox(body, 0.06, 0.18, 0.9, 0.42, 0.15, 0, fenceMat);
        // Hay bale + cute voxel sheep
        this.addBox(
          body,
          0.26,
          0.22,
          0.26,
          -0.2,
          0.16,
          -0.2,
          this.getTexturedMat('roof_thatch')
        );
        this.addBox(body, 0.26, 0.22, 0.34, 0.16, 0.18, 0.12, this.getColorMat('#f7f4eb'));
        this.addBox(body, 0.16, 0.16, 0.14, 0.16, 0.24, -0.06, this.getColorMat('#3a322d'));
        break;
      }
      case 'lumber_hut': {
        this.addCabinBase(body, 'wood_wall', 'roof_thatch');
        const logMat = this.getColorMat(PIXEL_PALETTE.woodMid);
        this.addBox(body, 0.14, 0.14, 0.38, 0.34, 0.12, 0.2, logMat);
        this.addBox(body, 0.14, 0.14, 0.38, 0.22, 0.12, 0.2, logMat);
        break;
      }
      case 'miner_hut': {
        this.addCabinBase(body, 'stone_wall', 'roof_slate');
        // Mine lantern & ore cart accent
        this.addBox(
          body,
          0.22,
          0.18,
          0.26,
          0.28,
          0.14,
          -0.26,
          this.getColorMat(PIXEL_PALETTE.ironDark)
        );
        this.addBox(
          body,
          0.12,
          0.12,
          0.12,
          -0.26,
          0.35,
          -0.32,
          this.getColorMat(PIXEL_PALETTE.emberYellow, {
            emissive: PIXEL_PALETTE.emberOrange,
            emissiveIntensity: 0.7,
          })
        );
        break;
      }
      case 'water_pump': {
        this.addBox(body, 0.76, 0.34, 0.76, 0, 0.17, 0, this.getTexturedMat('stone_wall'));
        this.addBox(body, 0.44, 0.42, 0.44, 0, 0.52, 0, this.getTexturedMat('pipe'));
        this.addBox(
          body,
          0.56,
          0.12,
          0.12,
          0,
          0.54,
          0,
          this.getColorMat(PIXEL_PALETTE.goldMid)
        );
        break;
      }
      case 'mana_well': {
        this.addBox(body, 0.82, 0.28, 0.82, 0, 0.14, 0, this.getTexturedMat('stone_wall'));
        this.addBox(
          body,
          0.56,
          0.08,
          0.56,
          0,
          0.28,
          0,
          this.getColorMat(PIXEL_PALETTE.manaCyan, {
            emissive: PIXEL_PALETTE.manaCyan,
            emissiveIntensity: 0.6,
          })
        );
        const crystal = this.addBox(
          body,
          0.2,
          0.42,
          0.2,
          0,
          0.62,
          0,
          this.getTexturedMat('crystal_mana', {
            emissive: PIXEL_PALETTE.manaGlow,
            emissiveIntensity: 0.6,
          })
        );
        crystal.userData.animType = 'float';
        break;
      }

      // ================= WORKSHOPS =================
      case 'sawmill': {
        this.addCabinBase(body, 'wood_wall', 'roof_red');
        const blade = this.addBox(
          body,
          0.06,
          0.34,
          0.34,
          0.36,
          0.28,
          0,
          this.getColorMat(PIXEL_PALETTE.ironLight)
        );
        blade.userData.animType = 'spin';
        break;
      }
      case 'stone_mason': {
        this.addCabinBase(body, 'stone_wall', 'roof_slate');
        this.addBox(
          body,
          0.28,
          0.22,
          0.28,
          0.3,
          0.15,
          -0.25,
          this.getColorMat(PIXEL_PALETTE.rockLight)
        );
        break;
      }
      case 'grain_mill': {
        // Tall windmill tower
        this.addBox(body, 0.68, 0.9, 0.68, 0, 0.45, 0, this.getTexturedMat('wood_wall'));
        this.addBox(body, 0.76, 0.24, 0.76, 0, 1.0, 0, this.getTexturedMat('roof_red'));
        // Windmill sails
        const sailHub = new THREE.Group();
        sailHub.position.set(0, 0.76, -0.38);
        sailHub.userData.animType = 'spin';
        const sailMat = this.getColorMat('#f7eed7');
        const sparMat = this.getColorMat(PIXEL_PALETTE.woodDark);
        this.addBox(sailHub, 0.08, 0.96, 0.04, 0, 0, 0, sparMat);
        this.addBox(sailHub, 0.96, 0.08, 0.04, 0, 0, 0, sparMat);
        this.addBox(sailHub, 0.18, 0.36, 0.02, 0.1, 0.28, -0.02, sailMat);
        this.addBox(sailHub, 0.18, 0.36, 0.02, -0.1, -0.28, -0.02, sailMat);
        this.addBox(sailHub, 0.36, 0.18, 0.02, 0.28, -0.1, -0.02, sailMat);
        this.addBox(sailHub, 0.36, 0.18, 0.02, -0.28, 0.1, -0.02, sailMat);
        body.add(sailHub);
        break;
      }
      case 'furnace': {
        this.addBox(body, 0.78, 0.72, 0.78, 0, 0.36, 0, this.getTexturedMat('stone_wall'));
        this.addBox(body, 0.3, 0.36, 0.3, 0.18, 0.85, 0.18, this.getTexturedMat('brick_wall'));
        // Glowing orange hearth
        this.addBox(
          body,
          0.36,
          0.28,
          0.1,
          0,
          0.22,
          -0.38,
          this.getColorMat(PIXEL_PALETTE.emberOrange, {
            emissive: PIXEL_PALETTE.emberOrange,
            emissiveIntensity: 0.9,
          })
        );
        break;
      }
      case 'kiln': {
        this.addBox(body, 0.78, 0.56, 0.78, 0, 0.28, 0, this.getTexturedMat('brick_wall'));
        this.addBox(body, 0.56, 0.24, 0.56, 0, 0.68, 0, this.getTexturedMat('brick_wall'));
        this.addBox(
          body,
          0.32,
          0.22,
          0.1,
          0,
          0.18,
          -0.38,
          this.getColorMat(PIXEL_PALETTE.emberYellow, {
            emissive: PIXEL_PALETTE.emberOrange,
            emissiveIntensity: 0.8,
          })
        );
        break;
      }
      case 'bakery': {
        this.addCabinBase(body, 'brick_wall', 'roof_red');
        // Tall bakery chimney
        this.addBox(body, 0.2, 0.45, 0.2, 0.24, 0.82, 0.2, this.getTexturedMat('brick_wall'));
        break;
      }
      case 'kitchen': {
        this.addCabinBase(body, 'wood_wall', 'roof_slate');
        this.addBox(body, 0.16, 0.42, 0.16, -0.22, 0.8, 0.2, this.getColorMat(PIXEL_PALETTE.ironDark));
        break;
      }
      case 'smokehouse': {
        this.addBox(body, 0.74, 0.72, 0.74, 0, 0.36, 0, this.getTexturedMat('wood_wall'));
        this.addBox(body, 0.82, 0.22, 0.82, 0, 0.8, 0, this.getTexturedMat('roof_slate'));
        this.addBox(body, 0.22, 0.32, 0.22, 0, 1.0, 0, this.getColorMat(PIXEL_PALETTE.ironDark));
        break;
      }
      case 'seafood_bar': {
        this.addBox(body, 0.84, 0.38, 0.76, 0, 0.19, 0, this.getTexturedMat('fishery_plank'));
        this.addBox(body, 0.88, 0.16, 0.82, 0, 0.66, 0, this.getTexturedMat('roof_blue'));
        this.addBox(body, 0.08, 0.32, 0.08, -0.36, 0.48, -0.32, this.getColorMat(PIXEL_PALETTE.woodLight));
        this.addBox(body, 0.08, 0.32, 0.08, 0.36, 0.48, -0.32, this.getColorMat(PIXEL_PALETTE.woodLight));
        break;
      }
      case 'forge': {
        this.addBox(body, 0.82, 0.46, 0.78, 0, 0.23, 0.06, this.getTexturedMat('stone_wall'));
        this.addBox(body, 0.88, 0.18, 0.84, 0, 0.55, 0.06, this.getTexturedMat('roof_slate'));
        // Glowing forge hearth
        this.addBox(
          body,
          0.32,
          0.26,
          0.12,
          -0.16,
          0.22,
          -0.34,
          this.getColorMat(PIXEL_PALETTE.emberOrange, {
            emissive: PIXEL_PALETTE.emberOrange,
            emissiveIntensity: 0.95,
          })
        );
        // Iron anvil
        this.addBox(body, 0.24, 0.18, 0.16, 0.24, 0.14, -0.32, this.getColorMat(PIXEL_PALETTE.ironDark));
        break;
      }
      case 'workshop':
      case 'tailor':
      case 'apothecary':
      case 'paper_mill':
      case 'academy': {
        const wallKey =
          type === 'academy' ? 'stone_wall' : type === 'apothecary' ? 'brick_wall' : 'wood_wall';
        const roofKey =
          type === 'academy' || type === 'tailor'
            ? 'roof_blue'
            : type === 'apothecary'
              ? 'roof_thatch'
              : 'roof_red';
        this.addCabinBase(body, wallKey, roofKey);
        if (type === 'academy') {
          this.addBox(body, 0.36, 0.3, 0.36, 0, 0.85, 0, this.getTexturedMat('roof_blue'));
          this.addBox(
            body,
            0.16,
            0.16,
            0.16,
            0,
            1.08,
            0,
            this.getColorMat(PIXEL_PALETTE.goldLight, {
              emissive: PIXEL_PALETTE.goldMid,
              emissiveIntensity: 0.4,
            })
          );
        } else if (type === 'apothecary') {
          this.addBox(
            body,
            0.14,
            0.22,
            0.14,
            0.26,
            0.18,
            -0.36,
            this.getColorMat('#59e369', { emissive: '#34b846', emissiveIntensity: 0.5 })
          );
        }
        break;
      }

      // ================= MAGIC & CORE =================
      case 'mana_recharger': {
        this.addBox(body, 0.84, 0.24, 0.84, 0, 0.12, 0, this.getTexturedMat('stone_wall'));
        this.addBox(body, 0.54, 0.22, 0.54, 0, 0.35, 0, this.getColorMat(PIXEL_PALETTE.manaDark));
        const crystal = this.addBox(
          body,
          0.26,
          0.56,
          0.26,
          0,
          0.8,
          0,
          this.getTexturedMat('crystal_mana', {
            emissive: PIXEL_PALETTE.manaGlow,
            emissiveIntensity: 0.75,
          })
        );
        crystal.userData.animType = 'float';
        break;
      }
      case 'island_core': {
        // Grand stepped stone & gold altar
        this.addBox(body, 0.96, 0.22, 0.96, 0, 0.11, 0, this.getTexturedMat('stone_wall'));
        this.addBox(body, 0.74, 0.22, 0.74, 0, 0.33, 0, this.getColorMat(PIXEL_PALETTE.goldMid));
        this.addBox(body, 0.5, 0.22, 0.5, 0, 0.55, 0, this.getColorMat(PIXEL_PALETTE.manaDark));
        // Four corner obelisks
        const obeliskMat = this.getColorMat(PIXEL_PALETTE.goldLight);
        for (const [ox, oz] of [
          [-0.38, -0.38],
          [0.38, -0.38],
          [-0.38, 0.38],
          [0.38, 0.38],
        ]) {
          this.addBox(body, 0.12, 0.58, 0.12, ox, 0.4, oz, obeliskMat);
        }
        // Floating glowing Island Heart crystal
        const coreCrystal = this.addBox(
          body,
          0.32,
          0.58,
          0.32,
          0,
          1.02,
          0,
          this.getTexturedMat('crystal_mana', {
            emissive: PIXEL_PALETTE.manaCyan,
            emissiveIntensity: 0.85,
          })
        );
        coreCrystal.userData.animType = 'float';
        break;
      }

      default: {
        // Fallback voxel block using building def color
        this.addBox(body, 0.8, 0.6, 0.8, 0, 0.3, 0, this.getColorMat(def.color || '#a67c52'));
      }
    }
  }

  private addCabinBase(
    body: THREE.Group,
    wallTex: string,
    roofTex: string
  ): void {
    this.addBox(body, 0.78, 0.52, 0.78, 0, 0.26, 0, this.getTexturedMat(wallTex));
    this.addBox(body, 0.88, 0.18, 0.88, 0, 0.61, 0, this.getTexturedMat(roofTex));
    this.addBox(body, 0.64, 0.14, 0.64, 0, 0.76, 0, this.getTexturedMat(roofTex));
    // Front door accent
    this.addBox(
      body,
      0.22,
      0.32,
      0.06,
      0,
      0.18,
      -0.39,
      this.getColorMat(PIXEL_PALETTE.woodDark)
    );
  }

  /**
   * Creates a small 3D pixel-textured item block for moving items on belts/chutes.
   */
  public createMovingItemMesh(
    itemId: string,
    color: string,
    accentColor?: string
  ): THREE.Mesh {
    const key = `moving:${itemId}|${color}|${accentColor ?? ''}`;
    let mat = this.materialCache.get(key) as THREE.MeshLambertMaterial | undefined;
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({
        map: getItemPixelTexture(itemId, color, accentColor),
      });
      this.materialCache.set(key, mat);
    }
    const mesh = new THREE.Mesh(this.getBoxGeo(0.24, 0.24, 0.24), mat);
    mesh.castShadow = true;
    return mesh;
  }

  /**
   * Creates a floating pixel-art status bubble sprite for alert states,
   * or null when the entity is idle or working normally.
   */
  public createStatusBadge(status: EntityStatus): THREE.Sprite | null {
    const tex = getStatusBadgeTexture(status);
    if (!tex) return null;

    const key = `badge:${status}`;
    let mat = this.materialCache.get(key) as THREE.SpriteMaterial | undefined;
    if (!mat) {
      mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
      });
      this.materialCache.set(key, mat);
    }
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.48, 0.48, 1);
    sprite.position.set(0, 1.35, 0);
    sprite.renderOrder = 10;
    return sprite;
  }

  /**
   * Helper to create a semi-transparent path preview tile for drag-building.
   */
  public createPreviewTile(valid: boolean): THREE.Mesh {
    const mat = this.getColorMat(valid ? '#58e870' : '#ff4d4d', {
      transparent: true,
      opacity: 0.55,
      emissive: valid ? '#2bbf44' : '#cc2222',
      emissiveIntensity: 0.4,
    });
    const mesh = new THREE.Mesh(this.getPlaneGeo(0.9, 0.9), mat);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  public dispose(): void {
    for (const geo of this.geometryCache.values()) {
      geo.dispose();
    }
    for (const mat of this.materialCache.values()) {
      mat.dispose();
    }
    this.geometryCache.clear();
    this.materialCache.clear();
  }
}
