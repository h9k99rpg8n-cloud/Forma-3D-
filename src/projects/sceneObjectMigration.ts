import {sanitizeObjectBones} from '../bones/boneTypes';
import {isDelkaFilterId} from '../scene/delkaCatalog';
import {sanitizeEditableMeshData} from '../scene/editableMeshData';
import {isMaterialPresetId} from '../scene/materialPresets';
import {
  isMirrorEligibleKind,
  normalizeMirrorAxes,
  normalizeMirrorPivot,
  normalizeMirrorPlane,
} from '../scene/mirrorCatalog';
import {sanitizeObjectSegments} from '../scene/primitiveSegments';
import {
  MAX_TEXT_DEPTH,
  MAX_TEXT_LETTER_SPACING,
  MAX_TEXT_SIZE,
  MIN_TEXT_DEPTH,
  MIN_TEXT_LETTER_SPACING,
  MIN_TEXT_SIZE,
  normalizeTextAngleDeg,
  sanitizeTextContent,
  sanitizeTextFontWeight,
} from '../scene/textCatalog';
import {SceneObjectKind, SceneObjectRecord} from '../types/forma';

const VALID_KINDS: SceneObjectKind[] = [
  'cube',
  'uv_sphere',
  'cylinder',
  'prism',
  'capsule',
  'cone',
  'torus',
  'plane',
  'circle',
  'grid',
  'suzanne',
  'light_directional',
  'light_point',
  'light_spot',
  'delka_2d',
  'delka_3d',
  'text_3d',
  'camera_scene',
];

export function parseTuple(
  val: unknown,
  fallback: [number, number, number],
  minMagnitude = 0
): [number, number, number] {
  if (!Array.isArray(val) || val.length !== 3) return [...fallback];
  const fix = (raw: unknown, fb: number): number => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fb;
    if (minMagnitude > 0 && Math.abs(n) < minMagnitude) {
      return n < 0 ? -minMagnitude : minMagnitude;
    }
    return n;
  };
  return [fix(val[0], fallback[0]), fix(val[1], fallback[1]), fix(val[2], fallback[2])];
}

export function numOrUndef(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

export function hexOrUndef(val: unknown): string | undefined {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)
    ? val.toUpperCase()
    : undefined;
}

