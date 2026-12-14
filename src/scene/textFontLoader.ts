import type {Font} from 'three/examples/jsm/loaders/FontLoader.js';
import type {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import formaSansData from '../assets/forma-sans.typeface.json';

export interface LoadedTextTools {
  font: Font;
  TextGeometryCtor: typeof TextGeometry;
}

let cachedTools: LoadedTextTools | null = null;
let pendingToolsPromise: Promise<LoadedTextTools> | null = null;

export async function preloadTextGeometryTools(): Promise<LoadedTextTools> {
  if (cachedTools) return cachedTools;
  if (!pendingToolsPromise) {
    pendingToolsPromise = Promise.all([
      import('three/examples/jsm/loaders/FontLoader.js'),
      import('three/examples/jsm/geometries/TextGeometry.js'),
    ]).then(([fontMod, textGeoMod]) => {
      const loader = new fontMod.FontLoader();
      const font = loader.parse(
        formaSansData as unknown as Parameters<typeof loader.parse>[0]
      );
      cachedTools = {
        font,
        TextGeometryCtor: textGeoMod.TextGeometry,
      };
      return cachedTools;
    });
  }
  return pendingToolsPromise;
}

export function getLoadedTextTools(): LoadedTextTools | null {
  return cachedTools;
}

export function sanitizeTextForFont(rawText: string, font: Font): string {
  const glyphs = (font.data as {glyphs?: Record<string, unknown>})?.glyphs ?? {};
  let out = '';
  for (const ch of Array.from(rawText)) {
    if (ch === '\n') {
      out += ch;
    } else if (Object.prototype.hasOwnProperty.call(glyphs, ch)) {
      out += ch;
    } else {
      out += '?';
    }
  }
  return out;
}
