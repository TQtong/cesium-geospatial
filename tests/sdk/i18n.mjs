import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { chromium } from 'playwright'

// Run against the Pages export, with the same NEXT_PUBLIC_BASE_PATH as the build.
const root = resolve(process.env.CASE_OUT ?? 'out')
const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '')
const site = 'https://i18n.test' + base
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-gpu', '--enable-unsafe-swiftshader']
})

try {
  const page = await browser.newPage({ viewport: { width: 320, height: 850 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copiedCode = text } }
    })
  })
  await page.route('**/*', async route => {
    const url = route.request().url()
    if (!url.startsWith(site + '/')) return route.abort()
    const path = decodeURIComponent(new URL(url).pathname).slice(base.length + 1)
    let file = resolve(root, path, !path || path.endsWith('/') ? 'index.html' : '')
    if (!file.startsWith(root + sep)) return route.abort()
    // Next's Windows exporter nests the segment files used by link prefetch.
    if (process.platform === 'win32' && path.endsWith('.__PAGE__.txt') && !existsSync(file)) {
      file = file.replace(/__next\.([\w$.]+)\.__PAGE__\.txt$/, (_, segments) =>
        '__next.' + segments.replaceAll('.', sep) + sep + '__PAGE__.txt')
    }
    return route.fulfill({ path: file }).catch(() => route.abort())
  })

  const toggle = page.locator('.language-switch')
  async function language(locale) {
    await page.locator('html[lang="' + locale + '"] .language-switch').waitFor()
    await page.waitForFunction(en => /\p{Script=Han}/u.test(document.title) !== en, locale === 'en')
    assert.match(await toggle.getAttribute('aria-label'), locale === 'en' ? /Chinese/i : /英文/)
  }
  async function switchTo(locale) {
    const url = page.url()
    await toggle.click()
    await language(locale)
    assert.equal(page.url(), url)
  }
  async function checkEnglish() {
    // Include collapsed details, select options, dialog contents and accessible labels.
    const untranslated = await page.evaluate(() => {
      const hits = []
      for (const node of document.querySelectorAll('header, main, .site-footer')) {
        for (const element of [node, ...node.querySelectorAll('*')]) {
          if (element.closest('.language-switch, script, style, .cesium-host')) continue
          const values = [...element.childNodes].filter(child => child.nodeType === Node.TEXT_NODE)
            .map(child => child.textContent)
          for (const name of ['aria-label', 'title', 'placeholder', 'alt']) values.push(element.getAttribute(name))
          for (const value of values) if (/\p{Script=Han}/u.test(value)) hits.push(value.trim())
        }
      }
      return [...new Set(hits)]
    })
    assert.deepEqual(untranslated, [], page.url() + ' untranslated text ' + untranslated.slice(0, 5).join(', '))
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.topline, .viewer-bar, .gate')]
        .filter(element => element.scrollWidth > element.clientWidth)
        .map(element => [element.className, element.scrollWidth, element.clientWidth]))
    assert.deepEqual(overflow, [], page.url() + ' overflow ' + JSON.stringify(overflow))
    await toggle.click({ trial: true })
  }

  await page.goto(site + '/')
  await language('zh-CN')
  assert.equal(await page.locator('.card').count(), 33)
  const search = page.locator('.search input')
  await search.fill('视点')
  await page.locator('.card h2').filter({ hasText: '视点与相机' }).waitFor()
  await switchTo('en')
  assert.equal(await search.inputValue(), '视点')
  assert.equal(await page.locator('.card h2').innerText(), 'Point of View')
  await search.fill('Osculating Sphere')
  await page.locator('.card h2').filter({ hasText: 'Osculating Sphere' }).waitFor()
  await search.press('Escape')
  await page.locator('.card').nth(32).waitFor()
  await checkEnglish()
  await page.reload()
  await language('en')
  await page.locator('header.top a[href$="/docs/"]').click()
  await page.locator('.manual').waitFor()
  await language('en')
  await page.locator('.access [type="submit"]').click()
  const status = page.locator('.access [role="status"]')
  assert.match(await status.innerText(), /token/i)
  await checkEnglish()
  await switchTo('zh-CN')
  assert.match(await status.innerText(), /令牌/)
  await switchTo('en')

  await page.goto(site + '/sdk/#cloud-layers-height')
  const picker = page.locator('#case-picker')
  await picker.waitFor()
  await language('en')
  assert.equal(await picker.locator('option').count(), 33)
  await page.evaluate(() => document.fonts.ready)
  async function checkTarget() {
    const offset = await page.locator('tr:target').evaluate(row => row.getBoundingClientRect().top
      - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
      - parseFloat(getComputedStyle(row).scrollMarginTop))
    assert.ok(Math.abs(offset) < 2, 'Anchor moved by ' + offset + ' pixels')
  }
  await checkTarget()
  await checkEnglish()
  await page.getByRole('textbox').fill('cloud formation')
  await page.locator('#sdk-index a[href="#cloud-options-coverage"]').click()
  await page.locator('#cloud-options-coverage:target').waitFor()
  await switchTo('zh-CN')
  await checkTarget()
  assert.match(await page.locator('tr:target').innerText(), /云量/)
  await switchTo('en')
  assert.match(await page.locator('tr:target').innerText(), /coverage/i)
  const slug = '12-atmosphere-lighting'
  await picker.selectOption(slug)
  await page.locator('#examples pre').filter({ hasText: slug }).waitFor()
  await switchTo('zh-CN')
  assert.equal(await picker.inputValue(), slug)
  await switchTo('en')
  assert.match(await page.locator('#examples pre').innerText(), /Ion.defaultAccessToken/)
  await checkEnglish()
  await page.locator('#examples .example-run').first().click()
  for (const mode of ['source', 'sdk']) {
    if (mode === 'sdk') await page.locator('.case-modes a').last().click()
    await page.locator('[data-mode="' + mode + '"] .gate').waitFor()
    await language('en')
    assert.match(await page.locator('.gate').innerText(), /World Terrain/)
    assert.equal(await page.locator('.scene-host canvas').count(), 0)
    await checkEnglish()
    await page.getByRole('button', { name: 'View code' }).click()
    const dialog = page.getByRole('dialog')
    const code = await dialog.locator('pre code').textContent()
    assert.ok(code.includes(slug))
    assert.doesNotMatch(code, /\p{Script=Han}/u)
    await dialog.getByRole('button', { name: 'Copy', exact: true }).click()
    assert.equal(await page.evaluate(() => window.copiedCode.replaceAll('\r\n', '\n')), code.replaceAll('\r\n', '\n'))
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  console.log('Verified locale persistence, bilingual search, SDK links, gates and code at 320px')

  await page.setViewportSize({ width: 960, height: 700 })
  const canvas = page.locator('.cesium-widget canvas')
  for (const mode of ['source', 'sdk']) {
    await page.goto(site + (mode === 'sdk' ? '/sdk' : '') + '/examples/01-point-of-view/')
    await language('en')
    const ready = mode === 'source' ? '.panel-toggle' : '.sdk-action'
    const failure = '.scene-host [role="alert"], .cesium-widget-errorPanel'
    await page.locator(ready + ', ' + failure).first().waitFor({ timeout: 60000 })
    assert.deepEqual(await page.locator(failure).allTextContents(), [])
    const original = await canvas.elementHandle()
    assert.ok(await original.evaluate(node => !!node.getContext('webgl2')))
    const action = page.locator('.sdk-action')
    if (mode === 'source') {
      await page.getByRole('slider', { name: 'Distance', exact: true }).press('ArrowLeft')
    } else {
      assert.match(await action.innerText(), /300 km/)
      await action.click()
      await page.locator('.sdk-action[aria-pressed="true"]').waitFor()
    }
    await checkEnglish()
    await switchTo('zh-CN')
    if (mode === 'source') {
      assert.equal(await page.getByRole('slider', { name: '距离', exact: true }).inputValue(), '999')
      assert.match(await page.locator('.control-panel').innerText(), /恢复默认参数/)
    } else {
      assert.equal(await action.getAttribute('aria-pressed'), 'true')
      assert.match(await action.innerText(), /恢复初始效果/)
    }
    await switchTo('en')
    assert.ok(await canvas.evaluate((node, first) => node === first && !node.getContext('webgl2').isContextLost(), original))
    await original.dispose()
    if (mode === 'source') {
      assert.equal(await page.getByRole('slider', { name: 'Distance', exact: true }).inputValue(), '999')
    } else {
      assert.match(await action.innerText(), /Restore defaults/)
      await action.click()
      await page.locator('.sdk-action[aria-pressed="false"]').waitFor()
    }
  }
  console.log('Verified live source and SDK controls, state and WebGL canvas preservation')
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError') }
    })
  })
  await page.goto(site + '/404.html')
  await language('zh-CN')
  await switchTo('en')
  assert.match(await page.locator('h1').innerText(), /Page not found/)
  await checkEnglish()
  await switchTo('zh-CN')
  assert.deepEqual(errors, [])
  console.log('Verified language switching with browser storage blocked')
} finally {
  await browser.close()
}
