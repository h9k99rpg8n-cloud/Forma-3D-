import type * as THREE from 'three';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {combineLightColorAndTempHex} from './colorTemperature';
import {getDefaultLightFields, getLightDefinition} from './lightCatalog';
import {createLightSharedGeometries, LightSharedGeometries} from './lightSharedGeos';
import {
  clampNumber,
  DEFAULT_SHADOW_RADIUS,
  MAX_LIGHT_RADIUS,
  MAX_SHADOW_RADIUS,
  MAX_SPOT_ANGLE,
  MAX_SUN_ANGLE,
  MAX_SUN_ELEVATION,
  MIN_LIGHT_RADIUS,
  MIN_SHADOW_RADIUS,
  MIN_SPOT_ANGLE,
  MIN_SUN_ANGLE,
  MIN_SUN_ELEVATION,
  normalizeHexColor,
} from './transformMath';

export {createLightSharedGeometries};
export type {LightSharedGeometries};

export interface LightRigEntry {
  id: string;
  kind: LightKind;
  rootMesh: THREE.Mesh;
  tapHitMesh: THREE.Mesh;
  iconSprite: THREE.Sprite;
  iconMat: THREE.SpriteMaterial;
  haloSprite: THREE.Sprite;
  light: THREE.DirectionalLight | THREE.PointLight | THREE.SpotLight;
  dirAimGroup: THREE.Group | null;
  sunWheel: THREE.Mesh | null;
  distanceWire: THREE.LineSegments | null;
  spotConeGroup: THREE.Group | null;
  penumbraRing: THREE.Line | null;
  state: SceneObjectRecord;
  disposables: Array<{dispose: () => void}>;
}

