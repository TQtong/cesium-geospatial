import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  // The gallery overrides these defaults per instance. Never bake local env
  // files or a developer's VITE_* overrides into a public npm release.
  base: 'https://tqtong.github.io/cesium-geospatial/',
  envDir: false,
  envPrefix: [],
  publicDir: false,
  build: {
    target: 'es2022',
    outDir: 'packages/geospatial/dist',
    lib: {
      entry: {
        index: fileURLToPath(new URL('./packages/geospatial/src/index.ts', import.meta.url)),
        examples: fileURLToPath(new URL('./packages/geospatial/src/examples.ts', import.meta.url)),
        react: fileURLToPath(new URL('./packages/geospatial/src/library.ts', import.meta.url))
      },
      formats: ['es'],
      fileName: (_, name) => name + '.js'
    },
    rolldownOptions: {
      external: ['cesium', 'astronomy-engine', 'fflate', 'motion-dom', 'react', 'react/jsx-runtime', 'react/jsx-dev-runtime']
    },
    minify: false
  }
})
