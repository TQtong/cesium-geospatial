<img src="https://raw.githubusercontent.com/TQtong/cesium-geospatial/main/app/icon.svg" width="52" height="52" alt="">

# cesium-geospatial

[SDK guide](https://tqtong.github.io/cesium-geospatial/sdk/) · [Example code](https://tqtong.github.io/cesium-geospatial/sdk/#examples) · [GitHub](https://github.com/TQtong/cesium-geospatial)

Add atmospheric scattering, stars and optional volumetric clouds to a CesiumJS Viewer. The SDK shares the Viewer's WebGL2 context. It also includes [33 standalone examples](https://tqtong.github.io/cesium-geospatial/) and an optional React control panel.

## Attach to a Viewer

```sh
npm install --save-exact cesium@1.133.1 cesium-geospatial@0.2.0
```

Use a browser ES module on HTTPS or localhost. **Only CesiumJS 1.133.1 is supported** because the renderer uses private engine APIs. The GPU must support WebGL2, floating-point render targets, linear float filtering, 3D textures and at least five draw buffers.

npm normally installs the required peer `@cesium/widgets@13.1.1` automatically. Cesium and Widgets should share a single `@cesium/engine@20.0.1`. The SDK runs without Three.js. React is optional.

If `npm ls @cesium/engine` shows multiple engine versions, pin Widgets explicitly and check the dependency tree again.

```sh
npm install --save-exact @cesium/widgets@13.1.1 cesium@1.133.1 cesium-geospatial@0.2.0
npm ls @cesium/engine
```

If you already have a `viewer`, start with these lines. The sky uses the Viewer's current time at attachment. Your app retains the camera, clock, terrain and data sources.

```js
import { attachGeospatial } from 'cesium-geospatial'

const sky = await attachGeospatial(viewer)
sky.setAtmosphereParameters({ exposure: 8 })
```

To try it in a new app, serve the contents of `node_modules/cesium/Build/Cesium/` at `/cesium/`. Put this in your HTML before the module that imports Cesium.

```html
<script>window.CESIUM_BASE_URL = '/cesium/'</script>
<div id="map" style="height: 80vh"></div>
<button id="stop">Remove sky</button>
```

Use this as the client entry in a bundler that supports CSS imports and top-level `await`. The example looks toward the horizon in daylight and needs no map token. Click **Remove sky** to return to Cesium's sky with the same Viewer.

```js
import { Cartesian3, Viewer } from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { attachGeospatial } from 'cesium-geospatial'

const viewer = new Viewer('map', {
  baseLayer: false, baseLayerPicker: false, geocoder: false,
  animation: false, timeline: false
})
viewer.camera.setView({
  destination: Cartesian3.fromDegrees(120, 32, 10000),
  orientation: { pitch: -0.2 }
})

const lifetime = new AbortController()
document.getElementById('stop')?.addEventListener('click', () => lifetime.abort(), { once: true })
try {
  const sky = await attachGeospatial(viewer, { signal: lifetime.signal })
  sky.setCelestialTime({ utc: new Date('2026-06-01T02:00:00Z') })
  sky.setAtmosphereParameters({ exposure: 8 })
} catch (error) {
  if (!lifetime.signal.aborted) throw error
}
```

## Runtime and limits

- `await attachGeospatial(viewer, options?)` resolves after setup. Call `sky.destroy()` **before** `viewer.destroy()`. An optional `AbortSignal` covers the entire lifetime. Aborting during setup rejects the pending call. Aborting after setup destroys the runtime. The Viewer belongs to your app.
- Attach only once per `Scene`, including while loading. The runtime takes exclusive control of post-processing and temporarily changes HDR, sky, fog and built-in effects. Other post-process stages are bypassed until teardown restores the saved settings.
- For smooth terrain lighting use `requestVertexNormals: true` when supported. With height-only terrain, the SDK computes face normals from the rendered mesh.
- To update the sky time later, call `sky.setCelestialTime({ utc: viewer.clock.currentTime })`. For independent animation use `{ utc: new Date(), animate: true, timeScale: 60 }`.
- Test your own scene. Some draw commands cannot participate in the lighting or geometry passes. Check `sky.diagnostics.unsupportedCommands` after rendering. The default `strict: false` tolerates those commands. With `strict: true` they can stop rendering. The canvas emits `CESIUM_EFFECTS_RUNTIME_FATAL_EVENT` on a fatal render error before the runtime releases its resources.

### Volumetric clouds

Clouds start off. Check the STBN terms below before enabling them. Use this **instead of the default attachment** to load the cloud textures.

```js
const sky = await attachGeospatial(viewer, {
  clouds: { coverage: 0.3 },
  qualityPreset: 'medium'
})
sky.setCloudParameters({ coverage: 0.6 })
```

`clouds: true` uses the defaults. An object enables clouds unless it sets `enabled: false`. If you started without clouds, destroy the runtime and reattach with clouds enabled before toggling them. Once loaded, use `sky.setCloudParameters({ enabled: false })` or `{ enabled: true }` to toggle them in place.

## Assets and credentials

The npm package excludes rendering assets. These three options apply to `attachGeospatial` and to an example's `scenario.runtime`.

| Option | What to serve |
| --- | --- |
| `assetBaseUrl` | Defaults to `https://tqtong.github.io/cesium-geospatial/textures/EffectList/three-geospatial/`. To self-host, copy the [asset directory](https://github.com/TQtong/cesium-geospatial/tree/main/public/textures/EffectList/three-geospatial) with Git LFS. Set the URL directly to the folder containing `atmosphere/`, `clouds/`, `demos/`, `hdri/`, `postprocess/` and `three-r184/`. For `assetBaseUrl: '/sky/'`, check that `/sky/atmosphere/stars.bin` returns 90,960 bytes. |
| `stbnUrl` | Volumetric clouds and examples 21 and 27–33 fetch NVIDIA STBN separately from the pinned upstream file. An alternative URL must serve an authorized copy of the same binary. The loader checks the length and SHA-256. See the [non-commercial research and evaluation restrictions](https://github.com/TQtong/cesium-geospatial/blob/main/public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) before use. |
| `clutBaseUrl` | Optional Hald film grading. Supply your own licensed PNGs and an `index.json` such as `[{"manufacturer":"Example","file":"Film.png"}]`. Use `colorGrading: { enabled: true, film: 'Example/Film.png' }` to apply it. |

For failed downloads, check the requested URL, CORS headers and response bytes. An HTML fallback or Git LFS pointer cannot be used as a texture. Cesium's own workers and widgets use `CESIUM_BASE_URL` separately.

Only seven standalone examples need map credentials. Set `Ion.defaultAccessToken` from `cesium` before mounting. Example 12 needs read access to Cesium World Terrain (asset `1`). Examples 13, 19, 20 and 31–33 need Google Photorealistic 3D Tiles (asset `2275207`). Use a browser token restricted to your site and assets. Keep secrets out of client code.

## Run a standalone example

`createCaseController` creates its own Viewer. Pass an empty, sized div. The controller returns immediately and loads the scene asynchronously. This example displays the star catalog without React.

```js
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { createCaseController, scenarios } from 'cesium-geospatial/examples'

const host = document.createElement('div')
host.style.height = '80vh'
document.body.append(host)
const scenario = scenarios.find(item => item.caseId === '18-stars-basic')
if (!scenario) throw new Error('Star example missing')
const controller = createCaseController(host, {
  scenario,
  onReady: () => controller.setControl('exposure', 40)
})
const unsubscribe = controller.subscribe(() => {
  const { state, errorMessage } = controller.getSnapshot()
  if (state === 'error') console.error(errorMessage)
})
```

When switching examples or removing the host, call `unsubscribe()` and `controller.destroy()`. This also destroys the example's Viewer.

### Optional React 19 panel

In a React 19 app, render the component on the client. Keep the scenario object stable across renders. The component manages its controller and releases it on unmount.

```jsx
'use client'

import 'cesium/Build/Cesium/Widgets/widgets.css'
import { GeospatialCasePage, scenarios } from 'cesium-geospatial/react'
import 'cesium-geospatial/react.css'

const stars = scenarios.find(item => item.caseId === '18-stars-basic')

export default function Stars() {
  return (
    <div style={{ position: 'relative', height: '80vh' }}>
      {stars && <GeospatialCasePage scenario={stars} />}
    </div>
  )
}
```

## Public API

The package includes TypeScript declarations. Import types with `import type` from the corresponding entry point.

| Import path | Exports |
| --- | --- |
| `cesium-geospatial` | `attachGeospatial`, the lower-level `createGeospatialEnvironmentRuntime(viewer, options)` for configurations with a `caseId`, `DEFAULT_ATMOSPHERE`, `DEFAULT_CLOUDS`, `DEFAULT_CLOUD_LAYERS`, `SUPPORTED_CESIUM_VERSION`, `SOURCE_COMMIT`, `CESIUM_EFFECTS_RUNTIME_FATAL_EVENT` |
| `cesium-geospatial/examples` | `scenarios`, `createCaseController`, `sourceScenario` for scenario definitions and `runtimeOptions` for deriving runtime settings |
| `cesium-geospatial/react` | `GeospatialCasePage` and all exports from the two entries above |
| `cesium-geospatial/react.css` | Styles for the example host and controls |
| `cesium-geospatial/package.json` | Package metadata |

**Core types**

- Configuration and lifecycle — `GeospatialOptions`, `GeospatialAssetOptions`, `GeospatialEnvironmentOptions`, `GeospatialEnvironmentRuntime`, `GeospatialRecoveryState`, `CapabilityReport`, `RuntimeDiagnostics`.
- Rendering — `AtmosphereParameters`, `CelestialTime`, `CloudParameters`, `CloudLayerParameters`, `QualityPreset`, `ColorGradingParameters`, `LensFlareParameters`, `ToneMappingMode`.
- Diagnostics and specialized examples — `DebugView`, `GBufferOutput`, `LutSource`, `LutViewerParameters`, `VolumetricShapeParameters`.

**Example types** — `SourceCaseScenario`, `CaseController`, `CaseControls`, `CasePageProps`.

The SDK adapts [three-geospatial](https://github.com/takram-design-engineering/three-geospatial) by Shota Matsuda and contributors. The package includes `LICENSE`, `dist/THIRD_PARTY_NOTICES.md` and `dist/licenses/`. See the [third-party credits](https://github.com/TQtong/cesium-geospatial/blob/main/THIRD_PARTY_NOTICES.md) for individual assets and code.
