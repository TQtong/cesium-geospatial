# 版本记录

[中文指南](README.zh-CN.md) · [English](CHANGELOG.md)

## 0.2.0 · 2026-12-15

### CesiumJS SDK

- 通过 [`attachGeospatial`](packages/geospatial/README.md) 为现有 CesiumJS 1.133.1 Viewer 添加大气、星空和可选的体积云。支持运行时调参，通过 `destroy()` 或 `AbortSignal` 释放实例。
- `cesium-geospatial` 采用 ESM 格式并提供 TypeScript 类型声明，核心功能无需 React 或 Three.js。通过 `cesium-geospatial/examples` 运行 33 个独立案例，也可引入 `cesium-geospatial/react` 和 `cesium-geospatial/react.css` 使用 React 19 控制面板。
- 渲染资源默认从项目站点加载，可通过 `assetBaseUrl` 指向自托管目录。STBN 和可选的胶片调色表仍需单独加载。

## [0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · 2026-12-15

### 首个公开版本

Cesium Geospatial 将 EffectList 的 33 个 WebGL2 案例整理成独立网站。渲染算法与着色器以 Shota Matsuda 的 [three-geospatial 固定版本](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4) 为参考。

- 支持按分类、编号和标题查找案例，每个场景都有独立地址。
- 提供相机几何、HDR 后期处理、大气散射、9,096 颗恒星和体积云案例。五种大气查找表均可对比实时生成、二进制与 EXR 数据。
- 单个场景内的渲染阶段共用 CesiumJS 1.133.1 的 WebGL2 上下文。切换案例时，React 查看器释放上一场景。
- 通过数值修正减轻近地平线的空气透视接缝，回归测试覆盖短视线和低于海平面的受光面。详见[上游讨论 #120](https://github.com/takram-design-engineering/three-geospatial/issues/120)。

**资源与兼容性。** 26 个案例无需地图凭证。案例 12 使用 Cesium World Terrain 替代 PLATEAU 地形，另有 6 个案例使用 Google 实景三维瓦片。案例 21、27–33 额外加载 STBN。0.1.0 版的两个工作区包均为私有包，该版网站从源码运行。
