'use client'

import { useLocale, PageInfo } from '../locale'
import { sdkTranslator } from './translation'
import { Suspense } from 'react'
import { ArrowRight, ArrowUpRight, Package } from 'lucide-react'
import { Footer, Header } from '../chrome'
import { catalog, getExample } from '../data'
import { publicPath } from '../public-path'
import { CodeBlock, ExamplePicker } from './controls'
import { Contents } from './contents'
import { Reference } from './reference'
import styles from './sdk.module.css'

const shortcuts = [
  ['options', '初始化参数'], ['runtime-api', '实例方法'], ['atmosphere', '大气与星空'],
  ['cloud-options', '体积云参数'], ['runtime-diagnostics', '运行诊断'], ['case-api', '案例控制器']
]
const examples = catalog.map(({ title, titleEn, slug, online, hasClouds, projectSource, sdkSource }) => ({
  title, titleEn, slug, online, hasClouds, projectSource, sdkSource
}))
const assetDir = 'public/textures/EffectList/three-geospatial'
const repo = 'https://github.com/TQtong/cesium-geospatial'

export default function SdkGuide() {
  const { t, en } = useLocale()
  const translate = sdkTranslator(en)
  const title = t('SDK 文档与 API 参考', 'SDK Guide and API Reference')
  return (
    <>
      <Header sdk />
      <PageInfo title={title + ' · Cesium Geospatial'} description={t(
        '查阅 cesium-geospatial 的参数类型、取值、默认值、方法签名、返回值和示例，接入已有的 CesiumJS Viewer 或运行 33 个独立案例。',
        'Explore cesium-geospatial parameters, defaults, method signatures, return values and examples. Integrate with an existing CesiumJS Viewer or run 33 standalone examples.'
      )} />
      <main className={`wrap ${styles.guide}`}>
        <Contents />
        <article className={styles.article}>
          <section id="quickstart">
            <div className={styles.heading}>
              <h1>{title}</h1>
              <a href="https://www.npmjs.com/package/cesium-geospatial" className={styles.packageLink}>
                <Package size={17} aria-hidden /> npm · cesium-geospatial@0.2.0 <ArrowUpRight size={15} aria-hidden />
              </a>
            </div>
            <p className={styles.lead}>{t('为 CesiumJS Viewer 添加大气散射、星空和体积云。可按参数名、方法名或中英文用途搜索。', 'Add atmospheric scattering, stars and volumetric clouds to a CesiumJS Viewer. Search by parameter, method or purpose in English or Chinese.')}</p>
            <nav className={styles.shortcuts} aria-label={t('常用 API', 'Common APIs')}>
              {shortcuts.map(([id, label]) => (
                <a key={id} href={'#' + id}>{translate(label)}<ArrowRight size={15} aria-hidden /></a>
              ))}
            </nav>
            <h2>{translate('快速接入')}</h2>
            <CodeBlock label={t('终端', 'Terminal')} shell>
              {'npm install cesium-geospatial'}
            </CodeBlock>
            <p>{en ? <>
              npm 7+ installs matching peer dependencies automatically. The SDK uses internal CesiumJS APIs, so existing projects must use <code>cesium@1.133.1</code> and <code>@cesium/widgets@13.1.1</code>. Run the code in a browser ES module with top-level <code>await</code> over HTTPS or localhost. Three.js and React are optional. Here <code>viewer</code> is your map instance. If you don’t have one, <a href="#examples">run a standalone example</a>.
            </> : <>
              npm 7+ 默认自动安装匹配的 peer 依赖。SDK 使用 CesiumJS 的内部接口，已有 Viewer 的项目须使用
              <code>cesium@1.133.1</code> 和 <code>@cesium/widgets@13.1.1</code>。
              在支持顶层 <code>await</code> 的浏览器 ES 模块中运行，使用 HTTPS 或 localhost。普通接入无需 Three.js 或 React。
              以下 <code>viewer</code> 是你的地图实例。还没有 Viewer 时，可直接<a href="#examples">{translate('运行独立案例')}</a>。
            </>}</p>
            <CodeBlock label="JavaScript" image={publicPath(getExample(18).image)}>
              {`import { attachGeospatial } from 'cesium-geospatial'

const sky = await attachGeospatial(viewer, {
  atmosphere: { stars: true, exposure: 10 }
})
sky.setAtmosphereParameters({ exposure: 8 })

// ${t('页面卸载时调用 sky.destroy()，保留原 Viewer', 'Call sky.destroy() on unmount to keep the Viewer.')}`}
            </CodeBlock>
            <p>{en ? <>
              The sky starts at the current Viewer time. Look toward the horizon by day to see scattering or up at night to see stars. Clouds are off by default. To enable them, <a href="#clouds">pass clouds</a> at initialization. The examples below use <code>sky</code> for the initialized instance.
            </> : <>
              接入时，天空会读取 Viewer 的当前时间。白天看向地平线可见大气散射，夜晚抬头可见星空。默认关闭体积云。
              如需云层，在初始化时<a href="#clouds">传入 clouds</a>。下文示例中的 <code>sky</code> 均表示创建成功的实例。
            </>}</p>
            <aside className={styles.notice}>{en ? <>
              <strong>Only one instance can attach to a Scene</strong>, including during initialization. The SDK takes control of post-processing and temporarily adjusts HDR, sky, fog and built-in effects. Existing post-process stages pause until <code>sky.destroy()</code> restores them.
            </> : <>
              <strong>同一 Scene 只能接入一次</strong>，包括初始化期间。SDK 独占后处理，临时调整 HDR、天空、雾和内置效果。
              原有后处理阶段会暂停，调用 <code>sky.destroy()</code> 后恢复。
            </>}</aside>
            <h2 className={styles.entryTitle}>{t('从哪里导入', 'Import paths')}</h2>
            <dl className={styles.options}>
              <dt><code>cesium-geospatial</code></dt>
              <dd>{en ? <>
              <a href="#api">Create an instance</a> on an existing Viewer. Includes setup options, runtime types and <a href="#constants">defaults</a>.
            </> : <>在已有 Viewer 上<a href="#api">创建实例</a>。包含初始化配置、运行时类型和<a href="#constants">默认常量</a>。</>}</dd>
              <dt><code>cesium-geospatial/examples</code></dt>
              <dd>{en ? <>
              <a href="#examples">Run 33 built-in examples</a> in a new Viewer. Use the <a href="#case-methods">controller</a> to subscribe to updates and adjust settings.
            </> : <>用独立 Viewer <a href="#examples">运行 33 个内置案例</a>，通过<a href="#case-methods">控制器</a>订阅状态和修改参数。</>}</dd>
              <dt><code>cesium-geospatial/react</code></dt>
              <dd>{en ? <>
              Use the <a href="#case-react">example component</a> in React 19. Import <code>cesium-geospatial/react.css</code> for the panel styles.
            </> : <>在 React 19 中使用<a href="#case-react">案例组件</a>。另导入 <code>cesium-geospatial/react.css</code> 加载面板样式。</>}</dd>
            </dl>
          </section>

          <Reference />

          <section id="parameters">
            <div className={styles.kicker}>{translate('操作指南')}</div>
            <h2>{translate('调整大气与时间')}</h2>
            <p>{en ? <>
              Set initial values with <code>attachGeospatial(viewer, options)</code>. Update the returned <code>sky</code> instance without reloading. See the <a href="#atmosphere">atmosphere fields</a> and <a href="#time">time format</a>.
            </> : <>
              用 <code>attachGeospatial(viewer, options)</code> 设置初始参数。接入后可以直接修改返回的
              <code>sky</code> 实例，无需重新加载。查看<a href="#atmosphere">大气字段表</a>和<a href="#time">时间格式</a>。
            </>}</p>
            <dl className={styles.options}>
              <dt><code>atmosphere</code></dt>
              <dd>{en ? <>
              Set <code>exposure</code> (default 10), use <code>stars</code> to toggle stars and adjust their brightness with <code>starIntensity</code>.
            </> : <>用 <code>exposure</code> 调整曝光，默认值为 10。用 <code>stars</code> 开关星空，<code>starIntensity</code> 调节亮度。</>}</dd>
              <dt><code>celestialTime</code></dt>
              <dd>{en ? <>
              <code>utc</code> accepts Date or Cesium.JulianDate. Time is fixed by default. Enable <code>animate</code> and set the playback rate with <code>timeScale</code>.
            </> : <><code>utc</code> 接受 Date 或 Cesium.JulianDate。默认时间固定，开启 <code>animate</code> 后用 <code>timeScale</code> 控制倍速。</>}</dd>
              <dt><code>toneMappingMode</code></dt>
              <dd>{en ? <>
              Tone mapping defaults to <code>agx</code>. Other options are <code>aces-filmic</code>, <code>reinhard</code>, <code>cineon</code> and <code>linear</code>.
            </> : <>色调映射默认为 <code>agx</code>，也可选 <code>aces-filmic</code>、<code>reinhard</code>、<code>cineon</code> 或 <code>linear</code>。</>}</dd>
            </dl>
            <CodeBlock label="JavaScript">
              {`sky.setAtmosphereParameters({ exposure: 8, starIntensity: 2 })
sky.setCelestialTime({
  utc: viewer.clock.currentTime,
  animate: true,
  timeScale: 60
})`}
            </CodeBlock>
            <p>{en ? <>
              Celestial time now advances one minute per second. The Viewer clock stays unchanged. To follow the timeline, call <code>sky.setCelestialTime({`{ utc: viewer.clock.currentTime }`})</code> on each time change.
            </> : <>
              现在每秒推进一分钟天文时间，Viewer 的时钟保持原样。若要跟随时间轴，在时间变化时调用
              <code>sky.setCelestialTime({`{ utc: viewer.clock.currentTime }`})</code>。
            </>}</p>
          </section>

          <section id="clouds">
            <h2>{translate('启用和隐藏云层')}</h2>
            <p>{en ? <>
              See <a href="#cloud-options">cloud settings</a>, <a href="#cloud-quality">quality presets</a> and the <a href="#cloud-layers">layer format</a>.
            </> : <>查看<a href="#cloud-options">云参数</a>、<a href="#cloud-quality">质量预设</a>和<a href="#cloud-layers">各层格式</a>。</>}</p>
            <p>{en ? <>
              Cloud rendering downloads NVIDIA STBN data separately. Review the <a href={repo + '/blob/main/' + assetDir + '/THIRD_PARTY_NOTICES.md'}>asset license</a> before use. The license explicitly covers only noncommercial research or evaluation. Include the full license when redistributing the data.
            </> : <>
              云渲染单独下载 NVIDIA STBN 数据。使用前请核对
              <a href={repo + '/blob/main/' + assetDir + '/THIRD_PARTY_NOTICES.md'}>资源许可说明</a>。
              该数据仅明确授权非商业研究或评估用途，分发时须附完整许可。
            </>}</p>
            <p>{en ? <>
              Replace the quick start initialization with the code below. If already attached, call <code>sky.destroy()</code> first. Passing <code>clouds: true</code> or a cloud options object to <code>attachGeospatial</code> loads cloud textures unless you set <code>enabled: false</code>. With the <a href="#advanced-clouds">low-level example configuration</a>, examples 27–33 load STBN even when clouds are off.
            </> : <>
              将快速接入中的初始化语句换成下面的代码。如果已经接入，先调用 <code>sky.destroy()</code>。
              给 <code>attachGeospatial</code> 传入 <code>clouds: true</code> 或云参数对象会加载云纹理，显式设置 <code>enabled: false</code> 时除外。
              使用<a href="#advanced-clouds">底层案例配置</a>时，案例 27～33 即使关闭云仍会加载 STBN。
            </>}</p>
            <CodeBlock label="JavaScript">
              {`const sky = await attachGeospatial(viewer, {
  clouds: { coverage: 0.3 },
  qualityPreset: 'medium'
})

sky.setCloudParameters({ coverage: 0.6 })`}
            </CodeBlock>
            <p>{en ? <>
              Increase <code>coverage</code> for more cloud cover. After loading, call <code>sky.setCloudParameters({`{ enabled: false }`})</code> to hide clouds. Set it to <code>true</code> to show them again. Choose <code>low</code>, <code>medium</code>, <code>high</code> (default) or <code>ultra</code> for <code>qualityPreset</code>. Use <code>sky.setQualityPreset('low')</code> at runtime to reduce GPU load.
            </> : <>
              增大 <code>coverage</code> 会增加云量。加载后可用 <code>sky.setCloudParameters({`{ enabled: false }`})</code>
              隐藏云层，改为 <code>true</code> 即可重新显示。画质 <code>qualityPreset</code> 支持 <code>low</code>、
              <code>medium</code>、<code>high</code>（默认）和 <code>ultra</code>，运行时可调用 <code>sky.setQualityPreset('low')</code> 降低开销。
            </>}</p>
          </section>

          <section id="lifecycle">
            <h2>{translate('销毁与取消')}</h2>
            <p>{en ? <>
              Call <code>sky.destroy()</code> to remove the sky. To also remove the map, call <code>viewer.destroy()</code> afterward. If the page may unmount before loading completes, pass an <code>AbortSignal</code> during initialization.
            </> : <>
              只移除天空时调用 <code>sky.destroy()</code>。如果还要销毁地图，随后再调用 <code>viewer.destroy()</code>。
              页面可能在加载完成前卸载时，初始化时传入 <code>AbortSignal</code>。
            </>}</p>
            <CodeBlock label="JavaScript">
              {`const lifetime = new AbortController()
const ready = attachGeospatial(viewer, { signal: lifetime.signal })

ready.catch(error => {
  if (!lifetime.signal.aborted) console.error(error)
})

export function detach() {
  lifetime.abort()
}`}
            </CodeBlock>
            <p>{en ? <>
              Call <code>detach()</code> on unmount. The Promise rejects if initialization is in progress. If already initialized, the SDK releases its rendering resources and keeps the Viewer.
            </> : <>
              卸载时调用 <code>detach()</code>。若还在初始化，返回的 Promise 会被拒绝。若已就绪，SDK 会释放渲染资源并保留 Viewer。
            </>}</p>
          </section>

          <section id="examples">
            <h2>{translate('运行独立案例')}</h2>
            <p>{en ? <>
              Each scene has two versions. Source runs the scene configuration in this repository. SDK uses <code>cesium-geospatial/examples</code>. Each GitHub link opens the corresponding TypeScript file.
            </> : <>
              每个场景都有两个版本。源码案例运行本库的场景配置，SDK 案例通过
              <code>cesium-geospatial/examples</code> 接入。点击各自的 GitHub 链接查看对应的 TypeScript 文件。
            </>}</p>
            <p>{en ? <>
              <a href="#case-api">createCaseController</a> creates a Viewer in an empty container and configures the camera, data and rendering for the example. Deploy the contents of <code>node_modules/cesium/Build/Cesium/</code> to <code>/cesium/</code>. Put the following JavaScript in a browser module entry point that supports CSS imports.
            </> : <>
              <a href="#case-api">createCaseController</a> 会在空容器内新建 Viewer，按案例设置相机、数据和渲染参数。
              将 <code>node_modules/cesium/Build/Cesium/</code> 的内容发布到 <code>/cesium/</code>，
              然后将下面的 JavaScript 示例放进支持 CSS 导入的浏览器模块入口。
            </>}</p>
            <Suspense fallback={<p>{t('正在读取案例…', 'Loading examples…')}</p>}>
              <ExamplePicker examples={examples} />
            </Suspense>
            <p>{en ? <>
              The controller returns immediately while the scene loads asynchronously. Call <code>dispose()</code> when switching examples or unmounting to unsubscribe, destroy the example Viewer and remove the container.
            </> : <>
              控制器立即返回，场景异步加载。切换案例或卸载页面时调用示例中的 <code>dispose()</code>，
              即可取消订阅、销毁案例的 Viewer 并移除容器。
            </>}</p>
          </section>

          <section id="react">
            <h2>{t('React 控制面板（可选）', 'React controls (optional)')}</h2>
            <p>{en ? <>
              In React 19, use <a href="#case-react">GeospatialCasePage</a> to show stars and controls. Set <code>window.CESIUM_BASE_URL = '/cesium/'</code> before importing Cesium and deploy static files as described above. Mount on the client and keep the <code>scenario</code> reference stable. The component destroys the controller when it unmounts.
            </> : <>
              React 19 项目可用 <a href="#case-react">GeospatialCasePage</a> 显示星空和参数面板。
              在导入 Cesium 前设置 <code>window.CESIUM_BASE_URL = '/cesium/'</code> 并按上节部署静态文件。
              在客户端挂载组件，保持 <code>scenario</code> 引用稳定。组件卸载时会自动销毁控制器。
            </>}</p>
            <CodeBlock label="Stars.jsx">
              {`'use client'

import 'cesium/Build/Cesium/Widgets/widgets.css'
import { GeospatialCasePage, scenarios } from 'cesium-geospatial/react'
import 'cesium-geospatial/react.css'

const stars = scenarios.find(item => item.caseId === '18-stars-basic')

export default function Stars() {
  return (
    <div style={{ position: 'relative', height: '80vh' }}>
      {stars && <GeospatialCasePage scenario={stars} />}
    </div>
  )
}`}
            </CodeBlock>
          </section>

          <section id="assets">
            <h2>{translate('资源自托管')}</h2>
            <p>{en ? <>
              Rendering assets are downloaded separately from the <a href="https://tqtong.github.io/cesium-geospatial/textures/EffectList/three-geospatial/asset-manifest.json">project site</a> by default. Pass these options to <code>attachGeospatial</code> or set them in <code>scenario.runtime</code> for standalone examples.
            </> : <>
              npm 包不含渲染资源。默认从
              <a href="https://tqtong.github.io/cesium-geospatial/textures/EffectList/three-geospatial/asset-manifest.json">项目站点</a>
              下载。以下选项可传给 <code>attachGeospatial</code>，也可放在独立案例的 <code>scenario.runtime</code> 中。
            </>}</p>
            <dl className={styles.options}>
              <dt><code>assetBaseUrl</code></dt>
              <dd>{en ? <>
              Fetch the <a href={repo + '/tree/main/' + assetDir}>full asset directory</a> with Git LFS and deploy it unchanged to <code>/sky/</code>. Its direct subdirectories should include <code>atmosphere/</code> and <code>clouds/</code>.
            </> : <>
                用 Git LFS 拉取<a href={repo + '/tree/main/' + assetDir}>完整资源目录</a>，原样部署到 <code>/sky/</code>。
                该目录应直接包含 <code>atmosphere/</code>、<code>clouds/</code> 等子目录。
              </>}</dd>
              <dt><code>stbnUrl</code></dt>
              <dd>{en ? <>
              Clouds load <code>stbn.bin</code> separately from <a href="https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/9627216cc50057994c98a2118f3c4a23765d43b9/packages/core/assets/stbn.bin">upstream</a> by default. An alternative address must serve a licensed copy of the same file, 1,048,576 bytes with SHA-256 <code>51f52f21e5578384585050390821a0a486dcb81e11a716fa7b92fbb6515ba852</code>.
            </> : <>
                体积云默认从<a href="https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/9627216cc50057994c98a2118f3c4a23765d43b9/packages/core/assets/stbn.bin">上游</a>单独加载 <code>stbn.bin</code>。替代地址必须提供获授权的同一份文件，
                长度为 1,048,576 字节，SHA-256 为 <code>51f52f21e5578384585050390821a0a486dcb81e11a716fa7b92fbb6515ba852</code>。
              </>}</dd>
              <dt><code>clutBaseUrl</code></dt>
              <dd>{en ? <>
              Optional film color grading directory. Supply licensed Hald PNG files and an <a href="#grading">index.json catalog</a>.
            </> : <>可选的胶片调色资源目录。自行提供有授权的 Hald PNG 和 <a href="#grading">index.json 目录索引</a>。</>}</dd>
            </dl>
            <CodeBlock label="JavaScript">
              {"const sky = await attachGeospatial(viewer, { assetBaseUrl: '/sky/' })"}
            </CodeBlock>
            <p>{en ? <>
              Check <code>/sky/atmosphere/stars.bin</code> in the Network panel. It should return 90,960 bytes. Cesium Workers and Widgets still use the separate <code>CESIUM_BASE_URL</code> setting.
            </> : <>
              在网络面板检查 <code>/sky/atmosphere/stars.bin</code>，应返回 90,960 字节。
              Cesium 自身的 Workers 和 Widgets 仍使用独立配置 <code>CESIUM_BASE_URL</code>。
            </>}</p>
          </section>

          <section id="faq">
            <h2>{translate('常见问题')}</h2>
            <details>
              <summary>{t('npm 镜像未同步时，如何安装？', 'How can I install if my npm mirror is out of date?')}</summary>
              <p>{en ? <>
              Install <a href={repo + '/releases/tag/v0.2.0'}>version 0.2.0 from GitHub Releases</a> directly. Keep importing <code>cesium-geospatial</code>.
            </> : <>
                可直接安装 <a href={repo + '/releases/tag/v0.2.0'}>GitHub Release 的 0.2.0 版本</a>。
                导入时仍然使用 <code>cesium-geospatial</code>。
              </>}</p>
              <CodeBlock label={t('终端', 'Terminal')} shell>
                {'npm install https://github.com/TQtong/cesium-geospatial/releases/download/v0.2.0/cesium-geospatial-0.2.0.tgz'}
              </CodeBlock>
            </details>
            <details>
              <summary>{t('如何解决 Cesium 版本冲突？', 'How do I resolve Cesium version conflicts?')}</summary>
              <p>{en ? <>
              Pin all three packages and make sure Cesium and Widgets share a single copy of <code>@cesium/engine@20.0.1</code>.
            </> : <>锁定三个包的版本，再确认 Cesium 和 Widgets 共用同一份 <code>@cesium/engine@20.0.1</code>。</>}</p>
              <CodeBlock label={t('终端', 'Terminal')} shell>
                {`npm install --save-exact cesium@1.133.1 @cesium/widgets@13.1.1 cesium-geospatial@0.2.0
npm ls @cesium/engine`}
              </CodeBlock>
            </details>
            <details>
              <summary>{t('初始化时提示显卡能力不足怎么办？', 'What if the GPU capability check fails?')}</summary>
              <p>{t('浏览器需启用硬件加速，支持 WebGL2、浮点渲染目标、浮点线性过滤、3D 纹理和至少 5 个绘制缓冲区。', 'Enable hardware acceleration. The browser must support WebGL2, floating-point render targets and linear filtering, 3D textures and at least five draw buffers.')}</p>
            </details>
            <details>
              <summary>{t('下载成功后仍提示纹理或 STBN 校验失败怎么办？', 'Why does texture or STBN validation fail after download?')}</summary>
              <p>{en ? <>
              Check asset URLs, CORS headers and file sizes. Ensure the response is not an HTML fallback or Git LFS pointer. STBN verification requires HTTPS or localhost. If you initially skipped cloud textures, destroy the instance and <a href="#clouds">reattach with clouds enabled</a>.
            </> : <>
                检查资源 URL、跨域响应头和文件大小，排除 HTML 回退页和 Git LFS 指针。STBN 校验需要 HTTPS 或 localhost。
                若首次接入未加载云纹理，请销毁当前实例后<a href="#clouds">启用体积云并重新接入</a>。
              </>}</p>
            </details>
            <details>
              <summary>{t('地形光照有棱角，如何改善？', 'How can I smooth faceted terrain lighting?')}</summary>
              <p>{en ? <>
              With height data alone, the SDK computes face normals from the terrain mesh. If your provider supports vertex normals, pass <code>requestVertexNormals: true</code> when creating terrain for smoother lighting.
            </> : <>
                仅有高度数据时，SDK 根据地形网格计算面法线。若地形服务支持顶点法线，创建地形时传入
                <code>requestVertexNormals: true</code> 可获得更平滑的光照。
              </>}</p>
            </details>
            <details>
              <summary>{t('如何定位自定义场景中的渲染问题？', 'How do I diagnose rendering issues in a custom scene?')}</summary>
              <p>{en ? <>
              After rendering, inspect <code>sky.diagnostics.unsupportedCommands</code>. The default <code>strict: false</code> lets rendering continue if some commands cannot participate in lighting or geometry passes. With <code>true</code>, those commands can stop rendering. Listen for the exported <code>CESIUM_EFFECTS_RUNTIME_FATAL_EVENT</code> on <code>viewer.scene.canvas</code> to catch fatal errors.
            </> : <>
                渲染后检查 <code>sky.diagnostics.unsupportedCommands</code>。默认 <code>strict: false</code>
                容许部分绘制命令无法参与光照或几何处理。改为 <code>true</code> 后，这些命令可能中断渲染。
                在 <code>viewer.scene.canvas</code> 上监听包导出的 <code>CESIUM_EFFECTS_RUNTIME_FATAL_EVENT</code> 可捕获致命错误。
              </>}</p>
            </details>
          </section>
        </article>
      </main>
      <Footer />
    </>
  )
}
