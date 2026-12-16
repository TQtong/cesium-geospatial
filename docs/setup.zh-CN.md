# 运行与配置 Cesium Geospatial

[项目首页](../README.zh-CN.md) · [English](setup.md) · [全部案例](examples.zh-CN.md)

## Cesium ion 访问令牌

第一次使用可以先打开 [14 · 小东京](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)。它无需地图账号，适合检查浏览器能否正常加载模型、光照数据和着色器。

| 案例 | 使用的数据 | 需要填写的凭证 |
| --- | --- | --- |
| 01–11、14–18、21–30 | 不使用地图服务 | 无需令牌。部分云场景仍需联网下载噪声数据。 |
| 12 | Cesium World Terrain | 在 **Cesium ion Access Token** 栏填写有权读取资产 `1` 的令牌。 |
| 13、19、20、31–33 | Google 实景三维瓦片 | 填写有权读取资产 `2275207` 的 **Cesium ion 访问令牌**。 |

在 [Cesium ion](https://ion.cesium.com/tokens) 中创建令牌，授予所需资产的读取权限，然后在[访问凭证](https://tqtong.github.io/cesium-geospatial/docs/#keys)或 [19 · 曼哈顿](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/)等案例入口填写。同一个令牌可以访问这两项资产。

> [!IMPORTANT]
> 浏览器会用令牌向 Cesium ion 请求资产，请使用限制了来源和资产范围的只读凭证。在线请求可能产生费用。请勿将密钥提交到仓库或贴到问题报告中。

GitHub Pages 只在当前页面的内存中保留凭证，刷新或关闭页面后清除。本地开发时，表单使用当前标签页的 `sessionStorage`。指南里的「清除凭证」可以清空表单保存的值。构建时写入的默认值需要从配置中移除并重新构建。

## 本地可选配置

将项目根目录下的 [`.env.example`](../.env.example) 复制为 `.env.local`，按需填写后重启 `npm run dev` 或重新构建。这三项配置都对浏览器可见。

| 变量 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | 读取地形或实景瓦片的默认 ion 令牌 |
| `VITE_STBN_URL` | 有权使用的同一份 STBN 二进制文件的地址 |
| `VITE_THREE_GEOSPATIAL_CLUT_ROOT` | 已授权的 Hald CLUT 目录地址，目录中需包含 `index.json` |

**云噪声数据**。案例 21、27–33 在运行时下载 NVIDIA 时空蓝噪声（STBN）。请使用 HTTPS 或 localhost。[资源加载器](../packages/geospatial/src/assets/AssetStore.ts)会检查文件大小和 SHA-256 摘要。仓库及发行包不分发这份数据。用于非商业研究和评估以外的场景前，请查看[使用限制](../public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md)。

**胶片调色**。启用这项功能需要自行提供胶片查找表。例如索引 `[{"manufacturer":"Example","file":"Film.png"}]` 对应所配置目录下的 `Example/Film.png`。

## 常见问题

| 现象 | 建议先检查 |
| --- | --- |
| 本地模型或纹理加载失败 | 克隆的仓库先执行 `git lfs pull`，再运行 `npm test` 核对大小和哈希值。使用压缩包时请选择[含资源的发行包](https://github.com/TQtong/cesium-geospatial/releases/download/v0.1.0/cesium-geospatial-0.1.0-with-assets.zip)。 |
| 一直停在 GPU 准备阶段 | 检查浏览器硬件加速、WebGL2 和浮点渲染目标支持。首次加载会编译着色器，部分场景还会生成查找表。 |
| 能打开全球地形，打不开曼哈顿 | 地形资产 `1` 和实景瓦片资产 `2275207` 的权限独立。请检查实景瓦片权限和令牌允许访问的网址。 |
| 只有云场景加载失败 | 先试试无需 STBN 的 [26 · 体积形状](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/)，再检查噪声文件的网络请求和校验结果。 |

## 构建与部署

在项目根目录完成 `npm ci` 后，可运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 准备 Cesium 资源并构建渲染库，随后同时启动 Vite 监听和 Next.js 开发服务 |
| `npm run typecheck` | 检查渲染库和网站的类型 |
| `npm test` | 检查场景注册、资源完整性、文档链接、依赖隔离和渲染回归 |
| `npm run build:lib` | 在 `packages/geospatial/dist` 生成 SDK、类型声明、控件和许可文件 |
| `npm run test:sdk` | 构建 SDK，验证公开入口、资源地址、取消和重试 |
| `npm run test:webgl` | 先执行 `npm run setup`、`npm run build:lib` 和 `npx playwright install chromium`，再验证真实 Viewer 渲染和卸载。设置 `TEST_CLOUDS=1` 会额外下载 STBN 并测试云渲染 |
| `npm run test:cases` | 安装 Playwright Chromium 后，按下方 Pages 配置构建，在相同环境变量下逐个检查 33 对案例。免凭证场景检查 WebGL2 像素和 SDK 操作，需要 ion 的场景只检查凭证提示。可设置 `CASE_MODE=sdk` 或 `CASE_MODE=source`，用 `CASE_IDS=1,18,27` 选择编号。涉及体积云时须满足 STBN 使用条件 |
| `npm run pack:sdk` | 在仓库根目录生成可安装的 npm 压缩包 |
| 先 `npm run build`，再 `npm start` | 从域名根路径启动 Next.js 生产服务，需保留生成的 `public/cesium` 目录 |

推送到 `main` 或在该分支上手动运行 [GitHub Pages 工作流](../.github/workflows/pages.yml)即可部署。工作流先拉取 Git LFS 文件并运行测试，静态导出时设置 `NEXT_PUBLIC_PAGES_BUILD=true` 并从 Pages 读取 `NEXT_PUBLIC_BASE_PATH`。[路由和资源检查](../scripts/check-pages.mjs)通过后才发布 `out/`。该构建忽略默认 ion 令牌。

## 与上游的差异

案例 12 用 Cesium World Terrain 替代无法访问的 PLATEAU 资产 `3258112`。案例 19、20 对近地平线的空气透视做了数值修正，增加约 16 MiB 查找表开销。极短视线下的亮度仍需对照验证。详见 [three-geospatial 问题 #120](https://github.com/takram-design-engineering/three-geospatial/issues/120)。
