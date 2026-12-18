import type * as THREE from 'three';
import {SelectionSubMode, SubElementTarget} from '../types/forma';
import {EditableMeshTopology} from './editableMeshGeometry';
import {pickSubElementTarget} from './subElementPicking';

export function bindSubElementTapPicker(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  isActive: () => boolean;
  isGizmoBusy: () => boolean;
  getSubMode: () => SelectionSubMode;
  getActiveMesh: () => THREE.Mesh | null;
  getOverlayHandles: () => {
    vertexMesh: THREE.InstancedMesh | null;
    edgeLines: THREE.LineSegments | null;
  };
  onPick: (target: SubElementTarget | null) => void;
}) {
  const {
    three,
    camera,
    domElement,
    isActive,
    isGizmoBusy,
    getSubMode,
    getActiveMesh,
    getOverlayHandles,
    onPick,
  } = params;

  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  const activePointers = new Set<number>();
  let multiTouch = false;
  let tapCandidate: {
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    blocked: boolean;
  } | null = null;

  const onPointerDown = (e: PointerEvent) => {
    activePointers.add(e.pointerId);
    if (!isActive() || getSubMode() === 'object' || !getActiveMesh()) {
      tapCandidate = null;
      return;
    }
    if (activePointers.size > 1 || !e.isPrimary) {
      multiTouch = true;
      tapCandidate = null;
      return;
    }
    tapCandidate = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      blocked: isGizmoBusy(),
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (isGizmoBusy() || multiTouch) {
      if (tapCandidate) tapCandidate.blocked = true;
      return;
    }
    if (!tapCandidate || tapCandidate.pointerId !== e.pointerId) return;
    if (
      Math.hypot(e.clientX - tapCandidate.startX, e.clientY - tapCandidate.startY) >
      9
    ) {
      tapCandidate.blocked = true;
    }
  };

  const finishPointer = (e: PointerEvent, isCancel: boolean) => {
    activePointers.delete(e.pointerId);
    const candidate = tapCandidate;
    if (candidate && candidate.pointerId === e.pointerId) tapCandidate = null;
    const wasMulti = multiTouch;
    if (activePointers.size === 0) multiTouch = false;

    const activeMesh = getActiveMesh();
    const subMode = getSubMode();
    if (
      isCancel ||
      !isActive() ||
      subMode === 'object' ||
      !activeMesh ||
      wasMulti ||
      !candidate ||
      candidate.pointerId !== e.pointerId ||
      candidate.blocked ||
      isGizmoBusy()
    ) {
      return;
    }
    if (performance.now() - candidate.startTime > 450) return;
    if (
      Math.hypot(e.clientX - candidate.startX, e.clientY - candidate.startY) > 9
    ) {
      return;
    }

    const topo = activeMesh.userData.topology as EditableMeshTopology | undefined;
    const rect = domElement.getBoundingClientRect();
    if (!topo || rect.width <= 0 || rect.height <= 0) return;

    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    const {vertexMesh, edgeLines} = getOverlayHandles();
    const target = pickSubElementTarget({
      three,
      raycaster,
      camera,
      subMode,
      activeMesh,
      topology: topo,
      vertexMesh,
      edgeLines,
      clientX: e.clientX,
      clientY: e.clientY,
      rect,
    });
    onPick(target);
  };

  const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);
  const resetTouches = () => {
    activePointers.clear();
    multiTouch = false;
    tapCandidate = null;
  };

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('pointercancel', onPointerCancel);
  domElement.addEventListener('lostpointercapture', resetTouches);
  window.addEventListener('blur', resetTouches);

  return {
    resetTouches,
    dispose: () => {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerUp);
      domElement.removeEventListener('pointercancel', onPointerCancel);
      domElement.removeEventListener('lostpointercapture', resetTouches);
      window.removeEventListener('blur', resetTouches);
      resetTouches();
    },
  };
}
