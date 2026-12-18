import {MaterialPresetId} from '../types/forma';
import {
  fbm,
  sampleBrickPattern,
  sampleMarblePattern,
  sampleWoodPattern,
  smoothNoise,
} from './materialProceduralPatterns';

export const MATERIAL_TEX_SIZE = 256;

export interface ProceduralPixelMaps {
  albedo: Uint8ClampedArray;
  roughness: Uint8ClampedArray;
  height: Float32Array;
}

export function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function generatePresetPixelMaps(id: MaterialPresetId): ProceduralPixelMaps {
  const size = MATERIAL_TEX_SIZE;
  const albedo = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p = i * 4;
      let r = 200;
      let g = 200;
      let b = 200;
      let rough = 128;
      let h = 0.5;

      if (id === 'brick') {
        const s = sampleBrickPattern(u, v);
        r = s.r; g = s.g; b = s.b; rough = s.rough; h = s.height;
      } else if (id === 'marble') {
        const s = sampleMarblePattern(u, v);
        r = s.r; g = s.g; b = s.b; rough = s.rough; h = s.height;
      } else if (id === 'clay') {
        const soft = fbm(u * 9, v * 9, 29);
        const finger = Math.sin((u * 14 + soft * 1.8) * Math.PI) * 0.5 + 0.5;
        r = 228 + (soft - 0.5) * 14;
        g = 122 + (soft - 0.5) * 14;
        b = 76 + (soft - 0.5) * 10;
        rough = 185 + finger * 22;
        h = 0.5 + soft * 0.22 + finger * 0.08;
      } else if (id === 'wood') {
        const s = sampleWoodPattern(u, v);
        r = s.r; g = s.g; b = s.b; rough = s.rough; h = s.height;
      } else if (id === 'metal') {
        const brush = smoothNoise(u * 6, v * 72, 53);
        const sheen = 196 + (brush - 0.5) * 38;
        r = sheen;
        g = sheen + 4;
        b = sheen + 10;
        rough = 52 + brush * 34;
        h = 0.5 + brush * 0.18;
      } else if (id === 'stone') {
        const coarse = fbm(u * 12, v * 12, 71);
        const grit = smoothNoise(u * 38, v * 38, 83);
        const crackWave = Math.abs(Math.sin((u * 2.4 + v * 1.9 + coarse * 1.6) * Math.PI));
        const fissure = crackWave < 0.07 ? (0.07 - crackWave) * 8 : 0;
        const base = 136 + (coarse - 0.5) * 44 + (grit - 0.5) * 24 - fissure * 36;
        r = base + 3;
        g = base + 2;
        b = base - 2;
        rough = 216 + (grit - 0.5) * 32;
        h = Math.max(0.08, 0.55 + (coarse - 0.5) * 0.35 + (grit - 0.5) * 0.16 - fissure * 0.28);
      } else if (id === 'smooth') {
        const silk = smoothNoise(u * 8, v * 8, 97);
        const base = 242 + (silk - 0.5) * 6;
        r = base;
        g = base + 1;
        b = base + 3;
        rough = 32 + silk * 10;
        h = 0.5 + silk * 0.02;
      } else {
        const micro = smoothNoise(u * 26, v * 26, 61);
        r = 56 + (micro - 0.5) * 10;
        g = 148 + (micro - 0.5) * 12;
        b = 236 + (micro - 0.5) * 10;
        rough = 50 + micro * 16;
        h = 0.5 + micro * 0.06;
      }

      albedo[p] = clampByte(r);
      albedo[p + 1] = clampByte(g);
      albedo[p + 2] = clampByte(b);
      albedo[p + 3] = 255;

      const rv = clampByte(rough);
      roughness[p] = rv;
      roughness[p + 1] = rv;
      roughness[p + 2] = rv;
      roughness[p + 3] = 255;

      height[i] = h;
    }
  }

  return {albedo, roughness, height};
}
