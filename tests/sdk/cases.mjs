import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { chromium } from 'playwright'
import { catalog } from '../../app/data.ts'

// Run after a static export. CASE_MODE=source|sdk|both, CASE_IDS=1,12,27.
const mode = process.env.CASE_MODE ?? 'both'
const modes = mode === 'both' ? ['source', 'sdk'] : [mode]
assert.ok(['source', 'sdk', 'both'].includes(mode), 'Invalid CASE_MODE')
assert.deepEqual(catalog.map(item => item.id), Array.from({ length: 33 }, (_, i) => i + 1))
assert.deepEqual(catalog.filter(item => item.online).map(item => item.id), [12, 13, 19, 20, 31, 32, 33])
const ids = process.env.CASE_IDS?.split(',').map(Number) ?? catalog.map(item => item.id)
const cases = catalog.filter(item => ids.includes(item.id))
assert.ok(cases.length && cases.length === ids.length, 'Invalid or duplicate CASE_IDS')
// Animated skies and clouds can legitimately differ between consecutive frames.
const staticIds = new Set([1, 2, 3, 7, 8, 9, 10, 11, 22, 23, 24, 25])
const sourceFrames = new Map()

const root = resolve(process.env.CASE_OUT ?? 'out')
const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '')
const site = 'https://cases.test' + base
const stbn = 'https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/9627216cc50057994c98a2118f3c4a23765d43b9/packages/core/assets/stbn.bin'
let noise

// Reuse the exact upstream bytes in memory. An optional local copy works offline.
async function loadNoise() {
  let data
  if (process.env.CASE_STBN_FILE) {
    data = await readFile(process.env.CASE_STBN_FILE)
  } else {
    const response = await fetch(stbn, { signal: AbortSignal.timeout(45000) })
    assert.ok(response.ok, 'STBN HTTP ' + response.status)
    data = Buffer.from(await response.arrayBuffer())
  }
  assert.equal(data.length, 128 * 128 * 64)
  assert.equal(createHash('sha256').update(data).digest('hex'),
    '51f52f21e5578384585050390821a0a486dcb81e11a716fa7b92fbb6515ba852')
  return data
}

async function readFrame(page, compare) {
  const canvas = page.locator('.scene-host .cesium-widget canvas')
  await canvas.waitFor({ timeout: 10000 })
  // Read the actual WebGL frame before the non-preserved buffer is cleared.
  const frame = await page.waitForFunction(({ element, compare }) => {
    const gl = element.getContext('webgl2')
    if (!gl || gl.isContextLost()) throw Error('WebGL2 unavailable')
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
    if (!width || !height) return false
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const buffer = new Uint32Array(pixels.buffer)
    const colors = new Set(buffer).size
    if (colors < 2) return false
    const hash = buffer.reduce((n, rgba) => Math.imul(n ^ rgba, 16777619), 2166136261)
    if (compare && (hash === compare.hash) !== compare.equal) return false
    return { width, height, colors, hash }
  }, { element: await canvas.elementHandle(), compare }, { timeout: 30000 })
  return frame.jsonValue()
}

async function restoreContext(page) {
  await page.locator('.cesium-widget canvas').evaluate(canvas => {
    const extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!extension) throw Error('Cannot simulate WebGL context loss')
    canvas.addEventListener('webglcontextlost', () => {
      setTimeout(() => extension.restoreContext(), 100)
    }, { once: true })
    extension.loseContext()
  })
  await page.locator('.cesium-host[data-context-recovery="ready"]').waitFor({ timeout: 15000 })
}

