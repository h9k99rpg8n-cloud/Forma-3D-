import type * as THREE from 'three';
import {SelectionSubMode, SubElementTarget, SubTransformPayload, TransformToolMode} from '../types/forma';
import {cloneEditableMeshData, computeVerticesCentroid, getVertexIndicesForSubTarget} from './editableMeshData';
import {applySubTransformMatrix, EditableMeshTopology, syncGeometryPositions} from './editableMeshGeometry';
import {
  applyMirrorSymmetryToVertices,
  MirrorSymmetryMap,
  MultiPlaneMirrorSymmetry,
} from './mirrorGeometry';
import {createSubElementOverlay} from './subElementOverlay';
import {bindSubElementTapPicker} from './subElementPointer';

export interface SubElementController {
  setSubMode: (mode: SelectionSubMode) => void;
  getSubMode: () => SelectionSubMode;
  getSelectedTarget: () => SubElementTarget | null;
  setSelectedTarget: (target: SubElementTarget | null) => void;
  setExtraSelectedFaces: (faces: number[]) => void;
  getGizmoPivot: () => THREE.Object3D | null;
  setActiveMesh: (mesh: THREE.Mesh | null) => void;
  setEnabled: (enabled: boolean) => void;
  syncAfterMeshMutation: () => void;
  handleGizmoDragStart: () => void;
  handleGizmoPivotChange: (mode: Exclude<TransformToolMode, 'select'>) => void;
  handleGizmoDragEnd: (mode: Exclude<TransformToolMode, 'select'>) => void;
  previewNumericSubTransform: (mode: Exclude<TransformToolMode, 'select'>, values: [number, number, number]) => void;
  commitNumericSubTransform: (mode: Exclude<TransformToolMode, 'select'>, values: [number, number, number]) => void;
  dispose: () => void;
}

interface VerticesSnapshot {
  vertices: number[];
  indices: number[];
  centroid: [number, number, number];
}

