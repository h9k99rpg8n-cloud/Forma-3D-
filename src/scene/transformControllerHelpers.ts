import type * as THREE from 'three';
import {ScaleAccessibilityMode, TransformToolMode} from '../types/forma';
import {computeLocalObjectBounds} from './selectionOutlines';
import {MAX_LIGHT_RADIUS, MIN_LIGHT_RADIUS} from './transformMath';

export interface ObjectTransformPayload {
  id: string;
  mode: Exclude<TransformToolMode, 'select'>;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface TransformController {
  setEnabled: (enabled: boolean) => void;
  setGizmosVisible: (visible: boolean) => void;
  setGizmoSize: (size: number) => void;
  setScaleMode: (mode: ScaleAccessibilityMode) => void;
  setModeAndTarget: (tool: TransformToolMode, target: THREE.Object3D | null) => void;
  isInteracting: () => boolean;
  resetInteractionState: () => void;
  dispose: () => void;
}

export interface ScaleDragAnchor {
  startPos: THREE.Vector3;
  startScale: THREE.Vector3;
  min: THREE.Vector3;
}

export function clampGizmoSize(size: number): number {
  return Number.isFinite(size) ? Math.min(1.65, Math.max(0.55, size)) : 0.95;
}

export function buildTransformPayload(
  mesh: THREE.Object3D,
  mode: Exclude<TransformToolMode, 'select'>
): ObjectTransformPayload {
  return {
    id: String(mesh.userData.objectId ?? ''),
    mode,
    position: [mesh.position.x, mesh.position.y, mesh.position.z],
    rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z],
    scale: [mesh.scale.x, mesh.scale.y, mesh.scale.z],
  };
}

export function captureTransformScaleAnchor(
  three: typeof THREE,
  obj: THREE.Object3D,
  boundsScratch: THREE.Box3
): ScaleDragAnchor | null {
  if (!computeLocalObjectBounds(three, obj, boundsScratch)) return null;
  return {
    startPos: obj.position.clone(),
    startScale: obj.scale.clone(),
    min: boundsScratch.min.clone(),
  };
}

export function applyTransformScaleStep(params: {
  activeMesh: THREE.Object3D;
  lastLightScale: number;
  scaleMode: ScaleAccessibilityMode;
  scaleDragAnchor: ScaleDragAnchor | null;
  localShift: THREE.Vector3;
}): number {
  const {activeMesh, lastLightScale, scaleMode, scaleDragAnchor, localShift} = params;
  const isRadiusRig = Boolean(activeMesh.userData.isLight || activeMesh.userData.isCamera);
  if (isRadiusRig && activeMesh.userData.supportsRadiusScale) {
    const dx = Math.abs(activeMesh.scale.x - lastLightScale);
    const dy = Math.abs(activeMesh.scale.y - lastLightScale);
    const dz = Math.abs(activeMesh.scale.z - lastLightScale);
    const chosen =
      dx >= dy && dx >= dz
        ? activeMesh.scale.x
        : dy >= dz
          ? activeMesh.scale.y
          : activeMesh.scale.z;
    const clamped = Math.min(MAX_LIGHT_RADIUS, Math.max(MIN_LIGHT_RADIUS, chosen));
    activeMesh.scale.set(clamped, clamped, clamped);
    return clamped;
  }

  activeMesh.scale.x = Math.min(25, Math.max(0.01, activeMesh.scale.x));
  activeMesh.scale.y = Math.min(25, Math.max(0.01, activeMesh.scale.y));
  activeMesh.scale.z = Math.min(25, Math.max(0.01, activeMesh.scale.z));

  if (scaleMode === 'single' && scaleDragAnchor && !activeMesh.userData.isSubPivot) {
    const dx = activeMesh.scale.x - scaleDragAnchor.startScale.x;
    const dy = activeMesh.scale.y - scaleDragAnchor.startScale.y;
    const dz = activeMesh.scale.z - scaleDragAnchor.startScale.z;
    localShift
      .set(-scaleDragAnchor.min.x * dx, -scaleDragAnchor.min.y * dy, -scaleDragAnchor.min.z * dz)
      .applyQuaternion(activeMesh.quaternion);
    activeMesh.position.copy(scaleDragAnchor.startPos).add(localShift);
  }
  return lastLightScale;
}
