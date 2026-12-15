# Cesium Geospatial

**English** · [简体中文](README.zh-CN.md) · [**Live demo**](https://tqtong.github.io/cesium-geospatial/) · [**v0.1.0**](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · [All 33 examples](docs/examples.md) · [Changelog](CHANGELOG.md)

Explore **33 interactive WebGL2 examples** built with CesiumJS. Move the Sun across a miniature city, inspect the scattering tables behind a physical sky, or adjust cloud layers above a landscape. **26 examples run without a map API key.**

| [07 · Transmittance](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [18 · Star catalog](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [27 · Volumetric clouds](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) |
| :---: | :---: | :---: |
| [![Atmospheric transmittance gradient](public/covers/transmittance.webp)](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [![Stars at different magnitudes](public/covers/stars.webp)](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [![Sunlight through a cloud layer](public/covers/cloud-rays.webp)](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) |

*These previews visualize the example data. Select a title or image to run the example.*

## Special Thanks

**Cesium Geospatial would not exist without [three-geospatial](https://github.com/takram-design-engineering/three-geospatial).**

Thank you to Shota Matsuda and every contributor to three-geospatial. By sharing your algorithms, GLSL shaders and working examples, you made it possible to bring atmospheric scattering, star fields and volumetric clouds to CesiumJS.

## Quick start

Use Node.js **22.12+**, npm and a hardware-accelerated browser with WebGL2 and floating-point render targets.

**Download.** Get [v0.1.0 with rendering assets](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip), extract it and open the directory containing `package.json`. This ZIP includes the 30 Git LFS files. Use it if you do not have Git LFS installed.

**Clone.** To work from Git, install [Git LFS](https://git-lfs.com/) and run the following commands.

```sh
git lfs install
git clone https://github.com/TQtong/cesium-geospatial.git
cd cesium-geospatial
git lfs pull
```

**Run** these commands from the project root with either download method.

```sh
npm ci
npm run dev
```

Open the [local gallery](http://localhost:3000/). Press `/` and search by number or English title. Use the [guide](http://localhost:3000/docs) for setup, the side panel to adjust scene parameters and the code icon in the toolbar to open the original example. The gallery interface is primarily in Chinese.

| Run online | What to look for |
| --- | --- |
| [01 · Point of View](https://tqtong.github.io/cesium-geospatial/examples/01-point-of-view/) | Change longitude and latitude, then select **Source defaults** to reset the view. |
| [07 · Transmittance](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | Compare GPU-generated values with the binary and EXR tables. |
| [14 · Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | Change the time of day and watch the shadows cross the streets. |
| [18 · Star catalog](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | Advance time and follow the apparent rotation of 9,096 stars. |
| [27 · Clouds and light shafts](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | Change cloud coverage and rendering quality. This scene fetches STBN. |

On first use, the GPU compiles shaders and may generate lookup tables. If a model or texture fails to load, run `npm test` to check the local asset sizes and hashes.

## Data and access

Enter credentials in the [access form](https://tqtong.github.io/cesium-geospatial/docs/#keys) or when opening a scene marked with a key. The live demo keeps them in memory until you reload or close the page. Local development uses the current tab’s `sessionStorage`. You can clear credentials from the guide.

| Examples | Map service | Required access |
| --- | --- | --- |
| 01–11, 14–18, 21–30 | None | No map credentials |
| 12 | Cesium World Terrain | [Cesium ion token](https://ion.cesium.com/tokens) for asset 1 |
| 13, 19, 20, 31–33 | Google Photorealistic 3D Tiles | Browser key with [Map Tiles API](https://developers.google.com/maps/documentation/tile) enabled or an authorized ion token |

For build-time settings, copy [.env.example](.env.example) to `.env.local`, then restart development or rebuild. **All four values are visible to the browser.** Use origin-restricted, read-only credentials. Provider charges may apply.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | Browser access token for Cesium ion |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps browser key |
| `VITE_STBN_URL` | URL for an authorized copy of the [same STBN binary](packages/geospatial/src/assets/AssetStore.ts) |
| `VITE_THREE_GEOSPATIAL_CLUT_ROOT` | URL of a licensed Hald CLUT directory containing `index.json` and film PNGs |

- **Cloud noise.** Examples 21 and 27–33 fetch NVIDIA spatiotemporal blue noise (STBN) at runtime and verify its SHA-256 digest. Use HTTPS or localhost. This data is separate from the ZIP. Review the [usage restrictions](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) before use outside non-commercial research or evaluation.
- **Film grading.** Supply your own lookup tables to enable this optional control. For example, an index containing `[{"manufacturer":"Example","file":"Film.png"}]` points to `Example/Film.png`.
- **Visual differences.** Example 12 substitutes Cesium World Terrain for the unavailable PLATEAU asset 3258112. Examples 19 and 20 use a near-horizon correction that adds about 16 MiB of lookup data. Brightness on very short paths still needs comparison. See [upstream issue #120](https://github.com/takram-design-engineering/three-geospatial/issues/120).

## Development

The site grew out of the EffectList examples in `cesium-app`. The site and its rendering library are both marked private in their npm manifests. This release covers the WebGL2 examples only.

The port follows the shaders, scene parameters and rendering pass order in [three-geospatial at b012ad06](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4). Each scene uses one **CesiumJS 1.133.1** Viewer and its WebGL2 context. No Three.js or Vue runtime is required.

| Path | Responsibility |
| --- | --- |
| [app](app) | Next.js App Router, React pages, gallery, documentation and access form |
| [Library entry](packages/geospatial/src/library.ts) | TypeScript exports for the viewer, runtime and scene definitions |
| [Scenarios](packages/geospatial/src/scenarios) | Initial camera, time, parameters and upstream source for each example |
| [Cesium bridge](packages/geospatial/src/bridge/cesium-1.133) | Engine integration specific to CesiumJS 1.133.1 |
| [Rendering assets](public/textures/EffectList/three-geospatial) | Models, textures, lookup tables and checksums |
| [Tests](tests) | Scene registration, dependency isolation, asset integrity and aerial perspective |

```sh
npm run typecheck
npm test
npm run build
npm start
```

During development Vite watches the rendering library, GLSL and workers, while Next.js serves the site. Run `npm run build:lib` to build only `@cesium-geospatial/core`. For Node.js hosting, serve the site from the domain root with the generated `public/cesium` directory intact. Check the version-specific bridge before upgrading CesiumJS.

## GitHub Pages

The [deployment workflow](.github/workflows/pages.yml) runs on pushes to `main` and can also be started manually from GitHub Actions. It downloads the Git LFS assets, runs the tests, builds a static site under the Pages base path and checks the exported routes and assets before publishing `out/`.

## Credits

The [upstream MIT license](packages/geospatial/src/vendor/three-geospatial/LICENSE) is preserved. Some gallery covers come from the upstream documentation. Others are diagrams and data visualizations. See the [third-party notices](THIRD_PARTY_NOTICES.md) and [asset manifest](public/textures/EffectList/three-geospatial/asset-manifest.json) for the individual credits and terms.

## License

[MIT](LICENSE) © 2026 TQtong. Third-party code, models, imagery and data retain their [individual licenses and credits](THIRD_PARTY_NOTICES.md).
