import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'path'

const SERVICE_WORKER_BUILD_TOKEN = '__DANAWARGA_BUILD_ID__'
// Satu nomor build untuk service worker, kode aplikasi (__APP_BUILD_ID__), dan
// dist/version.json (dipakai bos untuk mengisi versi minimal / update wajib).
const BUILD_ID = new Date().toISOString().replace(/\D/g, '')

function injectServiceWorkerBuildId() {
  const buildId = BUILD_ID
  let rootDir = '.'
  let outDir = 'dist'

  return {
    name: 'danawarga-service-worker-build-id',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root
      outDir = config.build.outDir
    },
    closeBundle() {
      const serviceWorkerPath = path.resolve(rootDir, outDir, 'sw.js')
      const serviceWorker = readFileSync(serviceWorkerPath, 'utf8')

      if (!serviceWorker.includes(SERVICE_WORKER_BUILD_TOKEN)) {
        throw new Error(`Token build service worker tidak ditemukan di ${serviceWorkerPath}`)
      }

      writeFileSync(
        serviceWorkerPath,
        serviceWorker.replaceAll(SERVICE_WORKER_BUILD_TOKEN, buildId),
        'utf8',
      )
      writeFileSync(
        path.resolve(rootDir, outDir, 'version.json'),
        JSON.stringify({ build: buildId }) + '\n',
        'utf8',
      )
      console.log(`[DanaWarga] Build ID: ${buildId}`)
    },
  }
}

export default defineConfig(({ command }) => ({
  // Nomor build hanya saat build; di dev tetap 'dev' supaya cache dependensi Vite stabil.
  define: {
    __APP_BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : 'dev'),
  },
  plugins: [
    react(),
    tailwindcss(),
    injectServiceWorkerBuildId(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      'react': path.resolve('./node_modules/react'),
      'react-dom': path.resolve('./node_modules/react-dom'),
    },
  },
  cacheDir: './node_modules/.vite',
}))
