import type * as THREE from 'three';

export interface DisposableResource {
  dispose: () => void;
}

export interface BlenderEnvironmentHandle {
  defaultBackground: THREE.Color;
  defaultFog: THREE.Fog;
  disposables: DisposableResource[];
  setGridVisible: (visible: boolean) => void;
  setUserLightsPresent: (hasUserLights: boolean) => void;
  setSkyIblActive: (active: boolean) => void;
}

export function buildBlenderEnvironment(
  three: typeof THREE,
  scene: THREE.Scene,
  initialGridVisible = true
): BlenderEnvironmentHandle {
  const disposables: DisposableResource[] = [];
  const gridObjects: THREE.Object3D[] = [];

  const defaultBackground = new three.Color('#1D2026');
  const defaultFog = new three.Fog('#1D2026', 45, 130);
  scene.background = defaultBackground;
  scene.fog = defaultFog;

  // Studio lighting when no user lights exist yet
  const hemiLight = new three.HemisphereLight('#E2E8F0', '#272D3A', 0.75);
  scene.add(hemiLight);
  disposables.push(hemiLight);

  const keyLight = new three.DirectionalLight('#FFF8ED', 1.35);
  keyLight.position.set(7, 11, 8);
  scene.add(keyLight);
  disposables.push(keyLight);

  const fillLight = new three.DirectionalLight('#BFD8FF', 0.55);
  fillLight.position.set(-8, 5, -6);
  scene.add(fillLight);
  disposables.push(fillLight);

  // Invisible floor shadow receiver so user lights cast crisp shadows over the grid
  const shadowFloorGeo = new three.PlaneGeometry(120, 120);
  shadowFloorGeo.rotateX(-Math.PI / 2);
  const shadowFloorMat = new three.ShadowMaterial({
    color: '#05070B',
    opacity: 0.48,
  });
  const shadowFloor = new three.Mesh(shadowFloorGeo, shadowFloorMat);
  shadowFloor.position.y = 0.001;
  shadowFloor.receiveShadow = true;
  shadowFloor.raycast = () => {};
  shadowFloor.userData.isEditorHelper = true;
  scene.add(shadowFloor);
  disposables.push(shadowFloorGeo, shadowFloorMat);

  // Minor floor grid (1m subdivisions)
  const minorGrid = new three.GridHelper(120, 120, '#2B303B', '#2B303B');
  minorGrid.position.y = 0;
  minorGrid.visible = initialGridVisible;
  minorGrid.userData.isEditorHelper = true;
  const minorMat = minorGrid.material as THREE.Material;
  minorMat.polygonOffset = true;
  minorMat.polygonOffsetFactor = 2;
  minorMat.polygonOffsetUnits = 2;
  scene.add(minorGrid);
  gridObjects.push(minorGrid);
  disposables.push(minorGrid.geometry, minorMat);

  // Major floor grid (10m subdivisions)
  const majorGrid = new three.GridHelper(120, 12, '#3D4454', '#3D4454');
  majorGrid.position.y = 0.002;
  majorGrid.visible = initialGridVisible;
  majorGrid.userData.isEditorHelper = true;
  const majorMat = majorGrid.material as THREE.Material;
  majorMat.polygonOffset = true;
  majorMat.polygonOffsetFactor = 1;
  majorMat.polygonOffsetUnits = 1;
  scene.add(majorGrid);
  gridObjects.push(majorGrid);
  disposables.push(majorGrid.geometry, majorMat);

  const makeAxisLine = (
    from: [number, number, number],
    to: [number, number, number],
    color: string,
    opacity = 1
  ) => {
    const geo = new three.BufferGeometry().setFromPoints([
      new three.Vector3(...from),
      new three.Vector3(...to),
    ]);
    const mat = new three.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    });
    const line = new three.Line(geo, mat);
    line.renderOrder = 2;
    line.visible = initialGridVisible;
    line.userData.isEditorHelper = true;
    scene.add(line);
    gridObjects.push(line);
    disposables.push(geo, mat);
  };

  makeAxisLine([0, 0.006, 0], [60, 0.006, 0], '#EF4444', 0.95);
  makeAxisLine([-60, 0.006, 0], [0, 0.006, 0], '#7F1D1D', 0.65);

  makeAxisLine([0, 0, 0], [0, 24, 0], '#22C55E', 0.9);
  makeAxisLine([0, -24, 0], [0, 0, 0], '#14532D', 0.45);

  makeAxisLine([0, 0.006, 0], [0, 0.006, 60], '#3B82F6', 0.95);
  makeAxisLine([0, 0.006, -60], [0, 0.006, 0], '#1E3A8A', 0.65);

  let userLightsPresent = false;
  let skyIblActive = false;

  const syncFillRig = () => {
    if (userLightsPresent) {
      hemiLight.intensity = skyIblActive ? 0.05 : 0.14;
      keyLight.intensity = 0;
      fillLight.intensity = 0;
    } else if (skyIblActive) {
      hemiLight.intensity = 0.08;
      keyLight.intensity = 0;
      fillLight.intensity = 0;
    } else {
      hemiLight.intensity = 0.75;
      keyLight.intensity = 1.35;
      fillLight.intensity = 0.55;
    }
  };

  return {
    defaultBackground,
    defaultFog,
    disposables,
    setGridVisible: (visible: boolean) => {
      for (const obj of gridObjects) {
        obj.visible = visible;
      }
    },
    setUserLightsPresent: (hasUserLights: boolean) => {
      userLightsPresent = hasUserLights;
      syncFillRig();
    },
    setSkyIblActive: (active: boolean) => {
      skyIblActive = active;
      syncFillRig();
    },
  };
}
