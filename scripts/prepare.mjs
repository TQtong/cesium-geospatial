import { cp, mkdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
const require = createRequire(new URL('../packages/geospatial/package.json', import.meta.url))
const base = dirname(require.resolve('cesium/package.json'))
const { version } = JSON.parse(await readFile(join(base, 'package.json'), 'utf8'))
if (version !== '1.133.1') throw Error('The renderer bridge requires cesium@1.133.1')
const target = new URL('../public/cesium/', import.meta.url)
await mkdir(target, { recursive: true })
for (const name of ['Cesium.js', 'Assets', 'ThirdParty', 'Widgets', 'Workers']) {
  await cp(join(base, 'Build', 'Cesium', name), new URL(name, target), { recursive: true })
}
for (const name of ['LICENSE.md', 'ThirdParty.json', 'ThirdParty.extra.json']) {
  await cp(join(base, name), new URL(name, target))
}
console.log('Cesium ' + version + ' assets ready.')
