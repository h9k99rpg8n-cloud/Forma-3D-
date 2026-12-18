import type * as THREE from 'three';
import {EditableMeshData, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {buildEditableBufferGeometry} from './editableMeshGeometry';
import {refreshMeshMirrorSymmetry} from './mirrorGeometry';
import {syncSegmentWireOverlay} from './segmentGuideOverlay';
import {resolveTextProps} from './textCatalog';
import {buildText3dGeometry} from './textGeometryBuilder';

export function attachEditableGeometryToMesh(params: {
  three: typeof THREE;
  mesh: THREE.Mesh;
  kind: PrimitiveKind;
  activeGeometries: Set<THREE.BufferGeometry>;
  meshData?: EditableMeshData;
  segments?: number;
}): void {
  const {three, mesh, kind, activeGeometries, meshData, segments} = params;
  const data = meshData
    ? cloneEditableMeshData(meshData)
    : createDefaultEditableMesh(kind, segments);
  const {geometry, topology} = buildEditableBufferGeometry(three, data);
  activeGeometries.add(geometry);
  mesh.geometry = geometry;
  mesh.userData.topology = topology;
  const mat = mesh.material as (THREE.Material & {flatShading?: boolean}) | undefined;
  if (mat && !mesh.userData.isText && 'flatShading' in mat) {
    const shouldFlatShade =
      (kind === 'plane' && data.faces.length <= 1) ||
      (kind === 'cube' && data.faces.length <= 6) ||
      (kind === 'prism' && data.faces.length <= 14) ||
      kind === 'circle' ||
      kind === 'grid';
    if (mat.flatShading !== shouldFlatShade) {
      mat.flatShading = shouldFlatShade;
      mat.needsUpdate = true;
    }
  }
  syncSegmentWireOverlay({three, mesh, kind, data});
  refreshMeshMirrorSymmetry(mesh);
}

export function attachTextGeometryToMesh(params: {
  three: typeof THREE;
  mesh: THREE.Mesh;
  record: Partial<SceneObjectRecord>;
  activeGeometries: Set<THREE.BufferGeometry>;
}): void {
  const {three, mesh, record, activeGeometries} = params;
  const resolved = resolveTextProps(record);
  const prevKey = mesh.userData.textGeoKey as string | undefined;
  const nextKey = `${resolved.textContent}\0${resolved.textSize}\0${resolved.textDepth}\0${resolved.textAngleDeg}\0${resolved.textFontWeight}\0${resolved.textLetterSpacing}`;
  if (prevKey === nextKey && mesh.geometry) return;

  const prevGeo = mesh.geometry;
  const geometry = buildText3dGeometry(three, resolved);
  activeGeometries.add(geometry);
  mesh.geometry = geometry;
  mesh.userData.isText = true;
  mesh.userData.topology = undefined;
  mesh.userData.textProps = resolved;
  mesh.userData.textGeoKey = nextKey;

  if (prevGeo && activeGeometries.has(prevGeo)) {
    prevGeo.dispose();
    activeGeometries.delete(prevGeo);
  }
}
