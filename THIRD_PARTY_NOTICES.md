# Third-party code, images and data

[Project guide](README.md) · [Simplified Chinese](THIRD_PARTY_NOTICES.zh-CN.md)

## Reference implementation

Cesium Geospatial grew out of the EffectList examples. It adapts algorithms, shaders and example settings from [takram-design-engineering/three-geospatial](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4). Copyright (c) 2024 Shota Matsuda. See the [complete MIT license](packages/geospatial/src/vendor/three-geospatial/LICENSE).

- The [source port directory](packages/geospatial/src/source-port) retains license texts for Cesium, 3d-tiles-renderer, Three.js and three-stdlib. The numerical conversion routines retain the [float16 license](packages/geospatial/src/source-port/codecs/FLOAT16-LICENSE.txt).
- The [asset notices](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) document the sources for atmospheric precomputation, SMAA, shadows, denoising and clouds. The port adapts these techniques to Cesium GPU resources, draw commands, coordinates and lifecycle management.
- The [license register](packages/geospatial/src/assets/license-register.json) and [asset manifest](public/textures/EffectList/three-geospatial/asset-manifest.json) record provenance, checksums and review status. In historical records, `src/pages/EffectList/CesiumEffects/_shared` corresponds to `packages/geospatial/src` in this project.

## Gallery images and scene data

The JPG files and `shadows.webp` in the [cover directory](public/covers) come from the upstream [atmosphere](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/packages/atmosphere/docs) and [clouds](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/packages/clouds/docs) documentation. The original images and embedded credits have been retained. Other SVG and WebP files are diagrams, visualizations or previews generated from volume data.

- City and terrain imagery includes content from Google Maps and its data providers. Live examples load tiles and terrain using the viewer’s credentials and retain the provider credits.
- [**Littlest Tokyo**](https://sketchfab.com/3d-models/littlest-tokyo-0b2a66f246a2407aa2d356b6d2f9fbdb) by Glen Fox (glenatron) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [README screenshot](docs/images/littlest-tokyo.jpg) shows [example 14](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) rendering a Cesium adaptation of the original GLB and emissive texture. The screenshot omits the toolbar and controls.
- The **International Space Station** model comes from [NASA](https://science.nasa.gov/resource/international-space-station-3d-model/). The **Wooden Lounge** HDR environment comes from Poly Haven. The stars derive from Hoffleit and Warren’s [Bright Star Catalogue, fifth edition](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50).
- NVIDIA STBN noise and the RawTherapee film simulation collection are excluded from the distribution. Cloud examples fetch STBN on demand. Film grading requires user-supplied data. See the [asset notices](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) for the outstanding licensing restrictions.

The site uses [Manrope](https://github.com/sharanda/manrope) and [Lucide](https://lucide.dev/). Each dependency retains its own license. The upstream MIT license applies only to material covered by that license.
