import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { test } from 'node:test'
import { catalog } from '../app/data.ts'

test('English guides keep Chinese text confined to the README language switcher', async () => {
  for (const base of ['README', 'CHANGELOG', 'THIRD_PARTY_NOTICES', 'docs/examples', 'docs/setup']) {
    const english = await readFile(base + '.md', 'utf8')
    const chinese = await readFile(base + '.zh-CN.md', 'utf8')
    const switcher = '[简体中文](README.zh-CN.md)'
    if (base === 'README') assert.ok(english.includes(switcher), 'Missing native language label')
    const body = base === 'README' ? english.replace(switcher, '') : english
    assert.doesNotMatch(body, /\p{Script=Han}/u, base + '.md contains Chinese text')
    assert.match(chinese, /\p{Script=Han}/u)
    assert.ok(english.includes('](' + basename(base) + '.zh-CN.md)'), base)
    assert.ok(chinese.includes('](' + basename(base) + '.md)'), base)
  }
})

test('both example guides link each scene to its source and live demo in catalog order', async () => {
  for (const file of ['docs/examples.md', 'docs/examples.zh-CN.md']) {
    const guide = await readFile(file, 'utf8')
    const links = [...guide.matchAll(/\]\(\.\.\/packages\/geospatial\/src\/scenarios\/([a-z0-9-]+)\.ts\)/g)]
    const demos = [...guide.matchAll(/\]\(https:\/\/tqtong\.github\.io\/cesium-geospatial\/examples\/([a-z0-9-]+)\/\)/g)]
    const slugs = catalog.map(scene => scene.slug)
    assert.deepEqual(links.map(match => match[1]), slugs, file + ' sources')
    assert.deepEqual(demos.map(match => match[1]), slugs, file + ' demos')
    const sdkFiles = [...guide.matchAll(/\]\(\.\.\/examples\/sdk\/([a-z0-9-]+)\.ts\)/g)]
    const sdkPages = [...guide.matchAll(/\]\(https:\/\/tqtong\.github\.io\/cesium-geospatial\/sdk\/examples\/([a-z0-9-]+)\/\)/g)]
    assert.deepEqual(sdkFiles.map(match => match[1]), slugs, file + ' SDK sources')
    assert.deepEqual(sdkPages.map(match => match[1]), slugs, file + ' SDK demos')
  }
})
