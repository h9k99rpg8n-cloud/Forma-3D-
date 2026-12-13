import {generateProjectId} from '../projects/projectService';
import {createDefaultEditableMesh} from '../scene/editableMeshData';
import {
  EditableMeshData,
  MaterialPresetId,
  PrimitiveKind,
  SceneObjectRecord,
} from '../types/forma';

export function createTaperedBoxMesh(
  bx: number,
  bz: number,
  tx: number,
  tz: number,
  halfH: number
): EditableMeshData {
  return {
    vertices: [
      -bx, -halfH, bz,
      bx, -halfH, bz,
      tx, halfH, tz,
      -tx, halfH, tz,
      -bx, -halfH, -bz,
      bx, -halfH, -bz,
      tx, halfH, -tz,
      -tx, halfH, -tz,
    ],
    faces: [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [1, 5, 6, 2],
      [4, 0, 3, 7],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ],
  };
}

export function createBootMesh(sideSign: 1 | -1): EditableMeshData {
  const x0 = -0.11;
  const x1 = 0.11;
  const zBack = -0.13;
  const zMid = 0.08;
  const zToe = 0.23;
  const y0 = -0.09;
  const yToe = 0.03;
  const yTop = 0.09;
  const shift = sideSign * 0.01;
  return {
    vertices: [
      x0 + shift, y0, zBack,
      x1 + shift, y0, zBack,
      x1 + shift, y0, zToe,
      x0 + shift, y0, zToe,
      x0 + shift, yTop, zBack,
      x1 + shift, yTop, zBack,
      x1 + shift, yTop, zMid,
      x0 + shift, yTop, zMid,
      x0 + shift, yToe, zToe,
      x1 + shift, yToe, zToe,
    ],
    faces: [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [7, 6, 9, 8],
      [0, 1, 5, 4],
      [3, 8, 9, 2],
      [0, 4, 7, 3],
      [3, 7, 8],
      [1, 2, 6, 5],
      [2, 9, 6],
    ],
  };
}

export function createCrenelWallMesh(
  halfW: number,
  halfH: number,
  halfD: number
): EditableMeshData {
  const merlonH = 0.24;
  const xL = -halfW;
  const xR = halfW;
  const xM1 = -halfW * 0.34;
  const xM2 = halfW * 0.34;
  return {
    vertices: [
      xL, -halfH, halfD,
      xR, -halfH, halfD,
      xR, halfH, halfD,
      xL, halfH, halfD,
      xL, -halfH, -halfD,
      xR, -halfH, -halfD,
      xR, halfH, -halfD,
      xL, halfH, -halfD,
      xM1, halfH + merlonH, halfD,
      xM2, halfH + merlonH, halfD,
      xM2, halfH + merlonH, -halfD,
      xM1, halfH + merlonH, -halfD,
    ],
    faces: [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [1, 5, 6, 2],
      [4, 0, 3, 7],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
      [3, 2, 9, 8],
      [6, 7, 11, 10],
      [2, 6, 10, 9],
      [7, 3, 8, 11],
      [8, 9, 10, 11],
    ],
  };
}

export function makeTemplatePart(params: {
  name: string;
  kind: PrimitiveKind;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color: string;
  materialPreset?: MaterialPresetId;
  meshData?: EditableMeshData;
  offsetMs: number;
}): SceneObjectRecord {
  return {
    id: generateProjectId(),
    name: params.name,
    kind: params.kind,
    position: params.position,
    rotation: params.rotation ?? [0, 0, 0],
    scale: params.scale ?? [1, 1, 1],
    color: params.color,
    materialPreset: params.materialPreset,
    visible: true,
    createdAt: Date.now() + params.offsetMs,
    meshData: params.meshData ?? createDefaultEditableMesh(params.kind),
  };
}
