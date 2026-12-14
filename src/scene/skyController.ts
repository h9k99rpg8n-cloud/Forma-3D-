import type * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SkySettings} from '../types/forma';
import {sanitizeSkySettings} from './skyDefaults';
import {
  BuiltinSkyPreset,
  createBuiltinSkyTexture,
  loadCustomSkyTexture,
} from './skyTextures';

interface CachedSkyPair {
  bgTex: THREE.Texture;
  envTex: THREE.Texture;
  envTarget?: THREE.WebGLRenderTarget;
}

export interface SkyController {
  applySky: (sky: SkySettings) => Promise<void>;
  dispose: () => void;
}

export function createSkyController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  defaultBackground: THREE.Color;
  defaultFog: THREE.Fog;
  onSkyIblActive: (active: boolean) => void;
  onRequestRender: () => void;
  onAssetMissing?: (fileName?: string) => void;
  isDisposed: () => boolean;
}): SkyController {
  const {
    three,
    scene,
    renderer,
    defaultBackground,
    defaultFog,
    onSkyIblActive,
    onRequestRender,
    onAssetMissing,
    isDisposed,
  } = params;

  const pmrem = new three.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  let activeSky: {key: string; pair: CachedSkyPair} | null = null;
  let studioEnvTarget: THREE.WebGLRenderTarget | null = null;
  let applySeq = 0;

  const disposePair = (pair: CachedSkyPair) => {
    pair.envTarget?.dispose();
    pair.bgTex.dispose();
  };

  const clearActiveSky = () => {
    if (!activeSky) return;
    disposePair(activeSky.pair);
    activeSky = null;
  };

  const clearStudioEnv = () => {
    if (!studioEnvTarget) return;
    studioEnvTarget.dispose();
    studioEnvTarget = null;
  };

  const getStudioEnvTex = (): THREE.Texture | null => {
    if (!studioEnvTarget) {
      try {
        const roomEnv = new RoomEnvironment();
        studioEnvTarget = pmrem.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
      } catch {
        return null;
      }
    }
    return studioEnvTarget.texture;
  };

  const applyStudioEnvironmentFallback = () => {
    const studioTex = getStudioEnvTex();
    scene.environment = studioTex;
    scene.environmentIntensity = studioTex ? 0.36 : 0;
    scene.environmentRotation.set(0, 0, 0);
  };

  const buildPair = (bgTex: THREE.Texture): CachedSkyPair => {
    try {
      const envTarget = pmrem.fromEquirectangular(bgTex);
      return {bgTex, envTex: envTarget.texture, envTarget};
    } catch {
      return {bgTex, envTex: bgTex};
    }
  };

  const getBuiltinPair = (preset: BuiltinSkyPreset): CachedSkyPair => {
    const key = `builtin:${preset}`;
    if (activeSky?.key === key) return activeSky.pair;
    clearActiveSky();
    const pair = buildPair(createBuiltinSkyTexture(three, preset));
    activeSky = {key, pair};
    return pair;
  };

  const applyNone = () => {
    scene.background = defaultBackground;
    scene.backgroundIntensity = 1;
    scene.backgroundRotation.set(0, 0, 0);
    scene.fog = defaultFog;
    applyStudioEnvironmentFallback();
    clearActiveSky();
    onSkyIblActive(false);
    onRequestRender();
  };

  const applySky = async (rawSky: SkySettings): Promise<void> => {
    if (isDisposed()) return;
    const seq = ++applySeq;
    const sky = sanitizeSkySettings(rawSky);

    if (sky.preset === 'none') {
      applyNone();
      return;
    }

    let pair: CachedSkyPair | null = null;
    if (sky.preset === 'custom') {
      const assetId = sky.customAssetId;
      if (!assetId) {
        applyNone();
        return;
      }
      const key = `custom:${assetId}`;
      if (activeSky?.key === key) {
        pair = activeSky.pair;
      } else {
        const tex = await loadCustomSkyTexture(three, assetId).catch(() => null);
        if (isDisposed() || seq !== applySeq) {
          tex?.dispose();
          return;
        }
        if (!tex) {
          applyNone();
          onAssetMissing?.(sky.customFileName);
          return;
        }
        clearActiveSky();
        pair = buildPair(tex);
        activeSky = {key, pair};
      }
    } else {
      pair = getBuiltinPair(sky.preset);
    }

    if (isDisposed() || seq !== applySeq || !pair) return;

    const rotRad = three.MathUtils.degToRad(sky.rotationDeg);
    scene.fog = null;
    scene.background = pair.bgTex;
    scene.backgroundIntensity = sky.strength;
    scene.backgroundRotation.set(0, rotRad, 0);

    if (sky.illuminate) {
      scene.environment = pair.envTex;
      scene.environmentIntensity = sky.strength;
      scene.environmentRotation.set(0, rotRad, 0);
      clearStudioEnv();
      onSkyIblActive(true);
    } else {
      applyStudioEnvironmentFallback();
      onSkyIblActive(false);
    }

    onRequestRender();
  };

  const dispose = () => {
    applySeq += 1;
    clearActiveSky();
    clearStudioEnv();
    pmrem.dispose();
  };

  return {applySky, dispose};
}
