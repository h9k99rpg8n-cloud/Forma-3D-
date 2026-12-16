import {EditableMeshData} from '../types/forma';
import {createDefaultEditableMesh, extractMeshEdges} from './editableMeshData';
import {buildEditableBufferGeometry} from './editableMeshGeometry';
import {subdivideEditableMesh, SubdivideLevel, SubdivideMode} from './meshSubdivide';

export type SubdividePreviewKey =
  | 'simple'
  | 'rounded'
  | 'simple_1'
  | 'simple_2'
  | 'simple_3'
  | 'rounded_1'
  | 'rounded_2'
  | 'rounded_3';

const CUBITO_PX = 112;
const cachedUrls = new Map<SubdividePreviewKey, string>();
let inflightRender: Promise<Map<SubdividePreviewKey, string>> | null = null;

const PREVIEW_SPECS: Array<{key: SubdividePreviewKey; mode: SubdivideMode; level: SubdivideLevel}> = [
  {key: 'simple', mode: 'simple', level: 2},
  {key: 'rounded', mode: 'rounded', level: 2},
  {key: 'simple_1', mode: 'simple', level: 1},
  {key: 'simple_2', mode: 'simple', level: 2},
  {key: 'simple_3', mode: 'simple', level: 3},
  {key: 'rounded_1', mode: 'rounded', level: 1},
  {key: 'rounded_2', mode: 'rounded', level: 2},
  {key: 'rounded_3', mode: 'rounded', level: 3},
];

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

export async function renderSubdivideCubitoPreviews(): Promise<Map<SubdividePreviewKey, string>> {
  if (cachedUrls.size === PREVIEW_SPECS.length) return cachedUrls;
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
      for (const spec of PREVIEW_SPECS) {
        if (cachedUrls.has(spec.key)) continue;
        const sub = subdivideEditableMesh(baseCube, spec.mode, spec.level);
        if (!sub.ok) continue;

        mat.flatShading = spec.mode === 'simple';
        mat.needsUpdate = true;
        lineMat.opacity = spec.mode === 'simple' ? 0.62 : spec.level === 3 ? 0.28 : 0.4;

        const {geometry} = buildEditableBufferGeometry(three, sub.meshData);
        const lineGeo = buildEdgeOverlayGeometry(three, sub.meshData);
        const mesh = new three.Mesh(geometry, mat);
        const lines = new three.LineSegments(lineGeo, lineMat);
        mesh.add(lines);
        scene.add(mesh);

        renderer.render(scene, camera);
        cachedUrls.set(spec.key, renderer.domElement.toDataURL('image/png'));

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

    return new Map(cachedUrls);
  })().finally(() => {
    inflightRender = null;
  });

  return inflightRender;
}
