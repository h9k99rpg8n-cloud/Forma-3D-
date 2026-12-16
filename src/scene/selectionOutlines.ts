import type * as THREE from 'three';

let scratchChildBox: THREE.Box3 | null = null;
let scratchRelMatrix: THREE.Matrix4 | null = null;
let scratchInvParent: THREE.Matrix4 | null = null;

export function computeLocalObjectBounds(
  three: typeof THREE,
  obj: THREE.Object3D,
  outBox: THREE.Box3
): boolean {
  outBox.makeEmpty();
  if ((obj as THREE.Mesh).isMesh) {
    const geo = (obj as THREE.Mesh).geometry;
    if (!geo) return false;
    geo.computeBoundingBox();
    if (!geo.boundingBox || geo.boundingBox.isEmpty()) return false;
    outBox.copy(geo.boundingBox);
    return true;
  }

  const childBox = (scratchChildBox ??= new three.Box3());
  const relMatrix = (scratchRelMatrix ??= new three.Matrix4());
  const invParent = (scratchInvParent ??= new three.Matrix4());
  obj.updateMatrixWorld(true);
  invParent.copy(obj.matrixWorld).invert();

  let hasAny = false;
  obj.traverse((child) => {
    if (child === obj || child.userData.isSelectionOutline) return;
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox || mesh.geometry.boundingBox.isEmpty()) return;
    relMatrix.multiplyMatrices(invParent, mesh.matrixWorld);
    childBox.copy(mesh.geometry.boundingBox).applyMatrix4(relMatrix);
    outBox.union(childBox);
    hasAny = true;
  });
  return hasAny;
}

export function createSelectionOutlinesManager(params: {
  three: typeof THREE;
  onHighlightLight?: (objectId: string, selected: boolean) => void;
}) {
  const {three, onHighlightLight} = params;
  const outlineSolidMat = new three.MeshBasicMaterial({
    color: '#FB923C',
    side: three.BackSide,
    toneMapped: false,
  });
  const outlineLineMat = new three.LineBasicMaterial({
    color: '#FB923C',
    toneMapped: false,
  });
  const multiLineMat = new three.LineBasicMaterial({
    color: '#F59E0B',
    toneMapped: false,
  });

  const unitBoxGeo = new three.BoxGeometry(1, 1, 1);
  const unitBoxEdgesGeo = new three.EdgesGeometry(unitBoxGeo);
  unitBoxGeo.dispose();

  const tempBox = new three.Box3();
  const boxSize = new three.Vector3();
  const boxCenter = new three.Vector3();
  const multiBoxes = new Map<string, {owner: THREE.Object3D; lines: THREE.LineSegments}>();

  let outlineVisible = true;
  let outlineObj: THREE.Object3D | null = null;
  let bboxObj: THREE.LineSegments | null = null;

  const fitBoxHelper = (obj: THREE.Object3D, lines: THREE.LineSegments) => {
    if (!computeLocalObjectBounds(three, obj, tempBox)) {
      lines.visible = false;
      return;
    }
    lines.visible = outlineVisible;
    tempBox.getSize(boxSize);
    tempBox.getCenter(boxCenter);
    const padX = 0.035 / Math.max(0.15, Math.abs(obj.scale.x) || 1);
    const padY = 0.035 / Math.max(0.15, Math.abs(obj.scale.y) || 1);
    const padZ = 0.035 / Math.max(0.15, Math.abs(obj.scale.z) || 1);
    lines.position.copy(boxCenter);
    lines.scale.set(
      Math.max(0.03, boxSize.x + padX),
      Math.max(0.03, boxSize.y + padY),
      Math.max(0.03, boxSize.z + padZ)
    );
  };

  const clearPrimary = (selectedId: string | null, selectedObj: THREE.Object3D | null) => {
    if (selectedId && (selectedObj?.userData.isLight || selectedObj?.userData.isCamera)) {
      onHighlightLight?.(selectedId, false);
    }
    if (selectedObj && outlineObj && outlineObj.parent === selectedObj) {
      selectedObj.remove(outlineObj);
    }
    if (selectedObj && bboxObj && bboxObj.parent === selectedObj) {
      selectedObj.remove(bboxObj);
    }
    outlineObj = null;
    bboxObj = null;
  };

  const attachPrimary = (selectedId: string, target: THREE.Object3D) => {
    if (target.userData.isLight || target.userData.isCamera) {
      onHighlightLight?.(selectedId, true);
      return;
    }
    const boxLines = new three.LineSegments(unitBoxEdgesGeo, outlineLineMat);
    boxLines.raycast = () => {};
    boxLines.visible = outlineVisible;
    boxLines.userData.isSelectionOutline = true;
    bboxObj = boxLines;
    target.add(boxLines);

    const kind = target.userData.kind;
    if (
      !target.userData.isGroup &&
      (target as THREE.Mesh).isMesh &&
      kind !== 'plane' &&
      kind !== 'delka_2d' &&
      kind !== 'delka_3d'
    ) {
      const hull = new three.Mesh((target as THREE.Mesh).geometry, outlineSolidMat);
      hull.raycast = () => {};
      hull.visible = outlineVisible;
      hull.userData.isSelectionOutline = true;
      outlineObj = hull;
      target.add(hull);
    }
    syncPrimary(target);
  };

  const syncPrimary = (target: THREE.Object3D | null) => {
    if (!target) return;
    if (bboxObj) fitBoxHelper(target, bboxObj);
    if (!outlineObj || !(target as THREE.Mesh).isMesh) return;
    const meshTarget = target as THREE.Mesh;
    if (outlineObj instanceof three.Mesh && outlineObj.geometry !== meshTarget.geometry) {
      outlineObj.geometry = meshTarget.geometry;
    }
    const sx = Math.max(0.15, Math.abs(target.scale.x) || 1);
    const sy = Math.max(0.15, Math.abs(target.scale.y) || 1);
    const sz = Math.max(0.15, Math.abs(target.scale.z) || 1);
    outlineObj.scale.set(
      1 + Math.min(0.28, 0.035 / sx),
      1 + Math.min(0.28, 0.035 / sy),
      1 + Math.min(0.28, 0.035 / sz)
    );
  };

  const clearMulti = () => {
    for (const entry of multiBoxes.values()) {
      if (entry.lines.parent === entry.owner) {
        entry.owner.remove(entry.lines);
      }
    }
    multiBoxes.clear();
  };

  const syncMulti = (ids: string[], resolveById: (id: string) => THREE.Object3D | null) => {
    clearMulti();
    for (const id of ids) {
      const target = resolveById(id);
      if (!target || !target.visible) continue;
      if (target.userData.isLight || target.userData.isCamera) continue;
      const lines = new three.LineSegments(unitBoxEdgesGeo, multiLineMat);
      lines.raycast = () => {};
      lines.userData.isSelectionOutline = true;
      target.add(lines);
      fitBoxHelper(target, lines);
      multiBoxes.set(id, {owner: target, lines});
    }
  };

  const setOutlineVisible = (visible: boolean) => {
    outlineVisible = visible;
    if (outlineObj) outlineObj.visible = visible;
    if (bboxObj) bboxObj.visible = visible;
  };

  const dispose = () => {
    clearMulti();
    unitBoxEdgesGeo.dispose();
    outlineSolidMat.dispose();
    outlineLineMat.dispose();
    multiLineMat.dispose();
    outlineObj = null;
    bboxObj = null;
  };

  return {clearPrimary, attachPrimary, syncPrimary, syncMulti, clearMulti, setOutlineVisible, dispose};
}
