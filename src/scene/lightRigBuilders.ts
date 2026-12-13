import type * as THREE from 'three';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {combineLightColorAndTempHex} from './colorTemperature';
import {getDefaultLightFields, getLightDefinition} from './lightCatalog';
import {
  clampNumber,
  MAX_LIGHT_RADIUS,
  MAX_SPOT_ANGLE,
  MAX_SUN_ANGLE,
  MIN_LIGHT_RADIUS,
  MIN_SPOT_ANGLE,
  MIN_SUN_ANGLE,
  normalizeHexColor,
} from './transformMath';

export interface LightSharedGeometries {
  dirRaysGeo: THREE.BufferGeometry;
  circleRingGeo: THREE.BufferGeometry;
  pointDistanceGeo: THREE.BufferGeometry;
  spotConeSideGeo: THREE.BufferGeometry;
  spotBaseGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export interface LightRigEntry {
  id: string;
  kind: LightKind;
  rootMesh: THREE.Mesh;
  tapHitMesh: THREE.Mesh;
  iconSprite: THREE.Sprite;
  iconMat: THREE.SpriteMaterial;
  haloMesh: THREE.Mesh;
  light: THREE.DirectionalLight | THREE.PointLight | THREE.SpotLight;
  sunWheel: THREE.Mesh | null;
  distanceWire: THREE.LineSegments | null;
  spotConeGroup: THREE.Group | null;
  penumbraRing: THREE.Line | null;
  state: SceneObjectRecord;
  disposables: Array<{dispose: () => void}>;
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

export function syncLightRigVisuals(
  three: typeof THREE,
  entry: LightRigEntry
): void {
  const rec = entry.state;
  const def = getLightDefinition(entry.kind);
  const defaults = getDefaultLightFields(entry.kind);
  const baseColorHex = normalizeHexColor(rec.color ?? def.defaultColor);
  const effectiveHex = combineLightColorAndTempHex(
    baseColorHex,
    rec.colorTemperatureK
  );
  const intensity = clampNumber(
    rec.intensity ?? def.defaultIntensity,
    0,
    def.maxIntensity,
    2
  );
  const castShadow = rec.castShadow !== false;
  const radius = def.supportsRadiusScale
    ? clampNumber(
        rec.lightRadius ?? rec.scale?.[0] ?? 0.35,
        MIN_LIGHT_RADIUS,
        MAX_LIGHT_RADIUS,
        2
      )
    : 0.35;

  entry.light.color.set(effectiveHex);
  entry.light.intensity = intensity;
  entry.light.castShadow = castShadow;

  const inv = 1 / Math.max(0.1, radius);
  if (def.supportsRadiusScale) {
    entry.tapHitMesh.scale.setScalar(Math.max(1, 0.55 * inv));
    const iconWorldSize = Math.min(0.92, 0.58 + radius * 0.08);
    entry.iconSprite.scale.set(iconWorldSize * inv, iconWorldSize * inv, 1);
    if (entry.distanceWire) entry.distanceWire.scale.setScalar(inv);
    if (entry.spotConeGroup) entry.spotConeGroup.scale.setScalar(inv);
  } else {
    entry.iconSprite.scale.set(0.72, 0.72, 1);
  }

  if (entry.kind === 'light_directional') {
    const sunAngle = clampNumber(
      rec.sunAngle ?? defaults.sunAngle ?? 5,
      MIN_SUN_ANGLE,
      MAX_SUN_ANGLE,
      1
    );
    entry.light.shadow.radius = 0.5 + ((sunAngle - 0.5) / 44.5) * 9.5;
    if (entry.sunWheel) {
      entry.sunWheel.scale.setScalar(0.62 + (sunAngle / MAX_SUN_ANGLE) * 0.95);
    }
  } else if (entry.kind === 'light_point') {
    const pt = entry.light as THREE.PointLight;
    const dist = clampNumber(rec.distance ?? defaults.distance ?? 12, 0, 60, 1);
    pt.distance = dist;
    pt.decay = clampNumber(rec.decay ?? defaults.decay ?? 2, 0, 3, 2);
    pt.shadow.radius = 1 + radius * 1.4;
    if (entry.distanceWire) {
      const wireRadius = dist > 0 ? dist : 4;
      entry.distanceWire.scale.setScalar(wireRadius * inv);
    }
  } else if (entry.kind === 'light_spot') {
    const sp = entry.light as THREE.SpotLight;
    const dist = clampNumber(rec.distance ?? defaults.distance ?? 15, 0, 60, 1);
    const spotAngle = clampNumber(
      rec.spotAngle ?? defaults.spotAngle ?? 35,
      MIN_SPOT_ANGLE,
      MAX_SPOT_ANGLE,
      1
    );
    const penumbra = clampNumber(
      rec.penumbra ?? defaults.penumbra ?? 0.35,
      0,
      1,
      2
    );
    sp.distance = dist;
    sp.decay = clampNumber(rec.decay ?? defaults.decay ?? 2, 0, 3, 2);
    sp.angle = three.MathUtils.degToRad(spotAngle);
    sp.penumbra = penumbra;
    sp.shadow.radius = 1 + radius * 1.2;

    if (entry.spotConeGroup) {
      const reach = Math.min(8, Math.max(2.6, dist > 0 ? dist * 0.45 : 4.2));
      const rBase = Math.tan(sp.angle) * reach;
      entry.spotConeGroup.scale.set(rBase * inv, reach * inv, rBase * inv);
      if (entry.penumbraRing) {
        entry.penumbraRing.scale.setScalar(Math.max(0.08, 1 - penumbra * 0.72));
      }
    }
  }
}

export function attachLightKindVisuals(params: {
  three: typeof THREE;
  kind: LightKind;
  recordId: string;
  rootMesh: THREE.Mesh;
  sharedSunWheelGeo: THREE.BufferGeometry;
  sharedGeos: LightSharedGeometries;
  lineMat: THREE.LineBasicMaterial;
  dimLineMat: THREE.LineBasicMaterial;
  disposables: Array<{dispose: () => void}>;
}) {
  const {
    three,
    kind,
    recordId,
    rootMesh,
    sharedSunWheelGeo,
    sharedGeos,
    lineMat,
    dimLineMat,
    disposables,
  } = params;
  const def = getLightDefinition(kind);

  if (kind === 'light_directional') {
    const dir = new three.DirectionalLight(def.defaultColor, def.defaultIntensity);
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 45;
    dir.shadow.camera.left = -10;
    dir.shadow.camera.right = 10;
    dir.shadow.camera.top = 10;
    dir.shadow.camera.bottom = -10;
    dir.shadow.bias = -0.0005;
    dir.shadow.normalBias = 0.025;
    dir.target.position.set(0, -4, 0);
    rootMesh.add(dir, dir.target);

    const rays = new three.LineSegments(sharedGeos.dirRaysGeo, lineMat);
    rays.raycast = () => {};
    rootMesh.add(rays);

    const wheelMat = new three.MeshBasicMaterial({color: '#FACC15', toneMapped: false});
    const sunWheel = new three.Mesh(sharedSunWheelGeo, wheelMat);
    sunWheel.userData.objectId = recordId;
    sunWheel.userData.sunAngleHandle = recordId;
    rootMesh.add(sunWheel);
    disposables.push(wheelMat);

    return {light: dir, sunWheel, distanceWire: null, spotConeGroup: null, penumbraRing: null};
  }

  if (kind === 'light_point') {
    const pt = new three.PointLight(def.defaultColor, def.defaultIntensity, 12, 2);
    pt.shadow.mapSize.set(1024, 1024);
    pt.shadow.bias = -0.0006;
    pt.shadow.normalBias = 0.025;
    rootMesh.add(pt);

    const ring = new three.Line(sharedGeos.circleRingGeo, lineMat);
    ring.raycast = () => {};
    const ringVert = new three.Line(sharedGeos.circleRingGeo, lineMat);
    ringVert.rotation.x = Math.PI / 2;
    ringVert.raycast = () => {};
    rootMesh.add(ring, ringVert);

    const distanceWire = new three.LineSegments(sharedGeos.pointDistanceGeo, dimLineMat);
    distanceWire.raycast = () => {};
    distanceWire.visible = false;
    rootMesh.add(distanceWire);

    return {light: pt, sunWheel: null, distanceWire, spotConeGroup: null, penumbraRing: null};
  }

  const sp = new three.SpotLight(def.defaultColor, def.defaultIntensity, 15, Math.PI / 5, 0.35, 2);
  sp.shadow.mapSize.set(1024, 1024);
  sp.shadow.bias = -0.0004;
  sp.shadow.normalBias = 0.02;
  sp.shadow.focus = 1;
  sp.target.position.set(0, -4, 0);
  rootMesh.add(sp, sp.target);

  const radRing = new three.Line(sharedGeos.circleRingGeo, lineMat);
  radRing.raycast = () => {};
  rootMesh.add(radRing);

  const spotConeGroup = new three.Group();
  const coneLines = new three.LineSegments(sharedGeos.spotConeSideGeo, lineMat);
  coneLines.raycast = () => {};

  const baseRing = new three.Line(sharedGeos.spotBaseGeo, lineMat);
  baseRing.position.y = -1;
  baseRing.raycast = () => {};

  const penumbraRing = new three.Line(sharedGeos.spotBaseGeo, dimLineMat);
  penumbraRing.position.y = -1;
  penumbraRing.raycast = () => {};

  spotConeGroup.add(coneLines, baseRing, penumbraRing);
  rootMesh.add(spotConeGroup);

  return {light: sp, sunWheel: null, distanceWire: null, spotConeGroup, penumbraRing};
}
