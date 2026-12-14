import {generateProjectId} from '../projects/projectService';
import {SceneObjectKind, SceneObjectRecord, TextFontWeight, TextKind} from '../types/forma';
import {getDefaultSpawnRotation, getDefaultSpawnScale} from './primitiveCatalog';
import {clampNumber, DEFAULT_OBJECT_COLOR} from './transformMath';

export interface Text3dDefinition {
  kind: TextKind;
  label: string;
  defaultText: string;
  defaultSize: number;
  defaultDepth: number;
  defaultAngleDeg: number;
  defaultFontWeight: TextFontWeight;
  defaultLetterSpacing: number;
  defaultPosition: [number, number, number];
}

export const MIN_TEXT_SIZE = 0.15;
export const MAX_TEXT_SIZE = 4;
export const MIN_TEXT_DEPTH = 0.02;
export const MAX_TEXT_DEPTH = 2.5;
export const MIN_TEXT_LETTER_SPACING = -0.05;
export const MAX_TEXT_LETTER_SPACING = 0.6;
export const MAX_TEXT_CONTENT_LENGTH = 80;

export const TEXT_3D_DEFINITION: Text3dDefinition = {
  kind: 'text_3d',
  label: 'Texto 3D',
  defaultText: 'Texto',
  defaultSize: 0.75,
  defaultDepth: 0.24,
  defaultAngleDeg: 0,
  defaultFontWeight: 'normal',
  defaultLetterSpacing: 0,
  defaultPosition: [0, 0.55, 0],
};

export type TextPropsPatch = Partial<
  Pick<
    SceneObjectRecord,
    'textContent' | 'textSize' | 'textDepth' | 'textAngleDeg' | 'textFontWeight' | 'textLetterSpacing'
  >
>;

export function isTextKind(kind: SceneObjectKind): kind is TextKind {
  return kind === 'text_3d';
}

export function normalizeTextAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return Math.round(wrapped * 10) / 10;
}

export function sanitizeTextContent(raw: string | undefined): string {
  if (typeof raw !== 'string') return TEXT_3D_DEFINITION.defaultText;
  const normalized = raw.replace(/\r\n?/g, '\n');
  return normalized.slice(0, MAX_TEXT_CONTENT_LENGTH);
}

export function sanitizeTextSize(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return TEXT_3D_DEFINITION.defaultSize;
  }
  return clampNumber(raw, MIN_TEXT_SIZE, MAX_TEXT_SIZE, 2);
}

export function sanitizeTextDepth(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return TEXT_3D_DEFINITION.defaultDepth;
  }
  return clampNumber(raw, MIN_TEXT_DEPTH, MAX_TEXT_DEPTH, 2);
}

export function sanitizeTextFontWeight(raw: unknown): TextFontWeight {
  return raw === 'bold' ? 'bold' : 'normal';
}

export function sanitizeTextLetterSpacing(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return TEXT_3D_DEFINITION.defaultLetterSpacing;
  }
  return clampNumber(raw, MIN_TEXT_LETTER_SPACING, MAX_TEXT_LETTER_SPACING, 2);
}

export function resolveTextProps(record: Partial<SceneObjectRecord>): {
  textContent: string;
  textSize: number;
  textDepth: number;
  textAngleDeg: number;
  textFontWeight: TextFontWeight;
  textLetterSpacing: number;
} {
  return {
    textContent: sanitizeTextContent(record.textContent),
    textSize: sanitizeTextSize(record.textSize),
    textDepth: sanitizeTextDepth(record.textDepth),
    textAngleDeg: normalizeTextAngleDeg(record.textAngleDeg ?? TEXT_3D_DEFINITION.defaultAngleDeg),
    textFontWeight: sanitizeTextFontWeight(record.textFontWeight),
    textLetterSpacing: sanitizeTextLetterSpacing(record.textLetterSpacing),
  };
}

export function sanitizeTextPropsPatch(patch: TextPropsPatch): TextPropsPatch {
  const next: TextPropsPatch = {};
  if ('textContent' in patch) {
    next.textContent = sanitizeTextContent(patch.textContent);
  }
  if (typeof patch.textSize === 'number') {
    next.textSize = sanitizeTextSize(patch.textSize);
  }
  if (typeof patch.textDepth === 'number') {
    next.textDepth = sanitizeTextDepth(patch.textDepth);
  }
  if (typeof patch.textAngleDeg === 'number') {
    next.textAngleDeg = normalizeTextAngleDeg(patch.textAngleDeg);
  }
  if ('textFontWeight' in patch) {
    next.textFontWeight = sanitizeTextFontWeight(patch.textFontWeight);
  }
  if (typeof patch.textLetterSpacing === 'number') {
    next.textLetterSpacing = sanitizeTextLetterSpacing(patch.textLetterSpacing);
  }
  return next;
}

export function generateTextName(existingObjects: SceneObjectRecord[]): string {
  const baseName = TEXT_3D_DEFINITION.label;
  const usedNames = new Set(existingObjects.map((item) => item.name.toLowerCase()));
  if (!usedNames.has(baseName.toLowerCase())) return baseName;
  let counter = 1;
  while (counter < 1000) {
    const candidate = `${baseName}.${String(counter).padStart(3, '0')}`;
    if (!usedNames.has(candidate.toLowerCase())) return candidate;
    counter += 1;
  }
  return `${baseName}.${Date.now()}`;
}

export function buildNewTextRecord(existingObjects: SceneObjectRecord[]): SceneObjectRecord {
  return {
    id: generateProjectId(),
    name: generateTextName(existingObjects),
    kind: 'text_3d',
    position: [...TEXT_3D_DEFINITION.defaultPosition],
    rotation: getDefaultSpawnRotation(),
    scale: getDefaultSpawnScale(),
    color: DEFAULT_OBJECT_COLOR,
    textContent: TEXT_3D_DEFINITION.defaultText,
    textSize: TEXT_3D_DEFINITION.defaultSize,
    textDepth: TEXT_3D_DEFINITION.defaultDepth,
    textAngleDeg: TEXT_3D_DEFINITION.defaultAngleDeg,
    textFontWeight: TEXT_3D_DEFINITION.defaultFontWeight,
    textLetterSpacing: TEXT_3D_DEFINITION.defaultLetterSpacing,
    visible: true,
    createdAt: Date.now(),
  };
}

export function applyTextPropsUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  patch: TextPropsPatch
): SceneObjectRecord[] {
  const clean = sanitizeTextPropsPatch(patch);
  return objects.map((item) => (item.id === objectId ? {...item, ...clean} : item));
}
