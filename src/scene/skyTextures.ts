import type * as THREE from 'three';
import {loadCustomSkyBlob} from '../storage/skyAssetStore';

export type BuiltinSkyPreset = 'day' | 'warm' | 'night';

const TEX_W = 512;
const TEX_H = 256;

function sunSpotFactor(
  u: number,
  v: number,
  sunU: number,
  sunV: number,
  radius: number,
  haloRadius: number
): {disc: number; halo: number} {
  const lonA = (u - 0.5) * Math.PI * 2;
  const latA = (0.5 - v) * Math.PI;
  const lonB = (sunU - 0.5) * Math.PI * 2;
  const latB = (0.5 - sunV) * Math.PI;
  const cosAng = Math.min(
    1,
    Math.max(
      -1,
      Math.sin(latA) * Math.sin(latB) +
        Math.cos(latA) * Math.cos(latB) * Math.cos(lonA - lonB)
    )
  );
  const ang = Math.acos(cosAng);
  const disc = ang < radius ? 1 - Math.pow(ang / radius, 2.2) : 0;
  const halo = Math.exp(-(ang * ang) / (2 * haloRadius * haloRadius));
  return {disc: Math.max(0, disc), halo};
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.min(1, Math.max(0, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function starAt(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  const f = n - Math.floor(n);
  return f > 0.9968 ? (f - 0.9968) / 0.0032 : 0;
}

export function createBuiltinSkyTexture(
  three: typeof THREE,
  preset: BuiltinSkyPreset
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el cielo procedural.');
  }

  const img = ctx.createImageData(TEX_W, TEX_H);
  const data = img.data;

  for (let y = 0; y < TEX_H; y += 1) {
    const v = y / (TEX_H - 1);
    const horizonSigned = 0.5 - v; // +0.5 zenith, 0 horizon, -0.5 nadir

    for (let x = 0; x < TEX_W; x += 1) {
      const u = x / TEX_W;
      let rgb: [number, number, number];

      if (preset === 'day') {
        const up = Math.max(0, horizonSigned * 2);
        const down = Math.max(0, -horizonSigned * 2);
        const base =
          horizonSigned >= 0
            ? mixRgb([214, 234, 252], [32, 114, 224], Math.pow(up, 0.58))
            : mixRgb([155, 166, 180], [56, 63, 74], Math.pow(down, 0.48));
        const {disc, halo} = sunSpotFactor(u, v, 0.25, 0.31, 0.048, 0.34);
        rgb = [
          base[0] + halo * 52 + disc * 120,
          base[1] + halo * 46 + disc * 114,
          base[2] + halo * 28 + disc * 85,
        ];
      } else if (preset === 'warm') {
        const up = Math.max(0, horizonSigned * 2);
        const down = Math.max(0, -horizonSigned * 2);
        const base =
          horizonSigned >= 0
            ? mixRgb([252, 168, 92], [52, 42, 86], Math.pow(up, 0.5))
            : mixRgb([122, 74, 56], [34, 24, 26], Math.pow(down, 0.45));
        const {disc, halo} = sunSpotFactor(u, v, 0.25, 0.42, 0.055, 0.42);
        rgb = [
          base[0] + halo * 86 + disc * 130,
          base[1] + halo * 44 + disc * 96,
          base[2] + halo * 16 + disc * 42,
        ];
      } else {
        const up = Math.max(0, horizonSigned * 2);
        const down = Math.max(0, -horizonSigned * 2);
        const base =
          horizonSigned >= 0
            ? mixRgb([26, 44, 80], [5, 8, 18], Math.pow(up, 0.52))
            : mixRgb([18, 24, 38], [6, 8, 13], Math.pow(down, 0.5));
        const {disc, halo} = sunSpotFactor(u, v, 0.25, 0.29, 0.032, 0.22);
        const star = horizonSigned > 0.06 ? starAt(x, y) * 185 * up : 0;
        rgb = [
          base[0] + halo * 38 + disc * 165 + star * 0.85,
          base[1] + halo * 52 + disc * 178 + star * 0.92,
          base[2] + halo * 76 + disc * 205 + star,
        ];
      }

      const idx = (y * TEX_W + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(rgb[0])));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(rgb[1])));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(rgb[2])));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new three.CanvasTexture(canvas);
  texture.mapping = three.EquirectangularReflectionMapping;
  texture.colorSpace = three.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const MAX_CUSTOM_SKY_W = 1280;
const MAX_CUSTOM_SKY_H = 768;

export async function loadCustomSkyTexture(
  three: typeof THREE,
  assetId: string
): Promise<THREE.Texture | null> {
  const blob = await loadCustomSkyBlob(assetId);
  if (!blob) return null;

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo cargar la textura personalizada.'));
      el.src = url;
    });
    const natW = Math.max(1, img.naturalWidth || img.width || 512);
    const natH = Math.max(1, img.naturalHeight || img.height || 256);
    const scale = Math.min(1, MAX_CUSTOM_SKY_W / natW, MAX_CUSTOM_SKY_H / natH);
    const outW = Math.max(2, Math.round(natW * scale));
    const outH = Math.max(2, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const texture = new three.Texture(img);
      texture.mapping = three.EquirectangularReflectionMapping;
      texture.colorSpace = three.SRGBColorSpace;
      texture.needsUpdate = true;
      return texture;
    }
    ctx.drawImage(img, 0, 0, outW, outH);
    const texture = new three.CanvasTexture(canvas);
    texture.mapping = three.EquirectangularReflectionMapping;
    texture.colorSpace = three.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
