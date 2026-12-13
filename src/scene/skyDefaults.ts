import {SkyPresetKind, SkySettings} from '../types/forma';

export const VALID_SKY_PRESETS: readonly SkyPresetKind[] = [
  'day',
  'warm',
  'night',
  'custom',
  'none',
];

export const MIN_SKY_STRENGTH = 0;
export const MAX_SKY_STRENGTH = 3;

export function createDefaultSkySettings(): SkySettings {
  return {
    preset: 'none',
    strength: 1,
    rotationDeg: 0,
    illuminate: true,
  };
}

export function normalizeSkyRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return Number(wrapped.toFixed(1));
}

export function clampSkyStrength(strength: number): number {
  if (!Number.isFinite(strength)) return 1;
  const clamped = Math.min(MAX_SKY_STRENGTH, Math.max(MIN_SKY_STRENGTH, strength));
  return Number(clamped.toFixed(2));
}

export function sanitizeSkySettings(raw: unknown): SkySettings {
  if (!raw || typeof raw !== 'object') {
    return createDefaultSkySettings();
  }
  const src = raw as Partial<SkySettings>;
  const preset: SkyPresetKind = VALID_SKY_PRESETS.includes(src.preset as SkyPresetKind)
    ? (src.preset as SkyPresetKind)
    : 'none';
  const customAssetId =
    typeof src.customAssetId === 'string' && src.customAssetId.trim()
      ? src.customAssetId.trim()
      : undefined;
  const customFileName =
    typeof src.customFileName === 'string' && src.customFileName.trim()
      ? src.customFileName.trim().slice(0, 120)
      : undefined;

  return {
    preset: preset === 'custom' && !customAssetId ? 'none' : preset,
    strength: clampSkyStrength(typeof src.strength === 'number' ? src.strength : 1),
    rotationDeg: normalizeSkyRotationDeg(
      typeof src.rotationDeg === 'number' ? src.rotationDeg : 0
    ),
    illuminate: typeof src.illuminate === 'boolean' ? src.illuminate : true,
    customAssetId,
    customFileName,
    customAspectWarning:
      typeof src.customAspectWarning === 'boolean' ? src.customAspectWarning : undefined,
  };
}

export function cloneSkySettings(sky?: SkySettings): SkySettings {
  const safe = sanitizeSkySettings(sky);
  return {...safe};
}

export function areSkySettingsEqual(a: SkySettings, b: SkySettings): boolean {
  return (
    a.preset === b.preset &&
    Math.abs(a.strength - b.strength) < 0.005 &&
    Math.abs(a.rotationDeg - b.rotationDeg) < 0.05 &&
    a.illuminate === b.illuminate &&
    (a.customAssetId ?? undefined) === (b.customAssetId ?? undefined)
  );
}

export function getSkyPresetLabel(preset: SkyPresetKind): string {
  switch (preset) {
    case 'day':
      return 'Día';
    case 'warm':
      return 'Cálido';
    case 'night':
      return 'Noche';
    case 'custom':
      return 'Personalizado';
    case 'none':
      return 'Ninguno';
  }
}
