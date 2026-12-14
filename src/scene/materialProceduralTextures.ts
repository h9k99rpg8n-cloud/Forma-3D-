import type * as THREE from 'three';
import {MaterialPresetId} from '../types/forma';
import {
  clampByte,
  generatePresetPixelMaps,
  MATERIAL_TEX_SIZE,
  ProceduralPixelMaps,
} from './materialPixelGenerators';

const TEX_SIZE = MATERIAL_TEX_SIZE;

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

export function clearProceduralPixelCache(): void {
  pixelCache.clear();
}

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
