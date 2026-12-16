import type * as THREE from 'three';

export interface LightSharedGeometries {
  dirRaysGeo: THREE.BufferGeometry;
  dirHaloRingGeo: THREE.BufferGeometry;
  pointRaysGeo: THREE.BufferGeometry;
  pointRingGeo: THREE.BufferGeometry;
  spotConeSideGeo: THREE.BufferGeometry;
  spotAxisRayGeo: THREE.BufferGeometry;
  spotBaseGeo: THREE.BufferGeometry;
  dispose: () => void;
}

function buildCirclePoints(
  three: typeof THREE,
  radius: number,
  segments = 40
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new three.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return pts;
}

function buildPointStarburstPoints(three: typeof THREE): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const pushRay = (dx: number, dy: number, dz: number, inner: number, outer: number) => {
    const len = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / len;
    const ny = dy / len;
    const nz = dz / len;
    pts.push(
      new three.Vector3(nx * inner, ny * inner, nz * inner),
      new three.Vector3(nx * outer, ny * outer, nz * outer)
    );
  };

  // 6 sleek primary cardinal rays radiating from center dot
  pushRay(1, 0, 0, 0.16, 1.0);
  pushRay(-1, 0, 0, 0.16, 1.0);
  pushRay(0, 1, 0, 0.16, 1.0);
  pushRay(0, -1, 0, 0.16, 1.0);
  pushRay(0, 0, 1, 0.16, 1.0);
  pushRay(0, 0, -1, 0.16, 1.0);

  // 8 balanced diagonal rays for a refined 3D optical glow
  const d = 1 / Math.sqrt(3);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pushRay(sx * d, sy * d, sz * d, 0.2, 0.66);
      }
    }
  }
  return pts;
}

function buildSpotConeSidePoints(three: typeof THREE): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const spokes = 6;
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * Math.PI * 2;
    pts.push(
      new three.Vector3(0, 0, 0),
      new three.Vector3(Math.cos(a), -1, Math.sin(a))
    );
  }
  return pts;
}

export function createLightSharedGeometries(
  three: typeof THREE
): LightSharedGeometries {
  // Centered optical sun rays: central arrow ray + 4 subtle parallel guide rays
  const dirRaysGeo = new three.BufferGeometry().setFromPoints([
    new three.Vector3(0, -0.14, 0), new three.Vector3(0, -1.25, 0),
    new three.Vector3(0, -1.25, 0), new three.Vector3(0.08, -1.11, 0),
    new three.Vector3(0, -1.25, 0), new three.Vector3(-0.08, -1.11, 0),
    new three.Vector3(0.28, -0.18, 0), new three.Vector3(0.28, -0.92, 0),
    new three.Vector3(-0.28, -0.18, 0), new three.Vector3(-0.28, -0.92, 0),
    new three.Vector3(0, -0.18, 0.28), new three.Vector3(0, -0.92, 0.28),
    new three.Vector3(0, -0.18, -0.28), new three.Vector3(0, -0.92, -0.28),
  ]);
  const dirHaloRingGeo = new three.BufferGeometry().setFromPoints(
    buildCirclePoints(three, 0.44, 40)
  );
  const pointRaysGeo = new three.BufferGeometry().setFromPoints(
    buildPointStarburstPoints(three)
  );
  const pointRingGeo = new three.BufferGeometry().setFromPoints(
    buildCirclePoints(three, 0.68, 40)
  );
  const spotConeSideGeo = new three.BufferGeometry().setFromPoints(
    buildSpotConeSidePoints(three)
  );
  const spotAxisRayGeo = new three.BufferGeometry().setFromPoints([
    new three.Vector3(0, 0, 0),
    new three.Vector3(0, -1, 0),
  ]);
  const spotBaseGeo = new three.BufferGeometry().setFromPoints(
    buildCirclePoints(three, 1, 44)
  );

  return {
    dirRaysGeo,
    dirHaloRingGeo,
    pointRaysGeo,
    pointRingGeo,
    spotConeSideGeo,
    spotAxisRayGeo,
    spotBaseGeo,
    dispose: () => {
      dirRaysGeo.dispose();
      dirHaloRingGeo.dispose();
      pointRaysGeo.dispose();
      pointRingGeo.dispose();
      spotConeSideGeo.dispose();
      spotAxisRayGeo.dispose();
      spotBaseGeo.dispose();
    },
  };
}
