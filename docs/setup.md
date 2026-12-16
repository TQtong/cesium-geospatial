# Running and configuring Cesium Geospatial

[README](../README.md) · [Chinese guide](setup.zh-CN.md) · [All examples](examples.md)

## Cesium ion access

Start with [14 · Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) to check your browser. It loads the model, lighting data and shaders without a map account.

| Examples | Data | What to enter |
| --- | --- | --- |
| 01–11, 14–18, 21–30 | No map service | No token required. Some clouds still download noise data. |
| 12 | Cesium World Terrain | A **Cesium ion Access Token** with access to asset `1`. |
| 13, 19, 20, 31–33 | Google Photorealistic 3D Tiles | A **Cesium ion Access Token** with access to asset `2275207`. |

Create a [Cesium ion token](https://ion.cesium.com/tokens) with read access to the assets you need. Paste it into the [access form](https://tqtong.github.io/cesium-geospatial/docs/#keys) or directly into a scene such as [19 · Manhattan](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/). One token can cover both assets.

> [!IMPORTANT]
> The browser uses your token to request assets from Cesium ion. Use read-only credentials restricted to the intended site and assets. Requests may incur charges. Never commit a secret or paste credentials into a bug report.

On GitHub Pages, the form keeps credentials in memory until you reload or close the page. Local development uses the current tab’s `sessionStorage`. The guide can clear the values entered in the form. Build-time defaults remain in the bundle until you remove them and rebuild.

## Optional local settings

Copy [`.env.example`](../.env.example) to `.env.local` in the project root. Set only the values you need, then restart `npm run dev` or rebuild. All three settings are visible to the browser.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | Default ion token for terrain or tiles |
| `VITE_STBN_URL` | URL of an authorized copy of the exact STBN binary |
| `VITE_THREE_GEOSPATIAL_CLUT_ROOT` | URL of a licensed Hald CLUT directory with an `index.json` file |

**Cloud noise.** Examples 21 and 27–33 fetch NVIDIA spatiotemporal blue noise (STBN) at runtime. Use HTTPS or localhost. The [asset loader](../packages/geospatial/src/assets/AssetStore.ts) checks the file size and SHA-256 digest. The distribution excludes this data. Check the [usage restrictions](../public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) before use outside non-commercial research or evaluation.

**Film grading.** To enable this control, supply your own film lookup tables. For example, an index containing `[{"manufacturer":"Example","file":"Film.png"}]` points to `Example/Film.png` under the configured root.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| A local model or texture fails to load | Run `git lfs pull` in a clone, then `npm test` to check file sizes and hashes. For a ZIP, use the [release with assets](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip). |
| A scene stops while preparing the GPU | Check hardware acceleration, WebGL2 and floating-point render targets. The first run compiles shaders and can generate lookup tables. |
| Terrain works but Manhattan fails | Check access to asset `2275207` separately from terrain asset `1`. Check the token’s allowed URLs. |
| Clouds fail while other examples work | Try [26 · Volume rendering](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) without STBN. Check the noise request and digest before trying 27 again. |

## Build and deploy

Run these commands from the repository root after `npm ci`.

| Command | Result |
| --- | --- |
| `npm run dev` | Prepare Cesium assets, build the library, then run Vite in watch mode alongside Next.js |
| `npm run typecheck` | Check the rendering library and site |
| `npm test` | Check scene registration, asset integrity, documentation links, dependency isolation and rendering regressions |
| `npm run build:lib` | Build the SDK, declarations, controls and notices in `packages/geospatial/dist` |
| `npm run test:sdk` | Build the SDK and check its public imports, resource URLs, cancellation and retries |
| `npm run test:webgl` | After `npm run setup`, `npm run build:lib` and `npx playwright install chromium`, check rendering and teardown with a real Viewer. Set `TEST_CLOUDS=1` to include the external STBN download |
| `npm run test:cases` | Install Playwright Chromium and build with the Pages settings below. Keep those variables set to test all 33 pairs. Checks WebGL2 pixels and SDK actions for public scenes and the access prompt for ion scenes. Filter with `CASE_MODE=sdk` or `CASE_MODE=source`, and `CASE_IDS=1,18,27`. Observe the STBN usage terms for cloud scenes |
| `npm run pack:sdk` | Build the installable npm tarball at the repository root |
| `npm run build` followed by `npm start` | Build and serve the Next.js app at the domain root with the generated `public/cesium` directory |

The [GitHub Pages workflow](../.github/workflows/pages.yml) runs on pushes to `main` or manual dispatch on that branch. It checks out Git LFS files and runs the tests. For the static export it sets `NEXT_PUBLIC_PAGES_BUILD=true` and takes `NEXT_PUBLIC_BASE_PATH` from Pages. It [checks routes and assets](../scripts/check-pages.mjs) before publishing `out/`. This build ignores the default ion token.

## Differences from upstream

Example 12 uses Cesium World Terrain in place of the unavailable PLATEAU asset `3258112`. Examples 19 and 20 apply a near-horizon correction that adds about 16 MiB of lookup data. Brightness on very short sight lines still needs comparison. See [three-geospatial issue #120](https://github.com/takram-design-engineering/three-geospatial/issues/120).
