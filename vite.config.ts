import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2022',
    outDir: 'packages/geospatial/dist',
    lib: {
      entry: fileURLToPath(new URL('./packages/geospatial/src/library.ts', import.meta.url)),
      formats: ['es'],
      fileName: () => 'index.js'
    },
    rolldownOptions: {
      external: ['cesium', 'react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      output: { codeSplitting: false }
    },
    minify: false
  }
})
