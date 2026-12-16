import type * as THREE from 'three';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {combineLightColorAndTempHex} from './colorTemperature';
import {getDefaultLightFields, getLightDefinition} from './lightCatalog';
import {createLightSharedGeometries, LightSharedGeometries} from './lightSharedGeos';
import {
  clampNumber,
  DEFAULT_LIGHT_RADIUS,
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

export type LightLineNode = THREE.Line | THREE.LineSegments;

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
  spotConeGroup: THREE.Group | null;
  penumbraRing: THREE.Line | null;
  primaryLines: LightLineNode[];
  secondaryLines: LightLineNode[];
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
  const radius = clampNumber(
    rec.lightRadius ?? rec.scale?.[0] ?? DEFAULT_LIGHT_RADIUS,
    MIN_LIGHT_RADIUS,
    MAX_LIGHT_RADIUS,
    2
  );

  entry.light.color.set(effectiveHex);
  entry.light.intensity = intensity;
  entry.light.castShadow = castShadow;
  entry.light.shadow.radius = shadowRadius;

  // Keep center dot & touch hitbox visually consistent while rays scale with lightRadius
  const inv = 1 / Math.max(0.1, radius);
  entry.tapHitMesh.scale.setScalar(Math.max(0.85, 0.44 * inv));
  const dotWorldSize = 0.32;
  entry.iconSprite.scale.set(dotWorldSize * inv, dotWorldSize * inv, 1);
  const haloWorldSize = 0.44;
  entry.haloSprite.scale.set(haloWorldSize * inv, haloWorldSize * inv, 1);

  if (entry.kind === 'light_directional') {
    const sunAngle = clampNumber(
      rec.sunAngle ?? defaults.sunAngle ?? 5,
      MIN_SUN_ANGLE,
      MAX_SUN_ANGLE,
      1
    );
    if (entry.sunWheel) {
      const wheelScale = 0.72 + (sunAngle / MAX_SUN_ANGLE) * 0.55;
      entry.sunWheel.scale.setScalar(wheelScale * inv);
    }
    const dir = entry.light as THREE.DirectionalLight;
    if (entry.dirAimGroup) {
      if (typeof rec.sunElevationDeg === 'number') {
        const elev = clampNumber(rec.sunElevationDeg, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1);
        const tiltFromZenith = three.MathUtils.degToRad(90 - elev);
        entry.dirAimGroup.rotation.set(0, 0, -tiltFromZenith);
        dir.position.set(0, 14 * inv, 0);
        dir.target.position.set(0, -4 * inv, 0);
      } else {
        entry.dirAimGroup.rotation.set(0, 0, 0);
        dir.position.set(0, 0, 0);
        dir.target.position.set(0, -4 * inv, 0);
      }
    }
  } else if (entry.kind === 'light_point') {
    const pt = entry.light as THREE.PointLight;
    pt.distance = clampNumber(rec.distance ?? defaults.distance ?? 12, 0, 60, 1);
    pt.decay = clampNumber(rec.decay ?? defaults.decay ?? 2, 0, 3, 2);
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
    sp.target.position.set(0, -4 * inv, 0);

    if (entry.spotConeGroup) {
      const rayLengthBase = 1.6;
      const rBase = Math.tan(sp.angle) * rayLengthBase;
      entry.spotConeGroup.scale.set(rBase, rayLengthBase, rBase);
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
  const primaryLines: LightLineNode[] = [];
  const secondaryLines: LightLineNode[] = [];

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
    const haloRing = new three.Line(sharedGeos.dirHaloRingGeo, dimLineMat);
    haloRing.raycast = () => {};
    primaryLines.push(rays);
    secondaryLines.push(haloRing);
    dirAimGroup.add(dir, dir.target, rays, haloRing);
    rootMesh.add(dirAimGroup);

    const wheelMat = new three.MeshBasicMaterial({
      color: '#FACC15',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      toneMapped: false,
    });
    const sunWheel = new three.Mesh(sharedSunWheelGeo, wheelMat);
    sunWheel.userData.objectId = recordId;
    sunWheel.userData.sunAngleHandle = recordId;
    rootMesh.add(sunWheel);
    disposables.push(wheelMat);

    return {
      light: dir,
      dirAimGroup,
      sunWheel,
      spotConeGroup: null,
      penumbraRing: null,
      primaryLines,
      secondaryLines,
    };
  }

  if (kind === 'light_point') {
    const pt = new three.PointLight(def.defaultColor, def.defaultIntensity, 12, 2);
    pt.shadow.mapSize.set(256, 256);
    pt.shadow.bias = -0.0006;
    pt.shadow.normalBias = 0.025;
    rootMesh.add(pt);

    const rays = new three.LineSegments(sharedGeos.pointRaysGeo, lineMat);
    rays.raycast = () => {};
    const eqRing = new three.Line(sharedGeos.pointRingGeo, dimLineMat);
    eqRing.raycast = () => {};
    primaryLines.push(rays);
    secondaryLines.push(eqRing);
    rootMesh.add(rays, eqRing);

    return {
      light: pt,
      dirAimGroup: null,
      sunWheel: null,
      spotConeGroup: null,
      penumbraRing: null,
      primaryLines,
      secondaryLines,
    };
  }

  const sp = new three.SpotLight(def.defaultColor, def.defaultIntensity, 15, Math.PI / 5, 0.35, 2);
  sp.shadow.mapSize.set(512, 512);
  sp.shadow.bias = -0.0004;
  sp.shadow.normalBias = 0.02;
  sp.shadow.focus = 1;
  sp.target.position.set(0, -4, 0);
  rootMesh.add(sp, sp.target);

  const spotConeGroup = new three.Group();
  const axisRay = new three.Line(sharedGeos.spotAxisRayGeo, lineMat);
  axisRay.raycast = () => {};
  const coneLines = new three.LineSegments(sharedGeos.spotConeSideGeo, dimLineMat);
  coneLines.raycast = () => {};
  const baseRing = new three.Line(sharedGeos.spotBaseGeo, lineMat);
  baseRing.position.y = -1;
  baseRing.raycast = () => {};
  const penumbraRing = new three.Line(sharedGeos.spotBaseGeo, dimLineMat);
  penumbraRing.position.y = -1;
  penumbraRing.raycast = () => {};

  primaryLines.push(axisRay, baseRing);
  secondaryLines.push(coneLines, penumbraRing);
  spotConeGroup.add(axisRay, coneLines, baseRing, penumbraRing);
  rootMesh.add(spotConeGroup);

  return {
    light: sp,
    dirAimGroup: null,
    sunWheel: null,
    spotConeGroup,
    penumbraRing,
    primaryLines,
    secondaryLines,
  };
}