export function createSubElementController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  domElement: HTMLElement;
  isGizmoBusy: () => boolean;
  onSubSelectChange: (target: SubElementTarget | null, centroid: [number, number, number] | null) => void;
  onSubTransformLive: (payload: SubTransformPayload) => void;
  onSubTransformCommit: (payload: SubTransformPayload) => void;
  onSyncAttachment: () => void;
  onRequestRender: () => void;
}): SubElementController {
  const {
    three, scene, camera, domElement, isGizmoBusy,
    onSubSelectChange, onSubTransformLive, onSubTransformCommit,
    onSyncAttachment, onRequestRender,
  } = params;

  const overlay = createSubElementOverlay(three, scene);
  const subPivot = new three.Object3D();
  subPivot.name = 'FormaSubElementPivot';
  subPivot.userData.isSubPivot = true;

  let enabled = true;
  let subMode: SelectionSubMode = 'object';
  let activeMesh: THREE.Mesh | null = null;
  let selectedTarget: SubElementTarget | null = null;
  let extraFaces: number[] = [];
  let dragSnapshot: VerticesSnapshot | null = null;
  let numericSnapshot: VerticesSnapshot | null = null;

  const getTopo = (): EditableMeshTopology | null =>
    (activeMesh?.userData.topology as EditableMeshTopology | undefined) ?? null;

  const currentCentroid = (): [number, number, number] | null => {
    const topo = getTopo();
    if (!topo || !selectedTarget) return null;
    return computeVerticesCentroid(topo.data.vertices, getVertexIndicesForSubTarget(selectedTarget));
  };

  const resetPivot = () => {
    const c = currentCentroid();
    if (!activeMesh || !c || subMode === 'object') {
      if (subPivot.parent) subPivot.parent.remove(subPivot);
      return;
    }
    if (subPivot.parent !== activeMesh) activeMesh.add(subPivot);
    subPivot.position.set(c[0], c[1], c[2]);
    subPivot.rotation.set(0, 0, 0);
    subPivot.scale.set(1, 1, 1);
  };

  const refreshVisuals = () => {
    resetPivot();
    overlay.sync(activeMesh, subMode, selectedTarget, extraFaces);
    onRequestRender();
  };

  const emitSelection = () => {
    refreshVisuals();
    onSyncAttachment();
    onSubSelectChange(selectedTarget, currentCentroid());
  };

  const tapPicker = bindSubElementTapPicker({
    three,
    camera,
    domElement,
    isActive: () => enabled,
    isGizmoBusy,
    getSubMode: () => subMode,
    getActiveMesh: () => activeMesh,
    getOverlayHandles: () => ({
      vertexMesh: overlay.getVertexMesh(),
      edgeLines: overlay.getEdgeLines(),
    }),
    onPick: (target) => {
      selectedTarget = target;
      dragSnapshot = null;
      numericSnapshot = null;
      emitSelection();
    },
  });

  const capture = (): VerticesSnapshot | null => {
    const topo = getTopo();
    const centroid = currentCentroid();
    if (!topo || !selectedTarget || !centroid) return null;
    return {
      vertices: [...topo.data.vertices],
      indices: getVertexIndicesForSubTarget(selectedTarget),
      centroid,
    };
  };

  const buildPayload = (
    mode: Exclude<TransformToolMode, 'select'>,
    delta: [number, number, number]
  ): SubTransformPayload | null => {
    const topo = getTopo();
    const centroid = currentCentroid();
    if (!activeMesh || !topo || !centroid || subMode === 'object') return null;
    return {
      objectId: String(activeMesh.userData.objectId ?? ''),
      mode,
      subMode,
      centroid,
      delta,
      meshData: cloneEditableMeshData(topo.data),
    };
  };

  const applySnap = (
    snap: VerticesSnapshot,
    pos: [number, number, number],
    rot: [number, number, number],
    scl: [number, number, number]
  ) => {
    const topo = getTopo();
    if (!activeMesh || !topo) return;
    applySubTransformMatrix({
      three,
      baseVertices: snap.vertices,
      vertexIndices: snap.indices,
      centroid: snap.centroid,
      targetPos: pos,
      eulerRot: rot,
      scale: scl,
      outVertices: topo.data.vertices,
    });
    const mirrorSym = activeMesh.userData.mirrorSymmetry as
      | MultiPlaneMirrorSymmetry
      | MirrorSymmetryMap
      | undefined;
    if (mirrorSym) {
      applyMirrorSymmetryToVertices(topo.data.vertices, snap.indices, mirrorSym, Boolean(activeMesh.userData.mirrorClipping));
    }
    syncGeometryPositions(activeMesh.geometry, topo.data.vertices, topo);
    overlay.sync(activeMesh, subMode, selectedTarget, extraFaces);
    onRequestRender();
  };

  const readPivotDelta = (
    mode: Exclude<TransformToolMode, 'select'>
  ): [number, number, number] =>
    mode === 'move'
      ? [subPivot.position.x, subPivot.position.y, subPivot.position.z]
      : mode === 'rotate'
        ? [subPivot.rotation.x, subPivot.rotation.y, subPivot.rotation.z]
        : [subPivot.scale.x, subPivot.scale.y, subPivot.scale.z];

  return {
    setSubMode: (mode) => {
      if (subMode === mode) return;
      subMode = mode;
      selectedTarget = null;
      extraFaces = [];
      dragSnapshot = null;
      numericSnapshot = null;
      emitSelection();
    },
    getSubMode: () => subMode,
    getSelectedTarget: () => selectedTarget,
    setSelectedTarget: (target) => {
      selectedTarget = target;
      dragSnapshot = null;
      numericSnapshot = null;
      emitSelection();
    },
    setExtraSelectedFaces: (faces) => {
      extraFaces = [...faces];
      refreshVisuals();
    },
    getGizmoPivot: () =>
      subMode !== 'object' && selectedTarget && activeMesh ? subPivot : null,
    setActiveMesh: (mesh) => {
      if (activeMesh === mesh) return refreshVisuals();
      activeMesh = mesh;
      selectedTarget = null;
      extraFaces = [];
      dragSnapshot = null;
      numericSnapshot = null;
      if (!mesh && subMode !== 'object') subMode = 'object';
      refreshVisuals();
      onSubSelectChange(null, null);
    },
    setEnabled: (nextEnabled) => {
      enabled = nextEnabled;
      if (!nextEnabled) tapPicker.resetTouches();
    },
    syncAfterMeshMutation: () => {
      const topo = getTopo();
      if (topo && selectedTarget) {
        const vCount = Math.floor(topo.data.vertices.length / 3);
        const invalid =
          (selectedTarget.type === 'face' && selectedTarget.faceIndex >= topo.data.faces.length) ||
          (selectedTarget.type === 'vertex' && selectedTarget.vertexIndex >= vCount) ||
          (selectedTarget.type === 'edge' &&
            (selectedTarget.vertices[0] >= vCount || selectedTarget.vertices[1] >= vCount));
        if (invalid) selectedTarget = null;
      }
      dragSnapshot = null;
      numericSnapshot = null;
      refreshVisuals();
      onSubSelectChange(selectedTarget, currentCentroid());
    },
    handleGizmoDragStart: () => {
      numericSnapshot = null;
      dragSnapshot = capture();
    },
    handleGizmoPivotChange: (mode) => {
      if (!dragSnapshot) dragSnapshot = capture();
      if (!dragSnapshot) return;
      applySnap(
        dragSnapshot,
        [subPivot.position.x, subPivot.position.y, subPivot.position.z],
        [subPivot.rotation.x, subPivot.rotation.y, subPivot.rotation.z],
        [subPivot.scale.x, subPivot.scale.y, subPivot.scale.z]
      );
      const payload = buildPayload(mode, readPivotDelta(mode));
      if (payload) onSubTransformLive(payload);
    },
    handleGizmoDragEnd: (mode) => {
      if (!dragSnapshot) return;
      const delta = readPivotDelta(mode);
      dragSnapshot = null;
      resetPivot();
      const payload = buildPayload(mode, delta);
      if (payload) onSubTransformCommit(payload);
    },
    previewNumericSubTransform: (mode, values) => {
      if (!numericSnapshot) numericSnapshot = capture();
      if (!numericSnapshot) return;
      const pos: [number, number, number] = mode === 'move' ? values : numericSnapshot.centroid;
      const rot: [number, number, number] = mode === 'rotate' ? values : [0, 0, 0];
      const scl: [number, number, number] = mode === 'scale' ? values : [1, 1, 1];
      applySnap(numericSnapshot, pos, rot, scl);
      subPivot.position.set(pos[0], pos[1], pos[2]);
      subPivot.rotation.set(rot[0], rot[1], rot[2]);
      subPivot.scale.set(scl[0], scl[1], scl[2]);
      const payload = buildPayload(mode, values);
      if (payload) onSubTransformLive(payload);
    },
    commitNumericSubTransform: (mode, values) => {
      const snap = numericSnapshot ?? capture();
      if (!snap) return;
      const pos: [number, number, number] = mode === 'move' ? values : snap.centroid;
      const rot: [number, number, number] = mode === 'rotate' ? values : [0, 0, 0];
      const scl: [number, number, number] = mode === 'scale' ? values : [1, 1, 1];
      applySnap(snap, pos, rot, scl);
      numericSnapshot = null;
      resetPivot();
      const payload = buildPayload(mode, values);
      if (payload) onSubTransformCommit(payload);
    },
    dispose: () => {
      tapPicker.dispose();
      if (subPivot.parent) subPivot.parent.remove(subPivot);
      overlay.dispose();
      activeMesh = null; selectedTarget = null;
    },
  };
}
