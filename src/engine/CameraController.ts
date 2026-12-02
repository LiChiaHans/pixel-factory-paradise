import * as THREE from 'three';
import { CameraState, Vec3 } from '../types';
import { GRID_SIZE, TILE_SIZE, WorldGrid, Z_STEP } from './WorldGrid';

export class CameraController {
  public camera: THREE.OrthographicCamera;
  public state: CameraState;

  private currentYaw: number;
  private currentPitch: number;
  private currentZoom: number;
  private frustumSize = 16;
  private aspect = 1;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  constructor(width: number, height: number) {
    this.aspect = width / Math.max(1, height);
    this.state = {
      targetX: 8.5,
      targetY: 1.5,
      targetZ: 9.5,
      yawIndex: 0,
      yaw: Math.PI / 4, // 45 deg isometric view
      pitchMode: 'isometric',
      zoom: 1.15,
      zLayerLock: null,
      xrayAbove: false,
    };

    this.currentYaw = this.state.yaw;
    this.currentPitch = Math.PI / 4; // 45 deg
    this.currentZoom = this.state.zoom;

    const halfW = (this.frustumSize * this.aspect) / 2;
    const halfH = this.frustumSize / 2;
    this.camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -50, 120);
    this.applyTransform();
  }

  public resize(width: number, height: number): void {
    this.aspect = width / Math.max(1, height);
    this.updateFrustum();
  }

  private updateFrustum(): void {
    const halfH = this.frustumSize / (2 * this.currentZoom);
    const halfW = halfH * this.aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  public rotate90(dir: 1 | -1): void {
    this.state.yawIndex = (this.state.yawIndex + dir + 4) % 4;
    this.state.yaw += dir * (Math.PI / 2);
  }

  public togglePitch(): 'isometric' | 'topdown' {
    this.state.pitchMode = this.state.pitchMode === 'isometric' ? 'topdown' : 'isometric';
    return this.state.pitchMode;
  }

  public adjustZoom(factor: number): void {
    this.state.zoom = Math.max(0.55, Math.min(2.6, this.state.zoom * factor));
  }

  public panByScreenDelta(dxPx: number, dyPx: number, viewportHeight: number): void {
    const worldPerPx = this.frustumSize / (this.currentZoom * Math.max(1, viewportHeight));
    const cos = Math.cos(this.currentYaw);
    const sin = Math.sin(this.currentYaw);

    // Right vector in XZ plane: (cos, 0, -sin)
    // Forward vector in XZ plane: (-sin, 0, -cos)
    const moveRight = -dxPx * worldPerPx;
    const moveForward = dyPx * worldPerPx / Math.max(0.35, Math.sin(this.currentPitch));

    this.state.targetX += cos * moveRight - sin * moveForward;
    this.state.targetZ += -sin * moveRight - cos * moveForward;

    // Clamp to island bounds
    this.state.targetX = Math.max(0, Math.min(GRID_SIZE - 1, this.state.targetX));
    this.state.targetZ = Math.max(0, Math.min(GRID_SIZE - 1, this.state.targetZ));
  }

  public rotateYawBy(deltaRad: number): void {
    this.state.yaw += deltaRad;
  }

  public update(dt: number): void {
    const lerp = Math.min(1, dt * 10);
    const targetPitch = this.state.pitchMode === 'isometric' ? Math.PI / 4 : (75 * Math.PI) / 180;

    this.currentYaw += (this.state.yaw - this.currentYaw) * lerp;
    this.currentPitch += (targetPitch - this.currentPitch) * lerp;
    this.currentZoom += (this.state.zoom - this.currentZoom) * lerp;

    this.updateFrustum();
    this.applyTransform();
  }

  private applyTransform(): void {
    const dist = 30;
    const horiz = Math.cos(this.currentPitch) * dist;
    const vert = Math.sin(this.currentPitch) * dist;

    const camX = this.state.targetX + Math.sin(this.currentYaw) * horiz;
    const camY = this.state.targetY + vert;
    const camZ = this.state.targetZ + Math.cos(this.currentYaw) * horiz;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.state.targetX, this.state.targetY, this.state.targetZ);
  }

  /**
   * Maps screen coordinates to a 3D grid cell (x, y, z).
   * Respects zLayerLock when set; otherwise checks top-down from z=5 to z=0.
   */
  public screenToGrid(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    grid: WorldGrid
  ): Vec3 | null {
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hitPoint = new THREE.Vector3();

    if (this.state.zLayerLock !== null) {
      const z = this.state.zLayerLock;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -z * Z_STEP);
      if (this.raycaster.ray.intersectPlane(plane, hitPoint)) {
        const gx = Math.round(hitPoint.x / TILE_SIZE);
        const gy = Math.round(hitPoint.z / TILE_SIZE);
        if (grid.isInBounds(gx, gy)) {
          return { x: gx, y: gy, z };
        }
      }
      return null;
    }

    // Auto mode: test from highest Z (6) down to 0 so elevated belts and mountain tops are hit first
    for (let z = 6; z >= 0; z--) {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(z * Z_STEP + 0.15));
      if (!this.raycaster.ray.intersectPlane(plane, hitPoint)) continue;
      const gx = Math.round(hitPoint.x / TILE_SIZE);
      const gy = Math.round(hitPoint.z / TILE_SIZE);
      if (!grid.isInBounds(gx, gy)) continue;

      if (grid.getEntityAt(gx, gy, z)) {
        return { x: gx, y: gy, z };
      }
      if (grid.getTerrainZ(gx, gy) === z) {
        return { x: gx, y: gy, z };
      }
    }

    // Fallback to z=0 plane
    const plane0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    if (this.raycaster.ray.intersectPlane(plane0, hitPoint)) {
      const gx = Math.round(hitPoint.x / TILE_SIZE);
      const gy = Math.round(hitPoint.z / TILE_SIZE);
      if (grid.isInBounds(gx, gy)) {
        return { x: gx, y: gy, z: grid.getTerrainZ(gx, gy) };
      }
    }
    return null;
  }
}
