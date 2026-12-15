import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'

const root = new URL('../', import.meta.url)
const sdk = new URL('packages/geospatial/', root)
const dist = new URL('dist/', sdk)
const licenses = new URL('licenses/', dist)
await mkdir(licenses, { recursive: true })
await copyFile(new URL('LICENSE', root), new URL('LICENSE', sdk))
await copyFile(new URL('public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md', root),
  new URL('THIRD_PARTY_NOTICES.md', dist))
await copyFile(new URL('src/vendor/three-geospatial/LICENSE', sdk), new URL('THREE-GEOSPATIAL-LICENSE.txt', licenses))
const ports = new URL('src/source-port/', sdk)
for (const name of ['3D-TILES-RENDERER', 'CESIUM', 'THREE', 'THREE-STDLIB', 'codecs/FLOAT16']) {
  const file = name + '-LICENSE.txt'
  await copyFile(new URL(file, ports), new URL(basename(file), licenses))
}
const exr = await readFile(new URL('codecs/SourceEXRDecode.js', ports), 'utf8')
const notices = exr.slice(0, exr.indexOf('import { PixelDatatype'))
if (!notices.includes('End of OpenEXR license')) throw Error('Missing EXR notices')
await writeFile(new URL('EXR-LICENSE.txt', licenses), notices)

// Keep the optional panel styles local to the React component.
const css = await readFile(new URL('app/examples/[slug]/scene.css', root), 'utf8')
await writeFile(new URL('react.css', dist),
  '.geospatial-case { position: absolute; inset: 0; overflow: hidden;\n' +
  '&, & * { box-sizing: border-box; }\n' + css.replaceAll('rotate 1s', 'geospatial-rotate 1s')
    .replace('@keyframes rotate', '@keyframes geospatial-rotate') + '\n}\n')
