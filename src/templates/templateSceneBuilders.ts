import {SceneObjectRecord, SkySettings, TemplateKind} from '../types/forma';
import {
  createBootMesh,
  createCrenelWallMesh,
  createTaperedBoxMesh,
  makeTemplatePart as makePart,
} from './templatePrimitives';

function buildCharacterObjects(): SceneObjectRecord[] {
  return [
    makePart({
      name: 'Bota izq.',
      kind: 'cube',
      position: [-0.19, 0.09, 0.02],
      color: '#4B2E1E',
      materialPreset: 'clay',
      meshData: createBootMesh(-1),
      offsetMs: 1,
    }),
    makePart({
      name: 'Bota der.',
      kind: 'cube',
      position: [0.19, 0.09, 0.02],
      color: '#4B2E1E',
      materialPreset: 'clay',
      meshData: createBootMesh(1),
      offsetMs: 2,
    }),
    makePart({
      name: 'Pierna izq.',
      kind: 'cylinder',
      position: [-0.18, 0.57, 0],
      scale: [0.22, 0.49, 0.24],
      color: '#1E3A8A',
      materialPreset: 'clay',
      offsetMs: 3,
    }),
    makePart({
      name: 'Pierna der.',
      kind: 'cylinder',
      position: [0.18, 0.57, 0],
      scale: [0.22, 0.49, 0.24],
      color: '#1E3A8A',
      materialPreset: 'clay',
      offsetMs: 4,
    }),
    makePart({
      name: 'Cintura',
      kind: 'cube',
      position: [0, 1.04, 0],
      color: '#1F2937',
      materialPreset: 'plastic',
      meshData: createTaperedBoxMesh(0.28, 0.16, 0.26, 0.15, 0.12),
      offsetMs: 5,
    }),
    makePart({
      name: 'Torso',
      kind: 'cube',
      position: [0, 1.48, 0],
      color: '#2563EB',
      materialPreset: 'clay',
      meshData: createTaperedBoxMesh(0.26, 0.15, 0.36, 0.19, 0.34),
      offsetMs: 6,
    }),
    makePart({
      name: 'Brazo izq.',
      kind: 'capsule',
      position: [-0.46, 1.42, 0.02],
      rotation: [0.08, 0, -0.14],
      scale: [0.24, 0.48, 0.24],
      color: '#E7B89A',
      materialPreset: 'clay',
      offsetMs: 7,
    }),
    makePart({
      name: 'Brazo der.',
      kind: 'capsule',
      position: [0.46, 1.42, 0.02],
      rotation: [0.08, 0, 0.14],
      scale: [0.24, 0.48, 0.24],
      color: '#E7B89A',
      materialPreset: 'clay',
      offsetMs: 8,
    }),
    makePart({
      name: 'Cuello',
      kind: 'cylinder',
      position: [0, 1.88, 0],
      scale: [0.16, 0.11, 0.16],
      color: '#E7B89A',
      materialPreset: 'clay',
      offsetMs: 9,
    }),
    makePart({
      name: 'Cabeza',
      kind: 'uv_sphere',
      position: [0, 2.18, 0.02],
      scale: [0.3, 0.34, 0.32],
      color: '#E7B89A',
      materialPreset: 'clay',
      offsetMs: 10,
    }),
    makePart({
      name: 'Cabello',
      kind: 'uv_sphere',
      position: [0, 2.27, -0.02],
      scale: [0.32, 0.25, 0.33],
      color: '#3B2820',
      materialPreset: 'clay',
      offsetMs: 11,
    }),
  ];
}

