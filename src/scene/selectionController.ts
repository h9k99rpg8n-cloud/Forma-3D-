import type * as THREE from 'three';
import {createSelectionOutlinesManager, SelectionOutlineStyle} from './selectionOutlines';

export interface SelectionController {
  setEnabled: (enabled: boolean) => void;
  setSubModeActive: (active: boolean) => void;
  setOutlineStyle: (style: Partial<SelectionOutlineStyle>) => void;
  setOpenedGroupId: (groupId: string | null) => void;
  setMultiSelectMode: (active: boolean) => void;
  setMultiSelectedIds: (ids: string[]) => void;
  selectById: (objectId: string | null) => void;
  getSelectedId: () => string | null;
  getSelectedMesh: () => THREE.Object3D | null;
  syncOutline: () => void;
  resetInteractionState: () => void;
  dispose: () => void;
}

function isObjectChainVisible(obj: THREE.Object3D | null): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (!curr.visible) return false;
    curr = curr.parent;
  }
  return true;
}

export function createSelectionController(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  getSelectableMeshes: () => THREE.Mesh[];
  getGroupById?: (groupId: string) => THREE.Group | undefined;
  isGizmoBusy: () => boolean;
  onHighlightLight?: (objectId: string, selected: boolean) => void;
  onTryPickExtra?: (raycaster: THREE.Raycaster) => boolean;
  onSelectChange: (objectId: string | null) => void;
  onRequestRender: () => void;
}): SelectionController {
  const {
    three,
    camera,
    domElement,
    getSelectableMeshes,
    getGroupById,
    isGizmoBusy,
    onHighlightLight,
    onTryPickExtra,
    onSelectChange,
    onRequestRender,
  } = params;
  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  const outlines = createSelectionOutlinesManager({three, onHighlightLight});

  let enabled = true;
  let subModeActive = false;
  let multiSelectMode = false;
  let openedGroupId: string | null = null;
  let multiSelectedIds: string[] = [];
  let selectedId: string | null = null;
  let selectedObj: THREE.Object3D | null = null;

  const activePointers = new Set<number>();
  let multiTouch = false;
  let tapCandidate: {
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    blocked: boolean;
  } | null = null;

  const resolveById = (id: string | null): THREE.Object3D | null => {
    if (!id) return null;
    const mesh = getSelectableMeshes().find((m) => m.userData.objectId === id);
    if (mesh) return mesh;
    return getGroupById?.(id) ?? null;
  };

  const syncOutline = () => {
    outlines.syncPrimary(selectedObj);
    if (multiSelectMode && multiSelectedIds.length > 0) {
      outlines.syncMulti(multiSelectedIds, resolveById);
    }
  };

  const selectById = (objectId: string | null) => {
    const candidate = resolveById(objectId);
    const target = candidate && isObjectChainVisible(candidate) ? candidate : null;

    if (selectedObj === target && selectedId === (target ? objectId : null)) {
      syncOutline();
      return;
    }

    outlines.clearPrimary(selectedId, selectedObj);
    selectedObj = target;
    selectedId = target ? (target.userData.objectId as string) : null;
    if (selectedObj && selectedId) {
      outlines.attachPrimary(selectedId, selectedObj);
    }
    onRequestRender();
  };

  const findHitObjectId = (hitObj: THREE.Object3D | null): string | null => {
    let curr: THREE.Object3D | null = hitObj;
    let ownerMesh: THREE.Object3D | null = null;
    while (curr) {
      if (typeof curr.userData?.objectId === 'string') {
        ownerMesh = curr;
        break;
      }
      curr = curr.parent;
    }
    if (!ownerMesh) return null;
    if (ownerMesh.userData.effectiveLocked) return null;

    const meshId = ownerMesh.userData.objectId as string;
    const groupId = typeof ownerMesh.userData.groupId === 'string' ? ownerMesh.userData.groupId : null;
    if (!multiSelectMode && groupId && openedGroupId !== groupId) {
      const grp = getGroupById?.(groupId);
      if (grp?.userData.effectiveLocked) return null;
      return groupId;
    }
    return meshId;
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

  const finishPointer = (e: PointerEvent, isCancel: boolean) => {
    activePointers.delete(e.pointerId);
    const candidate = tapCandidate;
    if (candidate && candidate.pointerId === e.pointerId) tapCandidate = null;

    const wasMultiTouch = multiTouch;
    if (activePointers.size === 0) multiTouch = false;

    if (
      isCancel || !enabled || subModeActive || wasMultiTouch ||
      !candidate || candidate.pointerId !== e.pointerId || candidate.blocked || isGizmoBusy()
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
    if (onTryPickExtra?.(raycaster)) {
      return;
    }
    const visibleMeshes = getSelectableMeshes().filter((mesh) => isObjectChainVisible(mesh));
    const hits = raycaster.intersectObjects(visibleMeshes, true);

    let hitId: string | null = null;
    for (const hit of hits) {
      const candidateId = findHitObjectId(hit.object);
      if (candidateId) {
        hitId = candidateId;
        break;
      }
    }

    if (multiSelectMode) {
      if (hitId) onSelectChange(hitId);
      return;
    }

    if (hitId !== selectedId) {
      selectById(hitId);
      onSelectChange(hitId);
    }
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

  const dispose = () => {
    domElement.removeEventListener('pointerdown', onPointerDown);
    domElement.removeEventListener('pointermove', onPointerMove);
    domElement.removeEventListener('pointerup', onPointerUp);
    domElement.removeEventListener('pointercancel', onPointerCancel);
    domElement.removeEventListener('lostpointercapture', resetTouches);
    window.removeEventListener('blur', resetTouches);
    resetTouches();
    outlines.clearPrimary(selectedId, selectedObj);
    outlines.dispose();
    selectedObj = null;
    selectedId = null;
  };

  return {
    setEnabled: (nextEnabled: boolean) => {
      enabled = nextEnabled;
      if (!nextEnabled) {
        resetTouches();
      }
    },
    resetInteractionState: resetTouches,
    setSubModeActive: (active: boolean) => {
      subModeActive = active;
      if (active) tapCandidate = null;
      outlines.setSubModeSuppressed(active, selectedObj);
      onRequestRender();
    },
    setOutlineStyle: (style: Partial<SelectionOutlineStyle>) => {
      outlines.setStyle(style, selectedObj);
      onRequestRender();
    },
    setOpenedGroupId: (groupId: string | null) => {
      openedGroupId = groupId;
    },
    setMultiSelectMode: (active: boolean) => {
      multiSelectMode = active;
      if (!active) {
        multiSelectedIds = [];
        outlines.clearMulti();
      } else {
        outlines.syncMulti(multiSelectedIds, resolveById);
      }
      onRequestRender();
    },
    setMultiSelectedIds: (ids: string[]) => {
      multiSelectedIds = ids;
      if (multiSelectMode) {
        outlines.syncMulti(ids, resolveById);
        onRequestRender();
      }
    },
    selectById,
    getSelectedId: () => selectedId,
    getSelectedMesh: () => selectedObj,
    syncOutline,
    dispose,
  };
}
