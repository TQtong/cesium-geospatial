import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { test } from 'node:test'
import { catalog } from '../app/data.ts'

test('English guides contain no Chinese labels and both languages link to each other', async () => {
  for (const base of ['README', 'CHANGELOG', 'THIRD_PARTY_NOTICES', 'docs/examples']) {
    const english = await readFile(base + '.md', 'utf8')
    const chinese = await readFile(base + '.zh-CN.md', 'utf8')
    assert.doesNotMatch(english, /\p{Script=Han}/u, base + '.md contains Chinese text')
    assert.match(chinese, /\p{Script=Han}/u)
    assert.ok(english.includes('](' + basename(base) + '.zh-CN.md)'), base)
    assert.ok(chinese.includes('](' + basename(base) + '.md)'), base)
  }
})

test('both example guides link every registered scene exactly once, in catalog order', async () => {
  for (const file of ['docs/examples.md', 'docs/examples.zh-CN.md']) {
    const guide = await readFile(file, 'utf8')
    const links = [...guide.matchAll(/\]\(\.\.\/packages\/geospatial\/src\/scenarios\/([a-z0-9-]+)\.ts\)/g)]
    assert.deepEqual(links.map(match => match[1]), catalog.map(scene => scene.slug), file)
  }
})
