<div align="center">

<img src="app/icon.svg" width="56" height="56" alt="">

# Cesium Geospatial

**用 CesiumJS 渲染大气散射、星空和体积云**

[**在线运行**](https://tqtong.github.io/cesium-geospatial/) · [SDK 文档](https://tqtong.github.io/cesium-geospatial/sdk/) · [npm](https://www.npmjs.com/package/cesium-geospatial) · [33 个案例与源码](docs/examples.zh-CN.md) · [配置指南](docs/setup.zh-CN.md) · [English](README.md)

</div>

[![CesiumJS 渲染的清晨街区，点击运行小东京案例](docs/images/littlest-tokyo.jpg)](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)

*案例 14 在线运行截图。[Littlest Tokyo](https://sketchfab.com/3d-models/littlest-tokyo-0b2a66f246a2407aa2d356b6d2f9fbdb) 模型由 Glen Fox 创作，依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可适配到 CesiumJS。*

## 特别感谢

**没有** [three **Geospatial**](https://github.com/takram-design-engineering/three-geospatial)**，就没有今天的 Cesium Geospatial。**

特别感谢 Shota Matsuda 和 three **Geospatial** 的每一位贡献者。正是因为你们公开了算法、GLSL 着色器和完整的示例，我们才能将这些效果移植到 CesiumJS 中。

## 为现有 Viewer 添加天空

SDK 采用 ESM 格式，仅支持 **CesiumJS 1.133.1**。请在支持 WebGL2 的浏览器中通过 HTTPS 或 localhost 运行。React 为可选依赖。

```sh
npm install --save-exact cesium@1.133.1 cesium-geospatial@0.2.0
```

若 npm 源返回 404，可直接安装 [GitHub 发布包](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.2.0)，执行 `npm install https://github.com/TQtong/cesium-geospatial/releases/download/v0.2.0/cesium-geospatial-0.2.0.tgz`。

在已有的 Cesium `viewer` 上添加大气和星空，保留原有相机和时钟设置。

```js
import { attachGeospatial } from 'cesium-geospatial'

const sky = await attachGeospatial(viewer)
sky.setAtmosphereParameters({ exposure: 8 })
```

每个场景只能挂载一个实例，挂载期间由 SDK 独占后处理。请在 `viewer.destroy()` 前调用 `sky.destroy()` 释放实例。纹理默认从项目的 GitHub Pages 站点加载。自托管资源、启用体积云与 STBN 使用限制、独立案例和 React 19 接入方式见 [SDK 指南](packages/geospatial/README.md)。

## 体验案例

每个场景都在一个 **CesiumJS 1.133.1** Viewer 中运行，共用它的 WebGL2 上下文。[33 组案例](docs/examples.zh-CN.md)均可在源码版和 SDK 版之间切换。以星空为例，打开[源码版](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/)可调节场景参数，打开[SDK 版](https://tqtong.github.io/cesium-geospatial/sdk/examples/18-stars-basic/)可体验通过 npm 包切换观测时间，再查看[对应的 TypeScript 文件](examples/sdk/18-stars-basic.ts)。

**33 个案例中有 26 个无需地图凭证。** 先打开[小东京](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)，展开 **Local date**，把 **Time of day** 从 8 点拖到 15 点，观察街道上的影子如何移动。点击 **Source defaults** 恢复初始画面。

| 在线运行 | 可以试试 | 源码 |
| --- | --- | --- |
| [07 · 透射率](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | 在「Source」中切换 generator、binary 和 exr，对比实时生成和预计算的查找表。 | [场景定义](packages/geospatial/src/scenarios/07-lut-transmittance.ts) |
| [14 · 小东京](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | 展开「Pass graph」，查看光照和阴影经过哪些渲染阶段。 | [场景定义](packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) |
| [18 · 星表与天球](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | 点击「Local date → Animate」，观察 9,096 颗恒星的视运动。 | [场景定义](packages/geospatial/src/scenarios/18-stars-basic.ts) |
| [26 · 体积形状](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) | 调高「Threshold」，观察云团中密度较高的部分。 | [场景定义](packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) |
| [27 · 体积云与光柱](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | 将「Coverage」从 0.30 调至 0.60，再切换「Rendering → Light shafts」对比光柱效果。 | [场景定义](packages/geospatial/src/scenarios/27-clouds-basic.ts) |

在案例库首页按 `/`，输入两位编号即可定位案例。

> [!NOTE]
> 7 个在线地图案例统一使用 **[Cesium ion 访问令牌](https://tqtong.github.io/cesium-geospatial/docs/#keys)**。案例 12 需要全球地形（资产 `1`）的读取权限，案例 13、19、20、31–33 需要 Google 实景三维瓦片（资产 `2275207`）的读取权限。案例 21、27–33 运行时还会下载 [STBN 噪声数据](docs/setup.zh-CN.md#本地可选配置)。

## 本地运行

准备 Node.js **22.12 或更高版本**、npm、[Git LFS](https://git-lfs.com/) 和支持 WebGL2 与浮点渲染目标的浏览器。

```sh
git lfs install
git clone https://github.com/TQtong/cesium-geospatial.git
cd cesium-geospatial
git lfs pull
npm ci
npm run dev
```

打开 [localhost:3000](http://localhost:3000/)。没有 Git LFS 时，下载 [v0.1.0 含渲染资源的压缩包](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip)，解压后进入含 `package.json` 的根目录，只执行上面最后两条 npm 命令。

## 修改场景

打开[案例 27 的场景定义](packages/geospatial/src/scenarios/27-clouds-basic.ts)，把 `coverage: 0.3` 改为 `coverage: 0.6`。等 Vite 重新构建后，刷新[本地案例 27](http://localhost:3000/examples/27-clouds-basic)，**Clouds** 面板里的初始云量会变成 **0.60**。试完后将其改回原值。

项目从 `cesium-app` 的 EffectList 独立而来。案例网站保留为私有包，使用同一 npm 工作区内的 [`cesium-geospatial` SDK](packages/geospatial)。

- [Next.js 和 React](app) 提供案例库和路由。[场景加载器](app/examples/%5Bslug%5D/scene.tsx)先加载 Cesium，再导入渲染库。
- [Vite](vite.config.ts) 负责构建 [TypeScript SDK](packages/geospatial/src/index.ts)、[独立案例](packages/geospatial/src/examples.ts)和 [React 组件](packages/geospatial/src/library.ts)。与引擎版本相关的调用集中在 [Cesium 适配层](packages/geospatial/src/bridge/cesium-1.133)。
- [WebGL2 案例](packages/geospatial/src/scenarios)按 [three-geospatial 的 b012ad06 版本](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4)移植，运行时无需 Three.js。每个场景的 `sourceFile` 指向上游 Story。

[构建与部署](docs/setup.zh-CN.md#构建与部署) · [版本记录](CHANGELOG.zh-CN.md) · [反馈问题](https://github.com/TQtong/cesium-geospatial/issues)

## 许可证

[MIT](LICENSE) © 2026 TQtong。上游代码保留[原 MIT 许可证](packages/geospatial/src/vendor/three-geospatial/LICENSE)，第三方代码和资源遵循[各自的许可与署名要求](THIRD_PARTY_NOTICES.zh-CN.md)。
