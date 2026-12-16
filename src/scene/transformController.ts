import type * as THREE from 'three';
import type {
  TransformControls as TransformControlsType,
  TransformControlsGizmo,
} from 'three/addons/controls/TransformControls.js';
import {ScaleAccessibilityMode, TransformToolMode} from '../types/forma';
import {computeLocalObjectBounds} from './selectionOutlines';
import {widenTouchPickers} from './transformGizmoSetup';
import {DEFAULT_LIGHT_RADIUS, MAX_LIGHT_RADIUS, MIN_LIGHT_RADIUS} from './transformMath';

export interface ObjectTransformPayload {
  id: string;
  mode: Exclude<TransformToolMode, 'select'>;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface TransformController {
  setEnabled: (enabled: boolean) => void;
  setScaleMode: (mode: ScaleAccessibilityMode) => void;
  setModeAndTarget: (tool: TransformToolMode, target: THREE.Object3D | null) => void;
  isInteracting: () => boolean;
  dispose: () => void;
}

interface ScaleDragAnchor {
  startPos: THREE.Vector3;
  startScale: THREE.Vector3;
  min: THREE.Vector3;
}

export function createTransformController(params: {
  three: typeof THREE;
  TransformControlsCtor: typeof TransformControlsType;
  scene: THREE.Scene;
  camera: THREE.Camera;
  domElement: HTMLElement;
  initialScaleMode?: ScaleAccessibilityMode;
  onDraggingChanged: (dragging: boolean) => void;
  onObjectChanged: (mesh: THREE.Mesh) => void;
  onTransformLive?: (payload: ObjectTransformPayload) => void;
  onTransformCommit: (payload: ObjectTransformPayload) => void;
  onSubDragStart?: () => void;
  onSubPivotChanged?: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onSubDragEnd?: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onRequestRender: () => void;
}): TransformController {
  const {
    three,
    TransformControlsCtor,
    scene,
    camera,
    domElement,
    initialScaleMode = 'both',
    onDraggingChanged,
    onObjectChanged,
    onTransformLive,
    onTransformCommit,
    onSubDragStart,
    onSubPivotChanged,
    onSubDragEnd,
    onRequestRender,
  } = params;

  const controls = new TransformControlsCtor(camera, domElement);
  controls.setColors('#EF4444', '#22C55E', '#3B82F6', '#FBBF24');
  controls.showXY = false;
  controls.showYZ = false;
  controls.showXZ = false;
  controls.showXYZE = false;
  controls.showE = false;
  controls.setSize(0.95);
  controls.setSpace('world');
  controls.enabled = false;

  const helper = controls.getHelper();
  const gizmoChild = helper.children.find(
    (child) => (child as TransformControlsGizmo).isTransformControlsGizmo
  ) as TransformControlsGizmo | undefined;
  if (gizmoChild) {
    widenTouchPickers(three, gizmoChild);
  }
  scene.add(helper);

  let interactable = true;
  let scaleMode: ScaleAccessibilityMode = initialScaleMode;
  let activeTool: TransformToolMode = 'select';
  let activeMesh: THREE.Object3D | null = null;
  let lastDragEndTime = 0;
  let lastLightScale = DEFAULT_LIGHT_RADIUS;
  let scaleDragAnchor: ScaleDragAnchor | null = null;
  const localShift = new three.Vector3();

  const buildPayload = (
    mesh: THREE.Object3D,
    mode: Exclude<TransformToolMode, 'select'>
  ): ObjectTransformPayload => ({
    id: String(mesh.userData.objectId ?? ''),
    mode,
    position: [mesh.position.x, mesh.position.y, mesh.position.z],
    rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z],
    scale: [mesh.scale.x, mesh.scale.y, mesh.scale.z],
  });

  const tempGroupBounds = new three.Box3();
  const applyModeAndAttachment = () => {
    const isRadiusRig = Boolean(activeMesh?.userData.isLight || activeMesh?.userData.isCamera);
    const scaleBlockedForLight =
      activeTool === 'scale' &&
      isRadiusRig &&
      !activeMesh?.userData.supportsRadiusScale;
    const isLocked = Boolean(activeMesh?.userData.effectiveLocked);

    if (!interactable || activeTool === 'select' || !activeMesh || scaleBlockedForLight || isLocked) {
      controls.detach();
      controls.enabled = false;
      onRequestRender();
      return;
    }

    lastLightScale = activeMesh.scale.x || DEFAULT_LIGHT_RADIUS;
    const modeMap: Record<Exclude<TransformToolMode, 'select'>, 'translate' | 'rotate' | 'scale'> = {
      move: 'translate',
      rotate: 'rotate',
      scale: 'scale',
    };
    controls.setMode(modeMap[activeTool]);
    controls.enabled = true;
    controls.attach(activeMesh);
    onRequestRender();
  };