export function sanitizeSceneObjectRecord(
  item: unknown,
  nextId: string
): SceneObjectRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Partial<SceneObjectRecord>;
  if (typeof raw.name !== 'string' || !VALID_KINDS.includes(raw.kind as SceneObjectKind)) {
    return null;
  }

  return {
    id: nextId,
    name: raw.name.trim() || 'Objeto',
    kind: raw.kind as SceneObjectKind,
    folderId:
      typeof raw.folderId === 'string' && raw.folderId ? raw.folderId : null,
    groupId:
      typeof raw.groupId === 'string' && raw.groupId ? raw.groupId : null,
    position: parseTuple(raw.position, [0, 0, 0]),
    rotation: parseTuple(raw.rotation, [0, 0, 0]),
    scale: parseTuple(raw.scale, [1, 1, 1], 0.01),
    color: hexOrUndef(raw.color),
    materialPreset: isMaterialPresetId(raw.materialPreset) ? raw.materialPreset : undefined,
    roughness: numOrUndef(raw.roughness, 0, 1),
    metalness: numOrUndef(raw.metalness, 0, 1),
    clearcoat: numOrUndef(raw.clearcoat, 0, 1),
    opacity: numOrUndef(raw.opacity, 0.05, 1),
    emissiveIntensity: numOrUndef(raw.emissiveIntensity, 0, 3),
    emissiveColor: hexOrUndef(raw.emissiveColor),
    textureAssetId:
      typeof raw.textureAssetId === 'string' && raw.textureAssetId ? raw.textureAssetId : undefined,
    textureFileName:
      typeof raw.textureFileName === 'string' && raw.textureFileName ? raw.textureFileName : undefined,
    textureTooHeavy: typeof raw.textureTooHeavy === 'boolean' ? raw.textureTooHeavy : undefined,
    delkaAssetId:
      typeof raw.delkaAssetId === 'string' && raw.delkaAssetId ? raw.delkaAssetId : undefined,
    delkaFileName:
      typeof raw.delkaFileName === 'string' && raw.delkaFileName ? raw.delkaFileName : undefined,
    delkaAspect: numOrUndef(raw.delkaAspect, 0.2, 5),
    delkaPlaying: typeof raw.delkaPlaying === 'boolean' ? raw.delkaPlaying : undefined,
    delkaMuted: typeof raw.delkaMuted === 'boolean' ? raw.delkaMuted : undefined,
    delkaFilter: isDelkaFilterId(raw.delkaFilter) ? raw.delkaFilter : undefined,
    textContent: raw.kind === 'text_3d' ? sanitizeTextContent(raw.textContent) : undefined,
    textSize: raw.kind === 'text_3d' ? numOrUndef(raw.textSize, MIN_TEXT_SIZE, MAX_TEXT_SIZE) : undefined,
    textDepth: raw.kind === 'text_3d' ? numOrUndef(raw.textDepth, MIN_TEXT_DEPTH, MAX_TEXT_DEPTH) : undefined,
    textAngleDeg:
      raw.kind === 'text_3d' && typeof raw.textAngleDeg === 'number'
        ? normalizeTextAngleDeg(raw.textAngleDeg)
        : undefined,
    textFontWeight:
      raw.kind === 'text_3d' && typeof raw.textFontWeight === 'string'
        ? sanitizeTextFontWeight(raw.textFontWeight)
        : undefined,
    textLetterSpacing:
      raw.kind === 'text_3d'
        ? numOrUndef(raw.textLetterSpacing, MIN_TEXT_LETTER_SPACING, MAX_TEXT_LETTER_SPACING)
        : undefined,
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    locked: typeof raw.locked === 'boolean' ? raw.locked : false,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    segments: sanitizeObjectSegments(raw.segments, raw.kind as SceneObjectKind),
    meshData: sanitizeEditableMeshData(raw.meshData),
    mirrorEnabled:
      isMirrorEligibleKind(raw.kind as SceneObjectKind) && raw.mirrorEnabled === true
        ? Boolean(normalizeMirrorPlane(raw.mirrorPlane) || normalizeMirrorAxes(raw.mirrorAxes))
        : undefined,
    mirrorAxes:
      isMirrorEligibleKind(raw.kind as SceneObjectKind)
        ? normalizeMirrorAxes(raw.mirrorAxes)
        : undefined,
    mirrorPivot:
      isMirrorEligibleKind(raw.kind as SceneObjectKind)
        ? normalizeMirrorPivot(raw.mirrorPivot)
        : undefined,
    mirrorPlane:
      isMirrorEligibleKind(raw.kind as SceneObjectKind)
        ? normalizeMirrorPlane(raw.mirrorPlane)
        : undefined,
    mirrorClipping:
      isMirrorEligibleKind(raw.kind as SceneObjectKind) && raw.mirrorEnabled === true
        ? raw.mirrorClipping !== false
        : undefined,
    intensity: numOrUndef(raw.intensity, 0, 200),
    castShadow: typeof raw.castShadow === 'boolean' ? raw.castShadow : undefined,
    lightRadius: numOrUndef(raw.lightRadius, 0.1, 6),
    sunAngle: numOrUndef(raw.sunAngle, 0.5, 45),
    distance: numOrUndef(raw.distance, 0, 100),
    decay: numOrUndef(raw.decay, 0, 4),
    spotAngle: numOrUndef(raw.spotAngle, 5, 85),
    penumbra: numOrUndef(raw.penumbra, 0, 1),
    colorTemperatureK: numOrUndef(raw.colorTemperatureK, 1800, 10000),
    shadowRadius: numOrUndef(raw.shadowRadius, 0, 20),
    sunElevationDeg: numOrUndef(raw.sunElevationDeg, 5, 90),
    cameraRadius: raw.kind === 'camera_scene' ? numOrUndef(raw.cameraRadius, 0.1, 6) : undefined,
    cameraFilter:
      raw.kind === 'camera_scene' && isDelkaFilterId(raw.cameraFilter)
        ? raw.cameraFilter
        : undefined,
    bones: isEditableKindForBones(raw.kind as SceneObjectKind)
      ? sanitizeObjectBones(raw.bones)
      : undefined,
  };
}

function isEditableKindForBones(kind: SceneObjectKind): boolean {
  return (
    kind === 'cube' || kind === 'uv_sphere' || kind === 'cylinder' || kind === 'prism' ||
    kind === 'capsule' || kind === 'cone' || kind === 'torus' || kind === 'plane' ||
    kind === 'circle' || kind === 'grid' || kind === 'suzanne'
  );
}
