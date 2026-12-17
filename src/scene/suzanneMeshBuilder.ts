import {EditableMeshData} from '../types/forma';
import {compactMeshVertices} from './meshVertexMerge';

function sculptHeadPoint(theta: number, phi: number): [number, number, number] {
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Base cranium ellipsoid
  let x = 0.56 * sinP * sinT;
  let y = 0.58 * cosP;
  let z = 0.52 * sinP * cosT;

  const isFront = cosT > 0.05;
  const frontW = Math.max(0, cosT);
  const absX = Math.abs(x);

  // Forehead / prominent monkey brow ridge
  const browBell = Math.exp(-Math.pow((y - 0.17) / 0.11, 2)) * Math.pow(frontW, 1.6);
  const browSpan = Math.exp(-Math.pow(absX / 0.36, 2));
  z += 0.14 * browBell * browSpan;
  y += 0.03 * browBell * browSpan;

  // Eye socket indentations beneath brow
  const leftSocket = Math.exp(-(Math.pow((absX - 0.18) / 0.12, 2) + Math.pow((y - 0.04) / 0.10, 2)));
  z -= 0.09 * leftSocket * Math.pow(frontW, 1.5);

  // Nose bridge
  const bridge = Math.exp(-(Math.pow(absX / 0.075, 2) + Math.pow((y + 0.03) / 0.13, 2)));
  z += 0.11 * bridge * Math.pow(frontW, 1.8);

  // Broad monkey snout bulge
  const snout = Math.exp(-(Math.pow(absX / 0.30, 2) + Math.pow((y + 0.20) / 0.16, 2)));
  if (isFront) {
    z += 0.27 * snout * Math.pow(frontW, 1.35);
    x *= 1 + 0.18 * snout * frontW;
  }

  // Slight upper-lip / mouth crease under nose
  const mouthCrease = Math.exp(-(Math.pow(absX / 0.20, 2) + Math.pow((y + 0.29) / 0.045, 2)));
  z -= 0.045 * mouthCrease * Math.pow(frontW, 1.8);

  // Rounded chin
  const chin = Math.exp(-(Math.pow(absX / 0.16, 2) + Math.pow((y + 0.44) / 0.11, 2)));
  z += 0.13 * chin * Math.pow(frontW, 1.4);
  y -= 0.04 * chin * frontW;

  // Cheekbone flare
  const cheek = Math.exp(-(Math.pow((absX - 0.34) / 0.15, 2) + Math.pow((y + 0.06) / 0.13, 2)));
  x += Math.sign(x || 1) * 0.06 * cheek * Math.max(0, cosT + 0.3);

  // Taper slightly at back of neck
  if (y < -0.35 && cosT < 0) {
    z *= 0.85;
  }

  return [x, y, z];
}

