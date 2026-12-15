import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { chromium } from 'playwright'

const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '')
const site = 'https://guide.test' + base
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const errors = []
  const page = await browser.newPage()
  page.on('pageerror', error => errors.push(error.message))
  // Exercise the Pages export with no server, external requests or system clipboard writes.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copiedCode = text } }
    })
  })
  await page.route('**/*', async route => {
    const url = route.request().url()
    if (!url.startsWith(site + '/')) return route.abort()
    const path = decodeURIComponent(new URL(url).pathname).slice(base.length + 1)
    const file = resolve('out', path, path.endsWith('/') ? 'index.html' : '')
    if (!file.startsWith(resolve('out') + sep)) return route.abort()
    return route.fulfill({ path: file }).catch(() => route.abort())
  })
  const picker = page.locator('#case-picker')
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site + '/sdk/')
    await picker.waitFor({ state: 'attached', timeout: 12000 })
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    assert.equal(await picker.locator('option').count(), 33)
    await page.locator('#quickstart button').first().click()
    assert.equal(await page.evaluate(() => window.copiedCode), 'npm install cesium-geospatial')
    if (process.env.SDK_SCREENSHOTS) {
      await page.screenshot({ path: join(process.env.SDK_SCREENSHOTS, 'sdk-' + width + '.png') })
    }
    const search = page.getByRole('textbox', { name: '搜索参数、方法或用途' })
    await search.fill('clouds.layers[1].height')
    await page.locator('#sdk-index a').first().click()
    await page.waitForURL('**/#cloud-layers-height')
    const layer = page.locator('#cloud-layers-height')
    await page.waitForFunction(() => {
      const top = document.getElementById('cloud-layers-height').getBoundingClientRect().top
      return top >= 0 && top <= 160
    })
    assert.match(await layer.innerText(), /云层厚度/)
    assert.equal(await search.inputValue(), '')
    await search.fill('云量')
    await search.press('ArrowDown')
    assert.equal(await page.locator('#sdk-index a:focus').getAttribute('href'), '#cloud-options-coverage')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/#cloud-options-coverage')
    assert.match(await page.locator('#cloud-options-coverage').innerText(), /0\.3/)
    await search.fill('sky.setCloudParameters')
    await search.press('Enter')
    await page.waitForURL('**/#runtime-environment-setCloudParameters')
    assert.match(await page.locator('tr:target').innerText(), /Partial/)
    if (process.env.SDK_SCREENSHOTS) {
      await page.screenshot({ path: join(process.env.SDK_SCREENSHOTS, 'method-' + width + '.png') })
    }
    await page.locator('tr:target a[href="#cloud-options"]').click()
    await page.waitForURL('**/#cloud-options')
    await page.locator('#cloud-options button').click()
    assert.match(await page.evaluate(() => window.copiedCode), /sky\.setCloudParameters/)
    if (width < 940) await page.getByRole('button', { name: '目录' }).click()
    await page.locator('#sdk-index a[href="#runtime-api"]').click()
    await page.locator('#runtime-api a[href="#runtime-lifecycle-destroy"]').click()
    await page.waitForURL('**/#runtime-lifecycle-destroy')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    console.log('Verified guide layout and copy at', width)
  }
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main a[href^="#"]')]
    .filter(a => !document.getElementById(a.hash.slice(1))).map(a => a.hash)), [])
  for (const [query, anchor] of [
    ['GeospatialAssetOptions', 'options-assetBaseUrl'],
    ['AtmosphereParameters.starIntensity', 'atmosphere-starIntensity'],
    ['CaseController.setControl', 'case-methods-setControl'],
    ['sky.diagnostics.capabilityReport.maxDrawBuffers', 'runtime-capabilities-maxDrawBuffers']
  ]) {
    await page.getByRole('textbox').fill(query)
    await page.locator('#sdk-index a[href="#' + anchor + '"]').waitFor()
  }
  await page.goto(site + '/sdk/#options-celestialTime')
  await page.waitForSelector('#options-celestialTime:target')
  await page.locator('#options-celestialTime a[href="#time"]').click()
  await page.waitForURL('**/#time')
  assert.match(await page.locator('#time-utc').innerText(), /JulianDate/)
  console.log('Verified individual parameters, method index, type references and API search')
  const source = await readFile('out/examples/27-clouds-basic/index.html', 'utf8')
  const link = source.match(/href="([^"]*\/sdk\/?\?case=27-clouds-basic#examples)"/)
  assert.ok(link, 'Missing contextual guide link')
  await page.goto('https://guide.test' + link[1])
  await picker.waitFor()
  assert.equal(await picker.inputValue(), '27-clouds-basic')
  for (const slug of ['27-clouds-basic', '12-atmosphere-lighting', '18-stars-basic']) {
    await picker.selectOption(slug)
    await page.locator('#examples pre').filter({ hasText: slug }).waitFor()
    await page.locator('#examples button').click()
    const code = await page.evaluate(() => window.copiedCode)
    assert.ok(code.includes(slug))
    assert.equal(code.includes('Ion.defaultAccessToken'), slug.startsWith('12-'))
    assert.ok(await page.locator('#examples a[href*="/examples/' + slug + '"]').count())
  }
  assert.deepEqual(errors, [])
  console.log('Verified deep links, case selection and generated examples')
} finally {
  await browser.close()
}
