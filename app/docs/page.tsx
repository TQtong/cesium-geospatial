import Link from 'next/link'
import { Header, Footer } from '../chrome'
import { pinned, reference } from '../data'
import { AccessForm } from '../keys'
import { publicPath } from '../public-path'
export const metadata = { title: '使用指南' }
export default function Docs() {
  return (
    <>
      <Header docs />
      <main className="wrap manual">
        <nav>
          {[
            ['intro', '快速开始'],
            ['controls', '场景操作'],
            ['keys', '访问凭证'],
            ['modules', 'SDK 与本地开发'],
            ['credits', '资源与署名']
          ].map(([id, name]) => (
            <a href={'#' + id} key={id}>
              {name}
            </a>
          ))}
        </nav>
        <article>
          <h1>使用指南</h1>
          <p>
            Cesium Geospatial 收录 33 个可交互案例。每个案例都在同一个 Cesium 场景中完成渲染，使用
            WebGL2、浮点纹理和自定义着色器。
          </p>
          <h2 id="intro">快速开始</h2>
          <p>
            建议使用支持硬件加速的桌面浏览器。初次加载大气或云层时，GPU
            需要预计算光照数据。可以先试试免凭证的{' '}
            <Link href="/examples/01-point-of-view">视点与相机</Link>、
            <Link href="/examples/16-sky-basic">物理天空</Link> 或{' '}
            <Link href="/examples/14-atmosphere-origin-rebasing">小东京</Link>。
          </p>
          <h2 id="controls">场景操作</h2>
          <p>
            拖动场景旋转视角，滚轮缩放。部分案例为了固定观察位置会限制移动。通过右侧面板调节参数，点击
            Source defaults
            恢复初始参数，点击顶部箭头按编号切换案例。手机上可点右上角的参数面板展开控件。
          </p>
          <p>
            支持时间控制的场景中，展开 Local date
            修改日期和时间。体积云场景可以调节云层覆盖率、光照及渲染质量。在查找表案例中可切换实时生成或预计算数据。
          </p>
          <h2 id="keys">访问凭证</h2>
          <p>
            只有带钥匙图标的 7 个案例需要填写
            <a href="https://ion.cesium.com/tokens"> Cesium ion 访问令牌</a>。
            案例 12 需要全球地形（资产 1）的读取权限。案例 13、19、20、31–33
            需要 Google 实景三维瓦片（资产 2275207）的读取权限。
          </p>
          <p>
            仅使用限制来源、具有最小读取权限的浏览器凭证。
            {process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
              ? '凭证只保存在当前页面内存中，刷新后清除。'
              : '凭证保存在当前标签页的会话存储中。'}
            加载资源时会将凭证发给相应服务商。在线服务按各自条款计费。
          </p>
          <AccessForm />
          <h2 id="modules">SDK 与本地开发</h2>
          <p>
            已经有 CesiumJS 1.133.1 Viewer 时，安装 <code>cesium-geospatial</code> 即可接入大气、星空和体积云。
            <Link href="/sdk">查看 SDK 文档与可复制的接入代码</Link>，或
            <Link href="/sdk#examples">按案例生成独立运行示例</Link>。
          </p>
          <p>
            每个场景都提供两种运行方式。<Link href="/examples/18-stars-basic">源码案例</Link>包含完整调参面板，
            <Link href="/sdk/examples/18-stars-basic">SDK 案例</Link>用 npm 包的公开接口演示同一场景。
            运行页可切换版本，选择“查看代码”可复制当前文件，“GitHub 源码”可直接打开仓库中的对应文件。
          </p>
          <p>
            如需修改案例网站或渲染库，克隆项目并拉取 Git LFS 资源后，在项目根目录运行以下命令。
          </p>
          <pre>
            <code>{'npm ci\nnpm run dev'}</code>
          </pre>
          <p>
            云渲染需要通过 HTTPS 或 localhost 加载并验证 STBN 数据。胶片调色需要另行提供有授权的 Hald
            CLUT，缺少时其他功能仍可使用。详细配置见项目 README。
          </p>
          <h2 id="credits">资源与署名</h2>
          <p>
            本项目参考 Shota Matsuda 的{' '}
            <a href={reference}>takram-design-engineering/three-geospatial</a>，按{' '}
            <a href={reference + '/tree/' + pinned}>b012ad06</a>{' '}
            版本的算法和着色器移植。源码案例中的“上游参考”链接指向该版本的原始 Story。
          </p>
          <p>
            案例库部分封面来自上游 atmosphere 和 clouds
            的文档，其余为数据可视化和示意图。封面仅供导航。城市与地形参考图含 Google Maps
            及其数据提供方的影像，原图署名见{' '}
            <a href={reference + '/tree/' + pinned + '/packages/atmosphere/docs'}>大气图集</a> 和{' '}
            <a href={reference + '/tree/' + pinned + '/packages/clouds/docs'}>云层图集</a>。三维模型
            Littlest Tokyo 由 Glen Fox 创作。实时图像以案例页 Cesium 渲染及场景内署名为准。
          </p>
          <p>
            <a href="https://github.com/TQtong/cesium-geospatial/blob/main/LICENSE">MIT 许可证</a>
            {' · '}
            <a href={publicPath('/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md')}>
              第三方资源与许可清单
            </a>
          </p>
        </article>
      </main>
      <Footer />
    </>
  )
}