function appendSpherePart(
  vertices: number[],
  faces: number[][],
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  wSeg: number,
  hSeg: number
) {
  const topIdx = Math.floor(vertices.length / 3);
  vertices.push(cx, cy + ry, cz);
  const rings: number[] = [];
  for (let h = 1; h < hSeg; h++) {
    const phi = (h / hSeg) * Math.PI;
    rings.push(Math.floor(vertices.length / 3));
    for (let w = 0; w < wSeg; w++) {
      const th = (w / wSeg) * Math.PI * 2;
      vertices.push(
        cx + rx * Math.sin(phi) * Math.sin(th),
        cy + ry * Math.cos(phi),
        cz + rz * Math.sin(phi) * Math.cos(th)
      );
    }
  }
  const botIdx = Math.floor(vertices.length / 3);
  vertices.push(cx, cy - ry, cz);

  const r0 = rings[0];
  for (let w = 0; w < wSeg; w++) {
    faces.push([topIdx, r0 + w, r0 + ((w + 1) % wSeg)]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = rings[r];
    const b0 = rings[r + 1];
    for (let w = 0; w < wSeg; w++) {
      const wn = (w + 1) % wSeg;
      faces.push([a0 + w, b0 + w, b0 + wn, a0 + wn]);
    }
  }
  const rLast = rings[rings.length - 1];
  for (let w = 0; w < wSeg; w++) {
    faces.push([botIdx, rLast + ((w + 1) % wSeg), rLast + w]);
  }
}

function appendMonkeyEar(vertices: number[], faces: number[][], side: -1 | 1) {
  const seg = 10;
  const cx = side * 0.67;
  const cy = 0.04;
  const cz = -0.04;
  const outerFront: number[] = [];
  const outerBack: number[] = [];

  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = 0.24 * (1 + 0.14 * ca);
    const ry = 0.28;
    const px = cx + side * (ca * rx * 0.92);
    const py = cy + sa * ry;
    const cupZ = cz - 0.04 - 0.06 * Math.abs(ca);
    outerFront.push(Math.floor(vertices.length / 3));
    vertices.push(px, py, cupZ + 0.045);
    outerBack.push(Math.floor(vertices.length / 3));
    vertices.push(px - side * 0.03, py, cupZ - 0.045);
  }

  const innerFrontCenter = Math.floor(vertices.length / 3);
  vertices.push(cx - side * 0.03, cy, cz - 0.035);
  const backCenter = Math.floor(vertices.length / 3);
  vertices.push(cx - side * 0.04, cy, cz - 0.11);

  for (let i = 0; i < seg; i++) {
    const next = (i + 1) % seg;
    if (side === 1) {
      faces.push([outerFront[i], outerBack[i], outerBack[next], outerFront[next]]);
      faces.push([innerFrontCenter, outerFront[i], outerFront[next]]);
      faces.push([backCenter, outerBack[next], outerBack[i]]);
    } else {
      faces.push([outerFront[next], outerBack[next], outerBack[i], outerFront[i]]);
      faces.push([innerFrontCenter, outerFront[next], outerFront[i]]);
      faces.push([backCenter, outerBack[i], outerBack[next]]);
    }
  }
}

/**
 * Builds Blender-style Monkey Suzanne test mesh using Forma-3D's EditableMeshData
 * topology (clean quads/tris, outward winding, mirror-symmetric left/right).
 */
export function createSuzanneMeshData(): EditableMeshData {
  const wSeg = 16;
  const hSeg = 10;
  const vertices: number[] = [];
  const faces: number[][] = [];

  const topPole = 0;
  vertices.push(...sculptHeadPoint(0, 0));
  const rings: number[] = [];
  for (let h = 1; h < hSeg; h++) {
    const phi = (h / hSeg) * Math.PI;
    rings.push(Math.floor(vertices.length / 3));
    for (let w = 0; w < wSeg; w++) {
      const th = (w / wSeg) * Math.PI * 2;
      vertices.push(...sculptHeadPoint(th, phi));
    }
  }
  const botPole = Math.floor(vertices.length / 3);
  vertices.push(...sculptHeadPoint(0, Math.PI));

  const firstRing = rings[0];
  for (let w = 0; w < wSeg; w++) {
    faces.push([topPole, firstRing + w, firstRing + ((w + 1) % wSeg)]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = rings[r];
    const b0 = rings[r + 1];
    for (let w = 0; w < wSeg; w++) {
      const wn = (w + 1) % wSeg;
      faces.push([a0 + w, b0 + w, b0 + wn, a0 + wn]);
    }
  }
  const lastRing = rings[rings.length - 1];
  for (let w = 0; w < wSeg; w++) {
    faces.push([botPole, lastRing + ((w + 1) % wSeg), lastRing + w]);
  }

  // Two seated eyes & two large monkey ears
  appendSpherePart(vertices, faces, -0.175, 0.04, 0.45, 0.105, 0.105, 0.095, 8, 5);
  appendSpherePart(vertices, faces, 0.175, 0.04, 0.45, 0.105, 0.105, 0.095, 8, 5);
  appendMonkeyEar(vertices, faces, -1);
  appendMonkeyEar(vertices, faces, 1);

  return compactMeshVertices(vertices, faces).meshData;
}
