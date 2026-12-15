# Changelog

[Project guide](README.md) · [Simplified Chinese](CHANGELOG.zh-CN.md)

## 0.2.0 · 2026-12-15

### CesiumJS SDK

- Add atmosphere, stars and optional clouds to an existing CesiumJS 1.133.1 Viewer with [`attachGeospatial`](packages/geospatial/README.md). Update settings in place and release the runtime with `destroy()` or an `AbortSignal`.
- Use the typed `cesium-geospatial` ESM package without React or Three.js. Run any of the 33 examples through `cesium-geospatial/examples` or add the optional React 19 panel with `cesium-geospatial/react` and `cesium-geospatial/react.css`.
- Load rendering assets from the project site or set `assetBaseUrl` to a self-hosted directory. STBN and optional film lookup tables remain separate.

## [0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · 2026-12-15

### First public release

Cesium Geospatial brings the 33 WebGL2 examples from EffectList into a standalone site. The rendering algorithms and shaders follow Shota Matsuda’s [three-geospatial at b012ad06](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4).

- Browse scenes by category, search by number or title and open each example at its own URL.
- Explore camera geometry, HDR post-processing, atmospheric scattering, a catalog of 9,096 stars and volumetric clouds. Compare five atmospheric lookup tables against precomputed binary and EXR data.
- Use a single CesiumJS 1.133.1 WebGL2 context for each scene. The React viewer releases the previous scene when switching examples.
- Apply a numerical correction to reduce near-horizon seams in aerial perspective, with regression coverage for short rays and below-sea-level receivers. See [upstream issue #120](https://github.com/takram-design-engineering/three-geospatial/issues/120).

**Data and compatibility.** 26 examples need no map credentials. Example 12 uses Cesium World Terrain in place of PLATEAU. Six others use Google Photorealistic 3D Tiles. Examples 21 and 27–33 fetch STBN separately. Both workspace packages were private in 0.1.0. Use the source distribution to run that version of the site.
