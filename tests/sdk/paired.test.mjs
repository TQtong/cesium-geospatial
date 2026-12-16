import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { tsImport } from 'tsx/esm/api'
import { scenarios } from 'cesium-geospatial-published/examples'

test('each SDK entry mounts its own scene and preserves the published defaults and host overrides', async () => {
  const imports = []
  const { demos } = await tsImport('../../examples/sdk/index.ts', {
    parentURL: import.meta.url,
    tsconfig: fileURLToPath(new URL('./tsconfig.demos.json', import.meta.url)),
    onImport: url => imports.push(url.split('?')[0])
  })
  const published = import.meta.resolve('cesium-geospatial-published/examples')
  assert.ok(imports.includes(published), 'Expected the installed npm package at ' + published)
  assert.deepEqual(Object.keys(demos), scenarios.map(scene => scene.caseId))
  for (const scene of scenarios) {
    const demo = demos[scene.caseId]
    assert.ok(demo.actionLabel && typeof demo.adjust === 'function', scene.caseId)
    const assets = { assetBaseUrl: '/custom/', stbnUrl: '/custom/noise.bin' }
    // Destroy before the renderer's first microtask, including credentialed
    // scenes. tests/sdk/cases.mjs covers real Viewer creation separately.
    const controller = demo.mount({}, assets)
    try {
      assert.deepEqual(controller.scenario, { ...scene, runtime: { ...scene.runtime, ...assets } })
      assert.equal(controller.getSnapshot().state, 'loading')
      const calls = []
      const actions = ['setControl', 'applyCelestialDate', 'applyCloudParameters', 'applyCloudLayers', 'applyCloudDebugBox']
      demo.adjust(Object.fromEntries(actions.map(name => [name, (...args) => calls.push([name, ...args])])))
      assert.equal(calls.length, 1, scene.caseId + ' should demonstrate one API call')
      const [method, field, value] = calls[0]
      if (method === 'setControl') {
        const defaults = controller.getSnapshot()
        assert.ok(field in defaults)
        assert.notEqual(defaults[field], value, scene.caseId + ' should change ' + field)
      }
    } finally {
      controller.destroy()
    }
  }
})
