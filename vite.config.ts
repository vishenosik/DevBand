import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'node:fs'
import { resolve } from 'node:path'

function resolveDevHttps(env: Record<string, string>) {
  const keyPath = env.DEV_HTTPS_KEY
  const certPath = env.DEV_HTTPS_CERT
  if (!keyPath || !certPath) return undefined
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.warn(
      `[vite] DEV_HTTPS_KEY/DEV_HTTPS_CERT set but files not found:\n  key: ${keyPath}\n  cert: ${certPath}`,
    )
    return undefined
  }
  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiGwURL = env.VITE_API_GATEWAY_URL || 'http://localhost:8080'
  const https = resolveDevHttps(env)

  return {
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        '@app-toolbar': resolve(__dirname, 'src/packages/app-toolbar'),
      },
    },
    plugins: [
      vue(),
      Components({
        dirs: ['src/components', 'src/packages/app-toolbar'],
        resolvers: [NaiveUiResolver()],
      }),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'favicon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-icon.png',
          'pwa-icon.svg',
        ],
        manifest: {
          name: 'DevBand',
          short_name: 'DevBand',
          description: 'Self-hosted веб-интерфейс для мониторинга сервисов в реальном времени',
          theme_color: '#ffffff',
          background_color: '#ffffff',
          display: 'standalone',
          start_url: '/services',
          scope: '/',
          lang: 'ru',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,svg,png,woff2}'],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    base: '/',
    build: {
      outDir: resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      https,
      proxy: {
        '/api': apiGwURL,
        '/ws': {
          target: apiGwURL,
          ws: true,
        },
      },
    },
    test: {
      environment: 'happy-dom',
      include: ['src/**/*.{test,spec}.ts'],
      alias: {
        '@': resolve(__dirname, 'src'),
        '@app-toolbar': resolve(__dirname, 'src/packages/app-toolbar'),
      },
    },
  }
})
