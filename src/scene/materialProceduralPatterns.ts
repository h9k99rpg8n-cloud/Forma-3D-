export interface PatternSample {
  r: number;
  g: number;
  b: number;
  rough: number;
  height: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function smoothNoise(x: number, y: number, seed: number): number {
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

export function fbm(x: number, y: number, seed: number): number {
  return (
    smoothNoise(x, y, seed) * 0.52 +
    smoothNoise(x * 2.07, y * 2.07, seed + 7) * 0.31 +
    smoothNoise(x * 4.21, y * 4.21, seed + 19) * 0.17
  );
}

export function sampleBrickPattern(u: number, v: number): PatternSample {
  const rows = 5;
  const cols = 2;
  const edgeWarp = (fbm(u * 14, v * 14, 5) - 0.5) * 0.032;
  const vShifted = v * rows + edgeWarp;
  const rowIdx = Math.floor(vShifted);
  const rowV = vShifted - rowIdx;
  const offsetU = ((rowIdx % 2) + 2) % 2 === 1 ? 0.5 : 0;
  const uShifted = ((u + offsetU) % 1 + 1) % 1 * cols + edgeWarp * 0.65;
  const colIdx = Math.floor(uShifted) % cols;
  const colU = uShifted - Math.floor(uShifted);

  const distY = Math.min(rowV, 1 - rowV);
  const distX = Math.min(colU, 1 - colU);
  const maskY = smoothstep(0.055, 0.125, distY);
  const maskX = smoothstep(0.032, 0.075, distX);
  const brickMask = maskX * maskY;

  const coarseGrain = fbm(u * 18, v * 18, 3);
  const fineGrit = smoothNoise(u * 54, v * 54, 17);
  const pores = smoothNoise(u * 34, v * 28, 31);
  const pit = pores < 0.24 ? (0.24 - pores) * 2.1 : 0;

  // Mortero arenoso hundido
  const mortarVal = 194 + (coarseGrain - 0.5) * 26 + (fineGrit - 0.5) * 18;
  const mr = mortarVal;
  const mg = mortarVal - 8;
  const mb = mortarVal - 17;
  const mRough = 242 + (fineGrit - 0.5) * 14;
  const mHeight = 0.12 + coarseGrain * 0.09 + fineGrit * 0.04;

  // Ladrillo cocido con variación por pieza y micro-relieve cerámico
  const brickTone = (hash2d(colIdx, rowIdx, 11) - 0.5) * 34;
  const kilnDark = hash2d(colIdx + 9, rowIdx + 4, 23) * 16;
  const br = 168 + brickTone - kilnDark + (coarseGrain - 0.5) * 28 + (fineGrit - 0.5) * 14 - pit * 22;
  const bg = 74 + brickTone * 0.42 - kilnDark * 0.5 + (coarseGrain - 0.5) * 18 + (fineGrit - 0.5) * 10 - pit * 14;
  const bb = 52 + brickTone * 0.26 - kilnDark * 0.35 + (coarseGrain - 0.5) * 12 + (fineGrit - 0.5) * 8 - pit * 10;
  const bRough = 204 + (fineGrit - 0.5) * 24 + pit * 28;
  const bevel = Math.min(1, Math.min(distY / 0.18, distX / 0.12));
  const bHeight = 0.52 + bevel * 0.28 + coarseGrain * 0.14 + (fineGrit - 0.5) * 0.06 - pit * 0.16;

  return {
    r: mr + (br - mr) * brickMask,
    g: mg + (bg - mg) * brickMask,
    b: mb + (bb - mb) * brickMask,
    rough: mRough + (bRough - mRough) * brickMask,
    height: mHeight + (bHeight - mHeight) * brickMask,
  };
}

export function sampleMarblePattern(u: number, v: number): PatternSample {
  const warpX = fbm(u * 3.8, v * 3.8, 13) * 1.9 + smoothNoise(u * 9.5, v * 9.5, 43) * 0.42;
  const warpY = fbm(u * 4.2 + 5.1, v * 4.2 + 2.3, 27) * 1.5;

  const primaryField = Math.abs(Math.sin((u * 2.8 + v * 1.9 + warpX) * Math.PI));
  const primaryVein = Math.pow(Math.max(0, 1 - primaryField), 7.5);
  const softHalo = Math.pow(Math.max(0, 1 - primaryField), 2.1) * 0.32;

  const secField = Math.abs(Math.sin((u * 5.6 - v * 4.3 + warpY * 1.35) * Math.PI));
  const secondaryVein = Math.pow(Math.max(0, 1 - secField), 10.0) * 0.65;

  const cloud = fbm(u * 5.5, v * 5.5, 21);
  const baseCream = 240 - cloud * 18 - softHalo * 28;
  const totalVein = Math.min(1, primaryVein + secondaryVein);

  return {
    r: baseCream - totalVein * 102 + secondaryVein * 14,
    g: baseCream - 2 - totalVein * 104 + secondaryVein * 10,
    b: baseCream - 7 - totalVein * 96 + secondaryVein * 4,
    rough: 26 + softHalo * 26 + totalVein * 48,
    height: 0.68 - softHalo * 0.04 - totalVein * 0.14,
  };
}

export function sampleWoodPattern(u: number, v: number): PatternSample {
  const plankCount = 3;
  const plankIdx = Math.floor(u * plankCount);
  const plankU = (u * plankCount) % 1;
  const plankOffset = hash2d(plankIdx, 1, 67) * 3.7;
  const plankShade = (hash2d(plankIdx, 7, 89) - 0.5) * 16;

  // Vetas tipo catedral con distorsión orgánica por veta
  const centerU = (plankU - 0.5) * 1.85;
  const archV = v * 1.35 + plankOffset;
  const knotNoise = fbm(u * 4.5, v * 8.5, 41) * 0.38;
  const radial = Math.sqrt(centerU * centerU + Math.sin(archV * Math.PI) * 0.085) + knotNoise;
  const ringWave = Math.sin(radial * 24.0);
  const growthBand = smoothstep(-0.35, 0.72, ringWave);

  const fineVessels = smoothNoise(u * 68, v * 14, 47);
  const darkPores = smoothNoise(u * 92, v * 18, 59) < 0.2 ? 0.12 : 0;

  const seamDist = Math.min(plankU, 1 - plankU);
  const seamFactor = smoothstep(0.0, 0.032, seamDist);
  const mul = 0.42 + 0.58 * seamFactor;

  const r = (122 + plankShade + growthBand * 58 + (fineVessels - 0.5) * 18 - darkPores * 28) * mul;
  const g = (74 + plankShade * 0.68 + growthBand * 42 + (fineVessels - 0.5) * 12 - darkPores * 20) * mul;
  const b = (40 + plankShade * 0.42 + growthBand * 24 + (fineVessels - 0.5) * 8 - darkPores * 12) * mul;

  return {
    r,
    g,
    b,
    rough: 92 + (1 - growthBand) * 46 + (1 - seamFactor) * 80 + darkPores * 35,
    height: (0.42 + growthBand * 0.28 + (fineVessels - 0.5) * 0.08 - darkPores * 0.14) * (0.28 + 0.72 * seamFactor),
  };
}
