import {EditableMeshData} from '../types/forma';

function pushBox(
  vertices: number[],
  faces: number[][],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number
): void {
  const base = vertices.length / 3;
  vertices.push(
    x0, y0, z1,
    x1, y0, z1,
    x1, y1, z1,
    x0, y1, z1,
    x0, y0, z0,
    x1, y0, z0,
    x1, y1, z0,
    x0, y1, z0
  );
  faces.push(
    [base + 0, base + 1, base + 2, base + 3],
    [base + 5, base + 4, base + 7, base + 6],
    [base + 1, base + 5, base + 6, base + 2],
    [base + 4, base + 0, base + 3, base + 7],
    [base + 3, base + 2, base + 6, base + 7],
    [base + 4, base + 5, base + 1, base + 0]
  );
}

export function createCubeMeshData(seg = 1, h = 0.7): EditableMeshData {
  const n = Math.max(1, Math.min(20, Math.round(seg)));
  const vertices: number[] = [];
  const stride = n + 1;
  const indexMap = new Map<number, number>();
  const coord = (i: number) => -h + (i / n) * (2 * h);

  const vertAt = (ix: number, iy: number, iz: number): number => {
    const key = (ix * stride + iy) * stride + iz;
    const found = indexMap.get(key);
    if (found !== undefined) return found;
    const idx = vertices.length / 3;
    vertices.push(coord(ix), coord(iy), coord(iz));
    indexMap.set(key, idx);
    return idx;
  };

  const faces: number[][] = [];
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      faces.push([vertAt(a, b, n), vertAt(a + 1, b, n), vertAt(a + 1, b + 1, n), vertAt(a, b + 1, n)]);
      faces.push([vertAt(a + 1, b, 0), vertAt(a, b, 0), vertAt(a, b + 1, 0), vertAt(a + 1, b + 1, 0)]);
      faces.push([vertAt(n, b, a + 1), vertAt(n, b, a), vertAt(n, b + 1, a), vertAt(n, b + 1, a + 1)]);
      faces.push([vertAt(0, b, a), vertAt(0, b, a + 1), vertAt(0, b + 1, a + 1), vertAt(0, b + 1, a)]);
      faces.push([vertAt(a, n, b + 1), vertAt(a + 1, n, b + 1), vertAt(a + 1, n, b), vertAt(a, n, b)]);
      faces.push([vertAt(a, 0, b), vertAt(a + 1, 0, b), vertAt(a + 1, 0, b + 1), vertAt(a, 0, b + 1)]);
    }
  }
  return {vertices, faces};
}

export function createPlaneMeshData(seg = 1, h = 1.1): EditableMeshData {
  const n = Math.max(1, Math.min(32, Math.round(seg)));
  const stride = n + 1;
  const vertices: number[] = [];
  for (let iz = 0; iz <= n; iz++) {
    const z = h - (iz / n) * (2 * h);
    for (let ix = 0; ix <= n; ix++) {
      const x = -h + (ix / n) * (2 * h);
      vertices.push(x, 0, z);
    }
  }
  const faces: number[][] = [];
  const idx = (ix: number, iz: number) => iz * stride + ix;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      faces.push([idx(ix, iz), idx(ix + 1, iz), idx(ix + 1, iz + 1), idx(ix, iz + 1)]);
    }
  }
  return {vertices, faces};
}

export function createCircleMeshData(radial = 24, r = 0.9): EditableMeshData {
  const vertices: number[] = [0, 0, 0];
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), 0, r * Math.cos(t));
  }
  const faces: number[][] = [];
  for (let i = 0; i < radial; i++) {
    faces.push([0, 1 + i, 1 + ((i + 1) % radial)]);
  }
  return {vertices, faces};
}

export function createGridMeshData(cells = 4, halfSpan = 1.1): EditableMeshData {
  const vertices: number[] = [];
  const faces: number[][] = [];
  const barHalfW = 0.032;
  const xSpan = halfSpan + barHalfW;
  for (let i = 0; i <= cells; i++) {
    const pos = -halfSpan + (i / cells) * (2 * halfSpan);
    pushBox(vertices, faces, -xSpan, xSpan, -0.02, 0.02, pos - barHalfW, pos + barHalfW);
    pushBox(vertices, faces, pos - barHalfW, pos + barHalfW, -0.019, 0.019, -xSpan, xSpan);
  }
  return {vertices, faces};
}

