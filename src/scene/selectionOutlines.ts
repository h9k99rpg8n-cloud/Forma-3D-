import type * as THREE from 'three';
import {SelectionOutlineThickness} from '../types/forma';

export interface SelectionOutlineStyle {
  visible: boolean;
  color: string;
  thickness: SelectionOutlineThickness;
}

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
    transparent: true,
    opacity: 0.72,
  });
  const outlineLineMat = new three.LineBasicMaterial({
    color: '#FB923C',
    toneMapped: false,
    transparent: true,
    opacity: 0.72,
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

  let styleEnabled = true;
  let subModeSuppressed = false;
  let outlineThickness: SelectionOutlineThickness = 'thin';
  let outlineObj: THREE.Object3D | null = null;
  let bboxObj: THREE.LineSegments | null = null;
  let bboxBoldObj: THREE.LineSegments | null = null;

  const isEffectiveVisible = () => styleEnabled && !subModeSuppressed;

  const fitBoxHelper = (obj: THREE.Object3D, lines: THREE.LineSegments, visibleFlag: boolean) => {
    if (!computeLocalObjectBounds(three, obj, tempBox)) {
      lines.visible = false;
      if (lines === bboxObj && bboxBoldObj) bboxBoldObj.visible = false;
      return;
    }
    lines.visible = visibleFlag;
    tempBox.getSize(boxSize);
    tempBox.getCenter(boxCenter);
    const padAmount = outlineThickness === 'thick' ? 0.048 : 0.022;
    const padX = padAmount / Math.max(0.15, Math.abs(obj.scale.x) || 1);
    const padY = padAmount / Math.max(0.15, Math.abs(obj.scale.y) || 1);
    const padZ = padAmount / Math.max(0.15, Math.abs(obj.scale.z) || 1);
    lines.position.copy(boxCenter);
    lines.scale.set(
      Math.max(0.03, boxSize.x + padX),
      Math.max(0.03, boxSize.y + padY),
      Math.max(0.03, boxSize.z + padZ)
    );
    if (lines === bboxObj && bboxBoldObj) {
      bboxBoldObj.visible = visibleFlag && outlineThickness === 'thick';
    }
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
    bboxBoldObj = null;
  };

  const attachPrimary = (selectedId: string, target: THREE.Object3D) => {
    if (target.userData.isLight || target.userData.isCamera) {
      onHighlightLight?.(selectedId, true);
      return;
    }
    const visibleNow = isEffectiveVisible();
    const boxLines = new three.LineSegments(unitBoxEdgesGeo, outlineLineMat);
    boxLines.raycast = () => {};
    boxLines.visible = visibleNow;
    boxLines.userData.isSelectionOutline = true;

    const boldLines = new three.LineSegments(unitBoxEdgesGeo, outlineLineMat);
    boldLines.raycast = () => {};
    boldLines.scale.set(1.018, 1.018, 1.018);
    boldLines.visible = visibleNow && outlineThickness === 'thick';
    boldLines.userData.isSelectionOutline = true;
    boxLines.add(boldLines);

    bboxObj = boxLines;
    bboxBoldObj = boldLines;
    target.add(boxLines);

    const kind = target.userData.kind;
    if (
      !target.userData.isGroup &&
      (target as THREE.Mesh).isMesh &&
      kind !== 'plane' &&
      kind !== 'circle' &&
      kind !== 'delka_2d' &&
      kind !== 'delka_3d'
    ) {
      const hull = new three.Mesh((target as THREE.Mesh).geometry, outlineSolidMat);
      hull.raycast = () => {};
      hull.visible = visibleNow;
      hull.userData.isSelectionOutline = true;
      outlineObj = hull;
      target.add(hull);
    }
    syncPrimary(target);
  };

  const syncPrimary = (target: THREE.Object3D | null) => {
    if (!target) return;
    const visibleNow = isEffectiveVisible();
    if (bboxObj) fitBoxHelper(target, bboxObj, visibleNow);
    if (!outlineObj || !(target as THREE.Mesh).isMesh) return;
    outlineObj.visible = visibleNow;
    const meshTarget = target as THREE.Mesh;
    if (outlineObj instanceof three.Mesh && outlineObj.geometry !== meshTarget.geometry) {
      outlineObj.geometry = meshTarget.geometry;
    }
    const hullScale = outlineThickness === 'thick' ? 0.058 : 0.015;
    const sx = Math.max(0.15, Math.abs(target.scale.x) || 1);
    const sy = Math.max(0.15, Math.abs(target.scale.y) || 1);
    const sz = Math.max(0.15, Math.abs(target.scale.z) || 1);
    outlineObj.scale.set(
      1 + Math.min(0.32, hullScale / sx),
      1 + Math.min(0.32, hullScale / sy),
      1 + Math.min(0.32, hullScale / sz)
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
      fitBoxHelper(target, lines, true);
      multiBoxes.set(id, {owner: target, lines});
    }
  };

  const applyVisibilityToPrimary = (target: THREE.Object3D | null) => {
    const visibleNow = isEffectiveVisible();
    if (outlineObj) outlineObj.visible = visibleNow;
    if (bboxObj) bboxObj.visible = visibleNow;
    if (bboxBoldObj) bboxBoldObj.visible = visibleNow && outlineThickness === 'thick';
    if (target) syncPrimary(target);
  };

  const setStyle = (style: Partial<SelectionOutlineStyle>, target: THREE.Object3D | null) => {
    if (typeof style.visible === 'boolean') styleEnabled = style.visible;
    if (typeof style.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.color)) {
      outlineSolidMat.color.set(style.color);
      outlineLineMat.color.set(style.color);
      multiLineMat.color.set(style.color);
    }
    if (style.thickness === 'thin' || style.thickness === 'thick') {
      outlineThickness = style.thickness;
      const opacity = style.thickness === 'thick' ? 1.0 : 0.72;
      outlineSolidMat.opacity = opacity;
      outlineLineMat.opacity = opacity;
    }
    applyVisibilityToPrimary(target);
  };

  const setSubModeSuppressed = (suppressed: boolean, target: THREE.Object3D | null) => {
    subModeSuppressed = suppressed;
    applyVisibilityToPrimary(target);
  };

  const dispose = () => {
    clearMulti();
    unitBoxEdgesGeo.dispose();
    outlineSolidMat.dispose();
    outlineLineMat.dispose();
    multiLineMat.dispose();
    outlineObj = null;
    bboxObj = null;
    bboxBoldObj = null;
  };

  return {
    clearPrimary,
    attachPrimary,
    syncPrimary,
    syncMulti,
    clearMulti,
    setStyle,
    setSubModeSuppressed,
    dispose,
  };
}
