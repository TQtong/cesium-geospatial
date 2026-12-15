import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'

// Bundle the public entry against the real npm Cesium build in a clean client.
const [{ output }] = await build({
  configFile: false,
  publicDir: false,
  build: {
    target: 'es2022', write: false, minify: false,
    lib: { entry: 'tests/sdk/viewer.js', formats: ['es'] }
  }
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 256, height: 160 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') console.error(message.text().slice(-1200))
  })
  // Serve the default asset URLs from the hash-checked local mirrors for CI.
  const site = 'https://tqtong.github.io/cesium-geospatial/'
  const origin = 'https://viewer.test/'
  const base = 'textures/EffectList/three-geospatial/'
  await page.route('**/*', async route => {
    const url = route.request().url()
    if (process.env.TEST_CLOUDS && url.startsWith('https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/')) {
      try {
        return await route.fulfill({ response: await route.fetch({ timeout: 25000 }) })
      } catch {
        return route.abort()
      }
    }
    if (url === origin) return route.fulfill({
      contentType: 'text/html',
      body: '<style>body { margin:0 } #map {height:100vh}</style><link rel="stylesheet" href="/cesium/Widgets/widgets.css"><div id="map"></div><script>window.CESIUM_BASE_URL="/cesium/"</script>'
    })
    const chunk = output.find(item => origin + item.fileName === url)
    if (chunk) return route.fulfill({ body: chunk.code, contentType: 'text/javascript' })
    if (url.startsWith(site + base) || url.startsWith(origin + 'cesium/') || url.startsWith(origin + 'mirror/')) {
      const path = url.replace(site, '').replace(origin, '').replace(/^mirror\//, base)
      return route.fulfill({ path: join('public', path), headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    return route.abort()
  })
  await page.goto(origin)
  const entry = output.find(item => item.isEntry).fileName
  const cases = [{}, { assetBaseUrl: '/mirror/', atmosphere: { lightingMode: 'light-source' } }]
  if (process.env.TEST_CLOUDS) cases.push({ clouds: { coverage: 0.3 }, qualityPreset: 'low' })
  for (const options of cases) {
    if (options.clouds) await page.reload()
    const result = await page.evaluate(async ({ entry, options }) => {
      try {
        const module = await import('/' + entry)
        return await module.exercise(options)
      } catch (error) {
        throw new Error(String(error) + '\n' + error.stack)
      }
    }, { entry, options })
    console.log(result)
    assert.deepEqual(errors, [])
    assert.deepEqual(result.failures, [])
    assert.deepEqual(result.cleanupFailures, [])
    assert.deepEqual(result.unsupportedCommands, [])
    assert.ok(result.colors > 32, 'Expected the scene to contain more than a flat clear color')
    assert.ok(result.duplicate && result.ready && result.restored && result.rendered && result.frameNumber > 0)
  }
} finally {
  await browser.close()
}
