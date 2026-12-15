# 33 examples

[Project guide](../README.md) · [Simplified Chinese](examples.zh-CN.md) · [v0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0)

Each title opens its TypeScript scene definition. Look for `sourceFile` to find the corresponding [three-geospatial Story](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/storybook/src). To run a scene, start the [local gallery](http://localhost:3000/) and search for its two-digit number.

| Data | What you need |
| --- | --- |
| Local | Files included with the asset ZIP or Git LFS checkout |
| STBN | Noise data fetched at runtime over HTTPS or localhost |
| Terrain | Cesium ion access to World Terrain |
| Tiles | Google Map Tiles API key or authorized ion token |

**No keys yet?** Try 14 for lighting, 18 for stars or 26 for volume rendering.

## Camera and geometry

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 01 | [Camera and viewpoint](../packages/geospatial/src/scenarios/01-point-of-view.ts) | Change heading while keeping the target fixed. | Local |
| 02 | [East, north and up](../packages/geospatial/src/scenarios/02-east-north-up.ts) | Move across the ellipsoid and follow the three local axes. | Local |
| 03 | [Osculating sphere](../packages/geospatial/src/scenarios/03-osculating-sphere.ts) | Compare the sphere and ellipsoid near their contact point. | Local |

## Post-processing

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 04 | [HDR lens flare](../packages/geospatial/src/scenarios/04-lens-flare.ts) | Switch the flare on and off and compare the halos around bright sources. | Local |
| 05 | [G-buffer](../packages/geospatial/src/scenarios/05-gbuffer.ts) | Switch material models and inspect the normals and depth of the same spheres. | Local |

## Atmosphere and lookup tables

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 06 | [Atmospheric scattering](../packages/geospatial/src/scenarios/06-atmosphere-minimal.ts) | Follow the rendering passes from sky lighting to tone mapping. | Local |
| 07 | [Transmittance](../packages/geospatial/src/scenarios/07-lut-transmittance.ts) | Compare the GPU-generated table with the binary and EXR versions. | Local |
| 08 | [Scattering](../packages/geospatial/src/scenarios/08-lut-scattering.ts) | Zoom into the packed slices of the 3D scattering texture. | Local |
| 09 | [Irradiance](../packages/geospatial/src/scenarios/09-lut-irradiance.ts) | Change the value scale to reveal dim regions of indirect skylight. | Local |
| 10 | [Single Mie scattering](../packages/geospatial/src/scenarios/10-lut-single-mie.ts) | Inspect the aerosol contribution before the phase function is applied. | Local |
| 11 | [Higher-order scattering](../packages/geospatial/src/scenarios/11-lut-higher-order.ts) | Compare the accumulated second to fourth orders with single scattering. | Local |
| 12 | [Terrain lighting](../packages/geospatial/src/scenarios/12-atmosphere-lighting.ts) | Compare post-processing and light-source modes at the same time of day. | Terrain |
| 13 | [ISS lighting mask](../packages/geospatial/src/scenarios/13-atmosphere-lighting-mask.ts) | Show or invert the mask to isolate the space station from the background. | Tiles |
| 14 | [Littlest Tokyo](../packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) | Change the time of day and follow the shadows across the miniature streets. | Local |
| 15 | [Atmosphere lifecycle](../packages/geospatial/src/scenarios/15-atmosphere-vanilla.ts) | Trace how the example initializes, resizes, renders and releases resources. | Local |

## Sky and stars

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 16 | [Physical sky](../packages/geospatial/src/scenarios/16-sky-basic.ts) | Vary altitude and time to follow the Sun and Moon across the horizon. | Local |
| 17 | [Sky environment map](../packages/geospatial/src/scenarios/17-sky-environment-map.ts) | Compare the sky and its reflection on a lit surface. | Local |
| 18 | [Star catalog](../packages/geospatial/src/scenarios/18-stars-basic.ts) | Advance the clock and track the apparent rotation of 9,096 stars. | Local |

## Aerial perspective

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 19 | [Manhattan at sunrise](../packages/geospatial/src/scenarios/19-atmosphere-tiles-manhattan.ts) | Toggle in-scattering along a street with the Sun close to the horizon. | Tiles |
| 20 | [Mount Fuji at a distance](../packages/geospatial/src/scenarios/20-atmosphere-tiles-fuji.ts) | Compare transmittance and in-scattering over distant ridges. | Tiles |

## Clouds and volume textures

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 21 | [Cloud rendering](../packages/geospatial/src/scenarios/21-clouds-minimal.ts) | Follow cloud composition through aerial perspective and tone mapping. | STBN |
| 22 | [Local weather](../packages/geospatial/src/scenarios/22-cloud-local-weather.ts) | Inspect the four channels of the weather texture. | Local |
| 23 | [Cloud shape](../packages/geospatial/src/scenarios/23-cloud-shape.ts) | Compare adjacent slices of the Perlin–Worley noise volume. | Local |
| 24 | [Cloud detail](../packages/geospatial/src/scenarios/24-cloud-shape-detail.ts) | Inspect the finer noise used to erode cloud edges. | Local |
| 25 | [Turbulence](../packages/geospatial/src/scenarios/25-cloud-turbulence.ts) | Inspect the channels of the tileable curl-noise displacement field. | Local |
| 26 | [Volume rendering](../packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) | Switch between shape and detail, then vary threshold and sample count. | Local |
| 27 | [Clouds and light shafts](../packages/geospatial/src/scenarios/27-clouds-basic.ts) | Vary cloud coverage and observe where the light shafts appear. | STBN |
| 28 | [Custom cloud layers](../packages/geospatial/src/scenarios/28-clouds-custom-layers.ts) | Compare the four density profiles as the lighting changes. | STBN |
| 29 | [Cloud origin rebasing](../packages/geospatial/src/scenarios/29-clouds-origin-rebasing.ts) | Change observer altitude and track cloud shadows relative to the ground. | STBN |
| 30 | [Cloud lifecycle](../packages/geospatial/src/scenarios/30-clouds-vanilla.ts) | Trace the updates to cloud color, shadow and shadow length. | STBN |

## Clouds over 3D Tiles

| # | Example | What to try | Data |
| --- | --- | --- | --- |
| 31 | [Tokyo cloud shadows](../packages/geospatial/src/scenarios/31-clouds-tiles-tokyo.ts) | Advance the morning light and watch cloud shadows cross buildings. | Tiles + STBN |
| 32 | [Mount Fuji above the clouds](../packages/geospatial/src/scenarios/32-clouds-tiles-fuji.ts) | Change the cloud base and watch the summit emerge. | Tiles + STBN |
| 33 | [London in winter](../packages/geospatial/src/scenarios/33-clouds-tiles-london.ts) | Compare haze and light shafts with a low winter Sun. | Tiles + STBN |

[Data and access](../README.md#data-and-access) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
