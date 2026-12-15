import { test } from 'node:test'
import assert from 'node:assert/strict'

// Exercise the shared-origin deployment with a fake sibling site's storage.
test('Pages does not reuse session storage or build-time map keys', async () => {
  process.env.NEXT_PUBLIC_PAGES_BUILD = 'true'
  process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN = 'example-ion'
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'example-google'
  let reads = 0
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem() { reads++; return 'other-site' } }
  })
  const { getKeys } = await import('../app/keys.tsx')
  assert.deepEqual(getKeys(), { ion: '', google: '' })
  assert.equal(reads, 0)
})
