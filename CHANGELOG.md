# Changelog

[Project guide](README.md) · [Simplified Chinese](CHANGELOG.zh-CN.md)

## [0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · 2026-12-15

### First public release

Cesium Geospatial brings the 33 WebGL2 examples from EffectList into a standalone site. The rendering algorithms and shaders follow Shota Matsuda’s [three-geospatial at b012ad06](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4).

- Browse scenes by category, search by number or title and open each example at its own URL.
- Explore camera geometry, HDR post-processing, atmospheric scattering, a catalog of 9,096 stars and volumetric clouds. Compare five atmospheric lookup tables against precomputed binary and EXR data.
- Use a single CesiumJS 1.133.1 WebGL2 context for each scene. The React viewer releases the previous scene when switching examples.
- Apply a numerical correction to reduce near-horizon seams in aerial perspective, with regression coverage for short rays and below-sea-level receivers. See [upstream issue #120](https://github.com/takram-design-engineering/three-geospatial/issues/120).

**Data and compatibility.** 26 examples need no map credentials. Example 12 uses Cesium World Terrain in place of PLATEAU. Six others use Google Photorealistic 3D Tiles. Examples 21 and 27–33 fetch STBN separately. The workspace packages remain private. Use the source distribution to run the site.
