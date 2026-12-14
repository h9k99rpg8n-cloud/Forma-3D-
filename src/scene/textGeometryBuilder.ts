import type * as THREE from 'three';
import {SceneObjectRecord} from '../types/forma';
import {resolveTextProps} from './textCatalog';
import {getLoadedTextTools, sanitizeTextForFont} from './textFontLoader';

export function buildText3dGeometry(
  three: typeof THREE,
  record: Partial<SceneObjectRecord>
): THREE.BufferGeometry {
  const {textContent, textSize, textDepth, textAngleDeg} = resolveTextProps(record);
  const tools = getLoadedTextTools();

  if (!tools || textContent.trim().length === 0) {
    const emptyGeo = new three.BufferGeometry();
    const halfW = Math.max(0.25, textSize * 0.45);
    const halfH = Math.max(0.25, textSize * 0.42);
    const halfD = Math.max(0.05, textDepth * 0.5);
    emptyGeo.boundingBox = new three.Box3(
      new three.Vector3(-halfW, -halfH, -halfD),
      new three.Vector3(halfW, halfH, halfD)
    );
    emptyGeo.boundingSphere = new three.Sphere(
      new three.Vector3(0, 0, 0),
      Math.hypot(halfW, halfH, halfD)
    );
    return emptyGeo;
  }

  const safeText = sanitizeTextForFont(textContent, tools.font);
  const charCount = safeText.replace(/\s+/g, '').length;
  const curveSegments = charCount > 24 ? 3 : 4;
  const bevelEnabled = textDepth >= 0.04;
  const bevelThickness = bevelEnabled
    ? Math.min(0.016 * (textSize / 0.75), textDepth * 0.2)
    : 0;
  const bevelSize = bevelEnabled
    ? Math.min(0.012 * (textSize / 0.75), textSize * 0.035)
    : 0;

  const geometry = new tools.TextGeometryCtor(safeText, {
    font: tools.font,
    size: textSize,
    depth: textDepth,
    curveSegments,
    bevelEnabled,
    bevelThickness,
    bevelSize,
    bevelSegments: bevelEnabled ? 1 : 0,
  });

  geometry.computeBoundingBox();
  if (!geometry.boundingBox || geometry.boundingBox.isEmpty()) {
    geometry.dispose();
    const fallbackGeo = new three.BufferGeometry();
    fallbackGeo.boundingBox = new three.Box3(
      new three.Vector3(-0.25, -0.25, -0.08),
      new three.Vector3(0.25, 0.25, 0.08)
    );
    fallbackGeo.boundingSphere = new three.Sphere(new three.Vector3(0, 0, 0), 0.36);
    return fallbackGeo;
  }

  geometry.center();

  if (Math.abs(textAngleDeg) > 0.01) {
    geometry.rotateX(three.MathUtils.degToRad(textAngleDeg));
  }

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
