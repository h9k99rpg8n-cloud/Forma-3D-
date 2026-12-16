export const DEFAULT_OBJECT_COLOR = '#9CA3AF';
export const MIN_SAFE_SCALE = 0.01;
export const MAX_SAFE_SCALE = 25;

export interface BaseColorSwatch {
  hex: string;
  name: string;
}

export const BASE_COLOR_PALETTE: BaseColorSwatch[] = [
  {hex: '#FFFFFF', name: 'Blanco'},
  {hex: '#9CA3AF', name: 'Gris neutro'},
  {hex: '#4B5563', name: 'Gris pizarra'},
  {hex: '#111827', name: 'Negro'},
  {hex: '#EF4444', name: 'Rojo'},
  {hex: '#F97316', name: 'Naranja'},
  {hex: '#EAB308', name: 'Amarillo'},
  {hex: '#22C55E', name: 'Verde'},
  {hex: '#3B82F6', name: 'Azul'},
  {hex: '#8B5CF6', name: 'Morado'},
  {hex: '#EC4899', name: 'Rosa'},
  {hex: '#E5E7EB', name: 'Blanco suave'},
];

export function normalizeHexColor(value: string | undefined): string {
  if (!value) return DEFAULT_OBJECT_COLOR;
  const trimmed = value.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(trimmed) ? trimmed : DEFAULT_OBJECT_COLOR;
}

export function roundAxisValue(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
}

export function radiansToDegrees(rad: number): number {
  return roundAxisValue((rad * 180) / Math.PI, 1);
}

export function degreesToRadians(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return (deg * Math.PI) / 180;
}

export function clampSafeScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return roundAxisValue(Math.min(MAX_SAFE_SCALE, Math.max(MIN_SAFE_SCALE, value)), 2);
}

export function formatAxisDisplay(value: number, decimals = 2): string {
  const clean = roundAxisValue(value, decimals);
  return String(clean);
}

export function parseAxisNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export const MIN_LIGHT_RADIUS = 0.1;
export const MAX_LIGHT_RADIUS = 6;
export const DEFAULT_LIGHT_RADIUS = 0.5;
export const MIN_SUN_ANGLE = 0.5;
export const MAX_SUN_ANGLE = 45;
export const MIN_SPOT_ANGLE = 5;
export const MAX_SPOT_ANGLE = 85;
export const MIN_SHADOW_RADIUS = 0;
export const MAX_SHADOW_RADIUS = 20;
export const DEFAULT_SHADOW_RADIUS = 2.5;
export const MIN_SUN_ELEVATION = 5;
export const MAX_SUN_ELEVATION = 90;
export const DEFAULT_SUN_ELEVATION = 52;

export function clampNumber(
  value: number,
  min: number,
  max: number,
  decimals = 2
): number {
  if (!Number.isFinite(value)) return min;
  return roundAxisValue(Math.min(max, Math.max(min, value)), decimals);
}

