import type * as THREE from 'three';
import {MaterialPresetId} from '../types/forma';
import {
  clampByte,
  generatePresetPixelMaps,
  MATERIAL_TEX_SIZE,
  ProceduralPixelMaps,
} from './materialPixelGenerators';
import {getMaterialPreset} from './materialPresets';

const TEX_SIZE = MATERIAL_TEX_SIZE;
const SPHERE_SIZE = 96;

function buildCanvasFromRgba(rgba: Uint8ClampedArray): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(TEX_SIZE, TEX_SIZE);
    img.data.set(rgba);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

function buildNormalCanvas(height: Float32Array, strength = 2.6): HTMLCanvasElement {
  const rgba = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);
  const idx = (x: number, y: number) =>
    ((y + TEX_SIZE) % TEX_SIZE) * TEX_SIZE + ((x + TEX_SIZE) % TEX_SIZE);

  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const dx = (height[idx(x + 1, y)] - height[idx(x - 1, y)]) * strength;
      const dy = (height[idx(x, y + 1)] - height[idx(x, y - 1)]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const p = (y * TEX_SIZE + x) * 4;
      rgba[p] = clampByte((nx * inv * 0.5 + 0.5) * 255);
      rgba[p + 1] = clampByte((ny * inv * 0.5 + 0.5) * 255);
      rgba[p + 2] = clampByte((nz * inv * 0.5 + 0.5) * 255);
      rgba[p + 3] = 255;
    }
  }
  return buildCanvasFromRgba(rgba);
}

export interface ProceduralMaterialTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
}

const pixelCache = new Map<MaterialPresetId, ProceduralPixelMaps>();
const spherePreviewCache = new Map<MaterialPresetId, string>();

function getPixelMaps(id: MaterialPresetId): ProceduralPixelMaps {
  let cached = pixelCache.get(id);
  if (!cached) {
    cached = generatePresetPixelMaps(id);
    pixelCache.set(id, cached);
  }
  return cached;
}

export function createProceduralTexturesForPreset(
  three: typeof THREE,
  id: MaterialPresetId
): ProceduralMaterialTextures {
  const maps = getPixelMaps(id);
  const mapCanvas = buildCanvasFromRgba(maps.albedo);
  const roughCanvas = buildCanvasFromRgba(maps.roughness);
  const normalCanvas = buildNormalCanvas(maps.height);

  const configure = (tex: THREE.CanvasTexture, isColor: boolean) => {
    tex.colorSpace = isColor ? three.SRGBColorSpace : three.NoColorSpace;
    tex.wrapS = three.RepeatWrapping;
    tex.wrapT = three.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(new three.CanvasTexture(mapCanvas), true);
  const roughnessMap = configure(new three.CanvasTexture(roughCanvas), false);
  const normalMap = configure(new three.CanvasTexture(normalCanvas), false);

  return {
    map,
    roughnessMap,
    normalMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      normalMap.dispose();
    },
  };
}

export function getMaterialSpherePreviewUrl(id: MaterialPresetId): string {
  const existing = spherePreviewCache.get(id);
  if (existing) return existing;

  const preset = getMaterialPreset(id);
  const maps = getPixelMaps(id);
  const canvas = document.createElement('canvas');
  canvas.width = SPHERE_SIZE;
  canvas.height = SPHERE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(SPHERE_SIZE, SPHERE_SIZE);
  const out = img.data;
  const half = SPHERE_SIZE / 2;
  const radius = half - 2;
  const lx = -0.48;
  const ly = -0.54;
  const lz = 0.69;
  const hx = -0.26;
  const hy = -0.3;
  const hz = 0.917;
  const shininess = preset ? Math.max(8, (1 - preset.roughness) * 90) : 24;
  const specWeight = preset ? (preset.metalness > 0.5 ? 0.65 : (1 - preset.roughness) * 0.48) : 0.25;
  const coatWeight = preset ? preset.clearcoat * 0.55 : 0;
  const coatShininess = preset ? Math.max(24, (1 - preset.clearcoatRoughness) * 140) : 48;
  const sheenWeight = preset ? preset.sheen * 48 : 0;

  for (let py = 0; py < SPHERE_SIZE; py++) {
    for (let px = 0; px < SPHERE_SIZE; px++) {
      const dx = (px + 0.5 - half) / radius;
      const dy = (py + 0.5 - half) / radius;
      const r2 = dx * dx + dy * dy;
      const p = (py * SPHERE_SIZE + px) * 4;
      if (r2 > 1) {
        out[p + 3] = 0;
        continue;
      }
      const nz = Math.sqrt(Math.max(0, 1 - r2));
      const u = ((Math.atan2(dx, nz) / Math.PI) * 0.5 + 0.5) * (TEX_SIZE - 1);
      const v = (Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + 0.5) * (TEX_SIZE - 1);
      const tx = Math.max(0, Math.min(TEX_SIZE - 1, Math.floor(u)));
      const ty = Math.max(0, Math.min(TEX_SIZE - 1, Math.floor(v)));
      const tp = (ty * TEX_SIZE + tx) * 4;

      const diff = Math.max(0, dx * lx + dy * ly + nz * lz);
      const light = 0.24 + diff * 0.82;
      const ndoth = Math.max(0, dx * hx + dy * hy + nz * hz);
      const spec =
        (Math.pow(ndoth, shininess) * specWeight +
          Math.pow(ndoth, coatShininess) * coatWeight) *
        255;
      const rim = Math.pow(1 - nz, 2.6) * (24 + sheenWeight);
      const aa = r2 > 0.92 ? Math.max(0, (1 - r2) / 0.08) : 1;

      out[p] = clampByte(maps.albedo[tp] * light + spec + rim);
      out[p + 1] = clampByte(maps.albedo[tp + 1] * light + spec + rim);
      out[p + 2] = clampByte(maps.albedo[tp + 2] * light + spec + rim);
      out[p + 3] = clampByte(255 * aa);
    }
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  spherePreviewCache.set(id, url);
  return url;
}
