import type * as THREE from 'three';

export interface EdgeBevelController {
  setActive: (active: boolean) => void;
  isDragging: () => boolean;
  resetDrag: () => void;
  dispose: () => void;
}

export function createEdgeBevelController(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  getActiveMesh: () => THREE.Mesh | null;
  isTransformGizmoBusy: () => boolean;
  onDraggingChanged: (dragging: boolean) => void;
  onDragDelta: (normalizedDelta: number) => void;
}): EdgeBevelController {
  const {
    three,
    camera,
    domElement,
    getActiveMesh,
    isTransformGizmoBusy,
    onDraggingChanged,
    onDragDelta,
  } = params;

  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  let active = false;
  let dragState: {
    pointerId: number;
    lastX: number;
    lastY: number;
  } | null = null;

  const onPointerDown = (e: PointerEvent) => {
    if (!active || !e.isPrimary || isTransformGizmoBusy()) return;
    const mesh = getActiveMesh();
    if (!mesh) return;

    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (raycaster.intersectObject(mesh, false).length === 0) return;

    e.stopImmediatePropagation();
    e.preventDefault();
    try {
      domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    dragState = {pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY};
    onDraggingChanged(true);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const dx = e.clientX - dragState.lastX;
    const dy = dragState.lastY - e.clientY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    const delta = (dx + dy * 0.7) / 140;
    if (Math.abs(delta) > 1e-4) {
      onDragDelta(delta);
    }
  };

  const finishDrag = (e: PointerEvent) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    e.stopImmediatePropagation();
    try {
      if (domElement.hasPointerCapture(e.pointerId)) {
        domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    dragState = null;
    onDraggingChanged(false);
  };

  const resetDrag = () => {
    if (!dragState) return;
    dragState = null;
    onDraggingChanged(false);
  };

  domElement.addEventListener('pointerdown', onPointerDown, true);
  domElement.addEventListener('pointermove', onPointerMove, true);
  domElement.addEventListener('pointerup', finishDrag, true);
  domElement.addEventListener('pointercancel', finishDrag, true);
  domElement.addEventListener('lostpointercapture', resetDrag, true);
  window.addEventListener('blur', resetDrag);

  return {
    setActive: (next: boolean) => {
      active = next;
      if (!next) resetDrag();
    },
    isDragging: () => dragState !== null,
    resetDrag,
    dispose: () => {
      domElement.removeEventListener('pointerdown', onPointerDown, true);
      domElement.removeEventListener('pointermove', onPointerMove, true);
      domElement.removeEventListener('pointerup', finishDrag, true);
      domElement.removeEventListener('pointercancel', finishDrag, true);
      domElement.removeEventListener('lostpointercapture', resetDrag, true);
      window.removeEventListener('blur', resetDrag);
      dragState = null;
    },
  };
}
