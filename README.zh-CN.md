# Cesium Geospatial

[English](README.md) · **简体中文** · [**在线运行**](https://tqtong.github.io/cesium-geospatial/) · [**v0.1.0**](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0) · [全部 33 个案例](docs/examples.zh-CN.md) · [版本记录](CHANGELOG.zh-CN.md)

用 CesiumJS 运行 **33 个交互式 WebGL2 案例**。你可以调节微缩街区的日照，查看物理天空背后的大气散射查找表，或改变山顶上方的云层高度。**其中 26 个案例无需地图密钥。**

| [07 · 透射率](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [18 · 星表](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [27 · 体积云](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) |
| :---: | :---: | :---: |
| [![大气透射率的颜色分布](public/covers/transmittance.webp)](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [![星等不同的恒星](public/covers/stars.webp)](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [![穿过云层的阳光](public/covers/cloud-rays.webp)](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) |

*上图为案例数据的可视化预览。点击标题或图片即可在线运行。*

## 特别感谢

**没有 [three-geospatial](https://github.com/takram-design-engineering/three-geospatial)，就没有今天的 Cesium Geospatial。**

特别感谢 Shota Matsuda 和 three-geospatial 的每一位贡献者。正是因为你们公开了算法、GLSL 着色器和完整的示例，我们才能将大气散射、星空和体积云等效果移植到 CesiumJS 中。

## 快速开始

使用 Node.js **22.12 或更高版本**、npm 和支持 WebGL2 与浮点渲染目标的浏览器。建议开启硬件加速。

**直接下载。** 解压 [v0.1.0 含渲染资源的源码包](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip)，进入包含 `package.json` 的项目根目录。压缩包内含 30 个 Git LFS 资源，无需额外安装 Git LFS。

**通过 Git 克隆。** 先安装 [Git LFS](https://git-lfs.com/)，再执行以下命令。

```sh
git lfs install
git clone https://github.com/TQtong/cesium-geospatial.git
cd cesium-geospatial
git lfs pull
```

**启动网站。** 两种下载方式均在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开[本地案例库](http://localhost:3000/) 或 [使用指南](http://localhost:3000/docs)。首次启动会准备 Cesium 静态资源并构建渲染库。可以先打开下面几个免凭证案例。

| 在线运行 | 可以试试 |
| --- | --- |
| [01 视点与相机](https://tqtong.github.io/cesium-geospatial/examples/01-point-of-view/) | 调整经纬度，点击 Source defaults 恢复初始视点 |
| [07 透射率查找表](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | 在 GPU 实时生成和预计算的 EXR 之间切换 |
| [14 小东京](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | 调整时间、光照与色调映射 |
| [18 星表与天球](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | 推进时间，观察 9,096 颗恒星的视运动 |
| [27 体积云与光柱](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | 修改云层覆盖率和渲染质量，需要访问下文的 STBN 数据 |

首页按 `/` 聚焦搜索框，可输入编号、中文标题或英文名称。切换案例会销毁上一个 Viewer。首次进入大气或云层场景时，GPU 编译着色器和生成查找表需要一些时间。

如果模型或纹理加载失败，可以运行 `npm test` 校验本地资源的字节数和哈希值。

## 数据与凭证

26 个案例无需 Cesium ion 或 Google 密钥。其余 7 个案例带有钥匙图标，可在[访问凭证](https://tqtong.github.io/cesium-geospatial/docs/#keys)或案例入口配置。在线版仅在内存中保留凭证，刷新或关闭页面即清除。本地开发时凭证保存在当前标签页的 `sessionStorage` 中。两种模式均可在指南中清除凭证。

| 编号 | 资源 | 配置 |
| --- | --- | --- |
| 01–11、14–18、21–30 | 无需在线地图服务 | 无需地图凭证 |
| 12 | Cesium World Terrain，ion 资产 1 | 有权读取该地形的 [Cesium ion 访问令牌](https://ion.cesium.com/tokens) |
| 13、19、20、31–33 | Google Photorealistic 3D Tiles | 已启用 [Map Tiles API](https://developers.google.com/maps/documentation/tile) 的 Google 浏览器密钥，或有相应瓦片访问权限的 ion 令牌 |

也可复制 [.env.example](.env.example) 为 `.env.local`，按需填入下列变量，然后重启开发服务或重新构建。所有变量都会在浏览器端使用。仅使用限制来源和读取权限的公开客户端凭证，不要填入服务端密钥。在线资源请求可能产生费用。

| 变量 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | ion 浏览器访问令牌 |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps 浏览器密钥 |
| `VITE_STBN_URL` | 覆盖 [固定的 STBN 地址](packages/geospatial/src/assets/AssetStore.ts)，可指向有权使用的同一份二进制文件 |
| `VITE_THREE_GEOSPATIAL_CLUT_ROOT` | 指定已授权的 Hald CLUT 目录 URL，需包含 `index.json` 和按厂商分组的 PNG |

- 21、27–33 使用 NVIDIA STBN 噪声。运行时默认从上游读取并校验 SHA-256，请使用 HTTPS 或 localhost。仓库不分发该文件。免凭证并不保证离线可用。用于非商业研究和评估以外的场景前，请核对[数据授权说明](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md)。
- 胶片调色表需另行提供。目录索引形如 `[{"manufacturer":"Example","file":"Film.png"}]`，对应文件为 `Example/Film.png`。未配置时胶片调色控件不可用，其余渲染流程可继续。
- 案例 12 用 Cesium World Terrain 替代无法访问的 PLATEAU ion 资产 3258112，地形细节会有差异。案例 19、20 保留了对近地平线空气透视的数值修正，增加约 16 MiB 的查找表开销，极短视线的亮度仍需对照验证。背景见 [上游讨论 #120](https://github.com/takram-design-engineering/three-geospatial/issues/120)。

## 项目结构

本项目从 `cesium-app` 的 EffectList 独立而来。移植以 [three-geospatial 的 b012ad06 版本](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4) 为基准，沿用其着色器、案例参数和渲染顺序。每个案例的「参考源码」会打开该版本的 Story。

场景、相机、三维瓦片和渲染命令由 **CesiumJS 1.133.1** 承载，各渲染阶段共享当前 Viewer 的 WebGL2 上下文。运行时无需 Three.js、Vue、原应用或上游源码目录。本项目覆盖 EffectList 的 WebGL2 场景，未包含上游的 WebGPU 实现。

网站和渲染库通过 npm workspaces 管理，均标记为私有包。**Next.js App Router、React 和 TypeScript** 负责静态案例页、导航、使用指南和交互。**Vite** 将渲染核心、GLSL、Worker 与 React 控件构建为工作区模块 `@cesium-geospatial/core`。进入案例后，浏览器加载本地 Cesium 发行版和渲染模块。

| 路径 | 内容 |
| --- | --- |
| [app](app) | 首页、案例路由、凭证配置与使用指南 |
| [packages/geospatial/src/library.ts](packages/geospatial/src/library.ts) | 组件、运行时工厂、场景定义和类型导出 |
| [packages/geospatial/src/scenarios](packages/geospatial/src/scenarios) | 33 个场景的相机、日期、参数和上游文件映射 |
| [packages/geospatial/src/bridge/cesium-1.133](packages/geospatial/src/bridge/cesium-1.133) | Cesium 版本相关的引擎接入 |
| [public/textures/EffectList/three-geospatial](public/textures/EffectList/three-geospatial) | 纹理、模型、查找表和资源清单 |
| [tests](tests) | 案例注册、依赖、资产校验与空气透视回归测试 |

```sh
npm run typecheck
npm test
npm run build
npm start
```

开发模式下 Vite 监听库源码，Next.js 负责网站热更新。单独构建库可运行 `npm run build:lib`。使用 Node.js 部署时，从域名根路径提供服务，并保留 `public/cesium` 下的 Workers、Widgets、Assets 和 ThirdParty 资源。升级 Cesium 前请先验证版本桥。

## GitHub Pages 部署

推送到 `main` 会触发[部署工作流](.github/workflows/pages.yml)，也可以在 GitHub Actions 中手动运行。工作流会拉取 Git LFS 资源、运行测试、按 Pages 子路径构建静态网站。页面路由和资源校验通过后，才会发布 `out/` 目录。

## 来源与署名

本项目保留了 [three-geospatial 的 MIT 许可证](packages/geospatial/src/vendor/three-geospatial/LICENSE)。首页部分封面来自上游文档，其余为数据可视化与示意图。封面仅供导航，实际效果请以运行中的 Cesium 场景为准。

第三方代码、模型、星表、封面和数据各有对应的许可与署名，详见 [第三方声明](THIRD_PARTY_NOTICES.zh-CN.md) 和 [资产清单](public/textures/EffectList/three-geospatial/asset-manifest.json)。

## 许可证

本项目原创代码采用 [MIT 许可证](LICENSE)，版权归 TQtong 所有（2026）。第三方代码、模型、影像和数据遵循[各自的许可与署名要求](THIRD_PARTY_NOTICES.zh-CN.md)。
