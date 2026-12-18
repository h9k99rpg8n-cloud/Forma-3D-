import type * as THREE from 'three';
import type {
  TransformControls as TransformControlsType,
  TransformControlsGizmo,
} from 'three/addons/controls/TransformControls.js';
import {ScaleAccessibilityMode, TransformToolMode} from '../types/forma';
import {
  applyTransformScaleStep,
  buildTransformPayload,
  captureTransformScaleAnchor,
  clampGizmoSize,
  ObjectTransformPayload,
  ScaleDragAnchor,
  TransformController,
} from './transformControllerHelpers';
import {widenTouchPickers} from './transformGizmoSetup';
import {DEFAULT_LIGHT_RADIUS} from './transformMath';

export type {ObjectTransformPayload, TransformController};

export function createTransformController(params: {
  three: typeof THREE;
  TransformControlsCtor: typeof TransformControlsType;
  scene: THREE.Scene;
  camera: THREE.Camera;
  domElement: HTMLElement;
  initialScaleMode?: ScaleAccessibilityMode;
  initialGizmosVisible?: boolean;
  initialGizmoSize?: number;
  onDraggingChanged: (dragging: boolean) => void;
  onObjectChanged: (mesh: THREE.Mesh) => void;
  onTransformLive?: (payload: ObjectTransformPayload) => void;
  onTransformCommit: (payload: ObjectTransformPayload) => void;
  onSubDragStart?: () => void;
  onSubPivotChanged?: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onSubDragEnd?: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onBoneDragStart?: () => void;
  onBonePivotChanged?: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onBoneDragEnd?: () => void;
  onRequestRender: () => void;
}): TransformController {
  const {
    three, TransformControlsCtor, scene, camera, domElement,
    initialScaleMode = 'both', initialGizmosVisible = true, initialGizmoSize = 0.95,
    onDraggingChanged, onObjectChanged, onTransformLive, onTransformCommit,
    onSubDragStart, onSubPivotChanged, onSubDragEnd,
    onBoneDragStart, onBonePivotChanged, onBoneDragEnd, onRequestRender,
  } = params;

  const controls = new TransformControlsCtor(camera, domElement);
  controls.setColors('#EF4444', '#22C55E', '#3B82F6', '#FBBF24');
  controls.showXY = false;
  controls.showYZ = false;
  controls.showXZ = false;
  controls.showXYZE = false;
  controls.showE = false;
  controls.setSize(clampGizmoSize(initialGizmoSize));
  controls.setSpace('world');
  controls.enabled = false;

  const helper = controls.getHelper();
  helper.renderOrder = 10000;
  const gizmoChild = helper.children.find(
    (child) => (child as TransformControlsGizmo).isTransformControlsGizmo
  ) as TransformControlsGizmo | undefined;
  if (gizmoChild) {
    widenTouchPickers(three, gizmoChild);
  }
  scene.add(helper);

  let interactable = true;
  let gizmosVisible = initialGizmosVisible;
  let scaleMode: ScaleAccessibilityMode = initialScaleMode;
  let activeTool: TransformToolMode = 'select';
  let activeMesh: THREE.Object3D | null = null;
  let lastDragEndTime = 0;
  let lastLightScale = DEFAULT_LIGHT_RADIUS;
  let scaleDragAnchor: ScaleDragAnchor | null = null;
  const localShift = new three.Vector3();
  const tempGroupBounds = new three.Box3();

  const applyModeAndAttachment = () => {
    const isRadiusRig = Boolean(activeMesh?.userData.isLight || activeMesh?.userData.isCamera);
    const scaleBlockedForLight =
      activeTool === 'scale' && isRadiusRig && !activeMesh?.userData.supportsRadiusScale;
    const isLocked = Boolean(activeMesh?.userData.effectiveLocked);

    if (
      !gizmosVisible || !interactable || activeTool === 'select' ||
      !activeMesh || scaleBlockedForLight || isLocked
    ) {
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

  const handleDraggingChanged = (event: {value: unknown}) => {
    const dragging = Boolean(event.value);
    if (dragging && activeMesh) {
      if (activeMesh.userData.isBonePivot) {
        scaleDragAnchor = null;
        onBoneDragStart?.();
      } else if (activeMesh.userData.isSubPivot) {
        scaleDragAnchor = null;
        onSubDragStart?.();
      } else {
        lastLightScale = activeMesh.scale.x || DEFAULT_LIGHT_RADIUS;
        const isRadiusRig = Boolean(activeMesh.userData.isLight || activeMesh.userData.isCamera);
        scaleDragAnchor =
          activeTool === 'scale' && !isRadiusRig
            ? captureTransformScaleAnchor(three, activeMesh, tempGroupBounds)
            : null;
      }
    }
    onDraggingChanged(dragging);
    if (!dragging) {
      scaleDragAnchor = null;
      lastDragEndTime = performance.now();
      if (
        activeMesh && activeTool !== 'select' &&
        !activeMesh.userData.isCutPlane && !activeMesh.userData.isMirrorPlane
      ) {
        if (activeMesh.userData.isBonePivot) onBoneDragEnd?.();
        else if (activeMesh.userData.isSubPivot) onSubDragEnd?.(activeTool);
        else onTransformCommit(buildTransformPayload(activeMesh, activeTool));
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
      lastLightScale = applyTransformScaleStep({
        activeMesh, lastLightScale, scaleMode, scaleDragAnchor, localShift,
      });
    }
    if (activeMesh.userData.isBonePivot) {
      if (activeTool !== 'select') onBonePivotChanged?.(activeTool);
      onRequestRender();
      return;
    }
    if (activeMesh.userData.isSubPivot) {
      if (activeTool !== 'select') onSubPivotChanged?.(activeTool);
      onRequestRender();
      return;
    }
    onObjectChanged(activeMesh as THREE.Mesh);
    if (onTransformLive && activeTool !== 'select') {
      onTransformLive(buildTransformPayload(activeMesh, activeTool));
    }
    onRequestRender();
  };

  const handleChange = () => onRequestRender();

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
  domElement.addEventListener('lostpointercapture', handlePointerCancel);
  window.addEventListener('blur', handlePointerCancel);

  const dispose = () => {
    domElement.removeEventListener('pointercancel', handlePointerCancel);
    domElement.removeEventListener('lostpointercapture', handlePointerCancel);
    window.removeEventListener('blur', handlePointerCancel);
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
    setGizmosVisible: (visible: boolean) => {
      gizmosVisible = visible;
      if (!visible && controls.dragging) {
        scaleDragAnchor = null;
        controls.reset();
        onDraggingChanged(false);
      }
      applyModeAndAttachment();
    },
    setGizmoSize: (size: number) => {
      controls.setSize(clampGizmoSize(size));
      onRequestRender();
    },
    setScaleMode: (mode: ScaleAccessibilityMode) => { scaleMode = mode; },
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
      controls.dragging || controls.axis !== null || performance.now() - lastDragEndTime < 140,
    resetInteractionState: handlePointerCancel,
    dispose,
  };
}
