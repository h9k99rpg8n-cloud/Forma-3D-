import type * as THREE from 'three';
import type {TransformControlsGizmo} from 'three/addons/controls/TransformControls.js';

const REMOVE_HANDLES = new Set(['XY', 'YZ', 'XZ', 'XYZ', 'XYZE', 'E']);

function stripAuxiliaryHandles(group: THREE.Object3D) {
  const toRemove = group.children.filter((child) => REMOVE_HANDLES.has(child.name));
  for (const child of toRemove) {
    group.remove(child);
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  }
}

export function widenTouchPickers(
  three: typeof THREE,
  gizmo: TransformControlsGizmo
) {
  for (const modeKey of ['translate', 'scale', 'rotate'] as const) {
    stripAuxiliaryHandles(gizmo.gizmo[modeKey]);
    stripAuxiliaryHandles(gizmo.picker[modeKey]);
  }

  for (const modeKey of ['translate', 'scale'] as const) {
    for (const child of gizmo.picker[modeKey].children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.geometry) continue;
      if (mesh.name === 'X') mesh.geometry.scale(1.05, 1.95, 1.95);
      if (mesh.name === 'Y') mesh.geometry.scale(1.95, 1.05, 1.95);
      if (mesh.name === 'Z') mesh.geometry.scale(1.95, 1.95, 1.05);
    }
  }

  const axisRotations: Record<string, [number, number, number]> = {
    X: [0, -Math.PI / 2, -Math.PI / 2],
    Y: [Math.PI / 2, 0, 0],
    Z: [0, 0, -Math.PI / 2],
  };

  for (const child of gizmo.picker.rotate.children) {
    const mesh = child as THREE.Mesh;
    const rot = axisRotations[mesh.name];
    if (!rot) continue;
    const prev = mesh.geometry;
    const fatTorus = new three.TorusGeometry(0.5, 0.22, 6, 24);
    const rotMatrix = new three.Matrix4().makeRotationFromEuler(
      new three.Euler(rot[0], rot[1], rot[2])
    );
    fatTorus.applyMatrix4(rotMatrix);
    mesh.geometry = fatTorus;
    if (prev) prev.dispose();
  }
}
