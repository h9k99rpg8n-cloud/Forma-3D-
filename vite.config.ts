import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const packageJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')
) as {version?: string};
const APP_VERSION = packageJson.version?.trim() || '0.4.7';

function formaVersionPlugin(version: string): Plugin {
  const versionJsonBody = JSON.stringify(
    {
      version,
      summary: `Forma-3D ${version}: cierre de la era Herramientas útiles con Espejo en tiempo real y mantenimiento integral.`,
      highlights: [
        'Nueva herramienta Espejo en modelado: coloca y orienta la línea del espejo en la escena, confirma con Aceptar y refleja al instante cada cambio de Mover, Rotar, Escalar, Cara, Arista, Vértice, Extruir y Fusionar.',
        'Personalización avanzada de la línea del espejo en Ajustes > Accesibilidad > Personalización (color, opacidad, estilo continuo o discontinuo, grosor y plano guía).',
        'Mantenimiento general de cierre de era: corrección de rotación en Safari iOS 27, optimización de mallas e historial Deshacer/Rehacer y guardado completo del estado de Espejo en cada proyecto.',
      ],
    },
    null,
    2
  );
  const swVersionBody = `self.__FORMA_VERSION__ = ${JSON.stringify(version)};\n`;

  return {
    name: 'forma-single-version',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(versionJsonBody);
      });
      server.middlewares.use('/sw-version.js', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(swVersionBody);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: versionJsonBody,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sw-version.js',
        source: swVersionBody,
      });
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    plugins: [
      react(),
      tailwindcss(),
      formaVersionPlugin(APP_VERSION),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'splash-828x1792.png',
          'splash-1792x828.png',
          'sw-static-routing.js',
          'luz-direccional.svg',
          'luz-puntual.svg',
          'luz-foco.svg',
          'icono-cara.png',
          'icono-vertice.png',
          'icono-arista.png',
        ],
        manifest: {
          id: '/',
          name: 'Forma-3D',
          short_name: 'Forma-3D',
          description: 'Tu launcher y editor 3D personal para iPhone y web.',
          lang: 'es',
          theme_color: '#0B0D12',
          background_color: '#0B0D12',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/sw-version.js'],
          importScripts: ['/sw-version.js', '/sw-static-routing.js'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//, /^\/version\.json/, /^\/sw-version\.js/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
