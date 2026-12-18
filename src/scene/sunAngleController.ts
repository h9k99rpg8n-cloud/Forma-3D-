import type * as THREE from 'three';
import {clampNumber, MAX_SUN_ANGLE, MIN_SUN_ANGLE} from './transformMath';

export interface SunAngleController {
  setEnabled: (enabled: boolean) => void;
  isDragging: () => boolean;
  resetDrag: () => void;
  dispose: () => void;
}

export function createSunAngleController(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  getSelectedLightId: () => string | null;
  getSunAngleHandles: () => THREE.Mesh[];
  getSunAngleValue: (id: string) => number;
  isTransformGizmoBusy: () => boolean;
  onDraggingChanged: (dragging: boolean) => void;
  onSunAngleLive: (objectId: string, sunAngle: number) => void;
  onSunAngleCommit: (objectId: string, sunAngle: number) => void;
}): SunAngleController {
  const {
    three,
    camera,
    domElement,
    getSelectedLightId,
    getSunAngleHandles,
    getSunAngleValue,
    isTransformGizmoBusy,
    onDraggingChanged,
    onSunAngleLive,
    onSunAngleCommit,
  } = params;

  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  let enabled = true;
  let dragState: {
    pointerId: number;
    objectId: string;
    startX: number;
    startY: number;
    startAngle: number;
    latestAngle: number;
  } | null = null;

  const onPointerDown = (e: PointerEvent) => {
    if (!enabled || !e.isPrimary || isTransformGizmoBusy()) return;
    const selectedId = getSelectedLightId();
    if (!selectedId) return;
    const handles = getSunAngleHandles().filter(
      (h) => h.userData.sunAngleHandle === selectedId
    );
    if (handles.length === 0) return;

    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    const hits = raycaster.intersectObjects(handles, false);
    if (hits.length === 0) return;

    e.stopImmediatePropagation();
    e.preventDefault();
    try {
      domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is rejected
    }

    const startAngle = getSunAngleValue(selectedId);
    dragState = {
      pointerId: e.pointerId,
      objectId: selectedId,
      startX: e.clientX,
      startY: e.clientY,
      startAngle,
      latestAngle: startAngle,
    };
    onDraggingChanged(true);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const dx = e.clientX - dragState.startX;
    const dy = dragState.startY - e.clientY;
    const delta = (dx + dy * 0.65) * 0.22;
    const nextAngle = clampNumber(
      dragState.startAngle + delta,
      MIN_SUN_ANGLE,
      MAX_SUN_ANGLE,
      1
    );
    dragState.latestAngle = nextAngle;
    onSunAngleLive(dragState.objectId, nextAngle);
  };

  const finishDrag = (e: PointerEvent, cancelled: boolean) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    e.stopImmediatePropagation();
    try {
      if (domElement.hasPointerCapture(e.pointerId)) {
        domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    const {objectId, startAngle, latestAngle} = dragState;
    dragState = null;
    onDraggingChanged(false);
    if (cancelled) {
      onSunAngleLive(objectId, startAngle);
    } else {
      onSunAngleCommit(objectId, latestAngle);
    }
  };

  const onPointerUp = (e: PointerEvent) => finishDrag(e, false);
  const onPointerCancel = (e: PointerEvent) => finishDrag(e, true);
  const resetDrag = () => {
    if (!dragState) return;
    const {objectId, startAngle} = dragState;
    dragState = null;
    onDraggingChanged(false);
    onSunAngleLive(objectId, startAngle);
  };

  domElement.addEventListener('pointerdown', onPointerDown, true);
  domElement.addEventListener('pointermove', onPointerMove, true);
  domElement.addEventListener('pointerup', onPointerUp, true);
  domElement.addEventListener('pointercancel', onPointerCancel, true);
  domElement.addEventListener('lostpointercapture', resetDrag, true);
  window.addEventListener('blur', resetDrag);

  return {
    setEnabled: (next: boolean) => {
      enabled = next;
      if (!next) resetDrag();
    },
    isDragging: () => dragState !== null,
    resetDrag,
    dispose: () => {
      domElement.removeEventListener('pointerdown', onPointerDown, true);
      domElement.removeEventListener('pointermove', onPointerMove, true);
      domElement.removeEventListener('pointerup', onPointerUp, true);
      domElement.removeEventListener('pointercancel', onPointerCancel, true);
      domElement.removeEventListener('lostpointercapture', resetDrag, true);
      window.removeEventListener('blur', resetDrag);
      dragState = null;
    },
  };
}
