# 33 source and SDK example pairs

[Project guide](../README.md) · [Simplified Chinese](examples.zh-CN.md) · [v0.2.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.2.0)

Each number links to a scene definition. Select the title to open its full control panel. The SDK column links to the same scene built with the npm package and its standalone TypeScript file. See the [SDK guide](https://tqtong.github.io/cesium-geospatial/sdk/#examples) for setup.

| Data | What you need |
| --- | --- |
| Local | Files included with the asset ZIP or Git LFS checkout |
| STBN | Noise data fetched at runtime over HTTPS or localhost |
| Terrain | Cesium ion access to World Terrain |
| Tiles | Cesium ion access to Google Photorealistic 3D Tiles (asset `2275207`) |

**No keys yet?** Try 14 for lighting, 18 for stars or 26 for volume rendering.

## Camera and geometry

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [01](../packages/geospatial/src/scenarios/01-point-of-view.ts) | [Camera and viewpoint](https://tqtong.github.io/cesium-geospatial/examples/01-point-of-view/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/01-point-of-view/) · [Code](../examples/sdk/01-point-of-view.ts) | Change heading while keeping the target fixed. | Local |
| [02](../packages/geospatial/src/scenarios/02-east-north-up.ts) | [East, north and up](https://tqtong.github.io/cesium-geospatial/examples/02-east-north-up/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/02-east-north-up/) · [Code](../examples/sdk/02-east-north-up.ts) | Move across the ellipsoid and follow the three local axes. | Local |
| [03](../packages/geospatial/src/scenarios/03-osculating-sphere.ts) | [Osculating sphere](https://tqtong.github.io/cesium-geospatial/examples/03-osculating-sphere/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/03-osculating-sphere/) · [Code](../examples/sdk/03-osculating-sphere.ts) | Compare the sphere and ellipsoid near their contact point. | Local |

## Post-processing

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [04](../packages/geospatial/src/scenarios/04-lens-flare.ts) | [HDR lens flare](https://tqtong.github.io/cesium-geospatial/examples/04-lens-flare/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/04-lens-flare/) · [Code](../examples/sdk/04-lens-flare.ts) | Switch the flare on and off and compare the halos around bright sources. | Local |
| [05](../packages/geospatial/src/scenarios/05-gbuffer.ts) | [G-buffer](https://tqtong.github.io/cesium-geospatial/examples/05-gbuffer/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/05-gbuffer/) · [Code](../examples/sdk/05-gbuffer.ts) | Switch material models and inspect the normals and depth of the same spheres. | Local |

## Atmosphere and lookup tables

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [06](../packages/geospatial/src/scenarios/06-atmosphere-minimal.ts) | [Atmospheric scattering](https://tqtong.github.io/cesium-geospatial/examples/06-atmosphere-minimal/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/06-atmosphere-minimal/) · [Code](../examples/sdk/06-atmosphere-minimal.ts) | Follow the rendering passes from sky lighting to tone mapping. | Local |
| [07](../packages/geospatial/src/scenarios/07-lut-transmittance.ts) | [Transmittance](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/07-lut-transmittance/) · [Code](../examples/sdk/07-lut-transmittance.ts) | Compare the GPU-generated table with the binary and EXR versions. | Local |
| [08](../packages/geospatial/src/scenarios/08-lut-scattering.ts) | [Scattering](https://tqtong.github.io/cesium-geospatial/examples/08-lut-scattering/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/08-lut-scattering/) · [Code](../examples/sdk/08-lut-scattering.ts) | Zoom into the packed slices of the 3D scattering texture. | Local |
| [09](../packages/geospatial/src/scenarios/09-lut-irradiance.ts) | [Irradiance](https://tqtong.github.io/cesium-geospatial/examples/09-lut-irradiance/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/09-lut-irradiance/) · [Code](../examples/sdk/09-lut-irradiance.ts) | Change the value scale to reveal dim regions of indirect skylight. | Local |
| [10](../packages/geospatial/src/scenarios/10-lut-single-mie.ts) | [Single Mie scattering](https://tqtong.github.io/cesium-geospatial/examples/10-lut-single-mie/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/10-lut-single-mie/) · [Code](../examples/sdk/10-lut-single-mie.ts) | Inspect the aerosol contribution before the phase function is applied. | Local |
| [11](../packages/geospatial/src/scenarios/11-lut-higher-order.ts) | [Higher-order scattering](https://tqtong.github.io/cesium-geospatial/examples/11-lut-higher-order/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/11-lut-higher-order/) · [Code](../examples/sdk/11-lut-higher-order.ts) | Compare the accumulated second to fourth orders with single scattering. | Local |
| [12](../packages/geospatial/src/scenarios/12-atmosphere-lighting.ts) | [Terrain lighting](https://tqtong.github.io/cesium-geospatial/examples/12-atmosphere-lighting/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/12-atmosphere-lighting/) · [Code](../examples/sdk/12-atmosphere-lighting.ts) | Compare post-processing and light-source modes at the same time of day. | Terrain |
| [13](../packages/geospatial/src/scenarios/13-atmosphere-lighting-mask.ts) | [ISS lighting mask](https://tqtong.github.io/cesium-geospatial/examples/13-atmosphere-lighting-mask/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/13-atmosphere-lighting-mask/) · [Code](../examples/sdk/13-atmosphere-lighting-mask.ts) | Show or invert the mask to isolate the space station from the background. | Tiles |
| [14](../packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) | [Littlest Tokyo](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/14-atmosphere-origin-rebasing/) · [Code](../examples/sdk/14-atmosphere-origin-rebasing.ts) | Change the time of day and follow the shadows across the miniature streets. | Local |
| [15](../packages/geospatial/src/scenarios/15-atmosphere-vanilla.ts) | [Atmosphere lifecycle](https://tqtong.github.io/cesium-geospatial/examples/15-atmosphere-vanilla/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/15-atmosphere-vanilla/) · [Code](../examples/sdk/15-atmosphere-vanilla.ts) | Trace how the example initializes, resizes, renders and releases resources. | Local |

## Sky and stars

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [16](../packages/geospatial/src/scenarios/16-sky-basic.ts) | [Physical sky](https://tqtong.github.io/cesium-geospatial/examples/16-sky-basic/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/16-sky-basic/) · [Code](../examples/sdk/16-sky-basic.ts) | Vary altitude and time to follow the Sun and Moon across the horizon. | Local |
| [17](../packages/geospatial/src/scenarios/17-sky-environment-map.ts) | [Sky environment map](https://tqtong.github.io/cesium-geospatial/examples/17-sky-environment-map/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/17-sky-environment-map/) · [Code](../examples/sdk/17-sky-environment-map.ts) | Compare the sky and its reflection on a lit surface. | Local |
| [18](../packages/geospatial/src/scenarios/18-stars-basic.ts) | [Star catalog](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/18-stars-basic/) · [Code](../examples/sdk/18-stars-basic.ts) | Advance the clock and track the apparent rotation of 9,096 stars. | Local |

## Aerial perspective

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [19](../packages/geospatial/src/scenarios/19-atmosphere-tiles-manhattan.ts) | [Manhattan at sunrise](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/19-atmosphere-tiles-manhattan/) · [Code](../examples/sdk/19-atmosphere-tiles-manhattan.ts) | Toggle in-scattering along a street with the Sun close to the horizon. | Tiles |
| [20](../packages/geospatial/src/scenarios/20-atmosphere-tiles-fuji.ts) | [Mount Fuji at a distance](https://tqtong.github.io/cesium-geospatial/examples/20-atmosphere-tiles-fuji/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/20-atmosphere-tiles-fuji/) · [Code](../examples/sdk/20-atmosphere-tiles-fuji.ts) | Compare transmittance and in-scattering over distant ridges. | Tiles |

## Clouds and volume textures

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [21](../packages/geospatial/src/scenarios/21-clouds-minimal.ts) | [Cloud rendering](https://tqtong.github.io/cesium-geospatial/examples/21-clouds-minimal/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/21-clouds-minimal/) · [Code](../examples/sdk/21-clouds-minimal.ts) | Follow cloud composition through aerial perspective and tone mapping. | STBN |
| [22](../packages/geospatial/src/scenarios/22-cloud-local-weather.ts) | [Local weather](https://tqtong.github.io/cesium-geospatial/examples/22-cloud-local-weather/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/22-cloud-local-weather/) · [Code](../examples/sdk/22-cloud-local-weather.ts) | Inspect the four channels of the weather texture. | Local |
| [23](../packages/geospatial/src/scenarios/23-cloud-shape.ts) | [Cloud shape](https://tqtong.github.io/cesium-geospatial/examples/23-cloud-shape/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/23-cloud-shape/) · [Code](../examples/sdk/23-cloud-shape.ts) | Compare adjacent slices of the Perlin–Worley noise volume. | Local |
| [24](../packages/geospatial/src/scenarios/24-cloud-shape-detail.ts) | [Cloud detail](https://tqtong.github.io/cesium-geospatial/examples/24-cloud-shape-detail/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/24-cloud-shape-detail/) · [Code](../examples/sdk/24-cloud-shape-detail.ts) | Inspect the finer noise used to erode cloud edges. | Local |
| [25](../packages/geospatial/src/scenarios/25-cloud-turbulence.ts) | [Turbulence](https://tqtong.github.io/cesium-geospatial/examples/25-cloud-turbulence/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/25-cloud-turbulence/) · [Code](../examples/sdk/25-cloud-turbulence.ts) | Inspect the channels of the tileable curl-noise displacement field. | Local |
| [26](../packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) | [Volume rendering](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/26-cloud-volumetric-shape/) · [Code](../examples/sdk/26-cloud-volumetric-shape.ts) | Switch between shape and detail, then vary threshold and sample count. | Local |
| [27](../packages/geospatial/src/scenarios/27-clouds-basic.ts) | [Clouds and light shafts](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/27-clouds-basic/) · [Code](../examples/sdk/27-clouds-basic.ts) | Vary cloud coverage and observe where the light shafts appear. | STBN |
| [28](../packages/geospatial/src/scenarios/28-clouds-custom-layers.ts) | [Custom cloud layers](https://tqtong.github.io/cesium-geospatial/examples/28-clouds-custom-layers/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/28-clouds-custom-layers/) · [Code](../examples/sdk/28-clouds-custom-layers.ts) | Compare the four density profiles as the lighting changes. | STBN |
| [29](../packages/geospatial/src/scenarios/29-clouds-origin-rebasing.ts) | [Cloud origin rebasing](https://tqtong.github.io/cesium-geospatial/examples/29-clouds-origin-rebasing/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/29-clouds-origin-rebasing/) · [Code](../examples/sdk/29-clouds-origin-rebasing.ts) | Change observer altitude and track cloud shadows relative to the ground. | STBN |
| [30](../packages/geospatial/src/scenarios/30-clouds-vanilla.ts) | [Cloud lifecycle](https://tqtong.github.io/cesium-geospatial/examples/30-clouds-vanilla/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/30-clouds-vanilla/) · [Code](../examples/sdk/30-clouds-vanilla.ts) | Trace the updates to cloud color, shadow and shadow length. | STBN |

## Clouds over 3D Tiles

| Source | Run example | SDK | What to try | Data |
| --- | --- | --- | --- | --- |
| [31](../packages/geospatial/src/scenarios/31-clouds-tiles-tokyo.ts) | [Tokyo cloud shadows](https://tqtong.github.io/cesium-geospatial/examples/31-clouds-tiles-tokyo/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/31-clouds-tiles-tokyo/) · [Code](../examples/sdk/31-clouds-tiles-tokyo.ts) | Advance the morning light and watch cloud shadows cross buildings. | Tiles + STBN |
| [32](../packages/geospatial/src/scenarios/32-clouds-tiles-fuji.ts) | [Mount Fuji above the clouds](https://tqtong.github.io/cesium-geospatial/examples/32-clouds-tiles-fuji/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/32-clouds-tiles-fuji/) · [Code](../examples/sdk/32-clouds-tiles-fuji.ts) | Change the cloud base and watch the summit emerge. | Tiles + STBN |
| [33](../packages/geospatial/src/scenarios/33-clouds-tiles-london.ts) | [London in winter](https://tqtong.github.io/cesium-geospatial/examples/33-clouds-tiles-london/) | [Run](https://tqtong.github.io/cesium-geospatial/sdk/examples/33-clouds-tiles-london/) · [Code](../examples/sdk/33-clouds-tiles-london.ts) | Compare haze and light shafts with a low winter Sun. | Tiles + STBN |

[Data and access](setup.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
