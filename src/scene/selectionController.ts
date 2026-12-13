import type * as THREE from 'three';

export interface SelectionController {
  setEnabled: (enabled: boolean) => void;
  setSubModeActive: (active: boolean) => void;
  setOutlineVisible: (visible: boolean) => void;
  selectById: (objectId: string | null) => void;
  getSelectedId: () => string | null;
  getSelectedMesh: () => THREE.Mesh | null;
  syncOutline: () => void;
  dispose: () => void;
}

export function createSelectionController(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  getSelectableMeshes: () => THREE.Mesh[];
  isGizmoBusy: () => boolean;
  onHighlightLight?: (objectId: string, selected: boolean) => void;
  onSelectChange: (objectId: string | null) => void;
  onRequestRender: () => void;
}): SelectionController {
  const {
    three,
    camera,
    domElement,
    getSelectableMeshes,
    isGizmoBusy,
    onHighlightLight,
    onSelectChange,
    onRequestRender,
  } = params;

  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();

  const outlineSolidMat = new three.MeshBasicMaterial({
    color: '#FB923C',
    side: three.BackSide,
    toneMapped: false,
  });
  const outlineLineMat = new three.LineBasicMaterial({
    color: '#FB923C',
    toneMapped: false,
  });

  const basePlaneGeo = new three.PlaneGeometry(2.2, 2.2);
  basePlaneGeo.rotateX(-Math.PI / 2);
  const planeOutlineGeo = new three.EdgesGeometry(basePlaneGeo, 20);
  basePlaneGeo.dispose();

  let enabled = true;
  let subModeActive = false;
  let outlineVisible = true;
  let selectedId: string | null = null;
  let selectedMesh: THREE.Mesh | null = null;
  let outlineObj: THREE.Object3D | null = null;

  const activePointers = new Set<number>();
  let multiTouch = false;
  let tapCandidate: {
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    blocked: boolean;
  } | null = null;

  const clearOutline = () => {
    if (selectedId && selectedMesh?.userData.isLight) {
      onHighlightLight?.(selectedId, false);
    }
    if (selectedMesh && outlineObj && outlineObj.parent === selectedMesh) {
      selectedMesh.remove(outlineObj);
    }
    outlineObj = null;
  };

  const syncOutline = () => {
    if (!selectedMesh || !outlineObj) return;
    if (outlineObj instanceof three.Mesh && outlineObj.geometry !== selectedMesh.geometry) {
      outlineObj.geometry = selectedMesh.geometry;
    }
    if (selectedMesh.userData.kind === 'plane') {
      outlineObj.scale.set(1.02, 1, 1.02);
      return;
    }
    const sx = Math.max(0.15, Math.abs(selectedMesh.scale.x) || 1);
    const sy = Math.max(0.15, Math.abs(selectedMesh.scale.y) || 1);
    const sz = Math.max(0.15, Math.abs(selectedMesh.scale.z) || 1);
    outlineObj.scale.set(
      1 + Math.min(0.28, 0.045 / sx),
      1 + Math.min(0.28, 0.045 / sy),
      1 + Math.min(0.28, 0.045 / sz)
    );
  };

  const selectById = (objectId: string | null) => {
    const meshes = getSelectableMeshes();
    const candidate =
      objectId ? meshes.find((m) => m.userData.objectId === objectId) ?? null : null;
    const target = candidate && candidate.visible ? candidate : null;

    if (selectedMesh === target && selectedId === (target ? objectId : null)) {
      syncOutline();
      return;
    }

    clearOutline();
    selectedMesh = target;
    selectedId = target ? (target.userData.objectId as string) : null;

    if (selectedMesh) {
      if (selectedMesh.userData.isLight && selectedId) {
        onHighlightLight?.(selectedId, true);
      } else if (selectedMesh.userData.kind === 'plane') {
        const lines = new three.LineSegments(planeOutlineGeo, outlineLineMat);
        lines.raycast = () => {};
        lines.visible = outlineVisible;
        lines.userData.isSelectionOutline = true;
        outlineObj = lines;
        selectedMesh.add(outlineObj);
        syncOutline();
      } else {
        const hull = new three.Mesh(selectedMesh.geometry, outlineSolidMat);
        hull.raycast = () => {};
        hull.visible = outlineVisible;
        hull.userData.isSelectionOutline = true;
        outlineObj = hull;
        selectedMesh.add(outlineObj);
        syncOutline();
      }
    }

    onRequestRender();
  };

  const onPointerDown = (e: PointerEvent) => {
    activePointers.add(e.pointerId);
    if (!enabled || subModeActive) {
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
    if (Math.hypot(e.clientX - tapCandidate.startX, e.clientY - tapCandidate.startY) > 9) {
      tapCandidate.blocked = true;
    }
  };

  const extractObjectId = (obj: THREE.Object3D | null): string | null => {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (typeof curr.userData?.objectId === 'string') {
        return curr.userData.objectId as string;
      }
      curr = curr.parent;
    }
    return null;
  };

  const finishPointer = (e: PointerEvent, isCancel: boolean) => {
    activePointers.delete(e.pointerId);
    const candidate = tapCandidate;
    if (candidate && candidate.pointerId === e.pointerId) {
      tapCandidate = null;
    }

    const wasMultiTouch = multiTouch;
    if (activePointers.size === 0) {
      multiTouch = false;
    }

    if (
      isCancel ||
      !enabled ||
      subModeActive ||
      wasMultiTouch ||
      !candidate ||
      candidate.pointerId !== e.pointerId ||
      candidate.blocked ||
      isGizmoBusy()
    ) {
      return;
    }

    const elapsed = performance.now() - candidate.startTime;
    const dist = Math.hypot(e.clientX - candidate.startX, e.clientY - candidate.startY);
    if (elapsed > 450 || dist > 9) return;

    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(ndc, camera);
    const visibleMeshes = getSelectableMeshes().filter((mesh) => mesh.visible);
    const hits = raycaster.intersectObjects(visibleMeshes, true);
    const hitId = hits.length > 0 ? extractObjectId(hits[0].object) : null;

    if (hitId !== selectedId) {
      selectById(hitId);
      onSelectChange(hitId);
    }
  };

  const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('pointercancel', onPointerCancel);

  const dispose = () => {
    domElement.removeEventListener('pointerdown', onPointerDown);
    domElement.removeEventListener('pointermove', onPointerMove);
    domElement.removeEventListener('pointerup', onPointerUp);
    domElement.removeEventListener('pointercancel', onPointerCancel);
    activePointers.clear();
    multiTouch = false;
    tapCandidate = null;
    clearOutline();
    planeOutlineGeo.dispose();
    outlineSolidMat.dispose();
    outlineLineMat.dispose();
    selectedMesh = null;
    selectedId = null;
  };

  return {
    setEnabled: (nextEnabled: boolean) => {
      enabled = nextEnabled;
      if (!nextEnabled) {
        activePointers.clear();
        multiTouch = false;
        tapCandidate = null;
      }
    },
    setSubModeActive: (active: boolean) => {
      subModeActive = active;
      if (active) {
        tapCandidate = null;
      }
    },
    setOutlineVisible: (visible: boolean) => {
      outlineVisible = visible;
      if (outlineObj) {
        outlineObj.visible = visible;
      }
      onRequestRender();
    },
    selectById,
    getSelectedId: () => selectedId,
    getSelectedMesh: () => selectedMesh,
    syncOutline,
    dispose,
  };
}
