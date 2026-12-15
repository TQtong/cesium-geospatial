import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

process.env.NEXT_PUBLIC_PAGES_BUILD = 'true'
process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN = 'example-ion'

// Exercise the shared-origin deployment with a fake sibling site's storage.
test('Pages does not reuse session storage or the build-time ion token', async () => {
  let reads = 0
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem() { reads++; return 'other-site' } }
  })
  const { getIonToken } = await import('../app/keys.tsx')
  assert.equal(getIonToken(), '')
  assert.equal(reads, 0)
})

test('the guide and scene forms ask for one masked Cesium ion token', async () => {
  const { AccessForm } = await import('../app/keys.tsx')
  for (const props of [{}, { onSave() {} }]) {
    const html = renderToStaticMarkup(createElement(AccessForm, props))
    const inputs = html.match(/<input\b[^>]*>/g) ?? []
    assert.equal(inputs.length, 1)
    assert.match(inputs[0], /type="password"/)
    assert.match(html, /Cesium ion Access Token/)
    assert.doesNotMatch(html, /example-ion|other-site|Google Maps API Key/)
  }
})
