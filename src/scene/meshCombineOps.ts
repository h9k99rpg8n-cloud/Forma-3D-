import * as THREE from 'three';
import {
  EditableMeshData,
  SceneGroupRecord,
  SceneObjectKind,
  SceneObjectRecord,
} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {generateUniqueBlenderName} from './hierarchyMath';
import {isLightKind} from './lightCatalog';
import {compactMeshVertices} from './meshVertexMerge';
import {buildMirroredEditableMesh} from './mirrorGeometry';
import {isTextKind} from './textCatalog';

export function isCombinableMeshKind(kind: SceneObjectKind): boolean {
  return !isLightKind(kind) && !isDelkaKind(kind) && !isTextKind(kind);
}

function collectOrderedCombinableSources(
  objects: SceneObjectRecord[],
  targetIds: string[]
): SceneObjectRecord[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const seen = new Set<string>();
  const ordered: SceneObjectRecord[] = [];
  for (const id of targetIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const obj = byId.get(id);
    if (obj && isCombinableMeshKind(obj.kind)) {
      ordered.push(obj);
    }
  }
  return ordered;
}

function buildWorldMatrixForObject(
  obj: SceneObjectRecord,
  groupMap: Map<string, SceneGroupRecord>
): THREE.Matrix4 {
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(obj.position[0], obj.position[1], obj.position[2]),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(obj.rotation?.[0] ?? 0, obj.rotation?.[1] ?? 0, obj.rotation?.[2] ?? 0, 'XYZ')
    ),
    new THREE.Vector3(obj.scale?.[0] ?? 1, obj.scale?.[1] ?? 1, obj.scale?.[2] ?? 1)
  );
  if (!obj.groupId) return local;
  const grp = groupMap.get(obj.groupId);
  if (!grp) return local;
  const grpMat = new THREE.Matrix4().compose(
    new THREE.Vector3(grp.position[0], grp.position[1], grp.position[2]),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(grp.rotation?.[0] ?? 0, grp.rotation?.[1] ?? 0, grp.rotation?.[2] ?? 0, 'XYZ')
    ),
    new THREE.Vector3(grp.scale?.[0] ?? 1, grp.scale?.[1] ?? 1, grp.scale?.[2] ?? 1)
  );
  return grpMat.multiply(local);
}

export function bakeSelectedMeshesWorld(
  sources: SceneObjectRecord[],
  groups: SceneGroupRecord[]
): {meshData: EditableMeshData; center: [number, number, number]} {
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const vertices: number[] = [];
  const faces: number[][] = [];
  const v = new THREE.Vector3();

  for (const obj of sources) {
    const baseRaw = obj.meshData
      ? cloneEditableMeshData(obj.meshData)
      : createDefaultEditableMesh(obj.kind as Parameters<typeof createDefaultEditableMesh>[0], obj.segments);
    const raw =
      obj.mirrorEnabled && obj.mirrorPlane
        ? buildMirroredEditableMesh(baseRaw, obj.mirrorPlane)
        : baseRaw;
    const mat = buildWorldMatrixForObject(obj, groupMap);
    const offset = Math.floor(vertices.length / 3);
    const count = Math.floor(raw.vertices.length / 3);
    for (let i = 0; i < count; i++) {
      v.set(raw.vertices[i * 3], raw.vertices[i * 3 + 1], raw.vertices[i * 3 + 2]).applyMatrix4(mat);
      vertices.push(v.x, v.y, v.z);
    }
    for (const face of raw.faces) {
      if (face.length >= 3) faces.push(face.map((idx) => idx + offset));
    }
  }

  const totalV = Math.max(1, Math.floor(vertices.length / 3));
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < totalV; i++) {
    cx += vertices[i * 3] ?? 0;
    cy += vertices[i * 3 + 1] ?? 0;
    cz += vertices[i * 3 + 2] ?? 0;
  }
  cx /= totalV;
  cy /= totalV;
  cz /= totalV;

  for (let i = 0; i < totalV; i++) {
    vertices[i * 3] -= cx;
    vertices[i * 3 + 1] -= cy;
    vertices[i * 3 + 2] -= cz;
  }

  return {
    meshData: {vertices, faces},
    center: [
      Math.round(cx * 1000) / 1000,
      Math.round(cy * 1000) / 1000,
      Math.round(cz * 1000) / 1000,
    ],
  };
}

function weldTouchingVertices(
  source: EditableMeshData,
  tol = 0.0025
): EditableMeshData {
  const vCount = Math.floor(source.vertices.length / 3);
  const inv = 1 / tol;
  const buckets = new Map<string, number>();
  const remap = new Int32Array(vCount);
  const nextVertices: number[] = [];

  for (let i = 0; i < vCount; i++) {
    const x = source.vertices[i * 3];
    const y = source.vertices[i * 3 + 1];
    const z = source.vertices[i * 3 + 2];
    const key = `${Math.round(x * inv)}_${Math.round(y * inv)}_${Math.round(z * inv)}`;
    let target = buckets.get(key);
    if (target === undefined) {
      target = Math.floor(nextVertices.length / 3);
      buckets.set(key, target);
      nextVertices.push(x, y, z);
    }
    remap[i] = target;
  }

  const nextFaces: number[][] = [];
  for (const face of source.faces) {
    const mapped: number[] = [];
    for (const vi of face) {
      const m = remap[vi];
      if (mapped.length === 0 || mapped[mapped.length - 1] !== m) mapped.push(m);
    }
    if (mapped.length > 1 && mapped[0] === mapped[mapped.length - 1]) mapped.pop();
    if (mapped.length >= 3 && new Set(mapped).size >= 3) nextFaces.push(mapped);
  }

  return compactMeshVertices(nextVertices, nextFaces).meshData;
}

