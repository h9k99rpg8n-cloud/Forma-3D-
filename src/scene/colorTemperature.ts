export const MIN_COLOR_TEMP_K = 1800;
export const MAX_COLOR_TEMP_K = 10000;
export const DEFAULT_COLOR_TEMP_K = 5600;

export interface ColorTempPreset {
  kelvin: number;
  label: string;
}

export const COLOR_TEMP_PRESETS: ColorTempPreset[] = [
  {kelvin: 2500, label: 'Atardecer'},
  {kelvin: 3200, label: 'Cálida'},
  {kelvin: 5600, label: 'Día'},
  {kelvin: 8500, label: 'Fría'},
];

export function clampColorTempK(kelvin: number): number {
  if (!Number.isFinite(kelvin)) return DEFAULT_COLOR_TEMP_K;
  return Math.round(Math.min(MAX_COLOR_TEMP_K, Math.max(MIN_COLOR_TEMP_K, kelvin)));
}

function channelToHex(channel: number): string {
  const clamped = Math.round(Math.min(255, Math.max(0, channel)));
  return clamped.toString(16).padStart(2, '0').toUpperCase();
}

/**
 * Converts correlated color temperature (Kelvin) to sRGB hex
 * using Tanner Helland's blackbody approximation (aligned with Blender Blackbody).
 */
export function kelvinToHex(kelvin: number): string {
  const k = clampColorTempK(kelvin) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (k <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(Math.max(1, k)) - 161.1195681661;
    b = k <= 19 ? 0 : 138.5177312231 * Math.log(Math.max(1, k - 10)) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(k - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(k - 60, -0.0755148492);
    b = 255;
  }

  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
}

export function describeColorTempK(kelvin: number): {
  label: string;
  toneClass: string;
} {
  const k = clampColorTempK(kelvin);
  if (k < 2900) {
    return {label: 'Atardecer · Muy cálida', toneClass: 'text-orange-300'};
  }
  if (k < 4600) {
    return {label: 'Luz cálida', toneClass: 'text-amber-300'};
  }
  if (k <= 6300) {
    return {label: 'Neutra · Día', toneClass: 'text-[#F3F4F6]'};
  }
  return {label: 'Luz fría · Cielo', toneClass: 'text-sky-300'};
}

export function combineLightColorAndTempHex(
  baseHex: string,
  colorTemperatureK?: number
): string {
  const cleanBase = /^#[0-9A-F]{6}$/i.test(baseHex) ? baseHex : '#FFFFFF';
  if (typeof colorTemperatureK !== 'number' || !Number.isFinite(colorTemperatureK)) {
    return cleanBase.toUpperCase();
  }
  const kelvinHex = kelvinToHex(colorTemperatureK);
  const br = parseInt(cleanBase.slice(1, 3), 16) / 255;
  const bg = parseInt(cleanBase.slice(3, 5), 16) / 255;
  const bb = parseInt(cleanBase.slice(5, 7), 16) / 255;
  const kr = parseInt(kelvinHex.slice(1, 3), 16) / 255;
  const kg = parseInt(kelvinHex.slice(3, 5), 16) / 255;
  const kb = parseInt(kelvinHex.slice(5, 7), 16) / 255;

  return `#${channelToHex(br * kr * 255)}${channelToHex(bg * kg * 255)}${channelToHex(bb * kb * 255)}`;
}

