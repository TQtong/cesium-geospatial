<div align="center">

<img src="app/icon.svg" width="56" height="56" alt="">

# Cesium Geospatial

**Atmospheric scattering, star fields and volumetric clouds in CesiumJS**

[**Live gallery**](https://tqtong.github.io/cesium-geospatial/) · [SDK guide](https://tqtong.github.io/cesium-geospatial/sdk/) · [npm](https://www.npmjs.com/package/cesium-geospatial) · [33 examples and source](docs/examples.md) · [Setup](docs/setup.md) · [简体中文](README.zh-CN.md)

</div>

[![A miniature Tokyo street in low morning light, rendered in CesiumJS. Open the interactive scene.](docs/images/littlest-tokyo.jpg)](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)

*Example 14 in the live gallery. [Littlest Tokyo](https://sketchfab.com/3d-models/littlest-tokyo-0b2a66f246a2407aa2d356b6d2f9fbdb) by Glen Fox, adapted for CesiumJS under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).*

## Special Thanks

**Cesium Geospatial would not exist without** [three **Geospatial**](https://github.com/takram-design-engineering/three-geospatial).

Thank you to Shota Matsuda and every contributor to three **Geospatial**. Your open source shaders, algorithms and working examples made this CesiumJS port possible.

## Add a sky to an existing Viewer

The ESM SDK requires **CesiumJS 1.133.1** and a WebGL2 browser on HTTPS or localhost. React is optional.

```sh
npm install --save-exact cesium@1.133.1 cesium-geospatial@0.2.0
```

If the registry returns 404, install the [release tarball](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.2.0) with `npm install https://github.com/TQtong/cesium-geospatial/releases/download/v0.2.0/cesium-geospatial-0.2.0.tgz`.

With your Cesium `viewer` running, add atmosphere and stars without changing the camera or clock.

```js
import { attachGeospatial } from 'cesium-geospatial'

const sky = await attachGeospatial(viewer)
sky.setAtmosphereParameters({ exposure: 8 })
```

Use one runtime per scene. It takes over post-processing until you call `sky.destroy()`. Do this before `viewer.destroy()`. Textures load from the project’s GitHub Pages site by default. See the [SDK guide](packages/geospatial/README.md) for self-hosting, optional clouds and STBN restrictions, standalone examples and React 19.

## Explore the scenes

Each scene runs in one **CesiumJS 1.133.1** Viewer, using its WebGL2 context. Switch between the source and SDK versions of [all 33 scenes](docs/examples.md). Try the [star catalog controls](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/), change the observation time in the [npm SDK example](https://tqtong.github.io/cesium-geospatial/sdk/examples/18-stars-basic/) and open its [TypeScript file](examples/sdk/18-stars-basic.ts).

**26 of the 33 examples need no map credentials.** Start with [Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/). Open **Local date** and drag **Time of day** from 8 to 15. Watch the shadow cross the street, then choose **Source defaults** to return to the opening view.

| Run in your browser | What to try | Source |
| --- | --- | --- |
| [07 · Transmittance](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | Switch Source between generator, binary and exr to compare the same atmospheric lookup table. | [Settings](packages/geospatial/src/scenarios/07-lut-transmittance.ts) |
| [14 · Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | Open Pass graph to inspect the rendering stages behind the light and shadows. | [Settings](packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) |
| [18 · Star catalog](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | Choose Local date → Animate to follow the apparent rotation of 9,096 stars. | [Settings](packages/geospatial/src/scenarios/18-stars-basic.ts) |
| [26 · Cloud density](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) | Raise Threshold to isolate the densest regions of the volume. | [Settings](packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) |
| [27 · Volumetric clouds](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | Increase Coverage from 0.30 to 0.60, then toggle Rendering → Light shafts. | [Settings](packages/geospatial/src/scenarios/27-clouds-basic.ts) |

Select **EN** in the header to switch the gallery, guides and example controls to English. The site remembers your language in this browser. Press `/` in the gallery to search in either language or enter a two-digit example number.

> [!NOTE]
> One **[Cesium ion token](https://tqtong.github.io/cesium-geospatial/docs/#keys)** covers the seven online map examples with the right permissions. Example 12 uses World Terrain (asset `1`). Examples 13, 19, 20 and 31–33 use Google Photorealistic 3D Tiles (asset `2275207`). Examples 21 and 27–33 also fetch [STBN noise](docs/setup.md#optional-local-settings) at runtime.

## Run locally

Use Node.js **22.12+**, npm, [Git LFS](https://git-lfs.com/) and a browser with WebGL2 and floating-point render targets.

```sh
git lfs install
git clone https://github.com/TQtong/cesium-geospatial.git
cd cesium-geospatial
git lfs pull
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/). If you prefer a ZIP, download [v0.1.0 with rendering assets](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip), extract it and run the two npm commands from the folder containing `package.json`.

## Change a scene

For a first edit, change `coverage: 0.3` to `coverage: 0.6` in [example 27](packages/geospatial/src/scenarios/27-clouds-basic.ts). Once Vite rebuilds, reload the [local scene](http://localhost:3000/examples/27-clouds-basic). The **Clouds** panel now starts at **0.60**. Restore the original value after the experiment.

The project grew out of EffectList in `cesium-app`. The private gallery app uses the [`cesium-geospatial` SDK](packages/geospatial) from the same npm workspace.

- [Next.js and React](app) serve the gallery. The [scene loader](app/examples/%5Bslug%5D/scene.tsx) loads Cesium before importing the rendering library.
- [Vite](vite.config.ts) builds the [TypeScript SDK](packages/geospatial/src/index.ts), [examples](packages/geospatial/src/examples.ts) and [React component](packages/geospatial/src/library.ts). The [Cesium bridge](packages/geospatial/src/bridge/cesium-1.133) handles engine-specific calls.
- The [WebGL2 port](packages/geospatial/src/scenarios) runs without Three.js and follows [three-geospatial at b012ad06](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4). Each scenario’s `sourceFile` points to its upstream Story.

[Build and deploy](docs/setup.md#build-and-deploy) · [Changes](CHANGELOG.md) · [Report a problem](https://github.com/TQtong/cesium-geospatial/issues)

## License

[MIT](LICENSE) © 2026 TQtong. The [upstream MIT license](packages/geospatial/src/vendor/three-geospatial/LICENSE) and [third-party licenses and credits](THIRD_PARTY_NOTICES.md) apply to their respective code and assets.
