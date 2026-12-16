import {MaterialPresetId} from '../types/forma';
import {
  MATERIAL_PRESETS,
  MaterialPresetDefinition,
  ThreeMaterialClass,
} from './threeMaterialCatalog';

export {MATERIAL_PRESETS};
export type {MaterialPresetDefinition, ThreeMaterialClass};

export const VALID_MATERIAL_PRESET_IDS: MaterialPresetId[] = MATERIAL_PRESETS.map(
  (item) => item.id
);

export function isMaterialPresetId(val: unknown): val is MaterialPresetId {
  return (
    typeof val === 'string' &&
    VALID_MATERIAL_PRESET_IDS.includes(val as MaterialPresetId)
  );
}

export function getMaterialPreset(
  id: MaterialPresetId | undefined
): MaterialPresetDefinition | null {
  if (!id) return null;
  return MATERIAL_PRESETS.find((item) => item.id === id) ?? null;
}

export function normalizeMaterialSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
