# cesium-geospatial 独立案例

在[案例库](https://tqtong.github.io/cesium-geospatial/#examples)中打开任意“SDK 案例”即可运行这里的同名文件。每个文件只依赖公开入口 `cesium-geospatial/examples`，可以单独复制。文件名中的编号与[场景定义](../../packages/geospatial/src/scenarios)一一对应。[完整索引](../../docs/examples.zh-CN.md)列出了 33 组案例的运行链接、源码和数据要求。

## 在项目中使用

以下示例使用支持 TypeScript、CSS 和顶层 await 的浏览器构建工具。安装 `npm install cesium-geospatial@0.2.0`，将 `node_modules/cesium/Build/Cesium/` 下的静态资源部署到站点的 `/cesium/` 路径。将 [18-stars-basic.ts](./18-stars-basic.ts) 复制到入口文件旁边。

```ts
import 'cesium/Build/Cesium/Widgets/widgets.css'

Object.assign(window, { CESIUM_BASE_URL: '/cesium/' })
const { mount, adjust, actionLabel } = await import('./18-stars-basic')

const host = document.createElement('div')
host.style.height = '80vh'
const button = document.createElement('button')
button.textContent = actionLabel
button.disabled = true
document.body.append(button, host)

const controller = mount(host)
const unsubscribe = controller.subscribe(() => {
  const { state, errorMessage, actionError } = controller.getSnapshot()
  button.disabled = state !== 'ready'
  if (errorMessage || actionError) console.error(errorMessage || actionError)
})
button.onclick = () => adjust(controller)

export function dispose() {
  unsubscribe()
  controller.destroy()
  button.remove()
  host.remove()
}
```

- `mount(container, runtime?)` 接收已挂载、具有宽高的空 `HTMLDivElement`，创建独立 Viewer 并返回 `CaseController`。可选的 `runtime` 按顶层字段覆盖预设，例如 `{ assetBaseUrl: '/textures/EffectList/three-geospatial' }`。嵌套对象会整体替换。
- `adjust(controller)` 在就绪后执行当前文件演示的操作。用 `controller.restoreSource()` 恢复场景默认参数，切换页面时调用上面的 `dispose()`。
- 已有 Viewer 时可通过 [attachGeospatial](https://tqtong.github.io/cesium-geospatial/sdk/#quickstart) 添加效果。
- 12、13、19、20、31、32、33 需要在挂载前为 Cesium 配置[浏览器凭证](https://tqtong.github.io/cesium-geospatial/docs/#keys)。21 和 27 至 33 涉及 [STBN 噪声数据许可及网络要求](https://tqtong.github.io/cesium-geospatial/sdk/#clouds)。

## 本仓库的测试

在仓库根目录运行 `npm test` 检查 npm 包类型、文件和案例编号。运行 `npm run test:sdk` 检查挂载和资源配置。按[构建指南](../../docs/setup.zh-CN.md)生成静态网站后运行 `npm run test:cases`，逐个检查两种版本的 WebGL2 画面和 SDK 操作。需要凭证的场景只验证入口提示。