export function syncLightRigVisuals(
  three: typeof THREE,
  entry: LightRigEntry
): void {
  const rec = entry.state;
  const def = getLightDefinition(entry.kind);
  const defaults = getDefaultLightFields(entry.kind);
  const baseColorHex = normalizeHexColor(rec.color ?? def.defaultColor);
  const effectiveHex = combineLightColorAndTempHex(baseColorHex, rec.colorTemperatureK);
  const intensity = clampNumber(rec.intensity ?? def.defaultIntensity, 0, def.maxIntensity, 2);
  const castShadow = rec.castShadow !== false;
  const shadowRadius = clampNumber(
    rec.shadowRadius ?? DEFAULT_SHADOW_RADIUS,
    MIN_SHADOW_RADIUS,
    MAX_SHADOW_RADIUS,
    1
  );
  const radius = def.supportsRadiusScale
    ? clampNumber(rec.lightRadius ?? rec.scale?.[0] ?? 0.35, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2)
    : 0.35;

  entry.light.color.set(effectiveHex);
  entry.light.intensity = intensity;
  entry.light.castShadow = castShadow;
  entry.light.shadow.radius = shadowRadius;

  const inv = 1 / Math.max(0.1, radius);
  if (def.supportsRadiusScale) {
    entry.tapHitMesh.scale.setScalar(Math.max(1, 0.58 * inv));
    const iconWorldSize = Math.min(0.95, 0.68 + radius * 0.06);
    entry.iconSprite.scale.set(iconWorldSize * inv, iconWorldSize * inv, 1);
    const haloWorldSize = iconWorldSize * 1.24;
    entry.haloSprite.scale.set(haloWorldSize * inv, haloWorldSize * inv, 1);
    if (entry.distanceWire) entry.distanceWire.scale.setScalar(inv);
    if (entry.spotConeGroup) entry.spotConeGroup.scale.setScalar(inv);
  } else {
    entry.iconSprite.scale.set(0.76, 0.76, 1);
    entry.haloSprite.scale.set(0.94, 0.94, 1);
  }

  if (entry.kind === 'light_directional') {
    const sunAngle = clampNumber(
      rec.sunAngle ?? defaults.sunAngle ?? 5,
      MIN_SUN_ANGLE,
      MAX_SUN_ANGLE,
      1
    );
    if (entry.sunWheel) {
      entry.sunWheel.scale.setScalar(0.62 + (sunAngle / MAX_SUN_ANGLE) * 0.95);
    }
    const dir = entry.light as THREE.DirectionalLight;
    if (entry.dirAimGroup) {
      if (typeof rec.sunElevationDeg === 'number') {
        const elev = clampNumber(rec.sunElevationDeg, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1);
        const tiltFromZenith = three.MathUtils.degToRad(90 - elev);
        entry.dirAimGroup.rotation.set(0, 0, -tiltFromZenith);
        dir.position.set(0, 14, 0);
        dir.target.position.set(0, -4, 0);
      } else {
        entry.dirAimGroup.rotation.set(0, 0, 0);
        dir.position.set(0, 0, 0);
        dir.target.position.set(0, -4, 0);
      }
    }
  } else if (entry.kind === 'light_point') {
    const pt = entry.light as THREE.PointLight;
    const dist = clampNumber(rec.distance ?? defaults.distance ?? 12, 0, 60, 1);
    pt.distance = dist;
    pt.decay = clampNumber(rec.decay ?? defaults.decay ?? 2, 0, 3, 2);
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
    const penumbra = clampNumber(rec.penumbra ?? defaults.penumbra ?? 0.35, 0, 1, 2);
    sp.distance = dist;
    sp.decay = clampNumber(rec.decay ?? defaults.decay ?? 2, 0, 3, 2);
    sp.angle = three.MathUtils.degToRad(spotAngle);
    sp.penumbra = penumbra;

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
    three, kind, recordId, rootMesh, sharedSunWheelGeo,
    sharedGeos, lineMat, dimLineMat, disposables,
  } = params;
  const def = getLightDefinition(kind);

  if (kind === 'light_directional') {
    const dir = new three.DirectionalLight(def.defaultColor, def.defaultIntensity);
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 52;
    dir.shadow.camera.left = -12;
    dir.shadow.camera.right = 12;
    dir.shadow.camera.top = 12;
    dir.shadow.camera.bottom = -12;
    dir.shadow.bias = -0.0005;
    dir.shadow.normalBias = 0.025;

    const dirAimGroup = new three.Group();
    dir.target.position.set(0, -4, 0);
    const rays = new three.LineSegments(sharedGeos.dirRaysGeo, lineMat);
    rays.raycast = () => {};
    dirAimGroup.add(dir, dir.target, rays);
    rootMesh.add(dirAimGroup);

    const wheelMat = new three.MeshBasicMaterial({
      color: '#FACC15',
      transparent: true,
      opacity: 0.45,
      toneMapped: false,
    });
    const sunWheel = new three.Mesh(sharedSunWheelGeo, wheelMat);
    sunWheel.userData.objectId = recordId;
    sunWheel.userData.sunAngleHandle = recordId;
    rootMesh.add(sunWheel);
    disposables.push(wheelMat);

    return {light: dir, dirAimGroup, sunWheel, distanceWire: null, spotConeGroup: null, penumbraRing: null};
  }

  if (kind === 'light_point') {
    const pt = new three.PointLight(def.defaultColor, def.defaultIntensity, 12, 2);
    pt.shadow.mapSize.set(512, 512);
    pt.shadow.bias = -0.0006;
    pt.shadow.normalBias = 0.025;
    rootMesh.add(pt);

    const distanceWire = new three.LineSegments(sharedGeos.pointDistanceGeo, dimLineMat);
    distanceWire.raycast = () => {};
    distanceWire.visible = false;
    rootMesh.add(distanceWire);

    return {light: pt, dirAimGroup: null, sunWheel: null, distanceWire, spotConeGroup: null, penumbraRing: null};
  }

  const sp = new three.SpotLight(def.defaultColor, def.defaultIntensity, 15, Math.PI / 5, 0.35, 2);
  sp.shadow.mapSize.set(1024, 1024);
  sp.shadow.bias = -0.0004;
  sp.shadow.normalBias = 0.02;
  sp.shadow.focus = 1;
  sp.target.position.set(0, -4, 0);
  rootMesh.add(sp, sp.target);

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

  return {light: sp, dirAimGroup: null, sunWheel: null, distanceWire: null, spotConeGroup, penumbraRing};
}
