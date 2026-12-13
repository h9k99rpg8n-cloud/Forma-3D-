import {
  createDefaultEditableMesh,
  extractMeshEdges,
} from '../scene/editableMeshData';
import {isLightKind} from '../scene/lightCatalog';
import {ProjectRecord} from '../types/forma';

export interface ProjectRealStats {
  vertices: number;
  edges: number;
  faces: number;
  meshCount: number;
  lightCount: number;
  totalObjects: number;
}

export function computeProjectRealStats(
  project: ProjectRecord
): ProjectRealStats {
  const objects = Array.isArray(project.objects) ? project.objects : [];
  let vertices = 0;
  let edges = 0;
  let faces = 0;
  let meshCount = 0;
  let lightCount = 0;

  for (const obj of objects) {
    if (isLightKind(obj.kind)) {
      lightCount += 1;
      continue;
    }
    meshCount += 1;
    const data = obj.meshData ?? createDefaultEditableMesh(obj.kind);
    vertices += Math.floor(data.vertices.length / 3);
    faces += data.faces.length;
    edges += extractMeshEdges(data.faces).length;
  }

  return {
    vertices,
    edges,
    faces,
    meshCount,
    lightCount,
    totalObjects: objects.length > 0 ? objects.length : project.objectCount,
  };
}