function buildMergedRecord(
  first: SceneObjectRecord,
  existing: SceneObjectRecord[],
  baseLabel: string,
  center: [number, number, number],
  meshData: EditableMeshData,
  useBlenderSequence = false
): SceneObjectRecord {
  let name: string;
  if (useBlenderSequence) {
    name = generateUniqueBlenderName(baseLabel, existing.map((o) => o.name));
  } else {
    const usedNames = new Set(existing.map((o) => o.name));
    let idx = 1;
    name = `${baseLabel} ${idx}`;
    while (usedNames.has(name)) {
      idx += 1;
      name = `${baseLabel} ${idx}`;
    }
  }
  return {
    id: `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind: 'cube',
    folderId: first.folderId ?? null,
    groupId: null,
    position: center,
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: first.color,
    materialPreset: first.materialPreset,
    roughness: first.roughness,
    opacity: first.opacity,
    emissiveIntensity: first.emissiveIntensity,
    emissiveColor: first.emissiveColor,
    textureAssetId: first.textureAssetId,
    textureFileName: first.textureFileName,
    textureTooHeavy: first.textureTooHeavy,
    visible: true,
    locked: false,
    createdAt: Date.now(),
    meshData,
  };
}

export function createModelFromObjects(params: {
  objects: SceneObjectRecord[];
  groups: SceneGroupRecord[];
  targetIds: string[];
}):
  | {ok: true; objects: SceneObjectRecord[]; createdObject: SceneObjectRecord}
  | {ok: false; reason: string} {
  const {objects, groups, targetIds} = params;
  const sources = collectOrderedCombinableSources(objects, targetIds);
  if (sources.length < 2) {
    return {ok: false, reason: 'Selecciona al menos 2 objetos 3D para crear el modelo.'};
  }
  const baked = bakeSelectedMeshesWorld(sources, groups);
  const removedIds = new Set(sources.map((s) => s.id));
  const remaining = objects.filter((o) => !removedIds.has(o.id));
  const createdObject = buildMergedRecord(
    sources[0],
    remaining,
    'Modelo',
    baked.center,
    baked.meshData,
    true
  );
  return {ok: true, objects: [...remaining, createdObject], createdObject};
}

export function joinObjectsIntoOne(params: {
  objects: SceneObjectRecord[];
  groups: SceneGroupRecord[];
  targetIds: string[];
}):
  | {ok: true; objects: SceneObjectRecord[]; createdObject: SceneObjectRecord}
  | {ok: false; reason: string} {
  const {objects, groups, targetIds} = params;
  const sources = collectOrderedCombinableSources(objects, targetIds);
  if (sources.length < 2) {
    return {ok: false, reason: 'Selecciona al menos 2 objetos 3D para unir.'};
  }
  const baked = bakeSelectedMeshesWorld(sources, groups);
  const removedIds = new Set(sources.map((s) => s.id));
  const remaining = objects.filter((o) => !removedIds.has(o.id));
  const createdObject = buildMergedRecord(sources[0], remaining, 'Unión', baked.center, baked.meshData);
  return {ok: true, objects: [...remaining, createdObject], createdObject};
}

export function unifyObjectsMesh(params: {
  objects: SceneObjectRecord[];
  groups: SceneGroupRecord[];
  targetIds: string[];
}):
  | {
      ok: true;
      objects: SceneObjectRecord[];
      createdObject: SceneObjectRecord;
      verticesBefore: number;
      verticesAfter: number;
    }
  | {ok: false; reason: string} {
  const {objects, groups, targetIds} = params;
  const sources = collectOrderedCombinableSources(objects, targetIds);
  if (sources.length < 1) {
    return {ok: false, reason: 'Selecciona al menos 1 objeto 3D para unificar.'};
  }
  const baked = bakeSelectedMeshesWorld(sources, groups);
  const verticesBefore = Math.floor(baked.meshData.vertices.length / 3);
  const welded = weldTouchingVertices(baked.meshData);
  const verticesAfter = Math.floor(welded.vertices.length / 3);
  if (sources.length === 1 && verticesAfter === verticesBefore) {
    return {ok: false, reason: 'No se encontraron vértices tocándose para unificar.'};
  }
  const removedIds = new Set(sources.map((s) => s.id));
  const remaining = objects.filter((o) => !removedIds.has(o.id));
  const createdObject = buildMergedRecord(sources[0], remaining, 'Unificado', baked.center, welded);
  return {
    ok: true,
    objects: [...remaining, createdObject],
    createdObject,
    verticesBefore,
    verticesAfter,
  };
}
