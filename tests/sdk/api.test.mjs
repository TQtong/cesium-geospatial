import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { VERSION, JulianDate } from 'cesium'
import { attachGeospatial, SUPPORTED_CESIUM_VERSION } from 'cesium-geospatial'
import { scenarios, createCaseController, runtimeOptions } from 'cesium-geospatial/examples'
import { GeospatialCasePage } from 'cesium-geospatial/react'

test('the package exposes the Viewer, examples, and optional panel independently', async () => {
  assert.equal(VERSION, SUPPORTED_CESIUM_VERSION)
  assert.equal(typeof GeospatialCasePage, 'function')
  assert.equal(typeof createCaseController, 'function')
  assert.equal(scenarios.length, 33)
  assert.deepEqual(scenarios.map(s => runtimeOptions(s).caseId), scenarios.map(s => s.caseId))
  const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'))
  assert.deepEqual(Object.keys(packages).filter(key => key.endsWith('/@cesium/engine')),
    ['node_modules/@cesium/engine'], 'Viewer and SDK must share the same Cesium classes')
})

test('invalid, destroyed and already aborted mounts reject without touching GPU resources', async () => {
  await assert.rejects(attachGeospatial(null), /live Cesium Viewer/)
  await assert.rejects(attachGeospatial({ isDestroyed: () => true }), /live Cesium Viewer/)
  const viewer = { isDestroyed: () => false, scene: {} }
  await assert.rejects(attachGeospatial(viewer, { signal: AbortSignal.abort() }), { name: 'AbortError' })
  await assert.rejects(attachGeospatial(viewer), /private scene surface/)
})

// Only supply the feature gate. A failed request must never reach a GPU constructor.
function makeViewer(gl) {
  const noop = () => {}
  const scene = {
    _view: { frustumCommandsList: [] }, opaqueFrustumNearOffset: 1,
    _context: {
      _gl: gl, webgl2: true, depthTexture: true, floatingPointTexture: true, halfFloatingPointTexture: true,
      createViewportQuadCommand: noop,
      uniformState: { updatePass: noop, updateFrustum: noop },
      shaderCache: { createDerivedShaderProgram: noop, getDerivedShaderProgram: noop }
    },
    postProcessStages: { execute: noop, copy: noop, add: noop, remove: noop, getStageByName: noop }
  }
  return { isDestroyed: () => false, scene, clock: { currentTime: JulianDate.now() } }
}

test('a pending mount is exclusive, can be aborted and does not retain asset overrides', async t => {
  class GL {
    getParameter() { return 4096 }
    getExtension() { return {} }
  }
  globalThis.WebGL2RenderingContext = GL
  t.after(() => { delete globalThis.WebGL2RenderingContext })
  const viewer = makeViewer(new GL())
  const lifetime = new AbortController()
  const requests = []
  const fetch = t.mock.method(globalThis, 'fetch', (url, { signal }) => {
    requests.push(url)
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  })
  const pending = attachGeospatial(viewer, {
    signal: lifetime.signal, assetBaseUrl: '/self-hosted///', stbnUrl: '/noise.bin', clouds: { coverage: 0.2 }
  })
  await assert.rejects(attachGeospatial(viewer), /already/)
  assert.ok(requests.includes('/self-hosted/atmosphere/stars.bin'))
  assert.ok(requests.includes('/self-hosted/clouds/shape.bin'))
  assert.ok(requests.includes('/noise.bin'))
  lifetime.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  requests.length = 0
  fetch.mock.mockImplementation(async url => {
    requests.push(url)
    return new Response(null, { status: 404 })
  })
  await assert.rejects(attachGeospatial(viewer), /HTTP 404/)
  assert.ok(requests.every(url => url.startsWith('https://tqtong.github.io/cesium-geospatial/textures/')))
  assert.ok(!requests.some(url => url.includes('/clouds/')))
  await assert.rejects(attachGeospatial(viewer, { assetBaseUrl: '/retry' }), /HTTP 404/)
  assert.ok(requests.some(url => url.startsWith('/retry/')))
})
