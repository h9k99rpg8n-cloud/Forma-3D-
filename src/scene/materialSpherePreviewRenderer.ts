import type * as THREE from 'three';
import {MaterialPresetId} from '../types/forma';
import {MATERIAL_PRESETS} from './materialPresets';
import {createProceduralTexturesForPreset, ProceduralMaterialTextures} from './materialProceduralTextures';
import {
  applyPresetConfigToMaterial,
  applySurfaceOverridesToMaterial,
  createThreeMaterialForPreset,
  createToonGradientMap,
} from './threeMaterialFactory';

const SPHERE_PX = 96;
const cachedUrls = new Map<MaterialPresetId, string>();
let inflightRender: Promise<Map<MaterialPresetId, string>> | null = null;

export function getCachedMaterialSphereUrls(): Map<MaterialPresetId, string> {
  return cachedUrls;
}

export async function renderThreeMaterialSpherePreviews(): Promise<Map<MaterialPresetId, string>> {
  if (cachedUrls.size === MATERIAL_PRESETS.length) {
    return new Map(cachedUrls);
  }
  if (inflightRender) return inflightRender;

  inflightRender = (async () => {
    const [three, roomEnvMod] = await Promise.all([
      import('three'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);

    const renderer = new three.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    });
    renderer.outputColorSpace = three.SRGBColorSpace;
    renderer.toneMapping = three.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(1);
    renderer.setSize(SPHERE_PX, SPHERE_PX, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new three.Scene();
    const pmrem = new three.PMREMGenerator(renderer);
    const roomEnv = new roomEnvMod.RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;

    const camera = new three.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0, 3.1);

    const hemi = new three.HemisphereLight('#E2E8F0', '#1E293B', 0.65);
    const key = new three.DirectionalLight('#FFF8ED', 1.45);
    key.position.set(2.4, 2.8, 3.2);
    const fill = new three.DirectionalLight('#BFDBFE', 0.55);
    fill.position.set(-2.6, 1.2, 1.8);
    scene.add(hemi, key, fill);

    const geo = new three.SphereGeometry(0.84, 40, 28);
    const sphere = new three.Mesh(geo);
    sphere.rotation.set(0.18, -0.55, 0);
    scene.add(sphere);

    const createdTextures: ProceduralMaterialTextures[] = [];
    const getPresetTextures = (id: MaterialPresetId): ProceduralMaterialTextures => {
      const pack = createProceduralTexturesForPreset(three, id);
      createdTextures.push(pack);
      return pack;
    };
    let toonGradientMap: THREE.DataTexture | null = null;
    const getToonGradientMap = (): THREE.DataTexture => {
      if (!toonGradientMap) toonGradientMap = createToonGradientMap(three);
      return toonGradientMap;
    };

    try {
      for (const preset of MATERIAL_PRESETS) {
        if (cachedUrls.has(preset.id)) continue;
        const mat = createThreeMaterialForPreset({
          three,
          presetId: preset.id,
          colorHex: preset.defaultTint,
          getToonGradientMap,
        });
        applyPresetConfigToMaterial({
          mat,
          presetId: preset.id,
          getPresetTextures,
          getToonGradientMap,
        });
        applySurfaceOverridesToMaterial({
          mat,
          surface: {},
          presetId: preset.id,
          baseColorHex: preset.defaultTint,
        });
        sphere.material = mat;
        renderer.render(scene, camera);
        cachedUrls.set(preset.id, renderer.domElement.toDataURL('image/png'));
        if ('roughnessMap' in mat) {
          const std = mat as THREE.MeshStandardMaterial;
          std.roughnessMap = null;
          std.normalMap = null;
        }
        if ('map' in mat) (mat as THREE.MeshBasicMaterial).map = null;
        mat.dispose();
      }
    } finally {
      for (const pack of createdTextures) pack.dispose();
      const gradMap = toonGradientMap as THREE.DataTexture | null;
      gradMap?.dispose();
      geo.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.renderLists.dispose();
      const gl = renderer.getContext();
      renderer.dispose();
      const loseExt = gl?.getExtension('WEBGL_lose_context') as
        | {loseContext?: () => void}
        | null
        | undefined;
      loseExt?.loseContext?.();
      renderer.domElement.width = 0;
      renderer.domElement.height = 0;
    }

    return new Map(cachedUrls);
  })().finally(() => {
    inflightRender = null;
  });

  return inflightRender;
}