function buildCastleObjects(): SceneObjectRecord[] {
  const towers: Array<{name: string; roof: string; x: number; z: number; idx: number}> = [
    {name: 'Torre NO', roof: 'Techo NO', x: -1.9, z: -1.9, idx: 2},
    {name: 'Torre NE', roof: 'Techo NE', x: 1.9, z: -1.9, idx: 4},
    {name: 'Torre SO', roof: 'Techo SO', x: -1.9, z: 1.9, idx: 6},
    {name: 'Torre SE', roof: 'Techo SE', x: 1.9, z: 1.9, idx: 8},
  ];
  const parts: SceneObjectRecord[] = [
    makePart({
      name: 'Patio',
      kind: 'plane',
      position: [0, 0.01, 0],
      scale: [3.2, 1, 3.2],
      color: '#64748B',
      materialPreset: 'marble',
      offsetMs: 1,
    }),
  ];
  for (const t of towers) {
    parts.push(
      makePart({
        name: t.name,
        kind: 'cylinder',
        position: [t.x, 1.12, t.z],
        scale: [0.76, 1.4, 0.76],
        color: '#94A3B8',
        materialPreset: 'brick',
        offsetMs: t.idx,
      }),
      makePart({
        name: t.roof,
        kind: 'cone',
        position: [t.x, 2.66, t.z],
        scale: [0.9, 0.62, 0.9],
        color: '#B91C1C',
        materialPreset: 'clay',
        offsetMs: t.idx + 1,
      })
    );
  }
  parts.push(
    makePart({
      name: 'Muralla trasera',
      kind: 'cube',
      position: [0, 0.85, -1.9],
      color: '#9CA3AF',
      materialPreset: 'brick',
      meshData: createCrenelWallMesh(1.45, 0.85, 0.24),
      offsetMs: 10,
    }),
    makePart({
      name: 'Muralla izq.',
      kind: 'cube',
      position: [-1.9, 0.85, 0],
      rotation: [0, Math.PI / 2, 0],
      color: '#9CA3AF',
      materialPreset: 'brick',
      meshData: createCrenelWallMesh(1.45, 0.85, 0.24),
      offsetMs: 11,
    }),
    makePart({
      name: 'Muralla der.',
      kind: 'cube',
      position: [1.9, 0.85, 0],
      rotation: [0, Math.PI / 2, 0],
      color: '#9CA3AF',
      materialPreset: 'brick',
      meshData: createCrenelWallMesh(1.45, 0.85, 0.24),
      offsetMs: 12,
    }),
    makePart({
      name: 'Muralla frontal izq.',
      kind: 'cube',
      position: [-1.06, 0.85, 1.9],
      color: '#9CA3AF',
      materialPreset: 'brick',
      meshData: createCrenelWallMesh(0.56, 0.85, 0.24),
      offsetMs: 13,
    }),
    makePart({
      name: 'Muralla frontal der.',
      kind: 'cube',
      position: [1.06, 0.85, 1.9],
      color: '#9CA3AF',
      materialPreset: 'brick',
      meshData: createCrenelWallMesh(0.56, 0.85, 0.24),
      offsetMs: 14,
    }),
    makePart({
      name: 'Portón',
      kind: 'cube',
      position: [0, 0.65, 1.88],
      scale: [0.76, 0.92, 0.22],
      color: '#78350F',
      materialPreset: 'wood',
      offsetMs: 15,
    }),
    makePart({
      name: 'Torreón central',
      kind: 'cube',
      position: [0, 1.45, -0.35],
      color: '#CBD5E1',
      materialPreset: 'brick',
      meshData: createTaperedBoxMesh(0.88, 0.88, 0.78, 0.78, 1.45),
      offsetMs: 16,
    }),
    makePart({
      name: 'Techo central',
      kind: 'cone',
      position: [0, 3.46, -0.35],
      scale: [1.35, 0.82, 1.35],
      color: '#991B1B',
      materialPreset: 'clay',
      offsetMs: 17,
    })
  );
  return parts;
}

export function buildTemplateSceneContent(template: TemplateKind): {
  objects: SceneObjectRecord[];
  sky?: Partial<SkySettings>;
} {
  if (template === 'character') {
    return {
      objects: buildCharacterObjects(),
      sky: {preset: 'day', strength: 0.9, illuminate: true},
    };
  }
  if (template === 'scene') {
    return {
      objects: buildCastleObjects(),
      sky: {preset: 'warm', strength: 1.0, illuminate: true},
    };
  }
  return {objects: []};
}
