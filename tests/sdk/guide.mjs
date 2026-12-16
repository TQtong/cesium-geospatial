import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { chromium } from 'playwright'
import { tsImport } from 'tsx/esm/api'

const { gallery } = await tsImport('../../app/data.ts', import.meta.url)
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
  async function serveExport(route) {
    const url = route.request().url()
    if (!url.startsWith(site + '/')) return route.abort()
    const path = decodeURIComponent(new URL(url).pathname).slice(base.length + 1)
    const file = resolve('out', path, !path || path.endsWith('/') ? 'index.html' : '')
    if (!file.startsWith(resolve('out') + sep)) return route.abort()
    return route.fulfill({ path: file }).catch(() => route.abort())
  }
  await page.context().route('**/*', serveExport)
  async function checkScroll(anchor, chapter) {
    if (anchor) await page.waitForURL('**/#' + anchor)
    await page.waitForFunction(() => window.scrollY > 0)
    if (chapter) {
      // On smaller screens the active link stays in the collapsed menu.
      await page.locator(`#sdk-index a[href="#${chapter}"][aria-current="location"]`).waitFor({ state: 'attached' })
    }
    const { header, menu, search, target, offset, height } = await page.evaluate(() => {
      const rect = element => element?.getBoundingClientRect().toJSON()
      const nav = document.getElementById('sdk-index')?.closest('nav')
      const item = document.querySelector(':target')
      return {
        header: rect(document.querySelector('header.top')),
        menu: rect(nav),
        search: rect(nav?.querySelector('input')),
        target: rect(item),
        offset: item && parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
          + parseFloat(getComputedStyle(item).scrollMarginTop),
        height: window.innerHeight
      }
    })
    assert.equal(header.top, 0, page.url())
    assert.ok(header.height > 0)
    if (menu) {
      assert.ok(menu.top >= header.bottom && menu.bottom <= height)
      assert.ok(search.height > 0 && search.top >= menu.top && search.bottom <= menu.bottom)
    }
    if (anchor) {
      // Only the stacked toolbar overlaps the article horizontally.
      const edge = menu && menu.right > target.left ? menu.bottom : header.bottom
      assert.ok(target.top >= edge && target.top < height, `${anchor} at ${target.top}, navigation ends at ${edge}`)
      assert.ok(Math.abs(target.top - offset) <= 1, `${anchor} at ${target.top}, expected ${offset}`)
    }
  }
  function pairUrls(slug) {
    const project = 'https://github.com/TQtong/cesium-geospatial/blob/main/'
    return [
      site + '/examples/' + slug + '/',
      project + 'packages/geospatial/src/scenarios/' + slug + '.ts',
      site + '/sdk/examples/' + slug + '/',
      project + 'examples/sdk/' + slug + '.ts'
    ]
  }
  async function checkPairs(scope, slug, touch = false) {
    const links = scope.locator('.example-links a')
    assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)), pairUrls(slug))
    for (const link of await links.all()) {
      if (touch) await link.tap({ trial: true, timeout: 4000 })
      else await link.click({ trial: true, timeout: 4000 })
    }
  }
  async function checkGallery(target, touch = false) {
    const cards = target.locator('.card')
    const card = cards.first()
    const art = card.locator('.art')
    const url = target.url()
    assert.equal(await cards.count(), 33)
    const expected = gallery.map(({ slug }) => pairUrls(slug).map((href, index) =>
      [index % 2 ? 'example-file' : 'example-run', href]))
    // An opacity transition leaves the links in the tab order even while hidden.
    async function checkOverlay(firstOpen) {
      await target.waitForFunction(open => {
        const panels = document.querySelectorAll('.card .example-links')
        return panels.length === 33 && [...panels].every((panel, index) => {
          const style = getComputedStyle(panel)
          return open && index === 0
            ? style.opacity === '1' && style.pointerEvents !== 'none'
            : style.opacity === '0' && style.pointerEvents === 'none'
        })
      }, firstOpen, { timeout: 4000 })
      assert.equal(target.url(), url)
      assert.equal(target.context().pages().length, 1)
    }
    for (const layout of ['网格视图', '列表视图']) {
      const button = target.getByRole('button', { name: layout })
      if (touch) await button.tap()
      else await button.click()
      await target.locator('.view button[aria-pressed="true"][aria-label="' + layout + '"]').waitFor()
      await checkOverlay(false)
      assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(node =>
        [...node.querySelectorAll('a')].map(a => [a.className, a.href]))), expected, layout)
      await art.scrollIntoViewIfNeeded()
      assert.ok(await art.evaluate(node => {
        const rect = node.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        return node.contains(hit) && !hit.closest('a')
      }), layout + ' cover must not launch a default example')
      if (touch) await art.tap()
      else await art.hover()
      await checkOverlay(true)
      const area = await (layout === '列表视图' ? card : art).boundingBox()
      const panel = await card.locator('.example-links').boundingBox()
      assert.ok(Math.abs(area.x - panel.x) <= 1 && Math.abs(area.width - panel.width) <= 1,
        layout + ' overlay must span the cover or row')
      assert.ok(await card.locator('.example-links').evaluate(panel => {
        const bounds = panel.getBoundingClientRect()
        return [...panel.querySelectorAll('a')].every(link => {
          const box = link.getBoundingClientRect()
          return box.left >= bounds.left && box.right <= bounds.right &&
            box.top >= bounds.top && box.bottom <= bounds.bottom
        })
      }), layout + ' must not clip either run or GitHub link')
      await checkPairs(card, gallery[0].slug, touch)
      assert.equal(await target.evaluate(() => document.documentElement.scrollWidth), target.viewportSize().width)
      // Leave the card through the page gutter without activating another control.
      if (touch) await target.touchscreen.tap(2, area.y + area.height / 2)
      else await target.mouse.move(2, area.y + area.height / 2)
      await checkOverlay(false)
      if (!touch) {
        await target.locator('.view button').last().focus()
        for (const link of await card.locator('.example-links a').all()) {
          await target.keyboard.press('Tab')
          assert.ok(await link.evaluate(a => a === document.activeElement), layout + ' tab order')
          await checkOverlay(true)
        }
        await target.keyboard.press('Escape')
        await checkOverlay(false)
      }
    }
  }
  async function checkCode() {
    const slug = '12-atmosphere-lighting'
    await page.goto(site + '/examples/' + slug + '/')
    for (const [mode, dir] of [['source', 'packages/geospatial/src/scenarios'], ['sdk', 'examples/sdk']]) {
      if (mode === 'sdk') await page.locator('.case-modes a').last().click()
      await page.locator('[data-mode="' + mode + '"] .gate').waitFor()
      assert.ok(await page.locator('.viewer-bar').evaluate(bar => bar.scrollWidth <= bar.clientWidth))
      const path = dir + '/' + slug + '.ts'
      assert.equal(await page.locator('.case-tools a').last().getAttribute('href'),
        'https://github.com/TQtong/cesium-geospatial/blob/main/' + path)
      await page.getByRole('button', { name: '查看代码' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '复制' }).click()
      assert.equal(await page.evaluate(() => window.copiedCode.replaceAll('\r\n', '\n')),
        (await readFile(path, 'utf8')).replaceAll('\r\n', '\n'))
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
    }
    await page.locator('[aria-label^="下一例"]').click()
    await page.waitForURL(site + '/sdk/examples/13-atmosphere-lighting-mask/')
  }
  const picker = page.locator('#case-picker')
  for (const width of [1440, 940, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site + '/#examples')
    await checkScroll('examples')
    if (process.env.SDK_SCREENSHOTS) {
      await page.screenshot({ path: join(process.env.SDK_SCREENSHOTS, 'gallery-' + width + '.png') })
    }
    await checkGallery(page)
    await checkCode()
    await page.goto(site + '/docs/#keys')
    await checkScroll('keys')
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
    await page.evaluate(() => window.scrollBy(0, window.innerHeight))
    await checkScroll()
    const search = page.getByRole('textbox', { name: '搜索参数、方法或用途' })
    await search.fill('clouds.layers[1].height')
    await page.locator('#sdk-index a').first().click()
    await checkScroll('cloud-layers-height', 'cloud-layers')
    const layer = page.locator('#cloud-layers-height')
    assert.match(await layer.innerText(), /云层厚度/)
    assert.equal(await search.inputValue(), '')
    await search.fill('云量')
    await search.press('ArrowDown')
    assert.equal(await page.locator('#sdk-index a:focus').getAttribute('href'), '#cloud-options-coverage')
    await page.keyboard.press('Enter')
    await checkScroll('cloud-options-coverage', 'cloud-options')
    assert.match(await page.locator('#cloud-options-coverage').innerText(), /0\.3/)
    await search.fill('sky.setCloudParameters')
    await search.press('Enter')
    await checkScroll('runtime-environment-setCloudParameters', 'runtime-environment')
    assert.match(await page.locator('tr:target').innerText(), /Partial/)
    if (process.env.SDK_SCREENSHOTS) {
      await page.screenshot({ path: join(process.env.SDK_SCREENSHOTS, 'method-' + width + '.png') })
    }
    await page.locator('tr:target a[href="#cloud-options"]').click()
    await checkScroll('cloud-options', 'cloud-options')
    await page.locator('#cloud-options button').click()
    assert.match(await page.evaluate(() => window.copiedCode), /sky\.setCloudParameters/)
    if (width <= 940) await page.getByRole('button', { name: '目录' }).click()
    await page.locator('#sdk-index a[href="#runtime-api"]').click()
    await checkScroll('runtime-api', 'runtime-api')
    await page.locator('#runtime-api a[href="#runtime-lifecycle-destroy"]').click()
    await checkScroll('runtime-lifecycle-destroy', 'runtime-lifecycle')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    console.log('Verified sticky navigation, anchor positions, guide layout and copy at', width)
  }
  const touch = await browser.newPage({ isMobile: true, hasTouch: true })
  touch.on('pageerror', error => errors.push(error.message))
  await touch.context().route('**/*', serveExport)
  for (const width of [390, 320]) {
    await touch.setViewportSize({ width, height: 900 })
    await touch.goto(site + '/#examples')
    await checkGallery(touch, true)
  }
  await touch.close()
  console.log('Verified gallery links, hover, keyboard navigation and touch in grid and list views')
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
    await checkPairs(page.locator('#examples'), slug)
  }
  assert.deepEqual(errors, [])
  console.log('Verified deep links, case selection and generated examples')
} finally {
  await browser.close()
}