export function createCylinderMeshData(radial = 16, r = 0.6, halfH = 0.8): EditableMeshData {
  const vertices: number[] = [];
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), halfH, r * Math.cos(t));
  }
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), -halfH, r * Math.cos(t));
  }
  const faces: number[][] = [];
  const topCap: number[] = [];
  const botCap: number[] = [];
  for (let i = 0; i < radial; i++) {
    const next = (i + 1) % radial;
    faces.push([i, radial + i, radial + next, next]);
    topCap.push(i);
    botCap.push(radial + (radial - 1 - i));
  }
  faces.push(topCap, botCap);
  return {vertices, faces};
}

function createRevolvedRingsMeshData(
  rings: Array<{y: number; r: number}>,
  radial = 16
): EditableMeshData {
  const vertices: number[] = [0, rings[0].y, 0];
  const ringStarts: number[] = [];
  for (let k = 1; k < rings.length - 1; k++) {
    ringStarts.push(vertices.length / 3);
    const {y, r} = rings[k];
    for (let i = 0; i < radial; i++) {
      const t = (i / radial) * Math.PI * 2;
      vertices.push(r * Math.sin(t), y, r * Math.cos(t));
    }
  }
  const botPole = vertices.length / 3;
  vertices.push(0, rings[rings.length - 1].y, 0);

  const faces: number[][] = [];
  const firstRing = ringStarts[0];
  for (let i = 0; i < radial; i++) {
    faces.push([0, firstRing + i, firstRing + ((i + 1) % radial)]);
  }
  for (let r = 0; r < ringStarts.length - 1; r++) {
    const a0 = ringStarts[r];
    const b0 = ringStarts[r + 1];
    for (let i = 0; i < radial; i++) {
      const next = (i + 1) % radial;
      faces.push([a0 + i, b0 + i, b0 + next, a0 + next]);
    }
  }
  const lastRing = ringStarts[ringStarts.length - 1];
  for (let i = 0; i < radial; i++) {
    faces.push([botPole, lastRing + ((i + 1) % radial), lastRing + i]);
  }
  return {vertices, faces};
}

export function createUvSphereMeshData(r = 0.75, wSeg = 16, hSeg = 10): EditableMeshData {
  const rings: Array<{y: number; r: number}> = [];
  for (let k = 0; k <= hSeg; k++) {
    const phi = (k / hSeg) * Math.PI;
    rings.push({y: r * Math.cos(phi), r: r * Math.sin(phi)});
  }
  return createRevolvedRingsMeshData(rings, wSeg);
}

export function createCapsuleMeshData(r = 0.45, length = 0.8, capSeg = 4, radial = 16): EditableMeshData {
  const half = length / 2;
  const rings: Array<{y: number; r: number}> = [];
  for (let k = 0; k <= capSeg; k++) {
    const a = (k / capSeg) * (Math.PI / 2);
    rings.push({y: half + r * Math.cos(a), r: r * Math.sin(a)});
  }
  for (let k = 0; k <= capSeg; k++) {
    const a = (k / capSeg) * (Math.PI / 2);
    rings.push({y: -half - r * Math.sin(a), r: r * Math.cos(a)});
  }
  return createRevolvedRingsMeshData(rings, radial);
}

export function createConeMeshData(radial = 16, r = 0.65, halfH = 0.75): EditableMeshData {
  const vertices: number[] = [0, halfH, 0];
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), -halfH, r * Math.cos(t));
  }
  const faces: number[][] = [];
  const botCap: number[] = [];
  for (let i = 0; i < radial; i++) {
    const next = (i + 1) % radial;
    faces.push([0, 1 + i, 1 + next]);
    botCap.push(1 + (radial - 1 - i));
  }
  faces.push(botCap);
  return {vertices, faces};
}

export function createTorusMeshData(
  majorR = 0.62,
  tubeR = 0.24,
  majorSeg = 18,
  minorSeg = 10
): EditableMeshData {
  const vertices: number[] = [];
  for (let i = 0; i < majorSeg; i++) {
    const u = (i / majorSeg) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j < minorSeg; j++) {
      const v = (j / minorSeg) * Math.PI * 2;
      const ringR = majorR + tubeR * Math.cos(v);
      vertices.push(ringR * cosU, tubeR * Math.sin(v), ringR * sinU);
    }
  }
  const faces: number[][] = [];
  const idx = (i: number, j: number) => i * minorSeg + j;
  for (let i = 0; i < majorSeg; i++) {
    const iNext = (i + 1) % majorSeg;
    for (let j = 0; j < minorSeg; j++) {
      const jNext = (j + 1) % minorSeg;
      faces.push([idx(i, j), idx(i, jNext), idx(iNext, jNext), idx(iNext, j)]);
    }
  }
  return {vertices, faces};
}
