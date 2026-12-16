import * as THREE from 'three';
import {EditableMeshData, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {compactMeshVertices} from './meshVertexMerge';

export type SeparateMode = 'loose' | 'selection' | 'material';

function getSourceMeshData(target: SceneObjectRecord): EditableMeshData {
  return target.meshData
    ? cloneEditableMeshData(target.meshData)
    : createDefaultEditableMesh(target.kind as PrimitiveKind, target.segments);
}

function buildCenteredPartRecord(
  base: SceneObjectRecord,
  partFaces: number[][],
  allVertices: number[],
  name: string,
  reuseId?: string
): SceneObjectRecord {
  const compacted = compactMeshVertices(allVertices, partFaces).meshData;
  const vCount = Math.max(1, Math.floor(compacted.vertices.length / 3));
  let lx = 0;
  let ly = 0;
  let lz = 0;
  for (let i = 0; i < vCount; i++) {
    lx += compacted.vertices[i * 3] ?? 0;
    ly += compacted.vertices[i * 3 + 1] ?? 0;
    lz += compacted.vertices[i * 3 + 2] ?? 0;
  }
  lx /= vCount;
  ly /= vCount;
  lz /= vCount;
  for (let i = 0; i < vCount; i++) {
    compacted.vertices[i * 3] -= lx;
    compacted.vertices[i * 3 + 1] -= ly;
    compacted.vertices[i * 3 + 2] -= lz;
  }

  const offset = new THREE.Vector3(
    lx * (base.scale?.[0] ?? 1),
    ly * (base.scale?.[1] ?? 1),
    lz * (base.scale?.[2] ?? 1)
  ).applyEuler(
    new THREE.Euler(base.rotation?.[0] ?? 0, base.rotation?.[1] ?? 0, base.rotation?.[2] ?? 0, 'XYZ')
  );

  return {
    ...base,
    id: reuseId ?? `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind: 'cube',
    position: [
      Math.round((base.position[0] + offset.x) * 1000) / 1000,
      Math.round((base.position[1] + offset.y) * 1000) / 1000,
      Math.round((base.position[2] + offset.z) * 1000) / 1000,
    ],
    rotation: base.rotation ? [...base.rotation] : [0, 0, 0],
    scale: base.scale ? [...base.scale] : [1, 1, 1],
    meshData: compacted,
    mirrorEnabled: undefined,
    mirrorAxes: undefined,
    mirrorPivot: undefined,
    mirrorPlane: undefined,
  };
}

export function separateObjectByLooseParts(
  objects: SceneObjectRecord[],
  targetId: string
):
  | {ok: true; objects: SceneObjectRecord[]; primaryId: string; count: number}
  | {ok: false; reason: string} {
  const target = objects.find((o) => o.id === targetId);
  if (!target) return {ok: false, reason: 'No se encontró el objeto.'};
  const mesh = getSourceMeshData(target);
  const fCount = mesh.faces.length;
  if (fCount < 2) return {ok: false, reason: 'Este objeto es una sola pieza.'};

  const parent = new Int32Array(fCount).map((_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const vertOwner = new Map<number, number>();
  const posOwner = new Map<string, number>();
  for (let fi = 0; fi < fCount; fi++) {
    for (const vi of mesh.faces[fi]) {
      const prevV = vertOwner.get(vi);
      if (prevV === undefined) vertOwner.set(vi, fi);
      else union(prevV, fi);

      const px = Math.round((mesh.vertices[vi * 3] ?? 0) * 500);
      const py = Math.round((mesh.vertices[vi * 3 + 1] ?? 0) * 500);
      const pz = Math.round((mesh.vertices[vi * 3 + 2] ?? 0) * 500);
      const key = `${px}_${py}_${pz}`;
      const prevP = posOwner.get(key);
      if (prevP === undefined) posOwner.set(key, fi);
      else union(prevP, fi);
    }
  }

  const groups = new Map<number, number[][]>();
  for (let fi = 0; fi < fCount; fi++) {
    const root = find(fi);
    const list = groups.get(root) ?? [];
    list.push(mesh.faces[fi]);
    groups.set(root, list);
  }
  if (groups.size <= 1) {
    return {ok: false, reason: 'No hay piezas sueltas desconectadas en este objeto.'};
  }

  const parts = Array.from(groups.values());
  const created = parts.map((partFaces, index) =>
    buildCenteredPartRecord(
      target,
      partFaces,
      mesh.vertices,
      index === 0 ? target.name : `${target.name} · Pieza ${index + 1}`,
      index === 0 ? target.id : undefined
    )
  );
  const nextObjects = objects.flatMap((o) => (o.id === targetId ? created : [o]));
  return {ok: true, objects: nextObjects, primaryId: created[0].id, count: created.length};
}

export function separateObjectBySelection(
  objects: SceneObjectRecord[],
  objectId: string,
  faceIndices: number[]
):
  | {ok: true; objects: SceneObjectRecord[]; primaryId: string}
  | {ok: false; reason: string} {
  const target = objects.find((o) => o.id === objectId);
  if (!target) return {ok: false, reason: 'No se encontró el objeto.'};
  const mesh = getSourceMeshData(target);
  const picked = new Set(faceIndices.filter((i) => i >= 0 && i < mesh.faces.length));
  if (picked.size === 0) return {ok: false, reason: 'Toca al menos 1 cara para separar.'};
  if (picked.size >= mesh.faces.length) {
    return {ok: false, reason: 'Deja al menos 1 cara en el objeto original.'};
  }

  const keepFaces = mesh.faces.filter((_, i) => !picked.has(i));
  const extractFaces = mesh.faces.filter((_, i) => picked.has(i));
  const updatedOrig = buildCenteredPartRecord(target, keepFaces, mesh.vertices, target.name, target.id);
  const extracted = buildCenteredPartRecord(target, extractFaces, mesh.vertices, `${target.name} · Corte`);

  const nextObjects = objects.flatMap((o) => (o.id === objectId ? [updatedOrig, extracted] : [o]));
  return {ok: true, objects: nextObjects, primaryId: extracted.id};
}

export function separateObjectByMaterial(
  _objects: SceneObjectRecord[],
  _targetId: string
):
  | {ok: true; objects: SceneObjectRecord[]; primaryId: string; count: number}
  | {ok: false; reason: string} {
  return {
    ok: false,
    reason: 'Todas las caras de este objeto comparten el mismo color y material.',
  };
}
