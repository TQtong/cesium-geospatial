'use client'

import { PageInfo, useLocale } from '../locale'
import Link from 'next/link'
import { Header, Footer } from '../chrome'
import { pinned, reference } from '../data'
import { AccessForm } from '../keys'
import { publicPath } from '../public-path'
export default function Docs() {
  const { t, en } = useLocale()
  return (
    <>
      <Header docs />
      <PageInfo title={t('使用指南', 'User Guide') + ' · Cesium Geospatial'} />
      <main className="wrap manual">
        <nav>
          {[
            ['intro', t('快速开始', 'Getting started')],
            ['controls', t('场景操作', 'Scene controls')],
            ['keys', t('访问凭证', 'Access token')],
            ['modules', t('SDK 与本地开发', 'SDK and development')],
            ['credits', t('资源与署名', 'Credits')]
          ].map(([id, name]) => (
            <a href={'#' + id} key={id}>
              {name}
            </a>
          ))}
        </nav>
        <article>
          <h1>{t('使用指南', 'User Guide')}</h1>
          <p>{en ? <>
            Cesium Geospatial includes 33 interactive examples. Each renders in a single Cesium scene using WebGL2, floating-point textures and custom shaders.
          </> : <>
            Cesium Geospatial 收录 33 个可交互案例。每个案例都在同一个 Cesium 场景中完成渲染，使用
            WebGL2、浮点纹理和自定义着色器。
          </>}</p>
          <h2 id="intro">{t('快速开始', 'Getting started')}</h2>
          <p>{en ? <>
            Use a desktop browser with hardware acceleration. The GPU precomputes lighting the first time you load the atmosphere or clouds. Try <Link href="/examples/01-point-of-view">Point of View</Link>, <Link href="/examples/16-sky-basic">Physical Sky</Link> or <Link href="/examples/14-atmosphere-origin-rebasing">Littlest Tokyo</Link> without a token.
          </> : <>
            建议使用支持硬件加速的桌面浏览器。初次加载大气或云层时，GPU
            需要预计算光照数据。可以先试试免凭证的{' '}
            <Link href="/examples/01-point-of-view">视点与相机</Link>、
            <Link href="/examples/16-sky-basic">物理天空</Link> 或{' '}
            <Link href="/examples/14-atmosphere-origin-rebasing">小东京</Link>。
          </>}</p>
          <h2 id="controls">{t('场景操作', 'Scene controls')}</h2>
          <p>{en ? <>
            Drag to rotate and scroll to zoom. Some examples restrict camera movement. Use the panel on the right to adjust settings and select Source defaults to reset them. The arrows at the top switch examples. On mobile, open the controls in the upper right.
          </> : <>
            拖动场景旋转视角，滚轮缩放。部分案例为了固定观察位置会限制移动。通过右侧面板调节参数，点击
            “恢复默认参数”恢复初始参数，点击顶部箭头按编号切换案例。手机上可点右上角的参数面板展开控件。
          </>}</p>
          <p>{en ? <>
            In scenes with time controls, expand Local date to change the date and time. Cloud scenes let you adjust coverage, lighting and quality. Lookup table examples can switch between live and precomputed data.
          </> : <>
            支持时间控制的场景中，展开 “当地日期与时间”修改日期和时间。体积云场景可以调节云层覆盖率、光照及渲染质量。在查找表案例中可切换实时生成或预计算数据。
          </>}</p>
          <h2 id="keys">{t('访问凭证', 'Access token')}</h2>
          <p>{en ? <>
            Only the seven examples marked with a key need a <a href="https://ion.cesium.com/tokens">Cesium ion access token</a>. Example 12 needs read access to World Terrain (asset 1). Examples 13, 19, 20 and 31–33 need Google Photorealistic 3D Tiles (asset 2275207).
          </> : <>
            只有带钥匙图标的 7 个案例需要填写
            <a href="https://ion.cesium.com/tokens"> Cesium ion 访问令牌</a>。
            案例 12 需要全球地形（资产 1）的读取权限。案例 13、19、20、31–33
            需要 Google 实景三维瓦片（资产 2275207）的读取权限。
          </>}</p>
          <p>{en ? <>
            Use a browser token restricted to your site with minimal read permissions. {process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
              ? 'The token stays in page memory until you reload.'
              : 'The token is saved in session storage for this tab.'} The token is sent to the provider when loading assets. Provider charges may apply.
          </> : <>
            仅使用限制来源、具有最小读取权限的浏览器凭证。
            {process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
              ? '凭证只保存在当前页面内存中，刷新后清除。'
              : '凭证保存在当前标签页的会话存储中。'}
            加载资源时会将凭证发给相应服务商。在线服务按各自条款计费。
          </>}</p>
          <AccessForm />
          <h2 id="modules">{t('SDK 与本地开发', 'SDK and development')}</h2>
          <p>{en ? <>
            To add atmosphere, stars and clouds to an existing CesiumJS 1.133.1 Viewer, install <code>cesium-geospatial</code>. <Link href="/sdk">Read the SDK guide and copy the integration code</Link> or <Link href="/sdk#examples">generate a standalone example</Link>.
          </> : <>
            已经有 CesiumJS 1.133.1 Viewer 时，安装 <code>cesium-geospatial</code> 即可接入大气、星空和体积云。
            <Link href="/sdk">查看 SDK 文档与可复制的接入代码</Link>，或
            <Link href="/sdk#examples">按案例生成独立运行示例</Link>。
          </>}</p>
          <p>{en ? <>
            Each scene has two versions. The <Link href="/examples/18-stars-basic">source example</Link> includes the full controls. The <Link href="/sdk/examples/18-stars-basic">SDK example</Link> uses the public npm API. Switch versions in the viewer, select View code to copy the file or open GitHub to see the original.
          </> : <>
            每个场景都提供两种运行方式。<Link href="/examples/18-stars-basic">源码案例</Link>包含完整调参面板，
            <Link href="/sdk/examples/18-stars-basic">SDK 案例</Link>用 npm 包的公开接口演示同一场景。
            运行页可切换版本，选择“查看代码”可复制当前文件，“GitHub 源码”可直接打开仓库中的对应文件。
          </>}</p>
          <p>{en ? <>
            To edit the site or renderer, clone the repository, pull its Git LFS assets and run these commands in the project root.
          </> : <>
            如需修改案例网站或渲染库，克隆项目并拉取 Git LFS 资源后，在项目根目录运行以下命令。
          </>}</p>
          <pre>
            <code>{'npm ci\nnpm run dev'}</code>
          </pre>
          <p>{en ? <>
            Cloud rendering requires HTTPS or localhost to load and verify STBN data. For film color grading, supply a licensed Hald CLUT. Other features work without it. See the project README for configuration details.
          </> : <>
            云渲染需要通过 HTTPS 或 localhost 加载并验证 STBN 数据。胶片调色需要另行提供有授权的 Hald
            CLUT，缺少时其他功能仍可使用。详细配置见项目 README。
          </>}</p>
          <h2 id="credits">{t('资源与署名', 'Credits')}</h2>
          <p>{en ? <>
            The algorithms and shaders are adapted from Shota Matsuda’s <a href={reference}>takram-design-engineering/three-geospatial</a> at revision <a href={reference + '/tree/' + pinned}>b012ad06</a>. The Upstream link on each source example opens its original story at that revision.
          </> : <>
            本项目参考 Shota Matsuda 的{' '}
            <a href={reference}>takram-design-engineering/three-geospatial</a>，按{' '}
            <a href={reference + '/tree/' + pinned}>b012ad06</a>{' '}
            版本的算法和着色器移植。源码案例中的“上游参考”链接指向该版本的原始 Story。
          </>}</p>
          <p>{en ? <>
            Selected covers come from the upstream atmosphere and cloud documentation. Others are visualizations or diagrams. Covers are for navigation only. City and terrain images include imagery from Google Maps and its providers. See the <a href={reference + '/tree/' + pinned + '/packages/atmosphere/docs'}>atmosphere gallery</a> and <a href={reference + '/tree/' + pinned + '/packages/clouds/docs'}>cloud gallery</a> for credits. Glen Fox created the Littlest Tokyo model. See the live Cesium scenes for rendering and attribution.
          </> : <>
            案例库部分封面来自上游 atmosphere 和 clouds
            的文档，其余为数据可视化和示意图。封面仅供导航。城市与地形参考图含 Google Maps
            及其数据提供方的影像，原图署名见{' '}
            <a href={reference + '/tree/' + pinned + '/packages/atmosphere/docs'}>大气图集</a> 和{' '}
            <a href={reference + '/tree/' + pinned + '/packages/clouds/docs'}>云层图集</a>。三维模型
            Littlest Tokyo 由 Glen Fox 创作。实时图像以案例页 Cesium 渲染及场景内署名为准。
          </>}</p>
          <p>
            <a href="https://github.com/TQtong/cesium-geospatial/blob/main/LICENSE">{t('MIT 许可证', 'MIT license')}</a>
            {' · '}
            <a href={en ? 'https://github.com/TQtong/cesium-geospatial/blob/main/THIRD_PARTY_NOTICES.md'
              : publicPath('/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md')}>
              {t('第三方资源与许可清单', 'Third-party assets and licenses')}
            </a>
          </p>
        </article>
      </main>
      <Footer />
    </>
  )
}
