import type * as THREE from 'three';
import {EditableMeshData, PrimitiveKind} from '../types/forma';

const GUIDE_KEY = 'segmentGuideLines';

export function syncSegmentWireOverlay(params: {
  three: typeof THREE;
  mesh: THREE.Mesh;
  kind: PrimitiveKind;
  data: EditableMeshData;
}): void {
  const {three, mesh, kind, data} = params;
  const existing = mesh.userData[GUIDE_KEY] as THREE.LineSegments | undefined;
  const hasSlices =
    (kind === 'cube' && data.faces.length > 6) ||
    (kind === 'plane' && data.faces.length > 1) ||
    (kind === 'prism' && data.faces.length > 14);

  if (!hasSlices) {
    if (existing) {
      mesh.remove(existing);
      existing.geometry.dispose();
      (existing.material as THREE.Material).dispose();
      delete mesh.userData[GUIDE_KEY];
    }
    return;
  }

  const seenEdges = new Set<string>();
  const positions: number[] = [];
  const verts = data.vertices;

  for (const face of data.faces) {
    const len = face.length;
    for (let i = 0; i < len; i += 1) {
      const a = face[i];
      const b = face[(i + 1) % len];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      const ax = verts[a * 3] ?? 0;
      const ay = verts[a * 3 + 1] ?? 0;
      const az = verts[a * 3 + 2] ?? 0;
      const bx = verts[b * 3] ?? 0;
      const by = verts[b * 3 + 1] ?? 0;
      const bz = verts[b * 3 + 2] ?? 0;
      positions.push(ax, ay, az, bx, by, bz);
    }
  }

  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.Float32BufferAttribute(positions, 3));

  if (existing) {
    existing.geometry.dispose();
    existing.geometry = geometry;
    return;
  }

  const material = new three.LineBasicMaterial({
    color: '#E2E8F0',
    transparent: true,
    opacity: 0.42,
    toneMapped: false,
  });
  const lines = new three.LineSegments(geometry, material);
  lines.name = 'FormaSegmentGuides';
  lines.userData.isEditorHelper = true;
  lines.raycast = () => {};
  lines.renderOrder = 2;
  if (kind === 'plane') {
    lines.position.set(0, 0.0025, 0);
  } else {
    lines.scale.setScalar(1.0025);
  }
  mesh.userData[GUIDE_KEY] = lines;
  mesh.add(lines);
}

export function disposeSegmentWireOverlay(mesh: THREE.Mesh): void {
  const existing = mesh.userData[GUIDE_KEY] as THREE.LineSegments | undefined;
  if (!existing) return;
  mesh.remove(existing);
  existing.geometry.dispose();
  (existing.material as THREE.Material).dispose();
  delete mesh.userData[GUIDE_KEY];
}
