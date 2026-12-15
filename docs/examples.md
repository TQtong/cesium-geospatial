# 33 examples

[Project guide](../README.md) · [Simplified Chinese](examples.zh-CN.md) · [v0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0)

Select a title to run the example in the [live gallery](https://tqtong.github.io/cesium-geospatial/). Select its number to open the TypeScript scene definition. Look for `sourceFile` to find the corresponding [three-geospatial Story](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/storybook/src).

| Data | What you need |
| --- | --- |
| Local | Files included with the asset ZIP or Git LFS checkout |
| STBN | Noise data fetched at runtime over HTTPS or localhost |
| Terrain | Cesium ion access to World Terrain |
| Tiles | Cesium ion access to Google Photorealistic 3D Tiles (asset `2275207`) |

**No keys yet?** Try 14 for lighting, 18 for stars or 26 for volume rendering.

## Camera and geometry

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [01](../packages/geospatial/src/scenarios/01-point-of-view.ts) | [Camera and viewpoint](https://tqtong.github.io/cesium-geospatial/examples/01-point-of-view/) | Change heading while keeping the target fixed. | Local |
| [02](../packages/geospatial/src/scenarios/02-east-north-up.ts) | [East, north and up](https://tqtong.github.io/cesium-geospatial/examples/02-east-north-up/) | Move across the ellipsoid and follow the three local axes. | Local |
| [03](../packages/geospatial/src/scenarios/03-osculating-sphere.ts) | [Osculating sphere](https://tqtong.github.io/cesium-geospatial/examples/03-osculating-sphere/) | Compare the sphere and ellipsoid near their contact point. | Local |

## Post-processing

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [04](../packages/geospatial/src/scenarios/04-lens-flare.ts) | [HDR lens flare](https://tqtong.github.io/cesium-geospatial/examples/04-lens-flare/) | Switch the flare on and off and compare the halos around bright sources. | Local |
| [05](../packages/geospatial/src/scenarios/05-gbuffer.ts) | [G-buffer](https://tqtong.github.io/cesium-geospatial/examples/05-gbuffer/) | Switch material models and inspect the normals and depth of the same spheres. | Local |

## Atmosphere and lookup tables

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [06](../packages/geospatial/src/scenarios/06-atmosphere-minimal.ts) | [Atmospheric scattering](https://tqtong.github.io/cesium-geospatial/examples/06-atmosphere-minimal/) | Follow the rendering passes from sky lighting to tone mapping. | Local |
| [07](../packages/geospatial/src/scenarios/07-lut-transmittance.ts) | [Transmittance](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | Compare the GPU-generated table with the binary and EXR versions. | Local |
| [08](../packages/geospatial/src/scenarios/08-lut-scattering.ts) | [Scattering](https://tqtong.github.io/cesium-geospatial/examples/08-lut-scattering/) | Zoom into the packed slices of the 3D scattering texture. | Local |
| [09](../packages/geospatial/src/scenarios/09-lut-irradiance.ts) | [Irradiance](https://tqtong.github.io/cesium-geospatial/examples/09-lut-irradiance/) | Change the value scale to reveal dim regions of indirect skylight. | Local |
| [10](../packages/geospatial/src/scenarios/10-lut-single-mie.ts) | [Single Mie scattering](https://tqtong.github.io/cesium-geospatial/examples/10-lut-single-mie/) | Inspect the aerosol contribution before the phase function is applied. | Local |
| [11](../packages/geospatial/src/scenarios/11-lut-higher-order.ts) | [Higher-order scattering](https://tqtong.github.io/cesium-geospatial/examples/11-lut-higher-order/) | Compare the accumulated second to fourth orders with single scattering. | Local |
| [12](../packages/geospatial/src/scenarios/12-atmosphere-lighting.ts) | [Terrain lighting](https://tqtong.github.io/cesium-geospatial/examples/12-atmosphere-lighting/) | Compare post-processing and light-source modes at the same time of day. | Terrain |
| [13](../packages/geospatial/src/scenarios/13-atmosphere-lighting-mask.ts) | [ISS lighting mask](https://tqtong.github.io/cesium-geospatial/examples/13-atmosphere-lighting-mask/) | Show or invert the mask to isolate the space station from the background. | Tiles |
| [14](../packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) | [Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | Change the time of day and follow the shadows across the miniature streets. | Local |
| [15](../packages/geospatial/src/scenarios/15-atmosphere-vanilla.ts) | [Atmosphere lifecycle](https://tqtong.github.io/cesium-geospatial/examples/15-atmosphere-vanilla/) | Trace how the example initializes, resizes, renders and releases resources. | Local |

## Sky and stars

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [16](../packages/geospatial/src/scenarios/16-sky-basic.ts) | [Physical sky](https://tqtong.github.io/cesium-geospatial/examples/16-sky-basic/) | Vary altitude and time to follow the Sun and Moon across the horizon. | Local |
| [17](../packages/geospatial/src/scenarios/17-sky-environment-map.ts) | [Sky environment map](https://tqtong.github.io/cesium-geospatial/examples/17-sky-environment-map/) | Compare the sky and its reflection on a lit surface. | Local |
| [18](../packages/geospatial/src/scenarios/18-stars-basic.ts) | [Star catalog](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | Advance the clock and track the apparent rotation of 9,096 stars. | Local |

## Aerial perspective

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [19](../packages/geospatial/src/scenarios/19-atmosphere-tiles-manhattan.ts) | [Manhattan at sunrise](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/) | Toggle in-scattering along a street with the Sun close to the horizon. | Tiles |
| [20](../packages/geospatial/src/scenarios/20-atmosphere-tiles-fuji.ts) | [Mount Fuji at a distance](https://tqtong.github.io/cesium-geospatial/examples/20-atmosphere-tiles-fuji/) | Compare transmittance and in-scattering over distant ridges. | Tiles |

## Clouds and volume textures

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [21](../packages/geospatial/src/scenarios/21-clouds-minimal.ts) | [Cloud rendering](https://tqtong.github.io/cesium-geospatial/examples/21-clouds-minimal/) | Follow cloud composition through aerial perspective and tone mapping. | STBN |
| [22](../packages/geospatial/src/scenarios/22-cloud-local-weather.ts) | [Local weather](https://tqtong.github.io/cesium-geospatial/examples/22-cloud-local-weather/) | Inspect the four channels of the weather texture. | Local |
| [23](../packages/geospatial/src/scenarios/23-cloud-shape.ts) | [Cloud shape](https://tqtong.github.io/cesium-geospatial/examples/23-cloud-shape/) | Compare adjacent slices of the Perlin–Worley noise volume. | Local |
| [24](../packages/geospatial/src/scenarios/24-cloud-shape-detail.ts) | [Cloud detail](https://tqtong.github.io/cesium-geospatial/examples/24-cloud-shape-detail/) | Inspect the finer noise used to erode cloud edges. | Local |
| [25](../packages/geospatial/src/scenarios/25-cloud-turbulence.ts) | [Turbulence](https://tqtong.github.io/cesium-geospatial/examples/25-cloud-turbulence/) | Inspect the channels of the tileable curl-noise displacement field. | Local |
| [26](../packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) | [Volume rendering](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) | Switch between shape and detail, then vary threshold and sample count. | Local |
| [27](../packages/geospatial/src/scenarios/27-clouds-basic.ts) | [Clouds and light shafts](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | Vary cloud coverage and observe where the light shafts appear. | STBN |
| [28](../packages/geospatial/src/scenarios/28-clouds-custom-layers.ts) | [Custom cloud layers](https://tqtong.github.io/cesium-geospatial/examples/28-clouds-custom-layers/) | Compare the four density profiles as the lighting changes. | STBN |
| [29](../packages/geospatial/src/scenarios/29-clouds-origin-rebasing.ts) | [Cloud origin rebasing](https://tqtong.github.io/cesium-geospatial/examples/29-clouds-origin-rebasing/) | Change observer altitude and track cloud shadows relative to the ground. | STBN |
| [30](../packages/geospatial/src/scenarios/30-clouds-vanilla.ts) | [Cloud lifecycle](https://tqtong.github.io/cesium-geospatial/examples/30-clouds-vanilla/) | Trace the updates to cloud color, shadow and shadow length. | STBN |

## Clouds over 3D Tiles

| Source | Run example | What to try | Data |
| --- | --- | --- | --- |
| [31](../packages/geospatial/src/scenarios/31-clouds-tiles-tokyo.ts) | [Tokyo cloud shadows](https://tqtong.github.io/cesium-geospatial/examples/31-clouds-tiles-tokyo/) | Advance the morning light and watch cloud shadows cross buildings. | Tiles + STBN |
| [32](../packages/geospatial/src/scenarios/32-clouds-tiles-fuji.ts) | [Mount Fuji above the clouds](https://tqtong.github.io/cesium-geospatial/examples/32-clouds-tiles-fuji/) | Change the cloud base and watch the summit emerge. | Tiles + STBN |
| [33](../packages/geospatial/src/scenarios/33-clouds-tiles-london.ts) | [London in winter](https://tqtong.github.io/cesium-geospatial/examples/33-clouds-tiles-london/) | Compare haze and light shafts with a low winter Sun. | Tiles + STBN |

[Data and access](setup.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
