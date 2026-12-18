import type * as THREE from 'three';
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export type AxisDirection = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  updateFrame: () => boolean;
  orbitByDelta: (deltaX: number, deltaY: number) => void;
  alignToAxis: (axis: AxisDirection) => void;
  resetCamera: () => void;
  setInteractionEnabled: (enabled: boolean) => void;
  resetInteractionState: () => void;
  setSensitivity: (multiplier: number) => void;
  resize: (width: number, height: number) => void;
  getQuaternionTuple: () => [number, number, number, number];
  dispose: () => void;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [7.5, 5.5, 7.5];

export function createSceneCamera(
  three: typeof THREE,
  width: number,
  height: number
): THREE.PerspectiveCamera {
  const camera = new three.PerspectiveCamera(45, width / height, 0.1, 250);
  camera.position.set(DEFAULT_CAMERA_POS[0], DEFAULT_CAMERA_POS[1], DEFAULT_CAMERA_POS[2]);
  camera.lookAt(0, 0, 0);
  return camera;
}

export function createCameraRig(params: {
  three: typeof THREE;
  OrbitControlsCtor: typeof OrbitControls;
  camera?: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  width: number;
  height: number;
  enableDamping: boolean;
  onRequestRender: () => void;
}): CameraRig {
  const {
    three,
    OrbitControlsCtor,
    camera: existingCamera,
    domElement,
    width,
    height,
    enableDamping,
    onRequestRender,
  } = params;

  const camera = existingCamera ?? createSceneCamera(three, width, height);

  const controls = new OrbitControlsCtor(camera, domElement);
  controls.enableDamping = enableDamping;
  controls.dampingFactor = 0.08;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.minDistance = 1.5;
  controls.maxDistance = 110;
  controls.target.set(0, 0, 0);
  controls.touches = {
    ONE: three.TOUCH.ROTATE,
    TWO: three.TOUCH.DOLLY_PAN,
  };
  let sensitivity = 1;
  const applySensitivity = (nextValue: number) => {
    const safe = Math.min(2.5, Math.max(0.4, nextValue));
    sensitivity = safe;
    controls.rotateSpeed = safe;
    controls.zoomSpeed = 0.8 + safe * 0.25;
    controls.panSpeed = safe;
  };
  applySensitivity(1);
  controls.update();

  let alignAnim: {
    startDir: THREE.Vector3;
    endDir: THREE.Vector3;
    distance: number;
    startTime: number;
  } | null = null;
  let resetAnim: {startTime: number} | null = null;

  const spherical = new three.Spherical();
  const offset = new three.Vector3();
  const currentDir = new three.Vector3();
  const scratchStartDir = new three.Vector3();
  const scratchEndDir = new three.Vector3();
  const resetStartPos = new three.Vector3();
  const resetStartTarget = new three.Vector3();
  const resetEndPos = new three.Vector3(DEFAULT_CAMERA_POS[0], DEFAULT_CAMERA_POS[1], DEFAULT_CAMERA_POS[2]);
  const resetEndTarget = new three.Vector3(0, 0, 0);
  const quatTuple: [number, number, number, number] = [0, 0, 0, 1];

  const onControlsStart = () => {
    alignAnim = null;
    resetAnim = null;
    onRequestRender();
  };
  const onControlsChange = () => {
    onRequestRender();
  };
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('change', onControlsChange);

  const updateFrame = (): boolean => {
    if (resetAnim) {
      const elapsed = performance.now() - resetAnim.startTime;
      const rawT = Math.min(1, elapsed / 240);
      const t = 1 - Math.pow(1 - rawT, 3);
      controls.target.lerpVectors(resetStartTarget, resetEndTarget, t);
      camera.position.lerpVectors(resetStartPos, resetEndPos, t);
      camera.lookAt(controls.target);
      if (rawT >= 1) {
        controls.target.copy(resetEndTarget);
        camera.position.copy(resetEndPos);
        resetAnim = null;
      }
    } else if (alignAnim) {
      const elapsed = performance.now() - alignAnim.startTime;
      const rawT = Math.min(1, elapsed / 220);
      const t = 1 - Math.pow(1 - rawT, 3);
      currentDir.lerpVectors(alignAnim.startDir, alignAnim.endDir, t).normalize();
      camera.position
        .copy(controls.target)
        .addScaledVector(currentDir, alignAnim.distance);
      camera.lookAt(controls.target);
      if (rawT >= 1) {
        alignAnim = null;
      }
    }

    const dampingActive = controls.update();
    return Boolean(resetAnim || alignAnim) || (controls.enableDamping && dampingActive);
  };

  const orbitByDelta = (deltaX: number, deltaY: number) => {
    if (!controls.enabled) return;
    alignAnim = null;
    resetAnim = null;
    const step = 0.012 * sensitivity;
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    spherical.theta -= deltaX * step;
    spherical.phi = Math.max(0.05, Math.min(Math.PI - 0.05, spherical.phi - deltaY * step));
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    controls.update();
    onRequestRender();
  };

  const alignToAxis = (axis: AxisDirection) => {
    if (!controls.enabled) return;
    resetAnim = null;
    const distance = Math.max(1.5, camera.position.distanceTo(controls.target));
    scratchStartDir.copy(camera.position).sub(controls.target).normalize();
    scratchEndDir.set(
      axis === '+x' ? 1 : axis === '-x' ? -1 : 0,
      axis === '+y' ? 0.999 : axis === '-y' ? -0.999 : 0,
      axis === '+z' ? 1 : axis === '-z' ? -1 : 0
    );
    if (axis === '+y' || axis === '-y') {
      scratchEndDir.z = 0.03;
    }
    scratchEndDir.normalize();

    alignAnim = {
      startDir: scratchStartDir,
      endDir: scratchEndDir,
      distance,
      startTime: performance.now(),
    };
    onRequestRender();
  };

  const resetCamera = () => {
    alignAnim = null;
    resetStartPos.copy(camera.position);
    resetStartTarget.copy(controls.target);
    resetAnim = {startTime: performance.now()};
    onRequestRender();
  };

  const setInteractionEnabled = (enabled: boolean) => {
    controls.enabled = enabled;
    if (!enabled) {
      alignAnim = null;
      resetAnim = null;
    }
  };

  const resetInteractionState = () => {
    const prevEnabled = controls.enabled;
    alignAnim = null;
    resetAnim = null;
    controls.enabled = false;
    controls.update();
    controls.enabled = prevEnabled;
  };

  const resize = (nextW: number, nextH: number) => {
    camera.aspect = nextW / nextH;
    camera.updateProjectionMatrix();
  };

  const getQuaternionTuple = (): [number, number, number, number] => {
    quatTuple[0] = camera.quaternion.x;
    quatTuple[1] = camera.quaternion.y;
    quatTuple[2] = camera.quaternion.z;
    quatTuple[3] = camera.quaternion.w;
    return quatTuple;
  };

  const dispose = () => {
    controls.removeEventListener('start', onControlsStart);
    controls.removeEventListener('change', onControlsChange);
    controls.dispose();
  };

  return {
    camera,
    controls,
    updateFrame,
    orbitByDelta,
    alignToAxis,
    resetCamera,
    setInteractionEnabled,
    resetInteractionState,
    setSensitivity: applySensitivity,
    resize,
    getQuaternionTuple,
    dispose,
  };
}