  const captureScaleAnchor = (obj: THREE.Object3D) => {
    if (!computeLocalObjectBounds(three, obj, tempGroupBounds)) return null;
    return {
      startPos: obj.position.clone(),
      startScale: obj.scale.clone(),
      min: tempGroupBounds.min.clone(),
    };
  };

  const handleDraggingChanged = (event: {value: unknown}) => {
    const dragging = Boolean(event.value);
    if (dragging && activeMesh) {
      if (activeMesh.userData.isSubPivot) {
        scaleDragAnchor = null;
        onSubDragStart?.();
      } else {
        lastLightScale = activeMesh.scale.x || DEFAULT_LIGHT_RADIUS;
        const isRadiusRig = Boolean(activeMesh.userData.isLight || activeMesh.userData.isCamera);
        scaleDragAnchor =
          activeTool === 'scale' && !isRadiusRig
            ? captureScaleAnchor(activeMesh)
            : null;
      }
    }
    onDraggingChanged(dragging);
    if (!dragging) {
      scaleDragAnchor = null;
      lastDragEndTime = performance.now();
      if (
        activeMesh &&
        activeTool !== 'select' &&
        !activeMesh.userData.isCutPlane &&
        !activeMesh.userData.isMirrorPlane
      ) {
        if (activeMesh.userData.isSubPivot) {
          onSubDragEnd?.(activeTool);
        } else {
          onTransformCommit(buildPayload(activeMesh, activeTool));
        }
      }
    }
    onRequestRender();
  };

  const handleObjectChange = () => {
    if (!activeMesh) return;
    if (activeMesh.userData.isCutPlane || activeMesh.userData.isMirrorPlane) {
      onRequestRender();
      return;
    }
    if (controls.mode === 'scale') {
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
        lastLightScale = clamped;
        activeMesh.scale.set(clamped, clamped, clamped);
      } else {
        activeMesh.scale.x = Math.min(25, Math.max(0.01, activeMesh.scale.x));
        activeMesh.scale.y = Math.min(25, Math.max(0.01, activeMesh.scale.y));
        activeMesh.scale.z = Math.min(25, Math.max(0.01, activeMesh.scale.z));

        if (
          scaleMode === 'single' &&
          scaleDragAnchor &&
          !activeMesh.userData.isSubPivot
        ) {
          const dx = activeMesh.scale.x - scaleDragAnchor.startScale.x;
          const dy = activeMesh.scale.y - scaleDragAnchor.startScale.y;
          const dz = activeMesh.scale.z - scaleDragAnchor.startScale.z;
          localShift
            .set(
              -scaleDragAnchor.min.x * dx,
              -scaleDragAnchor.min.y * dy,
              -scaleDragAnchor.min.z * dz
            )
            .applyQuaternion(activeMesh.quaternion);
          activeMesh.position.copy(scaleDragAnchor.startPos).add(localShift);
        }
      }
    }
    if (activeMesh.userData.isSubPivot) {
      if (activeTool !== 'select') onSubPivotChanged?.(activeTool);
      onRequestRender();
      return;
    }
    onObjectChanged(activeMesh as THREE.Mesh);
    if (onTransformLive && activeTool !== 'select') {
      onTransformLive(buildPayload(activeMesh, activeTool));
    }
    onRequestRender();
  };

  const handleChange = () => {
    onRequestRender();
  };

  const handlePointerCancel = () => {
    scaleDragAnchor = null;
    if (controls.dragging) {
      controls.reset();
      onDraggingChanged(false);
    }
  };

  controls.addEventListener('dragging-changed', handleDraggingChanged);
  controls.addEventListener('objectChange', handleObjectChange);
  controls.addEventListener('change', handleChange);
  domElement.addEventListener('pointercancel', handlePointerCancel);

  const dispose = () => {
    domElement.removeEventListener('pointercancel', handlePointerCancel);
    controls.removeEventListener('dragging-changed', handleDraggingChanged);
    controls.removeEventListener('objectChange', handleObjectChange);
    controls.removeEventListener('change', handleChange);
    controls.detach();
    scene.remove(helper);
    controls.dispose();
    activeMesh = null;
    scaleDragAnchor = null;
  };

  return {
    setEnabled: (enabled: boolean) => {
      interactable = enabled;
      if (!enabled && controls.dragging) {
        scaleDragAnchor = null;
        controls.reset();
        onDraggingChanged(false);
      }
      applyModeAndAttachment();
    },
    setScaleMode: (mode: ScaleAccessibilityMode) => {
      scaleMode = mode;
    },
    setModeAndTarget: (tool: TransformToolMode, mesh: THREE.Object3D | null) => {
      if (controls.dragging) {
        scaleDragAnchor = null;
        controls.reset();
        onDraggingChanged(false);
      }
      activeTool = tool;
      activeMesh = mesh;
      applyModeAndAttachment();
    },
    isInteracting: () =>
      controls.dragging ||
      controls.axis !== null ||
      performance.now() - lastDragEndTime < 140,
    dispose,
  };
}
