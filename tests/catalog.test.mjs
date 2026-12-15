import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { catalog, featured, gallery, pinned } from '../app/data.ts'
import { scenarios } from '../packages/geospatial/src/catalog.ts'

test('each numbered scenario has a unique route, gallery entry and nonempty cover', async () => {
  assert.equal(catalog.length, 33)
  assert.deepEqual(
    gallery.map((s) => s.id).sort((a, b) => a - b),
    Array.from({ length: 33 }, (_, n) => n + 1)
  )
  for (const [index, s] of scenarios.entries()) {
    assert.equal(s.sourceCommit, pinned)
    assert.equal(catalog[index].id, index + 1)
    assert.equal(catalog[index].slug, s.caseId)
    assert.ok(catalog[index].title)
    assert.ok((await stat('public' + catalog[index].image)).size > 50)
  }
  assert.deepEqual(
    catalog.filter((s) => s.online).map((s) => s.id),
    [12, 13, 19, 20, 31, 32, 33]
  )
  for (const slide of featured) assert.ok(catalog.some((item) => item.id === slide.id))
})

test('the standalone renderer uses the pinned Cesium distribution without Vue or Three runtimes', async () => {
  const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'))
  assert.equal(packages['node_modules/cesium'].version, '1.133.1')
  const forbidden = Object.keys(packages).filter((name) =>
    /node_modules\/(?:three|three-stdlib|three-geospatial-three|postprocessing|vue|@vue\/.*|@react-three\/.*|@takram\/three-.*)$/.test(
      name
    )
  )
  assert.deepEqual(forbidden, [])
})

test('all local rendering assets are intact and have known provenance', async () => {
  const { assets } = JSON.parse(
    await readFile('public/textures/EffectList/three-geospatial/asset-manifest.json', 'utf8')
  )
  const { entries } = JSON.parse(
    await readFile('packages/geospatial/src/assets/license-register.json', 'utf8')
  )
  assert.equal(assets.length, 30)
  for (const asset of assets) {
    const file = await readFile('public/' + asset.targetPath)
    assert.equal(file.length, asset.byteLength, asset.targetPath)
    assert.equal(createHash('sha256').update(file).digest('hex'), asset.targetSha256, asset.targetPath)
    assert.ok(
      entries.some((entry) => entry.id === asset.licenseId),
      asset.targetPath
    )
  }
})
