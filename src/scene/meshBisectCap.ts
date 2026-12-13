import {computeFaceNormal} from './meshExtrude';

export interface BisectSideBuilder {
  vertices: number[];
  faces: number[][];
  origToOut: Map<number, number>;
  edgeCutMap: Map<string, number>;
  onPlaneVerts: Set<number>;
}

export function buildPlaneBasis(normal: [number, number, number]) {
  const [nx, ny, nz] = normal;
  const ref: [number, number, number] = Math.abs(ny) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const ux = ref[1] * nz - ref[2] * ny;
  const uy = ref[2] * nx - ref[0] * nz;
  const uz = ref[0] * ny - ref[1] * nx;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  const u: [number, number, number] = [ux / uLen, uy / uLen, uz / uLen];
  const v: [number, number, number] = [
    ny * u[2] - nz * u[1],
    nz * u[0] - nx * u[2],
    nx * u[1] - ny * u[0],
  ];
  return {u, v};
}

export function extractClosedPlaneLoops(side: BisectSideBuilder): number[][] {
  const directedSet = new Set<string>();
  const allEdges: Array<[number, number]> = [];
  for (const face of side.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      directedSet.add(`${a}->${b}`);
      allEdges.push([a, b]);
    }
  }
  const capNext = new Map<number, number[]>();
  for (const [a, b] of allEdges) {
    if (!side.onPlaneVerts.has(a) || !side.onPlaneVerts.has(b)) continue;
    if (directedSet.has(`${b}->${a}`)) continue;
    const list = capNext.get(b) ?? [];
    list.push(a);
    capNext.set(b, list);
  }

  const loops: number[][] = [];
  const usedStarts = new Set<string>();
  for (const [start, nexts] of capNext.entries()) {
    for (const firstNext of nexts) {
      const startKey = `${start}->${firstNext}`;
      if (usedStarts.has(startKey)) continue;
      const loop = [start];
      usedStarts.add(startKey);
      let curr = firstNext;
      let guard = 0;
      let closed = false;
      while (guard < 512) {
        guard += 1;
        if (curr === start) {
          closed = true;
          break;
        }
        loop.push(curr);
        const candidates = capNext.get(curr) ?? [];
        const pick = candidates.find((n) => !usedStarts.has(`${curr}->${n}`));
        if (pick === undefined) break;
        usedStarts.add(`${curr}->${pick}`);
        curr = pick;
      }
      if (closed && loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

function pointInTri2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): boolean {
  const c1 = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  const c2 = (cx - bx) * (py - by) - (cy - by) * (px - bx);
  const c3 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx);
  return c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7;
}

export function orientAndEmitCap(
  side: BisectSideBuilder,
  loop: number[],
  desiredNormal: [number, number, number],
  basis: {u: [number, number, number]; v: [number, number, number]}
): void {
  const pts2d = loop.map((vi) => {
    const x = side.vertices[vi * 3];
    const y = side.vertices[vi * 3 + 1];
    const z = side.vertices[vi * 3 + 2];
    return [
      x * basis.u[0] + y * basis.u[1] + z * basis.u[2],
      x * basis.v[0] + y * basis.v[1] + z * basis.v[2],
    ] as [number, number];
  });

  let area2 = 0;
  let allSameSign = true;
  let signRef = 0;
  for (let i = 0; i < pts2d.length; i++) {
    const [ax, ay] = pts2d[i];
    const [bx, by] = pts2d[(i + 1) % pts2d.length];
    const [cx, cy] = pts2d[(i + 2) % pts2d.length];
    area2 += ax * by - bx * ay;
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(cross) > 1e-6) {
      const s = cross > 0 ? 1 : -1;
      if (signRef === 0) signRef = s;
      else if (signRef !== s) allSameSign = false;
    }
  }
  if (Math.abs(area2) < 1e-8) return;

  const oriented = area2 < 0 ? [...loop].reverse() : [...loop];
  if (allSameSign && oriented.length <= 8) {
    const n = computeFaceNormal(side.vertices, oriented);
    const dot = n[0] * desiredNormal[0] + n[1] * desiredNormal[1] + n[2] * desiredNormal[2];
    side.faces.push(dot >= 0 ? oriented : [...oriented].reverse());
    return;
  }

  const remaining = [...oriented];
  const ptMap = new Map<number, [number, number]>();
  loop.forEach((vi, idx) => ptMap.set(vi, pts2d[idx]));
  let guard = 0;
  while (remaining.length > 3 && guard < 1024) {
    guard += 1;
    let clipped = false;
    for (let i = 0; i < remaining.length; i++) {
      const prev = remaining[(i + remaining.length - 1) % remaining.length];
      const curr = remaining[i];
      const next = remaining[(i + 1) % remaining.length];
      const [ax, ay] = ptMap.get(prev)!;
      const [bx, by] = ptMap.get(curr)!;
      const [cx, cy] = ptMap.get(next)!;
      if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) <= 1e-8) continue;
      let containsOther = false;
      for (let k = 0; k < remaining.length; k++) {
        const vi = remaining[k];
        if (vi === prev || vi === curr || vi === next) continue;
        const [px, py] = ptMap.get(vi)!;
        if (pointInTri2D(px, py, ax, ay, bx, by, cx, cy)) {
          containsOther = true;
          break;
        }
      }
      if (containsOther) continue;
      const tri = [prev, curr, next];
      const n = computeFaceNormal(side.vertices, tri);
      const dot = n[0] * desiredNormal[0] + n[1] * desiredNormal[1] + n[2] * desiredNormal[2];
      side.faces.push(dot >= 0 ? tri : [prev, next, curr]);
      remaining.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (remaining.length === 3) {
    const n = computeFaceNormal(side.vertices, remaining);
    const dot = n[0] * desiredNormal[0] + n[1] * desiredNormal[1] + n[2] * desiredNormal[2];
    side.faces.push(dot >= 0 ? remaining : [remaining[0], remaining[2], remaining[1]]);
  }
}
