import type * as THREE from 'three';
import type {TransformControlsGizmo} from 'three/addons/controls/TransformControls.js';

const REMOVE_HANDLES = new Set(['XY', 'YZ', 'XZ', 'XYZ', 'XYZE', 'E']);
const GIZMO_RENDER_ORDER = 10000;

function stripAuxiliaryHandles(group: THREE.Object3D) {
  const toRemove = group.children.filter((child) => REMOVE_HANDLES.has(child.name));
  for (const child of toRemove) {
    group.remove(child);
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  }
}

function enforceFullGizmoRenderState(three: typeof THREE, root: THREE.Object3D) {
  root.renderOrder = GIZMO_RENDER_ORDER;
  root.traverse((obj) => {
    obj.renderOrder = GIZMO_RENDER_ORDER;
    obj.frustumCulled = false;
    const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      m.depthTest = false;
      m.depthWrite = false;
      if ('fog' in m) (m as THREE.MeshBasicMaterial).fog = false;
      m.toneMapped = false;
      m.transparent = true;
      m.side = three.DoubleSide;
      m.needsUpdate = true;
    }
  });
}

function buildFullAxisShaftGeometry(three: typeof THREE, axis: 'X' | 'Y' | 'Z'): THREE.BufferGeometry {
  const geo = new three.CylinderGeometry(0.009, 0.009, 1.0, 8);
  if (axis === 'X') geo.rotateZ(-Math.PI / 2);
  else if (axis === 'Z') geo.rotateX(Math.PI / 2);
  return geo;
}

function buildFullRotateRingGeometry(three: typeof THREE, axis: 'X' | 'Y' | 'Z'): THREE.BufferGeometry {
  // Replace Three.js default 0.5-arc half-circles with complete 360-degree smooth torus rings
  const geo = new three.TorusGeometry(0.5, 0.012, 10, 64);
  if (axis === 'X') geo.rotateY(Math.PI / 2);
  else if (axis === 'Y') geo.rotateX(Math.PI / 2);
  return geo;
}

export function widenTouchPickers(
  three: typeof THREE,
  gizmo: TransformControlsGizmo
) {
  for (const modeKey of ['translate', 'scale', 'rotate'] as const) {
    stripAuxiliaryHandles(gizmo.gizmo[modeKey]);
    stripAuxiliaryHandles(gizmo.picker[modeKey]);
  }

  // Upgrade Rotate gizmo rings to complete 360° smooth torus rings so they never look split in half
  for (const child of gizmo.gizmo.rotate.children) {
    const mesh = child as THREE.Mesh;
    if (mesh.name === 'X' || mesh.name === 'Y' || mesh.name === 'Z') {
      const prev = mesh.geometry;
      mesh.geometry = buildFullRotateRingGeometry(three, mesh.name);
      if (prev) prev.dispose();
    }
  }

  // Upgrade Translate & Scale axis shafts to full [-0.5..+0.5] lines connecting both ends cleanly
  const sizeVec = new three.Vector3();
  for (const modeKey of ['translate', 'scale'] as const) {
    for (const child of gizmo.gizmo[modeKey].children) {
      const mesh = child as THREE.Mesh;
      if ((mesh.name !== 'X' && mesh.name !== 'Y' && mesh.name !== 'Z') || !mesh.geometry) continue;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      if (!box) continue;
      box.getSize(sizeVec);
      const maxExtent = Math.max(sizeVec.x, sizeVec.y, sizeVec.z);
      if (maxExtent > 0.38) {
        const prev = mesh.geometry;
        mesh.geometry = buildFullAxisShaftGeometry(three, mesh.name);
        prev.dispose();
      }
    }
  }

  // Widen touch pickers for mobile iPhone/iPad ergonomics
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

  for (const modeKey of ['translate', 'scale', 'rotate'] as const) {
    enforceFullGizmoRenderState(three, gizmo.gizmo[modeKey]);
    enforceFullGizmoRenderState(three, gizmo.helper[modeKey]);
  }
  enforceFullGizmoRenderState(three, gizmo);
}
