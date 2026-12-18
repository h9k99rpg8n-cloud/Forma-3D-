import type * as THREE from 'three';

export function createCameraQuatEmitter(
  onCameraQuaternion: (q: [number, number, number, number]) => void
) {
  const lastEmittedQuat: [number, number, number, number] = [0, 0, 0, 1];
  let hasEmittedQuat = false;
  return (q: [number, number, number, number]) => {
    const d =
      Math.abs(q[0] - lastEmittedQuat[0]) +
      Math.abs(q[1] - lastEmittedQuat[1]) +
      Math.abs(q[2] - lastEmittedQuat[2]) +
      Math.abs(q[3] - lastEmittedQuat[3]);
    if (hasEmittedQuat && d <= 0.0012) return;
    hasEmittedQuat = true;
    lastEmittedQuat.splice(0, 4, q[0], q[1], q[2], q[3]);
    onCameraQuaternion([q[0], q[1], q[2], q[3]]);
  };
}

export function disposeMountedSceneEngine(params: {
  container: HTMLElement;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  meshMap: Map<string, THREE.Mesh>;
  groupMap: Map<string, THREE.Group>;
  meshList: THREE.Mesh[];
  envDisposables: Array<{dispose: () => void}>;
  disposables: Array<{dispose: () => void}>;
}): void {
  const {container, scene, renderer, meshMap, groupMap, meshList, envDisposables, disposables} = params;
  for (const item of disposables) item.dispose();
  for (const res of envDisposables) res.dispose();
  scene.clear();
  meshMap.clear();
  groupMap.clear();
  meshList.length = 0;
  renderer.renderLists.dispose();
  renderer.dispose();
  renderer.domElement.width = 0;
  renderer.domElement.height = 0;
  if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
}

export function resolveSceneTransformTarget(params: {
  activeTool: 'select' | 'move' | 'rotate' | 'scale';
  cutActive: boolean;
  cutObj: THREE.Object3D | null;
  mirrorActive: boolean;
  mirrorObj: THREE.Object3D | null;
  bonePivot: THREE.Object3D | null;
  subActive: boolean;
  subPivot: THREE.Object3D | null;
  selectedMesh: THREE.Object3D | null;
}): {mode: 'select' | 'move' | 'rotate' | 'scale'; target: THREE.Object3D | null} {
  const {activeTool, cutActive, cutObj, mirrorActive, mirrorObj, bonePivot, subActive, subPivot, selectedMesh} = params;
  if (cutActive) return {mode: activeTool === 'rotate' ? 'rotate' : 'move', target: cutObj};
  if (mirrorActive) return {mode: activeTool === 'rotate' ? 'rotate' : 'move', target: mirrorObj};
  if (bonePivot) return {mode: activeTool, target: bonePivot};
  return {mode: activeTool, target: subActive ? subPivot : selectedMesh};
}

export function applySceneInteractionGates(params: {
  active: boolean;
  allowPick: boolean;
  syncOrbit: () => void;
  selection: {setEnabled: (v: boolean) => void};
  subElement: {setEnabled: (v: boolean) => void};
  extras: {setEnabled: (v: boolean) => void};
  transform: {setEnabled: (v: boolean) => void};
}): void {
  const {active, allowPick, syncOrbit, selection, subElement, extras, transform} = params;
  syncOrbit();
  selection.setEnabled(allowPick);
  subElement.setEnabled(allowPick);
  extras.setEnabled(active);
  transform.setEnabled(active);
}

export function resetSceneInteractions(params: {
  cameraRig: {resetInteractionState: () => void};
  transform: {resetInteractionState: () => void};
  selection: {resetInteractionState: () => void};
  extras: {resetInteractionState: () => void};
}): void {
  params.cameraRig.resetInteractionState();
  params.transform.resetInteractionState();
  params.selection.resetInteractionState();
  params.extras.resetInteractionState();
}