async function checkCase(browser, kind, item) {
  const page = await browser.newPage({ viewport: { width: 360, height: 300 } })
  const errors = new Set()
  page.setDefaultTimeout(90000)
  page.on('pageerror', error => errors.add(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.add(message.text().slice(-1200))
  })
  await page.route('**/*', async route => {
    const url = route.request().url()
    try {
      if (url === stbn && !item.online) {
        noise ??= loadNoise()
        return await route.fulfill({
          body: await noise, headers: { 'Access-Control-Allow-Origin': '*' }
        })
      }
      assert.ok(url.startsWith(site + '/'), 'Unexpected external request')
      const path = decodeURIComponent(new URL(url).pathname).slice(base.length + 1)
      let file = resolve(root, path, !path || path.endsWith('/') ? 'index.html' : '')
      assert.ok(file.startsWith(root + sep))
      // Next's Windows exporter writes nested segment files instead of the
      // dot-separated prefetch names it generates on Linux for GitHub Pages.
      if (process.platform === 'win32' && path.endsWith('.__PAGE__.txt') && !existsSync(file)) {
        file = file.replace(/__next\.([\w$.]+)\.__PAGE__\.txt$/, (_, segments) =>
          '__next.' + segments.replaceAll('.', sep) + sep + '__PAGE__.txt')
      }
      await route.fulfill({ path: file })
    } catch (error) {
      errors.add(error.message)
      await route.abort()
    }
  })
  try {
    const path = (kind === 'sdk' ? '/sdk' : '') + '/examples/' + item.slug + '/'
    await page.goto(site + path, { waitUntil: 'domcontentloaded' })
    const marker = kind === 'sdk' ? '[data-scene-state="ready"]' : '.panel-toggle'
    const ready = item.online ? '.scene-host .gate' : '.scene-host ' + marker
    const failure = '.scene-host [role="alert"], .cesium-widget-errorPanel'
    const checkErrors = async () => {
      assert.deepEqual(await page.locator(failure).allTextContents(), [])
      assert.equal(errors.size, 0, 'Browser error')
    }
    await page.locator(ready + ', ' + failure).first().waitFor()
    await checkErrors()
    if (item.online) {
      assert.equal(await page.locator('.scene-host canvas').count(), 0)
      return 'gate'
    }
    assert.equal(await page.locator('.scene-host .geospatial-case').getAttribute('data-case-id'), item.slug)
    const stable = staticIds.has(item.id)
    const original = sourceFrames.get(item.id)
    const frame = await readFrame(page, original && { hash: original.hash, equal: true })
    if (stable && kind === 'source') sourceFrames.set(item.id, frame)
    await checkErrors()
    if (kind === 'sdk') {
      const action = page.locator('.sdk-action')
      assert.equal(await action.getAttribute('aria-pressed'), 'false')
      for (const pressed of ['true', 'false']) {
        await action.click({ timeout: 10000 })
        await page.locator(`.sdk-action[aria-pressed="${pressed}"]`).waitFor({ timeout: 10000 })
        const current = await readFrame(page, stable ? { hash: frame.hash, equal: pressed === 'false' } : undefined)
        if (item.id === 2 && pressed === 'true') {
          await restoreContext(page)
          await readFrame(page, { hash: current.hash, equal: true })
        }
        await checkErrors()
      }
    }
    assert.ok(await page.locator(ready).isVisible(), 'Scene lost readiness')
    return frame
  } catch (error) {
    throw Error([error.message, ...errors].join('\n'))
  } finally {
    await page.close()
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  // Prefer hardware for the GPU LUT validation and allow a software fallback.
  args: ['--enable-gpu', '--enable-unsafe-swiftshader']
})
try {
  for (const kind of modes) {
    const started = Date.now()
    const summary = { rendered: 0, gated: 0, failed: [] }
    for (const item of cases) {
      try {
        const result = await checkCase(browser, kind, item)
        if (result === 'gate') summary.gated++
        else summary.rendered++
        console.log(kind, item.slug, result)
      } catch (error) {
        summary.failed.push(item.slug)
        console.error(kind, item.slug, error.message)
        process.exitCode = 1
      }
    }
    console.log(kind, summary, Math.round((Date.now() - started) / 1000) + 's')
  }
} finally {
  await browser.close()
}
