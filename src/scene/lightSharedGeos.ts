import type * as THREE from 'three';

export interface LightSharedGeometries {
  dirRaysGeo: THREE.BufferGeometry;
  circleRingGeo: THREE.BufferGeometry;
  pointDistanceGeo: THREE.BufferGeometry;
  spotConeSideGeo: THREE.BufferGeometry;
  spotBaseGeo: THREE.BufferGeometry;
  dispose: () => void;
}

function buildCirclePoints(
  three: typeof THREE,
  radius: number,
  segments = 32
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new three.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return pts;
}

export function createLightSharedGeometries(
  three: typeof THREE
): LightSharedGeometries {
  const dirRaysGeo = new three.BufferGeometry().setFromPoints([
    new three.Vector3(0, -0.4, 0), new three.Vector3(0, -2.0, 0),
    new three.Vector3(0.32, -0.35, 0), new three.Vector3(0.32, -1.65, 0),
    new three.Vector3(-0.32, -0.35, 0), new three.Vector3(-0.32, -1.65, 0),
    new three.Vector3(0, -0.35, 0.32), new three.Vector3(0, -1.65, 0.32),
  ]);
  const circleRingGeo = new three.BufferGeometry().setFromPoints(
    buildCirclePoints(three, 0.85)
  );
  const tmpSphere = new three.SphereGeometry(1, 14, 10);
  const pointDistanceGeo = new three.EdgesGeometry(tmpSphere);
  tmpSphere.dispose();

  const spotConeSideGeo = new three.BufferGeometry().setFromPoints([
    new three.Vector3(0, 0, 0), new three.Vector3(1, -1, 0),
    new three.Vector3(0, 0, 0), new three.Vector3(-1, -1, 0),
    new three.Vector3(0, 0, 0), new three.Vector3(0, -1, 1),
    new three.Vector3(0, 0, 0), new three.Vector3(0, -1, -1),
  ]);
  const spotBaseGeo = new three.BufferGeometry().setFromPoints(
    buildCirclePoints(three, 1)
  );

  return {
    dirRaysGeo,
    circleRingGeo,
    pointDistanceGeo,
    spotConeSideGeo,
    spotBaseGeo,
    dispose: () => {
      dirRaysGeo.dispose();
      circleRingGeo.dispose();
      pointDistanceGeo.dispose();
      spotConeSideGeo.dispose();
      spotBaseGeo.dispose();
    },
  };
}
