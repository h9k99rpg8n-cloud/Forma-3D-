import {MaterialPresetId} from '../types/forma';

export const MATERIAL_TEX_SIZE = 256;

export interface ProceduralPixelMaps {
  albedo: Uint8ClampedArray;
  roughness: Uint8ClampedArray;
  height: Float32Array;
}

export function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2d(xi, yi, seed);
  const b = hash2d(xi + 1, yi, seed);
  const c = hash2d(xi, yi + 1, seed);
  const d = hash2d(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number): number {
  return (
    smoothNoise(x, y, seed) * 0.55 +
    smoothNoise(x * 2.1, y * 2.1, seed + 7) * 0.3 +
    smoothNoise(x * 4.3, y * 4.3, seed + 19) * 0.15
  );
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
        const rows = 4;
        const cols = 2;
        const rowIdx = Math.floor(v * rows);
        const rowV = (v * rows) % 1;
        const offsetU = rowIdx % 2 === 1 ? 0.5 : 0;
        const colIdx = Math.floor(((u + offsetU) % 1) * cols);
        const colU = (((u + offsetU) % 1) * cols) % 1;
        const mortar = rowV < 0.1 || rowV > 0.9 || colU < 0.055 || colU > 0.945;
        const grain = fbm(u * 16, v * 16, 3);
        if (mortar) {
          const m = 188 + (grain - 0.5) * 26;
          r = m;
          g = m - 6;
          b = m - 14;
          rough = 242;
          h = 0.18 + grain * 0.1;
        } else {
          const brickTone = (hash2d(colIdx, rowIdx, 11) - 0.5) * 28;
          r = 166 + brickTone + (grain - 0.5) * 32;
          g = 76 + brickTone * 0.45 + (grain - 0.5) * 20;
          b = 54 + brickTone * 0.3 + (grain - 0.5) * 16;
          rough = 210 + (grain - 0.5) * 25;
          h = 0.72 + grain * 0.26;
        }
      } else if (id === 'marble') {
        const warp = fbm(u * 5, v * 5, 13) * 2.4;
        const veinRaw = Math.abs(Math.sin((u * 3.5 + v * 2.2 + warp) * Math.PI));
        const vein = Math.pow(1 - veinRaw, 4.5);
        const base = 236 - fbm(u * 7, v * 7, 21) * 18;
        r = base - vein * 88;
        g = base - 2 - vein * 82;
        b = base - 5 - vein * 72;
        rough = 38 + vein * 42;
        h = 0.65 - vein * 0.14;
      } else if (id === 'clay') {
        const soft = fbm(u * 9, v * 9, 29);
        const finger = Math.sin((u * 14 + soft * 1.8) * Math.PI) * 0.5 + 0.5;
        r = 228 + (soft - 0.5) * 14;
        g = 122 + (soft - 0.5) * 14;
        b = 76 + (soft - 0.5) * 10;
        rough = 185 + finger * 22;
        h = 0.5 + soft * 0.22 + finger * 0.08;
      } else if (id === 'wood') {
        const warp = fbm(u * 3, v * 10, 41) * 0.45;
        const rings = Math.sin((u * 12 + warp * 4) * Math.PI * 2) * 0.5 + 0.5;
        const fiber = smoothNoise(u * 48, v * 12, 47);
        const plankEdge = (u * 3) % 1 < 0.025 ? 0.45 : 1;
        r = (138 + rings * 48 + (fiber - 0.5) * 18) * plankEdge;
        g = (88 + rings * 34 + (fiber - 0.5) * 12) * plankEdge;
        b = (48 + rings * 18 + (fiber - 0.5) * 8) * plankEdge;
        rough = 108 + (1 - rings) * 44;
        h = 0.45 + rings * 0.3 + fiber * 0.1;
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
