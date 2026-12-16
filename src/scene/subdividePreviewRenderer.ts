import {EditableMeshData} from '../types/forma';
import {createDefaultEditableMesh, extractMeshEdges} from './editableMeshData';
import {buildEditableBufferGeometry} from './editableMeshGeometry';
import {
  getDefaultSubdivideAmount,
  subdivideEditableMesh,
  SubdivideLevel,
  SubdivideMode,
} from './meshSubdivide';

export type SubdividePreviewKey =
  | 'simple'
  | 'rounded'
  | 'blender'
  | 'simple_1'
  | 'simple_2'
  | 'simple_3'
  | 'rounded_1'
  | 'rounded_2'
  | 'rounded_3'
  | 'blender_1'
  | 'blender_2'
  | 'blender_3';

const CUBITO_PX = 112;
const cachedUrls = new Map<SubdividePreviewKey, string>();
const customCachedUrls = new Map<string, string>();
let inflightRender: Promise<Map<SubdividePreviewKey, string>> | null = null;

const PREVIEW_SPECS: Array<{
  key: SubdividePreviewKey;
  mode: SubdivideMode;
  level: SubdivideLevel;
}> = [
  {key: 'simple', mode: 'simple', level: 2},
  {key: 'rounded', mode: 'rounded', level: 2},
  {key: 'blender', mode: 'blender', level: 2},
  {key: 'simple_1', mode: 'simple', level: 1},
  {key: 'simple_2', mode: 'simple', level: 2},
  {key: 'simple_3', mode: 'simple', level: 3},
  {key: 'rounded_1', mode: 'rounded', level: 1},
  {key: 'rounded_2', mode: 'rounded', level: 2},
  {key: 'rounded_3', mode: 'rounded', level: 3},
  {key: 'blender_1', mode: 'blender', level: 1},
  {key: 'blender_2', mode: 'blender', level: 2},
  {key: 'blender_3', mode: 'blender', level: 3},
];

export const SUBDIVIDE_PREVIEW_COUNT = PREVIEW_SPECS.length;

export function getCachedSubdividePreviewUrls(): Map<SubdividePreviewKey, string> {
  return cachedUrls;
}

function buildEdgeOverlayGeometry(
  three: typeof import('three'),
  meshData: EditableMeshData
) {
  const edges = extractMeshEdges(meshData.faces);
  const positions = new Float32Array(edges.length * 6);
  const v = meshData.vertices;
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    positions[i * 6] = (v[a * 3] ?? 0) * 1.003;
    positions[i * 6 + 1] = (v[a * 3 + 1] ?? 0) * 1.003;
    positions[i * 6 + 2] = (v[a * 3 + 2] ?? 0) * 1.003;
    positions[i * 6 + 3] = (v[b * 3] ?? 0) * 1.003;
    positions[i * 6 + 4] = (v[b * 3 + 1] ?? 0) * 1.003;
    positions[i * 6 + 5] = (v[b * 3 + 2] ?? 0) * 1.003;
  }
  const geo = new three.BufferGeometry();
  geo.setAttribute('position', new three.BufferAttribute(positions, 3));
  return geo;
}

async function renderCubitoBatch(
  specs: Array<{cacheKey: string; mode: SubdivideMode; level: SubdivideLevel; amount?: number}>,
  targetMap: Map<string, string>
): Promise<void> {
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
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(1);
  renderer.setSize(CUBITO_PX, CUBITO_PX, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new three.Scene();
  const pmrem = new three.PMREMGenerator(renderer);
  const roomEnv = new roomEnvMod.RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.82;

  const camera = new three.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(2.35, 1.85, 2.55);
  camera.lookAt(0, 0, 0);

  const hemi = new three.HemisphereLight('#E2E8F0', '#1E293B', 0.72);
  const key = new three.DirectionalLight('#FFF8ED', 1.45);
  key.position.set(2.4, 3.2, 3.0);
  const fill = new three.DirectionalLight('#93C5FD', 0.65);
  fill.position.set(-2.5, 1.1, -1.8);
  scene.add(hemi, key, fill);

  const mat = new three.MeshPhysicalMaterial({
    color: '#CBD5E1',
    roughness: 0.48,
    metalness: 0.08,
    clearcoat: 0.15,
  });
  const lineMat = new three.LineBasicMaterial({
    color: '#0F172A',
    transparent: true,
    opacity: 0.52,
  });
  const baseCube = createDefaultEditableMesh('cube');

  try {
    for (const spec of specs) {
      if (targetMap.has(spec.cacheKey)) continue;
      const amt = spec.amount ?? getDefaultSubdivideAmount(spec.mode, spec.level);
      const sub = subdivideEditableMesh(baseCube, spec.mode, spec.level, amt);
      if (!sub.ok) continue;

      mat.flatShading = spec.mode === 'simple';
      mat.needsUpdate = true;
      lineMat.opacity =
        spec.mode === 'simple'
          ? 0.62
          : spec.mode === 'blender'
            ? spec.level === 3
              ? 0.34
              : 0.46
            : spec.level === 3
              ? 0.28
              : 0.4;

      const {geometry} = buildEditableBufferGeometry(three, sub.meshData);
      const lineGeo = buildEdgeOverlayGeometry(three, sub.meshData);
      const mesh = new three.Mesh(geometry, mat);
      mesh.add(new three.LineSegments(lineGeo, lineMat));
      scene.add(mesh);

      renderer.render(scene, camera);
      targetMap.set(spec.cacheKey, renderer.domElement.toDataURL('image/png'));

      scene.remove(mesh);
      geometry.dispose();
      lineGeo.dispose();
    }
  } finally {
    mat.dispose();
    lineMat.dispose();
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
}

export async function renderSubdivideCubitoPreviews(): Promise<Map<SubdividePreviewKey, string>> {
  if (cachedUrls.size === PREVIEW_SPECS.length) return new Map(cachedUrls);
  if (inflightRender) return inflightRender;

  inflightRender = (async () => {
    const tempMap = new Map<string, string>(cachedUrls);
    await renderCubitoBatch(
      PREVIEW_SPECS.map((s) => ({
        cacheKey: s.key,
        mode: s.mode,
        level: s.level,
        amount: getDefaultSubdivideAmount(s.mode, s.level),
      })),
      tempMap
    );
    for (const s of PREVIEW_SPECS) {
      const url = tempMap.get(s.key);
      if (url) cachedUrls.set(s.key, url);
    }
    return new Map(cachedUrls);
  })().finally(() => {
    inflightRender = null;
  });

  return inflightRender;
}

export async function renderSingleSubdivideCubitoPreview(
  mode: SubdivideMode,
  level: SubdivideLevel,
  amount: number
): Promise<string | null> {
  const key = `${mode}_${level}_${amount}`;
  const existing = customCachedUrls.get(key);
  if (existing) return existing;
  if (amount === getDefaultSubdivideAmount(mode, level)) {
    const defUrl = cachedUrls.get(`${mode}_${level}` as SubdividePreviewKey);
    if (defUrl) return defUrl;
  }
  await renderCubitoBatch([{cacheKey: key, mode, level, amount}], customCachedUrls);
  if (customCachedUrls.size > 48) {
    const oldest = customCachedUrls.keys().next().value;
    if (oldest) customCachedUrls.delete(oldest);
  }
  return customCachedUrls.get(key) ?? null;
}
