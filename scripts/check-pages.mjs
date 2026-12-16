import assert from 'node:assert/strict'
import { access, readFile, stat } from 'node:fs/promises'
import { catalog } from '../app/data.ts'

const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '')
const pairs = catalog.map(item => ({
  item,
  source: '/examples/' + item.slug + '/',
  sdk: '/sdk/examples/' + item.slug + '/'
}))
const pages = ['/', '/docs/', '/sdk/', ...pairs.flatMap(({ source, sdk }) => [source, sdk])]
const resources = new Set([
  'cesium/Cesium.js',
  'cesium/Widgets/widgets.css',
  'cesium/Workers/createGeometry.js',
  'cesium/Assets/approximateTerrainHeights.json',
  'cesium/LICENSE.md'
])

// Verify direct navigation and Next's client navigation data at the deployed prefix.
for (const route of pages) {
  const html = await readFile('out' + route + 'index.html', 'utf8')
  await access('out' + route + 'index.txt')
  if (route === '/sdk/') {
    assert.ok(html.includes('cesium-geospatial') && html.includes('attachGeospatial'), 'SDK quickstart missing')
  } else {
    assert.ok(html.includes('href="' + base + '/sdk/'), route + ' must link to the SDK guide')
  }
  const hasLink = url => assert.ok(html.includes('href="' + url + '"'), route + ' missing ' + url)
  for (const { item, source, sdk } of pairs) {
    if (route !== '/' && route !== source && route !== sdk) continue
    hasLink(base + source)
    hasLink(base + sdk)
    if (route !== sdk) hasLink(item.projectSource)
    if (route !== source) hasLink(item.sdkSource)
    if (route !== '/') hasLink(base + '/sdk/?case=' + item.slug + '#examples')
  }
  for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
    assert.ok(url.startsWith(base + '/'), `${route} points outside the site: ${url}`)
    const path = decodeURIComponent(url.slice(base.length + 1).split(/[?#]/)[0])
    resources.add(!path || path.endsWith('/') ? path + 'index.html' : path)
  }
}

for (const { slug, image } of catalog) {
  assert.ok(resources.has('examples/' + slug + '/index.html'), slug)
  assert.ok(resources.has('sdk/examples/' + slug + '/index.html'), slug)
  assert.ok(resources.has(image.slice(1)), image)
}
for (const path of resources) await access('out/' + path)

// The tests check the sources' hashes. Catch LFS pointers or missing files in the export as well.
const manifest = await readFile('out/textures/EffectList/three-geospatial/asset-manifest.json', 'utf8')
const { assets } = JSON.parse(manifest)
for (const asset of assets) {
  assert.equal((await stat('out/' + asset.targetPath)).size, asset.byteLength, asset.targetPath)
}
console.log(`Checked ${pages.length} pages, ${resources.size} links and files, ${assets.length} LFS assets at ${base || '/'}`)
