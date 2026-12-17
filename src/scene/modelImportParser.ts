import type * as THREE from 'three';
import {makeBoneTrackId} from '../bones/boneTypes';
import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, ObjectBoneRecord} from '../types/forma';
import {compactMeshVertices} from './meshVertexMerge';

export type ModelImportFormat = 'glb' | 'gltf' | 'obj' | 'fbx' | 'stl' | 'ply';

const TARGET_MAX_FACES_PER_MESH = 3600;

export function detectModelFormat(fileName: string): ModelImportFormat | null {
  const ext = fileName.split('.').pop()?.toLowerCase().trim() ?? '';
  if (ext === 'glb' || ext === 'gltf' || ext === 'obj' || ext === 'fbx' || ext === 'stl' || ext === 'ply') {
    return ext;
  }
  return null;
}

export function quantizeAndCompressGeometry(
  three: typeof THREE,
  geometry: THREE.BufferGeometry
): {meshData: EditableMeshData; wasCompressed: boolean} {
  const posAttr = geometry.getAttribute('position');
  if (!posAttr || posAttr.count < 3) {
    return {meshData: {vertices: [], faces: []}, wasCompressed: false};
  }

  const index = geometry.getIndex();
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
  const needsDecimation = triCount > TARGET_MAX_FACES_PER_MESH;

  geometry.computeBoundingBox();
  const size = new three.Vector3();
  geometry.boundingBox?.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const gridDiv = Math.max(8, Math.round(Math.sqrt(TARGET_MAX_FACES_PER_MESH * 0.16)));
  const cell = needsDecimation ? maxDim / gridDiv : 1e-4;

  const vertMap = new Map<string, number>();
  const vertices: number[] = [];
  const faces: number[][] = [];
  const seenTri = new Set<string>();

  const getVertIdx = (vi: number): number => {
    const x = posAttr.getX(vi);
    const y = posAttr.getY(vi);
    const z = posAttr.getZ(vi);
    const kx = Math.round(x / cell);
    const ky = Math.round(y / cell);
    const kz = Math.round(z / cell);
    const key = `${kx}_${ky}_${kz}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const outIdx = Math.floor(vertices.length / 3);
    vertices.push(
      Math.round(x * 10000) / 10000,
      Math.round(y * 10000) / 10000,
      Math.round(z * 10000) / 10000
    );
    vertMap.set(key, outIdx);
    return outIdx;
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const a = getVertIdx(i0);
    const b = getVertIdx(i1);
    const c = getVertIdx(i2);
    if (a === b || b === c || a === c) continue;
    const triKey = [a, b, c].sort((m, n) => m - n).join('_');
    if (seenTri.has(triKey)) continue;
    seenTri.add(triKey);
    faces.push([a, b, c]);
  }

  const compacted = compactMeshVertices(vertices, faces);
  return {
    meshData: compacted.meshData,
    wasCompressed: needsDecimation || compacted.meshData.vertices.length < posAttr.count * 3,
  };
}

export function extractBonesFromSkinnedMesh(
  three: typeof THREE,
  mesh: THREE.Mesh,
  objectId: string,
  nodeNameToTargetIds: Map<string, string[]>,
  basePoses: Record<string, {position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number]}>
): ObjectBoneRecord[] | undefined {
  const skinned = mesh as THREE.SkinnedMesh;
  if (!skinned.isSkinnedMesh || !skinned.skeleton?.bones?.length) return undefined;
  const bones = skinned.skeleton.bones.slice(0, 24);
  const boneIdByObj = new Map<THREE.Object3D, string>();
  const out: ObjectBoneRecord[] = [];

  for (const b of bones) {
    boneIdByObj.set(b, generateProjectId());
  }
  const euler = new three.Euler();
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    const bid = boneIdByObj.get(b)!;
    const parentId = b.parent ? boneIdByObj.get(b.parent) ?? null : null;
    euler.setFromQuaternion(b.quaternion, 'XYZ');
    const pos: [number, number, number] = [
      Math.round(b.position.x * 1000) / 1000,
      Math.round(b.position.y * 1000) / 1000,
      Math.round(b.position.z * 1000) / 1000,
    ];
    const rot: [number, number, number] = [
      Math.round(euler.x * 1000) / 1000,
      Math.round(euler.y * 1000) / 1000,
      Math.round(euler.z * 1000) / 1000,
    ];
    out.push({
      id: bid,
      name: b.name?.trim() || `Hueso ${i + 1}`,
      parentId,
      position: pos,
      rotation: rot,
      length: 0.48,
      radius: 0.16,
    });
    const trackId = makeBoneTrackId(objectId, bid);
    basePoses[trackId] = {position: [...pos], rotation: [...rot], scale: [1, 1, 1]};
    if (b.name) {
      const list = nodeNameToTargetIds.get(b.name) ?? [];
      list.push(trackId);
      nodeNameToTargetIds.set(b.name, list);
    }
  }
  return out;
}

export async function parseThreeObjectFromBuffer(params: {
  three: typeof THREE;
  buffer: ArrayBuffer;
  format: ModelImportFormat;
  mtlText?: string;
}): Promise<{root: THREE.Object3D; clips: THREE.AnimationClip[]}> {
  const {three, buffer, format, mtlText} = params;

  if (format === 'glb' || format === 'gltf') {
    const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    return {root: gltf.scene, clips: gltf.animations ?? []};
  }
  if (format === 'obj') {
    const text = new TextDecoder().decode(buffer);
    const {OBJLoader} = await import('three/addons/loaders/OBJLoader.js');
    const loader = new OBJLoader();
    if (mtlText) {
      const {MTLLoader} = await import('three/addons/loaders/MTLLoader.js');
      const materials = new MTLLoader().parse(mtlText, '');
      materials.preload();
      loader.setMaterials(materials);
    }
    return {root: loader.parse(text), clips: []};
  }
  if (format === 'fbx') {
    const {FBXLoader} = await import('three/addons/loaders/FBXLoader.js');
    const obj = new FBXLoader().parse(buffer, '');
    return {root: obj, clips: obj.animations ?? []};
  }
  if (format === 'stl') {
    const {STLLoader} = await import('three/addons/loaders/STLLoader.js');
    const geo = new STLLoader().parse(buffer);
    const mat = new three.MeshStandardMaterial({color: '#9CA3AF', roughness: 0.62, metalness: 0.08});
    return {root: new three.Mesh(geo, mat), clips: []};
  }
  const {PLYLoader} = await import('three/addons/loaders/PLYLoader.js');
  const geo = new PLYLoader().parse(buffer);
  const mat = new three.MeshStandardMaterial({color: '#9CA3AF', roughness: 0.62, metalness: 0.08});
  return {root: new three.Mesh(geo, mat), clips: []};
}
