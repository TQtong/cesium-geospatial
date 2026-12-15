# Changelog · 版本记录

## [0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · 2026-12-15

### First public release

Cesium Geospatial brings the 33 WebGL2 examples from EffectList into a standalone site. The rendering algorithms and shaders follow Shota Matsuda’s [three-geospatial at b012ad06](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4).

- Browse scenes by category, search by number or title and open each example at its own URL.
- Explore camera geometry, HDR post-processing, atmospheric scattering, a catalog of 9,096 stars and volumetric clouds. Compare five atmospheric lookup tables against precomputed binary and EXR data.
- Use a single CesiumJS 1.133.1 WebGL2 context for each scene. The React viewer releases the previous scene when switching examples.
- Apply a numerical correction to reduce near-horizon seams in aerial perspective, with regression coverage for short rays and below-sea-level receivers. See [upstream issue #120](https://github.com/takram-design-engineering/three-geospatial/issues/120).

**Data and compatibility.** 26 examples need no map credentials. Example 12 uses Cesium World Terrain in place of PLATEAU. Six others use Google Photorealistic 3D Tiles. Examples 21 and 27–33 fetch STBN separately. The workspace packages remain private. Use the source distribution to run the site.

### 首个公开版本

Cesium Geospatial 将 EffectList 的 33 个 WebGL2 案例整理成独立网站。渲染算法与着色器以 Shota Matsuda 的 [three-geospatial 固定版本](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4) 为参考。

- 支持按分类、编号和标题查找案例，每个场景都有独立地址。
- 提供相机几何、HDR 后期处理、大气散射、9,096 颗恒星和体积云案例。五种大气查找表均可对比实时生成、二进制与 EXR 数据。
- 单个场景内的渲染阶段共用 CesiumJS 1.133.1 的 WebGL2 上下文。切换案例时，React 查看器释放上一场景。
- 通过数值修正减轻近地平线的空气透视接缝，回归测试覆盖短视线和低于海平面的受光面。详见[上游讨论 #120](https://github.com/takram-design-engineering/three-geospatial/issues/120)。

**资源与兼容性。** 26 个案例无需地图凭证。案例 12 使用 Cesium World Terrain 替代 PLATEAU 地形，另有 6 个案例使用 Google 实景三维瓦片。案例 21、27–33 额外加载 STBN。两个工作区包均保留私有设置，网站从源码运行。
