import type * as THREE from 'three';
import {SceneObjectRecord} from '../types/forma';
import {resolveTextProps} from './textCatalog';
import {getLoadedTextTools, sanitizeTextForFont} from './textFontLoader';

interface FontGlyphData {
  ha: number;
  o?: string;
  _cachedOutline?: string[];
}

interface FontJsonData {
  resolution: number;
  underlineThickness?: number;
  boundingBox: {yMin: number; yMax: number};
  glyphs: Record<string, FontGlyphData>;
}

function buildSpacedTextShapes(
  three: typeof THREE,
  text: string,
  size: number,
  fontData: FontJsonData,
  letterSpacing: number,
  isBold: boolean
): THREE.Shape[] {
  const chars = Array.from(text);
  const scale = size / fontData.resolution;
  const lineHeight =
    (fontData.boundingBox.yMax - fontData.boundingBox.yMin + (fontData.underlineThickness ?? 0)) *
    scale;
  const boldGap = isBold ? size * 0.05 : 0;
  const extraAdvance = letterSpacing * size + boldGap;
  const shapes: THREE.Shape[] = [];
  let offsetX = 0;
  let offsetY = 0;

  for (const ch of chars) {
    if (ch === '\n') {
      offsetX = 0;
      offsetY -= lineHeight;
      continue;
    }
    const glyph = fontData.glyphs[ch] ?? fontData.glyphs['?'];
    if (!glyph) continue;
    const path = new three.ShapePath();
    if (glyph.o) {
      const outline = glyph._cachedOutline ?? (glyph._cachedOutline = glyph.o.split(' '));
      let i = 0;
      while (i < outline.length) {
        const cmd = outline[i++];
        if (cmd === 'm') {
          path.moveTo(Number(outline[i++]) * scale + offsetX, Number(outline[i++]) * scale + offsetY);
        } else if (cmd === 'l') {
          path.lineTo(Number(outline[i++]) * scale + offsetX, Number(outline[i++]) * scale + offsetY);
        } else if (cmd === 'q') {
          const x = Number(outline[i++]) * scale + offsetX;
          const y = Number(outline[i++]) * scale + offsetY;
          const cpx = Number(outline[i++]) * scale + offsetX;
          const cpy = Number(outline[i++]) * scale + offsetY;
          path.quadraticCurveTo(cpx, cpy, x, y);
        } else if (cmd === 'b') {
          const x = Number(outline[i++]) * scale + offsetX;
          const y = Number(outline[i++]) * scale + offsetY;
          const cp1x = Number(outline[i++]) * scale + offsetX;
          const cp1y = Number(outline[i++]) * scale + offsetY;
          const cp2x = Number(outline[i++]) * scale + offsetX;
          const cp2y = Number(outline[i++]) * scale + offsetY;
          path.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y);
        }
      }
    }
    shapes.push(...path.toShapes());
    offsetX += glyph.ha * scale + extraAdvance;
  }

  return shapes;
}

export function buildText3dGeometry(
  three: typeof THREE,
  record: Partial<SceneObjectRecord>
): THREE.BufferGeometry {
  const {
    textContent,
    textSize,
    textDepth,
    textAngleDeg,
    textFontWeight,
    textLetterSpacing,
  } = resolveTextProps(record);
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
  const isBold = textFontWeight === 'bold';
  const sizeRatio = textSize / 0.75;
  const bevelEnabled = isBold || textDepth >= 0.04;
  const bevelThickness = bevelEnabled
    ? Math.min(0.016 * sizeRatio, textDepth * (isBold ? 0.25 : 0.2))
    : 0;
  const bevelSize = bevelEnabled
    ? isBold
      ? Math.min(0.022 * sizeRatio, textSize * 0.065)
      : Math.min(0.007 * sizeRatio, textSize * 0.03)
    : 0;
  const bevelOffset = isBold ? Math.min(0.014 * sizeRatio, textSize * 0.04) : 0;

  const shapes = buildSpacedTextShapes(
    three,
    safeText,
    textSize,
    tools.font.data as unknown as FontJsonData,
    textLetterSpacing,
    isBold
  );

  const geometry = new three.ExtrudeGeometry(shapes, {
    depth: textDepth,
    curveSegments,
    bevelEnabled,
    bevelThickness,
    bevelSize,
    bevelOffset,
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
