# 运行与配置 Cesium Geospatial

[项目首页](../README.zh-CN.md) · [English](setup.md) · [全部案例](examples.zh-CN.md)

## 选择地图服务

第一次使用可以先打开 [14 · 小东京](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)。它无需地图账号，适合检查浏览器能否正常加载模型、光照数据和着色器。

| 案例 | 使用的数据 | 需要填写的凭证 |
| --- | --- | --- |
| 01–11、14–18、21–30 | 不使用地图服务 | 两栏都可以留空。部分云场景仍需联网下载噪声数据。 |
| 12 | Cesium World Terrain | 在 **Cesium ion Access Token** 栏填写有权读取资产 `1` 的令牌。 |
| 13、19、20、31–33 | Google 实景三维瓦片 | **二选一**。填写有权读取资产 `2275207` 的 ion 令牌，或已启用 Map Tiles API 的 Google Maps API Key。 |

以 [19 · 曼哈顿](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/) 为例，在[访问凭证](https://tqtong.github.io/cesium-geospatial/docs/#keys)中选择一种方式即可。

- **沿用 `cesium-app` 的方式**。在第一栏填写 [Cesium ion 令牌](https://ion.cesium.com/tokens)，第二栏 Google Maps API Key 留空。
- **直接使用 Google 服务**。在第二栏填写已启用 [Map Tiles API](https://developers.google.com/maps/documentation/tile) 的浏览器密钥。两栏都有值时，CesiumJS 1.133.1 优先使用 Google 密钥请求实景瓦片。要切回 ion，请清空 Google 一栏并重新保存。

> [!IMPORTANT]
> 浏览器会把凭证发给所选服务商，请使用限制了来源和资产范围的只读凭证。在线请求可能产生费用。请勿将密钥提交到仓库或贴到问题报告中。

GitHub Pages 只在当前页面的内存中保留凭证，刷新或关闭页面后清除。本地开发时，表单使用当前标签页的 `sessionStorage`。指南里的「清除凭证」可以清空表单保存的值。构建时写入的默认值需要从配置中移除并重新构建。

## 本地可选配置

将项目根目录下的 [`.env.example`](../.env.example) 复制为 `.env.local`，按需填写后重启 `npm run dev` 或重新构建。这四项配置都对浏览器可见。

| 变量 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | 读取地形或实景瓦片的默认 ion 令牌 |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 直连 Google 瓦片服务的默认密钥。使用 ion 加载瓦片时请留空。 |
| `VITE_STBN_URL` | 有权使用的同一份 STBN 二进制文件的地址 |
| `VITE_THREE_GEOSPATIAL_CLUT_ROOT` | 已授权的 Hald CLUT 目录地址，目录中需包含 `index.json` |

**云噪声数据**。案例 21、27–33 在运行时下载 NVIDIA 时空蓝噪声（STBN）。请使用 HTTPS 或 localhost。[资源加载器](../packages/geospatial/src/assets/AssetStore.ts)会检查文件大小和 SHA-256 摘要。仓库及发行包不分发这份数据。用于非商业研究和评估以外的场景前，请查看[使用限制](../public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md)。

**胶片调色**。启用这项功能需要自行提供胶片查找表。例如索引 `[{"manufacturer":"Example","file":"Film.png"}]` 对应所配置目录下的 `Example/Film.png`。

## 常见问题

| 现象 | 建议先检查 |
| --- | --- |
| 本地模型或纹理加载失败 | 克隆的仓库先执行 `git lfs pull`，再运行 `npm test` 核对大小和哈希值。使用压缩包时请选择[含资源的发行包](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip)。 |
| 一直停在 GPU 准备阶段 | 检查浏览器硬件加速、WebGL2 和浮点渲染目标支持。首次加载会编译着色器，部分场景还会生成查找表。 |
| 能打开全球地形，打不开曼哈顿 | 地形资产 `1` 和实景瓦片资产 `2275207` 的权限独立。请检查实景瓦片权限，以及 Google 输入框和本地默认密钥是否有值。 |
| 只有云场景加载失败 | 先试试无需 STBN 的 [26 · 体积形状](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/)，再检查噪声文件的网络请求和校验结果。 |

## 构建与部署

在项目根目录完成 `npm ci` 后，可运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 准备 Cesium 资源并构建渲染库，随后同时启动 Vite 监听和 Next.js 开发服务 |
| `npm run typecheck` | 检查渲染库和网站的类型 |
| `npm test` | 检查场景注册、资源完整性、文档链接、依赖隔离和渲染回归 |
| `npm run build:lib` | 仅构建 Vite 渲染库，输出到 `packages/geospatial/dist` |
| 先 `npm run build`，再 `npm start` | 从域名根路径启动 Next.js 生产服务，需保留生成的 `public/cesium` 目录 |

推送到 `main` 或在该分支上手动运行 [GitHub Pages 工作流](../.github/workflows/pages.yml)即可部署。工作流先拉取 Git LFS 文件并运行测试，静态导出时设置 `NEXT_PUBLIC_PAGES_BUILD=true` 并从 Pages 读取 `NEXT_PUBLIC_BASE_PATH`。[路由和资源检查](../scripts/check-pages.mjs)通过后才发布 `out/`。该构建忽略两项默认地图凭证。

## 与上游的差异

案例 12 用 Cesium World Terrain 替代无法访问的 PLATEAU 资产 `3258112`。案例 19、20 对近地平线的空气透视做了数值修正，增加约 16 MiB 查找表开销。极短视线下的亮度仍需对照验证。详见 [three-geospatial 问题 #120](https://github.com/takram-design-engineering/three-geospatial/issues/120)。
